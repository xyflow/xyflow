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
  </div>
</template>
