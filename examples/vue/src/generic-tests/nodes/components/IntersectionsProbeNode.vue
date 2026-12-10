<script setup lang="ts">
import type { NodeProps } from '@xyflow/vue';
import { useVueFlow } from '@xyflow/vue';
import { ref } from 'vue';

// declare the node props so they don't fall through to the DOM (a stray `draggable` attr would trigger native drag)
defineProps<NodeProps>();

const { getIntersectingNodes, isNodeIntersecting, getInternalNode } = useVueFlow();

const intersecting = ref('');
const hiddenIntersects = ref('');

function check() {
  intersecting.value = getIntersectingNodes({ id: 'target' })
    .map(node => node.id)
    .join(',');

  const target = getInternalNode('target')!;
  const targetRect = {
    ...target.internals.positionAbsolute,
    width: target.measured.width ?? 0,
    height: target.measured.height ?? 0,
  };
  hiddenIntersects.value = String(isNodeIntersecting({ id: 'hidden' }, targetRect));
}
</script>

<template>
  <div class="nodrag nopan" style="padding: 8px; background: white">
    <button @click="check">
      Check intersections
    </button>
    <output v-bind="{ 'data-testid': 'intersecting-nodes' }">{{ intersecting }}</output>
    <output v-bind="{ 'data-testid': 'hidden-intersects' }">{{ hiddenIntersects }}</output>
  </div>
</template>
