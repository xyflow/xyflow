<script lang="ts" setup>
import { useKeyPress } from '@xyflow/vue';

const metaPressed = useKeyPress(['Meta']);
// hold Shift and press "z" repeatedly: the counter should go up on every press
const comboPressed = useKeyPress(['Shift+Z', 'Control+z']);
const comboCount = ref(0);

watch(metaPressed, (pressed) => {
  console.log({ metaPressed: pressed });
});

watch(comboPressed, (pressed) => {
  if (pressed) {
    comboCount.value++;
  }
});
</script>

<template>
  <div style="padding: 20px">
    <div>Meta pressed: {{ metaPressed }}</div>
    <div>Shift+Z / Control+z pressed: {{ comboPressed }} (count: {{ comboCount }})</div>
  </div>
</template>
