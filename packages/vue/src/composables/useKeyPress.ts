import type { KeyFilter, KeyPredicate } from '@vueuse/core';
import type { ModifierKeyState } from '@xyflow/system';
import type { MaybeRefOrGetter } from 'vue';
import { onKeyStroke, useEventListener } from '@vueuse/core';
import {
  hasReliableModifierState,
  isInputDOMNode,
  isModifierKey,
  isReleasedKeyCode,
  isReleasedModifierKey,
  parseKeyCombination,
  pressKey,
  releaseKey,
  releaseStaleModifierKeys,
} from '@xyflow/system';
import { computed, nextTick, shallowRef, toValue, watch } from 'vue';

type PressedKeys = Set<string>;
type KeyOrCode = 'key' | 'code';

export interface UseKeyPressOptions {
  /**
   * The DOM element the key listeners are attached to.
   *
   * @default document
   */
  target?: MaybeRefOrGetter<EventTarget | null | undefined>;
  /**
   * A key press is normally ignored while a text input, textarea, or contentEditable element is focused. When
   * `true`, key combinations that include a modifier (Ctrl/Meta/Shift/Alt) are still detected inside those
   * elements — so a shortcut like `Meta+a` keeps working while the user is typing.
   *
   * @default true
   */
  actInsideInputWithModifier?: MaybeRefOrGetter<boolean>;
  /**
   * Whether to call `preventDefault()` on a matched key event (skipped for a button/link pressed without a
   * modifier). Set to `false` to leave the event's default behaviour untouched and handle it yourself.
   *
   * @default true
   */
  preventDefault?: MaybeRefOrGetter<boolean>;
}

const defaultDoc = typeof document !== 'undefined' ? document : null;

// we want to be able to do a multi selection event if we are in an input field
function wasModifierPressed(event: KeyboardEvent) {
  return event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
}

/*
 * checks if the key matches the combination, `pressedKeys` must already contain the key on keydown and still contain
 * it on keyup. On keyup only the combinations that contain one of the released keys match.
 */
function isKeyMatch(pressedKey: string, keyCombination: string[], pressedKeys: Set<string>, releasedKeys: string[]) {
  if (keyCombination.length === 1) {
    return pressedKey === keyCombination[0];
  }

  // order-independent, size-guarded on keydown so e.g. 'Meta' alone doesn't match 'meta+a'
  const isReleased = releasedKeys.length > 0;

  return (
    (isReleased ? keyCombination.some(key => releasedKeys.includes(key)) : keyCombination.length === pressedKeys.size)
    && keyCombination.every(key => pressedKeys.has(key))
  );
}

// checks if the pressed keys match one of the combinations, e.g. after a key was released
function isPressedKeyCombination(keyCombinations: string[][], pressedKeys: PressedKeys) {
  return keyCombinations.some(
    keyCombination =>
      (keyCombination.length === 1 || keyCombination.length === pressedKeys.size)
      && keyCombination.every(key => pressedKeys.has(key)),
  );
}

function parseKeyFilter(keyFilter: string | string[]) {
  // we only trim when something is left, so that ' ' (the space bar) still works
  return (Array.isArray(keyFilter) ? keyFilter : [keyFilter]).map(key =>
    parseKeyCombination(key).map(k => (k.trim() || k).toLowerCase()),
  );
}

function createKeyPredicate(
  keyFilter: string | string[],
  keyCombinations: string[][],
  pressedKeys: PressedKeys,
  keysByCode: Map<string, string>,
): KeyPredicate {
  return (event: KeyboardEvent) => {
    if (!event.code && !event.key) {
      return false;
    }

    const keyOrCode = useKeyOrCode(event.code, keyFilter);
    const pressedKey = event[keyOrCode].toLowerCase();
    const releasedKeys = event.type === 'keyup' ? releaseKey(keysByCode, event.code, pressedKey) : [];

    if (releasedKeys.length === 0) {
      pressKey(pressedKeys, keysByCode, event.code, pressedKey);
    }

    // if the keyFilter is an array of multiple keys, we need to check each possible key combination
    const isMatch = keyCombinations.some(keyCombination => isKeyMatch(pressedKey, keyCombination, pressedKeys, releasedKeys));

    // we need to remove the key *after* checking for a match otherwise a combination like 'shift+a' would never get unmatched/reset
    releasedKeys.forEach(key => pressedKeys.delete(key));

    /*
     * macOS doesn't send keyup events for other keys while ⌘ (Meta) is pressed, so when Meta is released we only
     * keep the modifiers that are still pressed and let the keyup handler check the remaining keys again
     */
    if (event.type === 'keyup' && event.key === 'Meta') {
      pressedKeys.forEach((key) => {
        if (!isModifierKey(key) || isReleasedModifierKey(key, event)) {
          pressedKeys.delete(key);
        }
      });

      return true;
    }

    return isMatch;
  };
}

function useKeyOrCode(code: string, keysToWatch: string | string[]): KeyOrCode {
  return keysToWatch.includes(code) ? 'code' : 'key';
}

/**
 * Composable that returns a boolean value if a key is pressed
 *
 * @public
 * @param keyFilter - Can be a boolean, a string, an array of strings or a function that returns a boolean. If it's a boolean, it will act as if the key is always pressed. If it's a string, it will return true if a key matching that string is pressed. If it's an array of strings, it will return true if any of the strings match a key being pressed, or a combination (e.g. ['ctrl+a', 'ctrl+b'])
 * @param options - Options object
 */
export function useKeyPress(keyFilter: MaybeRefOrGetter<KeyFilter | boolean | null>, options?: UseKeyPressOptions) {
  const target = computed(() => toValue(options?.target) ?? defaultDoc);

  const isPressed = shallowRef(toValue(keyFilter) === true);

  let modifierPressed = false;

  const pressedKeys = new Set<string>();

  const keysByCode = new Map<string, string>();

  // the parsed key combinations of a string or array key filter
  let keyCombinations: string[][] | null = null;

  let currentFilter = createKeyFilterFn(toValue(keyFilter));

  watch(
    () => toValue(keyFilter),
    (nextKeyFilter, previousKeyFilter) => {
      // if the previous keyFilter was a boolean but is now something else, we need to reset the isPressed value
      if (typeof previousKeyFilter === 'boolean' && typeof nextKeyFilter !== 'boolean') {
        reset();
      }

      currentFilter = createKeyFilterFn(nextKeyFilter);
    },
    {
      immediate: true,
    },
  );

  useEventListener(['blur', 'contextmenu'], reset);

  /*
   * Sometimes the keyup event of a modifier never arrives (e.g. Chromium on macOS swallows it when the
   * screenshot tool opens), so the modifier would stay pressed. Every keyboard, pointer and wheel event
   * tells us which modifiers are actually pressed, so we use them to release the stale ones.
   */
  function releaseStaleModifiers(event: ModifierKeyState) {
    const released = releaseStaleModifierKeys(pressedKeys, event);
    const filter = toValue(keyFilter);
    const isKeyCodeFilter = typeof filter === 'string' || Array.isArray(filter);
    const isReleased = released || (isKeyCodeFilter && isReleasedKeyCode(filter, event));

    // a combination that contained a released modifier is not pressed anymore, if a keydown matches it again it gets pressed right after
    if (isPressed.value && isReleased && !(keyCombinations && isPressedKeyCombination(keyCombinations, pressedKeys))) {
      modifierPressed = false;
      isPressed.value = false;
    }
  }

  let isPressedAgain = false;

  // capture phase so that we run before the key gets matched
  useEventListener(
    target,
    'keydown',
    (event: KeyboardEvent) => {
      /*
       * the keyup of this key got lost, e.g. macOS doesn't send it while Meta is pressed. Auto-repeated
       * keydown events have event.repeat set, so they don't count as a new press
       */
      isPressedAgain = !event.repeat && keysByCode.has(event.code);
      releaseStaleModifiers(event);
    },
    { capture: true },
  );

  // capture phase so that we still get the event when a handler (e.g. the pane) stops its propagation
  useEventListener(
    ['pointerdown', 'wheel'],
    (event: PointerEvent | WheelEvent) => {
      if (hasReliableModifierState(event)) {
        releaseStaleModifiers(event);
      }
    },
    { capture: true, passive: true },
  );

  onKeyStroke(
    (...args) => currentFilter(...args),
    (e) => {
      const actInsideInputWithModifier = toValue(options?.actInsideInputWithModifier) ?? true;
      const preventDefault = toValue(options?.preventDefault) ?? true;

      modifierPressed = wasModifierPressed(e);

      const preventAction = (!modifierPressed || (modifierPressed && !actInsideInputWithModifier)) && isInputDOMNode(e);

      if (preventAction) {
        return;
      }

      const target = (e.composedPath?.()?.[0] || e.target) as Element | null;
      const isInteractiveElement = target?.nodeName === 'BUTTON' || target?.nodeName === 'A';

      if (preventDefault && (modifierPressed || !isInteractiveElement)) {
        e.preventDefault();
      }

      if (isPressedAgain && isPressed.value) {
        // we release the key first, so that a combination like 'Meta+z' triggers again
        isPressed.value = false;
        nextTick(() => {
          isPressed.value = true;
        });
      }
      else {
        isPressed.value = true;
      }
    },
    { eventName: 'keydown', target },
  );

  onKeyStroke(
    (...args) => currentFilter(...args),
    (e) => {
      const actInsideInputWithModifier = toValue(options?.actInsideInputWithModifier) ?? true;

      if (isPressed.value) {
        const preventAction = (!modifierPressed || (modifierPressed && !actInsideInputWithModifier)) && isInputDOMNode(e);

        if (preventAction) {
          return;
        }

        modifierPressed = false;
        // the keys that are still pressed can match another key combination, e.g. 'shift' in ['shift', 'space']
        isPressed.value = !!keyCombinations && isPressedKeyCombination(keyCombinations, pressedKeys);
      }
    },
    { eventName: 'keyup', target },
  );

  function reset() {
    modifierPressed = false;

    pressedKeys.clear();
    keysByCode.clear();

    isPressed.value = toValue(keyFilter) === true;
  }

  function createKeyFilterFn(keyFilter: KeyFilter | boolean | null) {
    keyCombinations = null;

    // if the keyFilter is null, we just set the isPressed value to false
    if (keyFilter === null) {
      reset();
      return () => false;
    }

    // if the keyFilter is a boolean, we just set the isPressed value to that boolean
    if (typeof keyFilter === 'boolean') {
      reset();
      isPressed.value = keyFilter;

      return () => false;
    }

    if (Array.isArray(keyFilter) || typeof keyFilter === 'string') {
      keyCombinations = parseKeyFilter(keyFilter);

      return createKeyPredicate(keyFilter, keyCombinations, pressedKeys, keysByCode);
    }

    return keyFilter;
  }

  return isPressed;
}
