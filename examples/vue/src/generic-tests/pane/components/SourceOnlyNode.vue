<script setup lang="ts">
import type { NodeProps } from '@xyflow/vue';
import { Handle, Position } from '@xyflow/vue';

// declare the node props so they don't fall through to the DOM (a stray `draggable` attr would trigger native drag)
defineProps<NodeProps>();
</script>

<template>
  <!-- a source handle that can start connections but never be a connection's end -->
  <div :style="{ padding: '10px', border: '1px solid #1a192b', background: 'white' }">
    Source only
    <Handle type="source" :position="Position.Bottom" :is-connectable-end="false" />
  </div>
</template>
