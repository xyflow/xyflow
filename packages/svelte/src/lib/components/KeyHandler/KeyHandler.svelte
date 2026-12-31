<script lang="ts" generics="NodeType extends Node = Node, EdgeType extends Edge = Edge">
  import {
    shortcut,
    type ShortcutEventDetail,
    type ShortcutModifierDefinition
  } from '@svelte-put/shortcut';
  import {
    hasReliableModifierState,
    isInputDOMNode,
    isMacOs,
    isReleasedKeyCode,
    type ModifierKeyState
  } from '@xyflow/system';

  import type { KeyHandlerProps } from './types.js';
  import type { Node, Edge, KeyDefinition, KeyDefinitionObject } from '#lib/types/index.js';
  import { useSvelteFlow } from '#lib/hooks/useSvelteFlow.svelte.js';

  let {
    store = $bindable(),
    selectionKey = 'Shift',
    multiSelectionKey = isMacOs() ? 'Meta' : 'Control',
    deleteKey = 'Backspace',
    panActivationKey = ' ',
    zoomActivationKey = isMacOs() ? 'Meta' : 'Control'
  }: KeyHandlerProps<NodeType, EdgeType> = $props();

  let { deleteElements } = useSvelteFlow<NodeType, EdgeType>();

  function isKeyObject(key?: KeyDefinition | null): key is KeyDefinitionObject {
    return key !== null && typeof key === 'object';
  }

  function getModifier(key?: KeyDefinition | null): ShortcutModifierDefinition {
    return isKeyObject(key) ? key.modifier || [] : [];
  }

  function getKeyString(key?: KeyDefinition | null): string {
    if (key === null || key === undefined) {
      // this is a workaround to check if a key is set
      // if not we won't call the callback
      return '';
    }

    return isKeyObject(key) ? key.key : key;
  }

  const modifierKeys: Record<string, string> = {
    ctrl: 'Control',
    meta: 'Meta',
    shift: 'Shift',
    alt: 'Alt'
  };

  /*
   * turns a key definition into key combinations like 'Meta+a', so that its modifiers are checked as well.
   * The modifier list is an "or" of "and" groups, e.g. ['ctrl', ['meta', 'shift']] becomes ['Control+a', 'Meta+Shift+a']
   */
  function getKeyCombinations(key: KeyDefinition): string[] {
    const modifier = isKeyObject(key) && key.modifier !== 'none' ? key.modifier : null;
    const groups = !modifier ? [] : Array.isArray(modifier) ? modifier : [modifier];

    if (groups.length === 0) {
      return [getKeyString(key)];
    }

    return groups.map((group) => {
      const modifiers = (Array.isArray(group) ? group : [group])
        .map((modifier) => modifierKeys[modifier])
        .filter(Boolean);

      return [...modifiers, getKeyString(key)].join('+');
    });
  }

  function getShortcutTrigger(
    key: KeyDefinition | KeyDefinition[] | null | undefined,
    callback: (detail: ShortcutEventDetail) => void
  ) {
    const keys = Array.isArray(key) ? key : [key];
    return keys.map((_key) => {
      const keyString = getKeyString(_key);
      return {
        key: keyString,
        modifier: getModifier(_key),
        enabled: keyString !== null,
        callback
      };
    });
  }

  function resetKeysAndSelection() {
    store.selectionRect = null;
    store.selectionKeyPressed = false;
    store.multiselectionKeyPressed = false;
    store.deleteKeyPressed = false;
    store.panActivationKeyPressed = false;
    store.zoomActivationKeyPressed = false;
  }

  function isReleasedKey(
    key: KeyDefinition | KeyDefinition[] | null | undefined,
    event: ModifierKeyState
  ) {
    const keys = key === null || key === undefined ? [] : Array.isArray(key) ? key : [key];

    return isReleasedKeyCode(keys.flatMap(getKeyCombinations), event);
  }

  /*
   * Sometimes the keyup event of a modifier never arrives (e.g. Chromium on macOS swallows it when the
   * screenshot tool opens), so the modifier would stay pressed. Keyboard, pointer and wheel events tell us
   * which modifiers are actually pressed, so we use them to release the stale ones.
   */
  function releaseStaleModifiers(event: MouseEvent | KeyboardEvent) {
    if (!hasReliableModifierState(event)) {
      return;
    }

    if (store.selectionKeyPressed && isReleasedKey(selectionKey, event)) {
      store.selectionKeyPressed = false;
    }
    if (store.multiselectionKeyPressed && isReleasedKey(multiSelectionKey, event)) {
      store.multiselectionKeyPressed = false;
    }
    if (store.panActivationKeyPressed && isReleasedKey(panActivationKey, event)) {
      store.panActivationKeyPressed = false;
    }
    if (store.zoomActivationKeyPressed && isReleasedKey(zoomActivationKey, event)) {
      store.zoomActivationKeyPressed = false;
    }
  }

  function handleDelete() {
    const selectedNodes = store.nodes.filter((node) => node.selected);
    const selectedEdges = store.edges.filter((edge) => edge.selected);

    deleteElements({
      nodes: selectedNodes,
      edges: selectedEdges
    });
  }
</script>

<svelte:window
  on:blur={resetKeysAndSelection}
  on:contextmenu={resetKeysAndSelection}
  on:keydown|capture={releaseStaleModifiers}
  on:pointerdown|capture|passive={releaseStaleModifiers}
  on:wheel|capture|passive={releaseStaleModifiers}
  use:shortcut={{
    trigger: getShortcutTrigger(selectionKey, () => (store.selectionKeyPressed = true)),
    type: 'keydown'
  }}
  use:shortcut={{
    trigger: getShortcutTrigger(selectionKey, () => (store.selectionKeyPressed = false)),
    type: 'keyup'
  }}
  use:shortcut={{
    trigger: getShortcutTrigger(multiSelectionKey, () => {
      store.multiselectionKeyPressed = true;
    }),
    type: 'keydown'
  }}
  use:shortcut={{
    trigger: getShortcutTrigger(multiSelectionKey, () => (store.multiselectionKeyPressed = false)),
    type: 'keyup'
  }}
  use:shortcut={{
    trigger: getShortcutTrigger(deleteKey, (detail) => {
      const isModifierKey =
        detail.originalEvent.ctrlKey ||
        detail.originalEvent.metaKey ||
        detail.originalEvent.shiftKey;
      // a key defined with a modifier only triggers when exactly that modifier is pressed
      const hasModifier = [detail.trigger.modifier || []].flat(2).length > 0;
      if ((hasModifier || !isModifierKey) && !isInputDOMNode(detail.originalEvent)) {
        store.deleteKeyPressed = true;
        handleDelete();
      }
    }),
    type: 'keydown'
  }}
  use:shortcut={{
    trigger: getShortcutTrigger(deleteKey, () => (store.deleteKeyPressed = false)),
    type: 'keyup'
  }}
  use:shortcut={{
    trigger: getShortcutTrigger(panActivationKey, () => (store.panActivationKeyPressed = true)),
    type: 'keydown'
  }}
  use:shortcut={{
    trigger: getShortcutTrigger(panActivationKey, () => (store.panActivationKeyPressed = false)),
    type: 'keyup'
  }}
  use:shortcut={{
    trigger: getShortcutTrigger(zoomActivationKey, () => (store.zoomActivationKeyPressed = true)),
    type: 'keydown'
  }}
  use:shortcut={{
    trigger: getShortcutTrigger(zoomActivationKey, () => (store.zoomActivationKeyPressed = false)),
    type: 'keyup'
  }}
/>
