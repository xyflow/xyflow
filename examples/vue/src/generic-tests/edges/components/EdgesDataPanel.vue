<script setup lang="ts">
import { useEdgesData, useVueFlow } from '@xyflow/vue';
import { ref, watch } from 'vue';

const { setEdges, updateEdgeData } = useVueFlow();

const edge = useEdgesData('a-b');
const edges = useEdgesData(['a-b', 'b-c', 'missing']);
const missingEdge = useEdgesData('missing');

// only used by the e2e test to check that selection changes don't trigger the composables
const renders = ref(0);
watch([edge, edges, missingEdge], () => renders.value++);

function toggleSelection() {
  setEdges(edges => edges.map(edge => (edge.id === 'a-b' ? { ...edge, selected: !edge.selected } : edge)));
}

function increment() {
  updateEdgeData('a-b', edge => ({ value: Number(edge.data?.value ?? 0) + 1 }));
}
</script>

<template>
  <div class="edges-data-panel">
    <output data-testid="data-renders" hidden>{{ renders }}</output>
    <div>
      useEdgesData('a-b'): <output data-testid="edge-data">{{ String(edge?.data?.value ?? 'missing') }}</output>
    </div>
    <div>
      useEdgesData(['a-b', 'b-c', 'missing']):
      <output data-testid="edges-data">{{ edges.map(({ id, data }) => `${id}:${String(data?.value ?? '')}`).join(',') }}</output>
    </div>
    <div>
      useEdgesData('missing'): <output data-testid="missing-edge-data">{{ JSON.stringify(missingEdge) }}</output>
    </div>
    <div class="buttons">
      <button @click="toggleSelection">
        Select observed edge
      </button>
      <button @click="increment">
        Increment observed data
      </button>
    </div>
  </div>
</template>

<style scoped>
.edges-data-panel {
  display: grid;
  gap: 4px;
  padding: 8px;
  background: white;
  border: 1px solid #ddd;
}

.buttons {
  display: flex;
  gap: 4px;
}
</style>
