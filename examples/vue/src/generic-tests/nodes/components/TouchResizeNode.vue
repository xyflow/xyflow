<script setup lang="ts">
import type { NodeProps } from '@xyflow/vue';
import { NodeResizer } from '@xyflow/vue';
import { shallowRef } from 'vue';

const { width = 0 } = defineProps<NodeProps>();

const finishedWidth = shallowRef<number>();
</script>

<template>
  <!-- `max-height` changes with every resize step -->
  <NodeResizer :max-height="width * 2" @resize-end="finishedWidth = width" />
  <output data-testid="finished-width">{{ finishedWidth }}</output>
</template>
