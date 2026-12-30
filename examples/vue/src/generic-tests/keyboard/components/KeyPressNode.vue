<script setup lang="ts">
import type { NodeProps } from '@xyflow/vue';
import { useKeyPress } from '@xyflow/vue';
import { ref, watch } from 'vue';

// declare the node props so they don't fall through to the DOM
defineProps<NodeProps>();

// Renders the results of useKeyPress, so that the Playwright tests can read them
const shiftPressed = useKeyPress('Shift');
const comboPressed = useKeyPress(['Shift+Z', 'Control+z']);
const comboCount = ref(0);
const threeKeysPressed = useKeyPress('Control+Shift+Z');
// a modifier and a key without modifier, so the modifier can't be released based on the key codes alone
const shiftOrSpacePressed = useKeyPress(['Shift', 'Space']);
// the space bar as a key instead of a code
const spacePressed = useKeyPress(' ');
// '+' separates the keys of a combination, but it is a key as well
const plusPressed = useKeyPress('+');
const plusComboPressed = useKeyPress(['Shift++', '++x']);

watch(comboPressed, (pressed) => {
  if (pressed) {
    comboCount.value++;
  }
});
</script>

<template>
  <div>
    <div data-testid="shift-pressed">{{ shiftPressed }}</div>
    <div data-testid="combo-pressed">{{ comboPressed }}</div>
    <div data-testid="combo-count">{{ comboCount }}</div>
    <div data-testid="three-keys-pressed">{{ threeKeysPressed }}</div>
    <div data-testid="shift-or-space-pressed">{{ shiftOrSpacePressed }}</div>
    <div data-testid="space-pressed">{{ spacePressed }}</div>
    <div data-testid="plus-pressed">{{ plusPressed }}</div>
    <div data-testid="plus-combo-pressed">{{ plusComboPressed }}</div>
  </div>
</template>
