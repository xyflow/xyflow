<script setup lang="ts">
import type { NodeProps } from '@xyflow/vue';
import { NodeResizer } from '@xyflow/vue';

// declare the node props so they don't fall through to the DOM
defineProps<NodeProps>();
</script>

<template>
  <NodeResizer is-visible :min-width="20" :min-height="20" />
  <div style="width: 100%; height: 100%; background: #eee" />
</template>
