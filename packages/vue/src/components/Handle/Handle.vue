<script lang="ts" setup>
import type { NodeConnection } from '@xyflow/system';
import type { HandleProps } from '../../types';
import { areConnectionMapsEqual, ConnectionMode, getConnectedEdges, getConnectionLookupKey, handleConnectionChange, isMouseEvent, nodeHasDimensions, Position } from '@xyflow/system';
import { computed, getCurrentInstance, onMounted, watch } from 'vue';
import { useHandle, useInternalNode, useVueFlow, useVueFlowStore } from '../../composables';
import { handleKey, useConnectionSignals } from '../../composables/useConnectionSignals';
import { useNodeId } from '../../composables/useNodeId';
import { isDef } from '../../utils';

const {
  position = Position.Top,
  isConnectable = undefined,
  isConnectableStart = true,
  isConnectableEnd = true,
  id: handleId = null,
  ...props
} = defineProps<HandleProps>();

const emit = defineEmits<{
  /** fired when an edge touching this handle is added, with the newly-connected connections */
  connect: [connections: NodeConnection[]];
  /** fired when an edge touching this handle is removed, with the removed connections */
  disconnect: [connections: NodeConnection[]];
}>();

const type = computed(() => props.type ?? 'source');

const isValidConnection = computed(() => props.isValidConnection ?? null);

const { id: flowId, updateNodeInternals } = useVueFlow();

const store = useVueFlowStore();

const nodeId = useNodeId() ?? '';
const connectionSignals = useConnectionSignals(store);
const selfKey = computed(() => handleKey(nodeId, handleId, type.value));
const internalNode = useInternalNode();
const connectedEdges = computed(() => (internalNode.value ? getConnectedEdges([internalNode.value], store.edges) : []));

const instance = getCurrentInstance();
let prevConnections: Map<string, NodeConnection> | null = null;
let pointerDownPos: { x: number; y: number } | null = null;

const { handlePointerDown, handleClick } = useHandle({
  nodeId,
  handleId,
  isValidConnection,
  type,
});

const isHandleConnectable = computed(() => {
  if (typeof isConnectable === 'string' && isConnectable === 'single') {
    return !connectedEdges.value.some((edge) => {
      const id = edge[`${type.value}Handle`];

      if (edge[type.value] !== nodeId) {
        return false;
      }

      return id ? id === handleId : true;
    });
  }

  if (typeof isConnectable === 'number') {
    return (
      connectedEdges.value.filter((edge) => {
        const id = edge[`${type.value}Handle`];

        if (edge[type.value] !== nodeId) {
          return false;
        }

        return id ? id === handleId : true;
      }).length < isConnectable
    );
  }

  if (typeof isConnectable === 'function') {
    return internalNode.value ? isConnectable(internalNode.value, connectedEdges.value) : false;
  }

  return isDef(isConnectable) ? isConnectable : store.nodesConnectable;
});

const connectionClasses = computed<Record<string, boolean>>((prev) => {
  const fromHandle = connectionSignals.from.value;
  const clickFromHandle = connectionSignals.clickFrom.value;
  const handleType = type.value;
  const connectable = isHandleConnectable.value;

  const connectionInProcess = fromHandle !== null;
  const clickConnectionInProcess = clickFromHandle !== null;
  const isPossibleEndHandle = store.connectionMode === ConnectionMode.Strict
    ? fromHandle?.type !== handleType
    : nodeId !== fromHandle?.nodeId || handleId !== fromHandle?.id;
  const connectingto = connectionSignals.toKey.value === selfKey.value;
  const isClickConnectSource
    = clickFromHandle?.nodeId === nodeId && clickFromHandle?.id === handleId && clickFromHandle?.type === handleType;

  const next = {
    connectable,
    connecting: isClickConnectSource,
    connectablestart: isConnectableStart,
    connectableend: isConnectableEnd,
    connectingfrom: fromHandle?.nodeId === nodeId && fromHandle?.id === handleId && fromHandle?.type === handleType,
    connectingto,
    valid: connectingto && connectionSignals.isValid.value,
    connectionindicator:
      connectable
      && (!connectionInProcess || isPossibleEndHandle)
      && ((connectionInProcess || clickConnectionInProcess) ? isConnectableEnd || isClickConnectSource : isConnectableStart),
  };

  // reuse the previous object when nothing changed so the class binding doesn't re-render (Vue gates on ref identity)
  // a connection drag recomputes every handle, but only the two endpoints' classes actually change
  if (
    prev
    && prev.connectable === next.connectable
    && prev.connecting === next.connecting
    && prev.connectablestart === next.connectablestart
    && prev.connectableend === next.connectableend
    && prev.connectingfrom === next.connectingfrom
    && prev.connectingto === next.connectingto
    && prev.valid === next.valid
    && prev.connectionindicator === next.connectionindicator
  ) {
    return prev;
  }

  return next;
});

watch(
  () => store.edges,
  () => {
    // no listeners, bail
    if (!instance?.vnode.props?.onConnect && !instance?.vnode.props?.onDisconnect) {
      return;
    }

    const connections = store.connectionLookup.get(getConnectionLookupKey(nodeId, type.value, handleId));

    if (prevConnections && !areConnectionMapsEqual(connections, prevConnections)) {
      const nextConnections = connections ?? new Map<string, NodeConnection>();
      handleConnectionChange(prevConnections, nextConnections, diff => emit('disconnect', diff));
      handleConnectionChange(nextConnections, prevConnections, diff => emit('connect', diff));
    }

    prevConnections = new Map(connections);
  },
  { immediate: true },
);

// A handle mounted after its node was already measured isn't in the node's `handleBounds` yet; re-measure
// the node so `getHandleBounds` picks it up. Fresh nodes measure all their handles together (the node has no
// dimensions yet when the handle mounts), so this is a no-op there.
onMounted(() => {
  const node = internalNode.value;

  if (node && nodeHasDimensions(node) && !node.internals.handleBounds?.[type.value]?.some(b => b.id === handleId)) {
    updateNodeInternals(nodeId);
  }
});

function onPointerDown(event: MouseEvent | TouchEvent) {
  const isMouseTriggered = isMouseEvent(event);

  if (isHandleConnectable.value && isConnectableStart && ((isMouseTriggered && event.button === 0) || !isMouseTriggered)) {
    pointerDownPos = isMouseTriggered
      ? { x: event.clientX, y: event.clientY }
      : { x: event.touches[0].clientX, y: event.touches[0].clientY };

    handlePointerDown(event);
  }
}

function onClick(event: MouseEvent) {
  // a click that ends a connection drag shouldn't start a click connection
  if (pointerDownPos) {
    const dx = event.clientX - pointerDownPos.x;
    const dy = event.clientY - pointerDownPos.y;
    const threshold = store.connectionDragThreshold;
    pointerDownPos = null;

    if (dx * dx + dy * dy > threshold * threshold) {
      return;
    }
  }

  if (!nodeId || (!store.connectionClickStartHandle && !isConnectableStart)) {
    return;
  }

  if (isHandleConnectable.value) {
    handleClick(event);
  }
}

defineExpose({
  handleClick,
  handlePointerDown,
  onClick,
  onPointerDown,
});
</script>

<script lang="ts">
export default {
  name: 'Handle',
  compatConfig: { MODE: 3 },
};
</script>

<template>
  <div
    :data-id="`${flowId}-${nodeId}-${handleId}-${type}`"
    :data-handleid="handleId"
    :data-nodeid="nodeId"
    :data-handlepos="position"
    :aria-label="store.ariaLabelConfig['handle.ariaLabel']"
    class="vue-flow__handle"
    :class="[
      `vue-flow__handle-${position}`,
      handleId && `vue-flow__handle-${handleId}`,
      store.noDragClassName,
      store.noPanClassName,
      type,
      connectionClasses,
    ]"
    @mousedown="onPointerDown"
    @touchstart.passive="onPointerDown"
    @click="onClick"
  >
    <slot :id="id" />
  </div>
</template>
