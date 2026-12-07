<script setup lang="ts">
import type { NodeProps, Viewport } from '@xyflow/vue';
import { useNodesInitialized, useVueFlow } from '@xyflow/vue';
import { computed, ref, watch } from 'vue';

// declare the node props so they don't fall through to the DOM (a stray `draggable` attr would trigger native drag)
defineProps<NodeProps>();

// Renders the results of the hooks, so that the Playwright tests can read them
const { getNodes, getEdges, viewport, addNodes, deleteElements, onMoveStart, onMove, onMoveEnd } = useVueFlow();
const nodesInitialized = useNodesInitialized();

const round = (value: number) => Math.round(value * 100) / 100;
const formatViewport = ({ x, y, zoom }: Viewport) => [x, y, zoom].map(round).join(',');

const initializedHistory = ref<boolean[]>([]);
watch(
  () => nodesInitialized.value,
  (initialized) => {
    if (initializedHistory.value.at(-1) !== initialized) {
      initializedHistory.value = [...initializedHistory.value, initialized];
    }
  },
  { immediate: true },
);

const viewportEvents = ref<string[]>([]);
const viewportChanges = ref(0);
onMoveStart(({ viewport }) => {
  viewportEvents.value = [...viewportEvents.value, `start:${formatViewport(viewport)}`];
});
onMove(() => {
  viewportChanges.value++;
});
onMoveEnd(({ viewport }) => {
  viewportEvents.value = [...viewportEvents.value, `end:${formatViewport(viewport)}`];
});

const userNodes = computed(() =>
  getNodes.value
    .filter(node => node.id !== 'probe')
    .map(
      node =>
        `${node.id}@${round(node.position.x)},${round(node.position.y)}:${node.measured?.width ? 'measured' : 'unmeasured'}`,
    )
    .join(';'),
);
const edgeIds = computed(() => getEdges.value.map(edge => edge.id).join(','));
const viewportText = computed(() => formatViewport(viewport.value));

function addNode() {
  addNodes({ id: 'c', data: { label: 'c' }, position: { x: 500, y: 200 } });
}

function deleteEdge() {
  deleteElements({ edges: [{ id: 'ab' }] });
}
</script>

<template>
  <div class="nodrag nopan">
    <output class="nodrag" v-bind="{ 'data-testid': 'hook-nodes' }">{{ userNodes }}</output>
    <output class="nodrag" v-bind="{ 'data-testid': 'hook-edges' }">{{ edgeIds }}</output>
    <output class="nodrag" v-bind="{ 'data-testid': 'hook-nodes-initialized' }">{{ initializedHistory.join(',') }}</output>
    <output class="nodrag" v-bind="{ 'data-testid': 'hook-viewport' }">{{ viewportText }}</output>
    <output class="nodrag" v-bind="{ 'data-testid': 'hook-viewport-events' }">{{ viewportEvents.join(';') }}</output>
    <output class="nodrag" v-bind="{ 'data-testid': 'hook-viewport-changes' }">{{ viewportChanges }}</output>
    <button @click="addNode">
      Add node
    </button>
    <button @click="deleteEdge">
      Delete edge
    </button>
  </div>
</template>
