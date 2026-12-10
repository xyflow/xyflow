<script setup lang="ts">
import { useNodeConnections, useNodesData, useVueFlow } from '@xyflow/vue';
import { ref, watch } from 'vue';

const { setNodes, updateNodeData } = useVueFlow();

const node = useNodesData('a');
const nodes = useNodesData(['a', 'b']);
// node `a` has no incoming connection, so there is no source id to look up
const connections = useNodeConnections({ id: 'a', handleType: 'target' });
const sourceNode = useNodesData(() => connections.value[0]?.source as string);

// only used by the e2e test to check that position and selection changes don't trigger the composables
const renders = ref(0);
watch([node, nodes, sourceNode], () => renders.value++);

function move() {
  setNodes(nodes =>
    nodes.map(node => (node.id === 'a' ? { ...node, position: { x: node.position.x + 10, y: node.position.y } } : node)),
  );
}

function toggleSelection() {
  setNodes(nodes => nodes.map(node => (node.id === 'a' ? { ...node, selected: !node.selected } : node)));
}

function update() {
  updateNodeData('a', { value: 'updated' });
}
</script>

<template>
  <div class="nodes-data-panel">
    <output data-testid="data-renders" hidden>{{ renders }}</output>
    <div>
      useNodesData('a'): <output data-testid="node-data">{{ String(node?.data.value ?? 'missing') }}</output>
    </div>
    <div>
      useNodesData(['a', 'b']):
      <output data-testid="nodes-data">{{ nodes.map(({ id, data }) => `${id}:${String(data.value ?? '')}`).join(',') }}</output>
    </div>
    <div>
      useNodesData(undefined): <output data-testid="source-node-data">{{ JSON.stringify(sourceNode) }}</output>
    </div>
    <div class="buttons">
      <button @click="move">
        Move observed node
      </button>
      <button @click="toggleSelection">
        Select observed node
      </button>
      <button @click="update">
        Update observed data
      </button>
    </div>
  </div>
</template>

<style scoped>
.nodes-data-panel {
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
