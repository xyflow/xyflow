import type { Transform, XYPosition, SnapGrid, Dimensions, Position, HandleBounds } from '../types';
import { isMouseEvent } from './events';
import { snapPosition, pointToRendererPoint } from './general';

export type GetPointerPositionParams = {
  transform: Transform;
  snapGrid?: SnapGrid;
  snapToGrid?: boolean;
  containerBounds: DOMRect | null;
};

export function getPointerPosition(
  event: MouseEvent | TouchEvent,
  { snapGrid = [0, 0], snapToGrid = false, transform, containerBounds }: GetPointerPositionParams
): XYPosition & { xSnapped: number; ySnapped: number } {
  const { x, y } = getEventPosition(event);
  const pointerPos = pointToRendererPoint(
    { x: x - (containerBounds?.left ?? 0), y: y - (containerBounds?.top ?? 0) },
    transform
  );
  const { x: xSnapped, y: ySnapped } = snapToGrid ? snapPosition(pointerPos, snapGrid) : pointerPos;

  // we need the snapped position in order to be able to skip unnecessary drag events
  return {
    xSnapped,
    ySnapped,
    ...pointerPos,
  };
}

export const getDimensions = (node: HTMLDivElement): Dimensions => ({
  width: node.offsetWidth,
  height: node.offsetHeight,
});

export const getHostForElement = (element: HTMLElement | EventTarget | null): Document | ShadowRoot =>
  ((element as Partial<HTMLElement> | null)?.getRootNode?.() as Document | ShadowRoot) || window?.document;

const inputTags = ['INPUT', 'SELECT', 'TEXTAREA'];

export function isInputDOMNode(event: KeyboardEvent): boolean {
  // using composed path for handling shadow dom
  const target = (event.composedPath?.()?.[0] || event.target) as Element | null;
  if (target?.nodeType !== 1 /* Node.ELEMENT_NODE */) return false;

  const isInput = inputTags.includes(target.nodeName) || target.hasAttribute('contenteditable');
  // when an input field is focused we don't want to trigger deletion or movement of nodes
  return isInput || !!target.closest('.nokey');
}

/**
 * The modifier flags that keyboard, mouse, pointer and wheel events report.
 *
 * @internal
 */
export type ModifierKeyState = Pick<MouseEvent, 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>;

const modifierFlags: Record<string, keyof ModifierKeyState> = {
  control: 'ctrlKey',
  meta: 'metaKey',
  shift: 'shiftKey',
  alt: 'altKey',
};

const modifierKeyRegex = /^(control|meta|shift|alt)(left|right)?$/i;

/**
 * Splits a key combination like 'Control+Shift+z' into its keys ['Control', 'Shift', 'z'].
 * A '+' can be used as a key as well, e.g. 'a++' becomes ['a', '+'].
 *
 * @internal
 */
export function parseKeyCombination(keyCombination: string): string[] {
  /*
   * we first replace all '+' with '\n'  which we will use to split the keys on
   * then we replace '\n\n' with '\n+', this way we can also support the combination 'key++'
   * in the end we simply split on '\n' to get the key array
   */
  return keyCombination.replace(/\+/g, '\n').replace('\n\n', '\n+').split('\n');
}

/**
 * Checks if the key or code is a modifier, e.g. 'Shift', 'ShiftLeft' or 'shift'.
 *
 * @internal
 */
export function isModifierKey(key: string): boolean {
  return modifierKeyRegex.test(key);
}

/**
 * Checks if the key or code is the Meta key, e.g. 'Meta', 'MetaLeft' or 'meta'.
 * On macOS, other keys don't fire a keyup event while Meta is pressed.
 *
 * @internal
 */
export function isMetaKey(key: string): boolean {
  return /^meta(left|right)?$/i.test(key);
}

/**
 * Checks if the key (e.g. 'Shift', 'ShiftLeft' or 'shift') is a modifier that is not pressed according to the event.
 * Keyboard, mouse, pointer and wheel events all report the actual modifier state, so we can use this to release
 * modifiers whose keyup event never arrived (e.g. Chromium on macOS swallows it when the screenshot tool opens).
 *
 * @internal
 */
export function isReleasedModifierKey(key: string, event: ModifierKeyState): boolean {
  const modifier = key.match(modifierKeyRegex)?.[1].toLowerCase();

  return !!modifier && !event[modifierFlags[modifier]];
}

/**
 * Checks if none of the given key codes (e.g. 'Shift' or ['Meta+a', 'Control+a']) can be pressed right now,
 * because every one of them contains a modifier that is not pressed according to the event.
 *
 * @internal
 */
export function isReleasedKeyCode(keyCode: string | string[], event: ModifierKeyState): boolean {
  const keyCodes = Array.isArray(keyCode) ? keyCode : [keyCode];

  return (
    keyCodes.length > 0 &&
    keyCodes.every((kc) => parseKeyCombination(kc).some((key) => isReleasedModifierKey(key.trim(), event)))
  );
}

/**
 * Checks if the modifier state (shiftKey, ctrlKey etc.) of a keyboard, pointer or wheel event can be trusted.
 * Touch and pen events don't reliably report the keyboard modifiers, e.g. a touch drag while holding Shift
 * can report `shiftKey: false`, so we only use keyboard, mouse and wheel events to release stale modifiers.
 *
 * @internal
 */
export function hasReliableModifierState(event: Event): boolean {
  return !('pointerType' in event) || (event as PointerEvent).pointerType === 'mouse';
}

export const getEventPosition = (event: MouseEvent | TouchEvent, bounds?: DOMRect) => {
  const isMouse = isMouseEvent(event);
  const evtX = isMouse ? event.clientX : event.touches?.[0].clientX;
  const evtY = isMouse ? event.clientY : event.touches?.[0].clientY;

  return {
    x: evtX - (bounds?.left ?? 0),
    y: evtY - (bounds?.top ?? 0),
  };
};

/*
 * The handle bounds are calculated relative to the node element.
 * We store them in the internals object of the node in order to avoid
 * unnecessary recalculations.
 */
export const getHandleBounds = (
  type: 'source' | 'target',
  nodeElement: HTMLDivElement,
  nodeBounds: DOMRect,
  zoom: number,
  nodeId: string
): HandleBounds[] | null => {
  const handles = nodeElement.querySelectorAll(`.${type}`);

  if (!handles || !handles.length) {
    return null;
  }

  return Array.from(handles).map((handle): HandleBounds => {
    const handleBounds = handle.getBoundingClientRect();

    return {
      id: handle.getAttribute('data-handleid'),
      type,
      nodeId,
      position: handle.getAttribute('data-handlepos') as unknown as Position,
      x: (handleBounds.left - nodeBounds.left) / zoom,
      y: (handleBounds.top - nodeBounds.top) / zoom,
      ...getDimensions(handle as HTMLDivElement),
    };
  });
};
