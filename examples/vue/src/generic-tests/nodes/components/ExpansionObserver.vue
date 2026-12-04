<script setup lang="ts">
import type { NodeProps } from '@xyflow/vue';
import { useVueFlow } from '@xyflow/vue';
import { onUnmounted, ref } from 'vue';

defineProps<NodeProps>();

const count = ref(0);
const error = ref('');
const { off } = useVueFlow().onNodesChange((changes) => {
  const positions = changes.getByType('position').filter(change => change.id === 'child');
  if (positions.some(change => change.dragging !== undefined)) {
    count.value++;
    if (positions.length !== 1 || !positions[0].positionAbsolute) {
      error.value = 'Duplicate drag positions or missing absolute position';
    }
  }
});
onUnmounted(off);
</script>

<template>
  <span id="expansion-events" :title="String(count)" :aria-label="error">Drag</span>
</template>
