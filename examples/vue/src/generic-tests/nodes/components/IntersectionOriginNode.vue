<script setup lang="ts">
import type { NodeProps } from '@xyflow/vue';
import { useVueFlow } from '@xyflow/vue';
import { ref } from 'vue';

// declare the node props so they don't fall through to the DOM (a stray `draggable` attr would trigger native drag)
defineProps<NodeProps>();

const { getNode, getInternalNode, getIntersectingNodes, isNodeIntersecting } = useVueFlow();

const result = ref('');

function checkIntersections() {
  const root = getNode('root')!;
  const area = { x: 55, y: 55, width: 5, height: 5 };

  result.value = JSON.stringify({
    rootObject: isNodeIntersecting(root, area),
    rootId: isNodeIntersecting({ id: root.id }, area),
    explicitTargets: getIntersectingNodes(area, true, [getInternalNode('root')!]).map(node => node.id),
    implicitTargets: getIntersectingNodes(area).map(node => node.id),
    ownOrigin: isNodeIntersecting(getNode('own-origin')!, { x: 295, y: 295, width: 2, height: 2 }),
    child: isNodeIntersecting(getNode('child')!, { x: 426, y: 426, width: 5, height: 5 }),
  });
}
</script>

<template>
  <div>
    <button class="nodrag" v-bind="{ 'data-testid': 'check-intersections' }" @click="checkIntersections">
      Check intersections
    </button>
    <output class="nodrag" v-bind="{ 'data-testid': 'intersection-result' }">{{ result }}</output>
  </div>
</template>
