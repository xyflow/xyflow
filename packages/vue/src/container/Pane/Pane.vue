<script lang="ts" setup>
import type { FinalConnectionState, XYPosition } from '@xyflow/system';
import {
  areSetsEqual,
  calcAutoPan,
  EdgeChangeset,
  getEventPosition,
  getNodesInside,
  getSelectionChanges,
  NodeChangeset,
  pointToRendererPoint,
  rendererPointToPoint,
  SelectionMode,
} from '@xyflow/system';
import { computed, onUnmounted, shallowRef, toRef, watch } from 'vue';
import NodesSelection from '../../components/NodesSelection/NodesSelection.vue';
import UserSelection from '../../components/UserSelection/UserSelection.vue';
import { storeToRefs, useKeyPress, useVueFlow, useVueFlowStore } from '../../composables';

const { isSelecting, selectionKeyPressed } = defineProps<{ isSelecting: boolean; selectionKeyPressed: boolean }>();

const {
  emits,
  removeSelectedNodes,
  removeSelectedEdges,
  resetSelectedElements,
  getSelectedEdges,
  getSelectedNodes,
  deleteElements,
  panBy,
  getInternalNode,
} = useVueFlow();

const { edgeLookup, nodeLookup } = useVueFlowStore();

const {
  vueFlowRef,
  transform,
  userSelectionActive,
  userSelectionRect,
  elementsSelectable,
  nodesSelectionActive,
  selectionMode,
  deleteKeyCode,
  multiSelectionKeyCode,
  multiSelectionActive,
  connectionLookup,
  defaultEdgeOptions,
  connection,
  panOnDrag,
  selectionOnDrag,
  paneDragThreshold,
  autoPanOnSelection,
  autoPanSpeed,
  connectionClickStartHandle,
} = storeToRefs(useVueFlowStore());

const container = shallowRef<HTMLDivElement | null>(null);

const selectedNodeIds = shallowRef<Set<string>>(new Set());

const selectedEdgeIds = shallowRef<Set<string>>(new Set());

const containerBounds = shallowRef<DOMRect | null>(null);

const hasActiveSelection = computed(() => elementsSelectable.value && (isSelecting || userSelectionActive.value));

const connectionInProgress = toRef(() => connection.value.inProgress);

// Used to prevent click events when the user lets go of the selectionKey during a selection
let selectionInProgress = false;
let resetSelectionTimeout: ReturnType<typeof setTimeout> | undefined;
// Used to prevent the click that follows dropping a dragged connection on the pane
let connectionEndedOnPane = false;
let selectionStarted = false;

let autoPanId = 0;
let autoPanStarted = false;
let lastPointerPosition: XYPosition = { x: 0, y: 0 };

const deleteKeyPressed = useKeyPress(deleteKeyCode, { actInsideInputWithModifier: false });

const multiSelectKeyPressed = useKeyPress(multiSelectionKeyCode);

watch(deleteKeyPressed, (isKeyPressed) => {
  if (!isKeyPressed) {
    return;
  }

  // routed through `deleteElements` so the `onBeforeDelete` guard (cancel/confirm/filter) is triggered
  deleteElements({
    nodes: [...getSelectedNodes.value],
    edges: [...getSelectedEdges.value],
  });

  nodesSelectionActive.value = false;
});

watch(multiSelectKeyPressed, (isKeyPressed) => {
  multiSelectionActive.value = isKeyPressed;
});

onUnmounted(() => {
  cleanupAutoPan();
});

function wrapHandler<E extends Event>(handler: (event: E) => void, containerRef: HTMLDivElement | null) {
  return (event: E) => {
    if (event.target !== containerRef) {
      return;
    }

    handler(event);
  };
}

function onClick(event: MouseEvent) {
  if (selectionInProgress || connectionInProgress.value || connectionEndedOnPane) {
    selectionInProgress = false;
    connectionEndedOnPane = false;
    return;
  }

  // a pane click cancels a pending click connection
  if (connectionClickStartHandle.value) {
    emits.clickConnectEnd({ event, connectionState: getCancelledClickConnectionState(event) });
    connectionClickStartHandle.value = null;
  }

  emits.paneClick(event);

  // clears the selection, but keeps it while `elementsSelectable` is off (xyflow/react #5217)
  resetSelectedElements();

  nodesSelectionActive.value = false;
}

function getCancelledClickConnectionState(event: MouseEvent): FinalConnectionState {
  const fromHandle = connectionClickStartHandle.value!;
  const fromNode = getInternalNode(fromHandle.nodeId);
  const pointer = getEventPosition(event);

  if (!fromNode) {
    return {
      isValid: null,
      from: null,
      fromHandle: null,
      fromPosition: null,
      fromNode: null,
      to: null,
      toHandle: null,
      toPosition: null,
      toNode: null,
      pointer: null,
    };
  }

  return {
    isValid: null,
    from: { x: fromHandle.x, y: fromHandle.y },
    fromHandle: { ...fromHandle, width: 0, height: 0 },
    fromPosition: fromHandle.position,
    fromNode,
    to: pointer,
    toHandle: null,
    toPosition: null,
    toNode: null,
    pointer,
  };
}

// a dragged connection that is dropped on the pane must not trigger a pane click
function onPanePointerUp(event: PointerEvent) {
  if (event.target === container.value && connectionInProgress.value) {
    connectionEndedOnPane = true;
  }
}

// swallow the click that follows a selection drag
function onClickCapture(event: MouseEvent) {
  if (selectionInProgress) {
    event.stopPropagation();
    selectionInProgress = false;
  }
}

function onContextMenu(event: MouseEvent) {
  if (Array.isArray(panOnDrag.value) && panOnDrag.value?.includes(2)) {
    event.preventDefault();
    return;
  }

  emits.paneContextMenu(event);
}

function onWheel(event: WheelEvent) {
  emits.paneScroll(event);
}

function onPointerDown(event: PointerEvent) {
  if (event.pointerType === 'touch' && panOnDrag.value !== false && !selectionKeyPressed) {
    return;
  }

  containerBounds.value = vueFlowRef.value?.getBoundingClientRect() ?? null;

  const eventTargetIsContainer = event.target === container.value;
  // a child opts out of being swallowed by this capture handler with `nokey`
  const isNoKeyEvent = !eventTargetIsContainer && !!(event.target as HTMLElement).closest?.('.nokey');
  // holding the selection key starts a box over a node or edge too; `selectionOnDrag` only starts one on the pane
  const isSelectionActive = (selectionOnDrag.value && eventTargetIsContainer) || selectionKeyPressed;

  if (
    isNoKeyEvent
    || !elementsSelectable.value
    || !isSelecting
    || !isSelectionActive
    || event.button !== 0
    || !event.isPrimary
    || !containerBounds.value
  ) {
    return;
  }

  (event.target as Element)?.setPointerCapture?.(event.pointerId);

  const { x, y } = getEventPosition(event, containerBounds.value);

  selectionStarted = true;
  clearTimeout(resetSelectionTimeout);
  selectionInProgress = false;
  autoPanStarted = false;

  // the selection only begins once the pointer moves past the click threshold (see `onPointerMove`); resetting
  // here would clear the selection on a plain click and open a selection box for it

  // store the origin in flow coordinates so it stays anchored to the canvas while auto-panning
  const flowStart = pointToRendererPoint({ x, y }, transform.value);

  userSelectionRect.value = {
    width: 0,
    height: 0,
    startX: flowStart.x,
    startY: flowStart.y,
    x,
    y,
  };

  // the box started over a node or edge, so keep that element from also beginning a drag
  if (!eventTargetIsContainer) {
    event.stopPropagation();
    event.preventDefault();
  }
}

function commitUserSelectionRect(mouseX: number, mouseY: number) {
  if (!userSelectionRect.value) {
    return;
  }

  const { startX = 0, startY = 0 } = userSelectionRect.value;
  const screenStart = rendererPointToPoint({ x: startX, y: startY }, transform.value);

  const nextUserSelectRect = {
    startX,
    startY,
    x: mouseX < screenStart.x ? mouseX : screenStart.x,
    y: mouseY < screenStart.y ? mouseY : screenStart.y,
    width: Math.abs(mouseX - screenStart.x),
    height: Math.abs(mouseY - screenStart.y),
  };

  const prevSelectedNodeIds = selectedNodeIds.value;
  const prevSelectedEdgeIds = selectedEdgeIds.value;
  selectedNodeIds.value = new Set(
    getNodesInside(
      nodeLookup,
      nextUserSelectRect,
      transform.value,
      selectionMode.value === SelectionMode.Partial,
      true,
    ).map(node => node.id),
  );

  selectedEdgeIds.value = new Set();
  const edgesSelectable = defaultEdgeOptions.value?.selectable ?? elementsSelectable.value;

  // We look for all edges connected to the selected nodes
  for (const nodeId of selectedNodeIds.value) {
    const connections = connectionLookup.value.get(nodeId);
    if (!connections) {
      continue;
    }
    for (const { edgeId } of connections.values()) {
      const edge = edgeLookup.get(edgeId);
      if (edge && (edge.selectable ?? edgesSelectable)) {
        selectedEdgeIds.value.add(edgeId);
      }
    }
  }

  if (!areSetsEqual(prevSelectedNodeIds, selectedNodeIds.value)) {
    const nodeChangeset = new NodeChangeset();
    nodeChangeset.add(getSelectionChanges(nodeLookup, selectedNodeIds.value));
    emits.nodesChange(nodeChangeset);
  }

  if (!areSetsEqual(prevSelectedEdgeIds, selectedEdgeIds.value)) {
    const edgeChangeset = new EdgeChangeset();
    edgeChangeset.add(getSelectionChanges(edgeLookup, selectedEdgeIds.value));
    emits.edgesChange(edgeChangeset);
  }

  userSelectionRect.value = nextUserSelectRect;
  userSelectionActive.value = true;
  nodesSelectionActive.value = false;
}

function autoPan() {
  if (!autoPanOnSelection.value || !containerBounds.value) {
    return;
  }

  const [xMovement, yMovement] = calcAutoPan(lastPointerPosition, containerBounds.value, autoPanSpeed.value);

  panBy({ x: xMovement, y: yMovement }).then((panned) => {
    if (selectionInProgress && panned) {
      commitUserSelectionRect(lastPointerPosition.x, lastPointerPosition.y);
    }

    autoPanId = requestAnimationFrame(autoPan);
  });
}

function cleanupAutoPan() {
  cancelAnimationFrame(autoPanId);
  autoPanId = 0;
  autoPanStarted = false;
}

function onPointerMove(event: PointerEvent) {
  if (!containerBounds.value || !userSelectionRect.value) {
    return;
  }

  const { x: mouseX, y: mouseY } = getEventPosition(event, containerBounds.value);
  lastPointerPosition = { x: mouseX, y: mouseY };

  if (!selectionInProgress) {
    const screenStart = rendererPointToPoint(
      { x: userSelectionRect.value.startX, y: userSelectionRect.value.startY },
      transform.value,
    );
    const requiredDistance = selectionKeyPressed ? 0 : paneDragThreshold.value;
    const distance = Math.hypot(mouseX - screenStart.x, mouseY - screenStart.y);

    if (distance <= requiredDistance) {
      return;
    }

    removeSelectedNodes();
    removeSelectedEdges();
    emits.selectionStart(event);
  }

  selectionInProgress = true;

  if (!autoPanStarted) {
    autoPan();
    autoPanStarted = true;
  }

  commitUserSelectionRect(mouseX, mouseY);
}

function onPointerUp(event: PointerEvent) {
  if (event.button !== 0 || !selectionStarted) {
    return;
  }

  (event.target as Element)?.releasePointerCapture(event.pointerId);

  if (!userSelectionActive.value && userSelectionRect.value && event.target === container.value) {
    onClick(event);
  }

  userSelectionActive.value = false;
  userSelectionRect.value = null;

  // only a real selection drag (not a plain click) updates the selection box / emits `selectionEnd` (xyflow/react #5593)
  if (selectionInProgress) {
    nodesSelectionActive.value = selectedNodeIds.value.size > 0;
    emits.selectionEnd(event);

    // a touch selection is not followed by a click, so we make sure that the next click is not prevented
    resetSelectionTimeout = setTimeout(() => {
      selectionInProgress = false;
    }, 0);
  }

  selectionStarted = false;

  cleanupAutoPan();
}

function onPointerCancel(event: PointerEvent) {
  (event.target as Element)?.releasePointerCapture?.(event.pointerId);
  cleanupAutoPan();
}
</script>

<script lang="ts">
export default {
  name: 'Pane',
  compatConfig: { MODE: 3 },
};
</script>

<template>
  <div
    ref="container"
    class="vue-flow__pane vue-flow__container"
    :class="{ selection: isSelecting }"
    @click="(event) => (hasActiveSelection ? undefined : wrapHandler(onClick, container)(event))"
    @click.capture="onClickCapture"
    @contextmenu="wrapHandler(onContextMenu, container)($event)"
    @wheel.passive="wrapHandler(onWheel, container)($event)"
    @pointerenter="(event) => (hasActiveSelection ? undefined : emits.paneMouseEnter(event))"
    @pointerdown.capture="(event) => (hasActiveSelection ? onPointerDown(event) : undefined)"
    @pointermove="(event) => (hasActiveSelection ? onPointerMove(event) : emits.paneMouseMove(event))"
    @pointerup="(event) => (hasActiveSelection ? onPointerUp(event) : onPanePointerUp(event))"
    @pointercancel="(event) => (hasActiveSelection ? onPointerCancel(event) : undefined)"
    @pointerleave="emits.paneMouseLeave($event)"
  >
    <slot />
    <UserSelection v-if="userSelectionActive && userSelectionRect" :user-selection-rect="userSelectionRect" />
    <NodesSelection v-if="nodesSelectionActive && getSelectedNodes.length" />
  </div>
</template>
