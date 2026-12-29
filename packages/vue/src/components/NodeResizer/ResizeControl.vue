<script lang="ts" setup>
import type { DimensionChange, PositionChange, XYResizerInstance } from '@xyflow/system';
import type { NodeChange } from '../../types';
import type { NodeResizerEmits, ResizeControlProps } from './types';
import { evaluateAbsolutePosition, handleExpandParent, NodeChangeset, XYResizer } from '@xyflow/system';
import { computed, shallowRef, toRef, watchEffect } from 'vue';
import { storeToRefs, useVueFlow, useVueFlowStore } from '../../composables';
import { useNodeId } from '../../composables/useNodeId';
import { ResizeControlVariant } from './types';
import { DefaultPositions, StylingProperty } from './utils';

const props = withDefaults(defineProps<ResizeControlProps>(), {
  variant: 'handle' as ResizeControlVariant,
  minWidth: 10,
  minHeight: 10,
  maxWidth: Number.MAX_VALUE,
  maxHeight: Number.MAX_VALUE,
  keepAspectRatio: false,
  autoScale: true,
});

const emits = defineEmits<NodeResizerEmits>();

const { emits: triggerEmits, viewport } = useVueFlow();

const { nodeLookup, parentLookup } = useVueFlowStore();

const { transform, nodeOrigin, snapGrid, snapToGrid, vueFlowRef, noDragClassName } = storeToRefs(useVueFlowStore());

const resizeControlRef = shallowRef<HTMLDivElement>();

const resizer = shallowRef<XYResizerInstance>();

// fall back to the node context id so a bare `<NodeResizeControl>` inside a custom node resolves its node
// without an explicit `node-id` prop
const contextNodeId = useNodeId();

const nodeId = computed(() => (typeof props.nodeId === 'string' ? props.nodeId : contextNodeId || undefined));

const controlPosition = computed(() => props.position ?? DefaultPositions[props.variant]);

const positionClassNames = computed(() => controlPosition.value.split('-'));

const controlStyle = toRef(() => (props.color ? { [StylingProperty[props.variant]]: props.color } : {}));

watchEffect((onCleanup) => {
  if (!resizeControlRef.value || !nodeId.value) {
    return;
  }

  const instance = XYResizer({
    domNode: resizeControlRef.value,
    nodeId: nodeId.value,
    getStoreItems: () => ({
      nodeLookup,
      transform: transform.value,
      snapGrid: snapGrid.value,
      snapToGrid: snapToGrid.value,
      nodeOrigin: nodeOrigin.value,
      paneDomNode: vueFlowRef.value,
    }),
    onChange: (changes, childChanges) => {
      const nodeChanges: NodeChange[] = [];
      const node = nodeLookup.get(nodeId.value!);

      // resolved x/y for the resized node; clamped below when the node expands its parent
      let nextX = changes.x;
      let nextY = changes.y;

      if (node?.expandParent && node.parentId) {
        const origin = node.origin ?? nodeOrigin.value;
        const width = changes.width ?? node.measured.width ?? 0;
        const height = changes.height ?? node.measured.height ?? 0;

        // grow the parent to fit the resized child
        const child = {
          id: node.id,
          parentId: node.parentId,
          rect: {
            width,
            height,
            ...evaluateAbsolutePosition(
              { x: changes.x ?? node.position.x, y: changes.y ?? node.position.y },
              { width, height },
              node.parentId,
              nodeLookup,
              origin,
            ),
          },
        };

        nodeChanges.push(...(handleExpandParent([child], nodeLookup, parentLookup, nodeOrigin.value) as NodeChange[]));

        // once the parent was expanded, the child clamps to the parent's edge (0,0 for origin [0,0],
        // width/height for [1,1]).
        nextX = typeof changes.x !== 'undefined' ? Math.max(origin[0] * width, changes.x) : undefined;
        nextY = typeof changes.y !== 'undefined' ? Math.max(origin[1] * height, changes.y) : undefined;
      }

      if (typeof nextX !== 'undefined' || typeof nextY !== 'undefined') {
        const position = {
          x: nextX ?? node?.position.x ?? 0,
          y: nextY ?? node?.position.y ?? 0,
        };
        nodeChanges.push({
          id: nodeId.value!,
          type: 'position',
          position,
          positionAbsolute: position,
        } as PositionChange);
      }

      if (typeof changes.width !== 'undefined' || typeof changes.height !== 'undefined') {
        nodeChanges.push({
          id: nodeId.value!,
          type: 'dimensions',
          setAttributes: !props.resizeDirection ? true : props.resizeDirection === 'horizontal' ? 'width' : 'height',
          resizing: true,
          dimensions: {
            width: changes.width ?? 0,
            height: changes.height ?? 0,
          },
        } as DimensionChange);
      }

      for (const child of childChanges) {
        nodeChanges.push({
          id: child.id,
          type: 'position',
          position: child.position,
          positionAbsolute: child.position,
        } as PositionChange);
      }

      if (nodeChanges.length) {
        const nodeChangeset = new NodeChangeset();
        nodeChangeset.add(nodeChanges);
        triggerEmits.nodesChange(nodeChangeset);
      }
    },
    onEnd: ({ width, height }) => {
      const nodeChangeset = new NodeChangeset();
      nodeChangeset.add([
        {
          id: nodeId.value!,
          type: 'dimensions',
          resizing: false,
          dimensions: { width, height },
        } as DimensionChange,
      ]);

      triggerEmits.nodesChange(nodeChangeset);
    },
  });

  resizer.value = instance;

  onCleanup(() => {
    instance.destroy();
    resizer.value = undefined;
  });
});

// a separate effect, so a changed prop updates the resizer instead of replacing it during a touch gesture
watchEffect(() => {
  resizer.value?.update({
    controlPosition: controlPosition.value,
    boundaries: {
      minWidth: props.minWidth,
      minHeight: props.minHeight,
      maxWidth: props.maxWidth,
      maxHeight: props.maxHeight,
    },
    keepAspectRatio: Boolean(props.keepAspectRatio ?? false),
    resizeDirection: props.resizeDirection,
    onResizeStart: (event, params) => emits('resizeStart', { event, params }),
    onResize: (event, params) => emits('resize', { event, params }),
    onResizeEnd: (event, params) => emits('resizeEnd', { event, params }),
    shouldResize: props.shouldResize,
  });
});
</script>

<script lang="ts">
export default {
  name: 'ResizeControl',
  compatConfig: { MODE: 3 },
};
</script>

<template>
  <div
    ref="resizeControlRef"
    class="vue-flow__resize-control"
    :class="[...positionClassNames, variant, noDragClassName]"
    :style="{
      ...controlStyle,
      // keep handle controls from shrinking below their base size when zooming out; `autoScale` opts out
      scale: variant === ResizeControlVariant.Handle && autoScale ? `${Math.max(1 / viewport.zoom, 1)}` : undefined,
    }"
  >
    <slot />
  </div>
</template>
