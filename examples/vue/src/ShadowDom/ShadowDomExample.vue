<script lang="ts" setup>
import type { Node, NodeMouseEvent } from '@xyflow/vue';
import { VueFlow } from '@xyflow/vue';
import flowStyles from '@xyflow/vue/style.css?inline';
import { onMounted, ref, shallowRef } from 'vue';

const nodes = shallowRef<Node[]>([{ id: 'a', position: { x: 40, y: 40 }, data: { label: 'Node A' } }]);

const host = ref<HTMLDivElement>();
const container = shallowRef<HTMLDivElement>();
const lastClick = ref('No clicks');

onMounted(() => {
  const root = host.value!.shadowRoot ?? host.value!.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = flowStyles;
  const target = document.createElement('div');
  target.style.height = '100%';
  root.replaceChildren(style, target);

  container.value = target;
});

function onNodeClick({ node }: NodeMouseEvent) {
  lastClick.value = `Node ${node.id}`;
}

function onPaneClick() {
  lastClick.value = 'Pane';
}
</script>

<template>
  <output data-testid="last-click">{{ lastClick }}</output>
  <div ref="host" style="height: 400px" />
  <Teleport v-if="container" :to="container">
    <!-- a high drag threshold lets the e2e test release the mouse outside the node without dragging it -->
    <VueFlow
      v-model:nodes="nodes"
      :node-drag-threshold="20"
      @node-click="onNodeClick"
      @pane-click="onPaneClick"
    />
  </Teleport>
</template>
