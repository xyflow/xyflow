import { useState, useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import {
  hasReliableModifierState,
  isInputDOMNode,
  isModifierKey,
  isReleasedModifierKey,
  parseKeyCombination,
  releaseStaleModifierKeys,
  type KeyCode,
  type ModifierKeyState,
} from '@xyflow/system';

type Keys = Array<string>;
type PressedKeys = Set<string>;
type KeyOrCode = 'key' | 'code';

export type UseKeyPressOptions = {
  /**
   * Listen to key presses on a specific element.
   * @default document
   */
  target?: Window | Document | HTMLElement | ShadowRoot | null;
  /**
   * You can use this flag to prevent triggering the key press hook when an input field is focused.
   * @default true
   */
  actInsideInputWithModifier?: boolean;
  preventDefault?: boolean;
};

const defaultDoc = typeof document !== 'undefined' ? document : null;

/*
 * these events are used to release modifiers whose keyup event got lost. We use the capture phase so that we still
 * get the event when a handler (e.g. the pane) stops its propagation
 */
const pointerEvents = ['pointerdown', 'wheel'] as const;
const pointerListenerOptions: AddEventListenerOptions = { capture: true, passive: true };

/**
 * This hook lets you listen for specific key codes and tells you whether they are
 * currently pressed or not.
 *
 * @public
 * @param options - Options
 *
 * @example
 * ```tsx
 *import { useKeyPress } from '@xyflow/react';
 *
 *export default function () {
 *  const spacePressed = useKeyPress('Space');
 *  const cmdAndSPressed = useKeyPress(['Meta+s', 'Strg+s']);
 *
 *  return (
 *    <div>
 *     {spacePressed && <p>Space pressed!</p>}
 *     {cmdAndSPressed && <p>Cmd + S pressed!</p>}
 *    </div>
 *  );
 *}
 *```
 */
export function useKeyPress(
  /**
   * The key code (string or array of strings) specifies which key(s) should trigger
   * an action.
   *
   * A **string** can represent:
   * - A **single key**, e.g. `'a'`
   * - A **key combination**, using `'+'` to separate keys, e.g. `'a+d'`
   *
   * An  **array of strings** represents **multiple possible key inputs**. For example, `['a', 'd+s']`
   * means the user can press either the single key `'a'` or the combination of `'d'` and `'s'`.
   * @default null
   */
  keyCode: KeyCode | null = null,
  options: UseKeyPressOptions = { target: defaultDoc, actInsideInputWithModifier: true }
): boolean {
  const [keyPressed, setKeyPressed] = useState(false);

  // we need to remember if a modifier key is pressed in order to track it
  const modifierPressed = useRef(false);

  // we need to remember the pressed keys in order to support combinations
  const pressedKeys = useRef<PressedKeys>(new Set([]));

  /*
   * the key value of a physical key can change while it is pressed, e.g. a held 'z' repeats as 'Z' when Shift
   * gets pressed. We remember the last value per key code, so that we can replace or remove it.
   */
  const keysByCode = useRef(new Map<string, string>());

  /*
   * keyCodes = array with single keys [['a']] or key combinations [['a', 's']]
   * keysToWatch = array with all keys flattened ['a', 'd', 'ShiftLeft']
   * used to check if we store event.code or event.key. When the code is in the list of keysToWatch
   * we use the code otherwise the key. Explainer: When you press the left "command" key, the code is "MetaLeft"
   * and the key is "Meta". We want users to be able to pass keys and codes so we assume that the key is meant when
   * we can't find it in the list of keysToWatch.
   */
  const [keyCodes, keysToWatch] = getKeyCodes(keyCode);

  /*
   * an inline array like useKeyPress(['Meta+z', 'Control+z']) is a new array on every render. We use a string
   * as the effect dependency, because re-adding the listeners while a keydown event is dispatched (e.g. another
   * useKeyPress in the same component updated its state) would make us miss that event.
   */
  const keyCodeKey = Array.isArray(keyCode) ? JSON.stringify(keyCode) : keyCode;

  useEffect(() => {
    const target = options?.target ?? defaultDoc;
    const actInsideInputWithModifier = options?.actInsideInputWithModifier ?? true;

    if (keyCode !== null) {
      /*
       * Sometimes the keyup event of a modifier never arrives (e.g. Chromium on macOS swallows it when the
       * screenshot tool opens), so the modifier would stay pressed. Every keyboard, pointer and wheel event
       * tells us which modifiers are actually pressed, so we use them to release the stale ones.
       */
      const releaseStaleModifiers = (event: ModifierKeyState) => {
        if (releaseStaleModifierKeys(pressedKeys.current, event)) {
          /*
           * we update synchronously, so that the handlers of this event (e.g. the pane or the zoom filter for a
           * wheel event, which React doesn't treat as urgent) already see the released key
           */
          flushSync(() => setKeyPressed(isMatchingKey(keyCodes, pressedKeys.current, false)));
        }
      };

      const downHandler = (event: KeyboardEvent) => {
        releaseStaleModifiers(event);
        modifierPressed.current = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
        const preventAction =
          (!modifierPressed.current || (modifierPressed.current && !actInsideInputWithModifier)) &&
          isInputDOMNode(event);

        if (preventAction) {
          return false;
        }
        const keyOrCode = getKeyOrCode(event.code, keysToWatch);
        const key = event[keyOrCode];
        const previousKey = keysByCode.current.get(event.code);

        if (previousKey !== undefined && previousKey !== key) {
          pressedKeys.current.delete(previousKey);
        }

        if (event.code) {
          keysByCode.current.set(event.code, key);
        }

        pressedKeys.current.add(key);

        if (isMatchingKey(keyCodes, pressedKeys.current, false)) {
          const target = (event.composedPath?.()?.[0] || event.target) as Element | null;
          const isInteractiveElement = target?.nodeName === 'BUTTON' || target?.nodeName === 'A';

          if (options.preventDefault !== false && (modifierPressed.current || !isInteractiveElement)) {
            event.preventDefault();
          }

          setKeyPressed(true);
        }
      };

      const upHandler = (event: KeyboardEvent) => {
        const keyOrCode = getKeyOrCode(event.code, keysToWatch);
        // e.g. 'Z' was pressed while Shift was held, but 'z' gets released after Shift
        const releasedKeys = [event[keyOrCode], keysByCode.current.get(event.code)];
        keysByCode.current.delete(event.code);

        if (isMatchingKey(keyCodes, pressedKeys.current, true)) {
          setKeyPressed(false);
          /*
           * we keep modifiers that are still held down (e.g. 'Control' in 'Control+z'),
           * so that pressing 'z' again triggers the combination again
           */
          pressedKeys.current.forEach((key) => {
            // we check the released key separately, e.g. 'ShiftLeft' is released while 'ShiftRight' is still pressed
            if (releasedKeys.includes(key) || !isModifierKey(key) || isReleasedModifierKey(key, event)) {
              pressedKeys.current.delete(key);
            }
          });
        } else {
          releasedKeys.forEach((key) => key !== undefined && pressedKeys.current.delete(key));
        }

        // fix for Mac: when cmd key is pressed, keyup is not triggered for any other key, see: https://stackoverflow.com/questions/27380018/when-cmd-key-is-kept-pressed-keyup-is-not-triggered-for-any-other-key
        if (event.key === 'Meta') {
          pressedKeys.current.clear();
          keysByCode.current.clear();
        }

        modifierPressed.current = false;
      };

      const resetHandler = () => {
        pressedKeys.current.clear();
        keysByCode.current.clear();
        setKeyPressed(false);
      };

      const pointerHandler = (event: PointerEvent | WheelEvent) => {
        if (pressedKeys.current.size > 0 && hasReliableModifierState(event)) {
          releaseStaleModifiers(event);
        }
      };

      target?.addEventListener('keydown', downHandler as EventListenerOrEventListenerObject);
      target?.addEventListener('keyup', upHandler as EventListenerOrEventListenerObject);
      window.addEventListener('blur', resetHandler);
      window.addEventListener('contextmenu', resetHandler);
      pointerEvents.forEach((eventName) => window.addEventListener(eventName, pointerHandler, pointerListenerOptions));

      return () => {
        target?.removeEventListener('keydown', downHandler as EventListenerOrEventListenerObject);
        target?.removeEventListener('keyup', upHandler as EventListenerOrEventListenerObject);
        window.removeEventListener('blur', resetHandler);
        window.removeEventListener('contextmenu', resetHandler);
        pointerEvents.forEach((eventName) =>
          window.removeEventListener(eventName, pointerHandler, pointerListenerOptions)
        );
      };
    }
  }, [keyCodeKey, setKeyPressed]);

  return keyPressed;
}

// utils

function getKeyCodes(keyCode: KeyCode | null): [Array<Keys>, Keys] {
  if (keyCode !== null) {
    const keyCodeArr = Array.isArray(keyCode) ? keyCode : [keyCode];
    const keys = keyCodeArr.filter((kc) => typeof kc === 'string').map(parseKeyCombination);
    const keysFlat = keys.reduce((res: Keys, item) => res.concat(...item), []);

    return [keys, keysFlat];
  }

  return [[], []];
}

function isMatchingKey(keyCodes: Array<Keys>, pressedKeys: PressedKeys, isUp: boolean): boolean {
  return (
    keyCodes
      /*
       * we only want to compare same sizes of keyCode definitions
       * and pressed keys. When the user specified 'Meta' as a key somewhere
       * this would also be truthy without this filter when user presses 'Meta' + 'r'
       */
      .filter((keys) => isUp || keys.length === pressedKeys.size)
      /*
       * since we want to support multiple possibilities only one of the
       * combinations need to be part of the pressed keys
       */
      .some((keys) => keys.every((k) => pressedKeys.has(k)))
  );
}

function getKeyOrCode(eventCode: string, keysToWatch: KeyCode): KeyOrCode {
  return keysToWatch.includes(eventCode) ? 'code' : 'key';
}
