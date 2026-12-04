import type { EdgeBase, NodeBase, NodeDragItem } from '@xyflow/system';
import type { MaybeRefOrGetter, Ref } from 'vue';
import type { NodeDragEvent } from '../types';
import { infiniteExtent, isCoordinateExtent, XYDrag } from '@xyflow/system';
import { shallowRef, toRaw, toRef, toValue, watch } from 'vue';
import { handleNodeClick } from '../utils';
import { useVueFlow } from './useVueFlow';
import { useVueFlowStore } from './useVueFlowStore';

interface UseDragParams {
  onStart: (event: NodeDragEvent) => void;
  onDrag: (event: NodeDragEvent) => void;
  onStop: (event: NodeDragEvent) => void;
  el: Ref<HTMLDivElement | null>;
  disabled?: MaybeRefOrGetter<boolean>;
  selectable?: MaybeRefOrGetter<boolean>;
  dragHandle?: MaybeRefOrGetter<string | undefined>;
  id?: string;
}

/**
 * Composable that provides drag behavior for nodes
 *
 * @internal
 * @param params
 */
export function useDrag(params: UseDragParams) {
  const { panBy, getInternalNode, addSelectedNodes, removeSelectedNodes, removeSelectedEdges, updateNodePositions, getNodes, getEdges }
    = useVueFlow();

  const store = useVueFlowStore();

  const nodeLookup = toRaw(store.nodeLookup);

  const nodesSelectionActive = toRef(store, 'nodesSelectionActive');

  const { onStart, onDrag, onStop, el, disabled, id, selectable, dragHandle } = params;

  const dragging = shallowRef(false);

  let dragInstance: ReturnType<typeof XYDrag> | undefined;

  function bind(instance: ReturnType<typeof XYDrag>, nodeEl: HTMLDivElement) {
    instance.update({
      noDragClassName: store.noDragClassName,
      handleSelector: toValue(dragHandle),
      isSelectable: toValue(selectable),
      nodeId: id,
      domNode: nodeEl,
    });
  }

  // explicit sources, so the options `bind` reads don't become reasons to create another instance.
  // post-flush: a pre-flush effect queues one scheduler job per node per commit, and Vue rescans
  // that queue on every parent-driven child update, so its length costs quadratically. The element
  // read below only exists after render anyway.
  watch([() => el.value, () => toValue(disabled)], ([nodeEl, isDisabled], _prev, onCleanup) => {
    if (!nodeEl || isDisabled) {
      return;
    }

    // XYDrag drives `updateNodePositions` from BOTH the pointermove handler and the autoPan rAF loop, and
    // `autoPan` awaits `panBy` (a d3 transition) before updating nodes. Vue flushes on a microtask, so those
    // two writes land in separate flushes and the node/edge tree is patched twice in the same frame. Coalesce
    // to one commit per animation frame; `flushPending` keeps the drag-end position exact.
    let pendingItems: NodeDragItem[] | null = null;
    let syncPendingPositions: (() => void) | undefined;
    let pendingDragging = false;
    let pendingFrame = 0;

    function flushPending() {
      if (pendingFrame) {
        cancelAnimationFrame(pendingFrame);
        pendingFrame = 0;
      }

      if (!pendingItems) {
        return;
      }

      const items = pendingItems;
      const isDragging = pendingDragging;
      pendingItems = null;
      updateNodePositions(items, true, isDragging);
      syncPendingPositions?.();
      syncPendingPositions = undefined;
    }

    const instance = XYDrag({
      getStoreItems: () => ({
        get nodes() {
          return getNodes.value as NodeBase[];
        },
        nodeLookup,
        get edges() {
          return getEdges.value as EdgeBase[];
        },
        nodeExtent: (isCoordinateExtent(store.nodeExtent)
          ? toRaw(store.nodeExtent)
          : infiniteExtent),
        snapGrid: toRaw(store.snapGrid),
        snapToGrid: store.snapToGrid,
        nodeOrigin: toRaw(store.nodeOrigin),
        multiSelectionActive: store.multiSelectionActive,
        domNode: store.vueFlowRef,
        transform: toRaw(store.transform),
        autoPanOnNodeDrag: store.autoPanOnNodeDrag,
        nodesDraggable: store.nodesDraggable,
        selectNodesOnDrag: store.selectNodesOnDrag,
        nodeDragThreshold: store.nodeDragThreshold,
        panBy,
        unselectNodesAndEdges: (args) => {
          removeSelectedNodes(args?.nodes);
          removeSelectedEdges(args?.edges);
        },
        updateNodePositions: (dragItems, isDragging) => {
          const items: NodeDragItem[] = [];
          for (const item of dragItems.values()) {
            const node = getInternalNode(item.id);
            const width = item.measured?.width ?? node?.measured.width ?? 0;
            const height = item.measured?.height ?? node?.measured.height ?? 0;
            const positionAbsolute = item.internals?.positionAbsolute ?? node?.internals.positionAbsolute ?? { x: 0, y: 0 };
            items.push({
              id: item.id,
              position: item.position,
              // `distance` is a drag-item-only field; XYDrag always passes NodeDragItems, but the store-item
              // contract widens the value to InternalNodeBase, so narrow instead of assuming.
              distance: 'distance' in item ? item.distance : { x: 0, y: 0 },
              measured: { width, height },
              internals: { positionAbsolute },
              extent: item.extent,
              parentId: item.parentId,
              expandParent: item.expandParent,
              dragging: item.dragging,
              origin: item.origin,
            });
          }
          pendingItems = items;
          // Expansion adjusts parent-relative positions. Keep XYDrag's release
          // snapshot in sync after the coalesced store update has applied them.
          syncPendingPositions = () => {
            for (const item of items) {
              const dragItem = dragItems.get(item.id);
              if (dragItem) {
                dragItem.position = item.position;
              }
            }
          };
          pendingDragging = isDragging ?? false;

          if (!pendingFrame) {
            pendingFrame = requestAnimationFrame(flushPending);
          }
        },
        autoPanSpeed: store.autoPanSpeed,
      }),
      // select the node on drag-start when `selectNodesOnDrag` is on. Single-selection deselects the rest;
      // in multi-selection an already-selected node toggles off.
      onNodeMouseDown: (nodeId) => {
        const node = getInternalNode(nodeId);
        if (!node) {
          return;
        }

        handleNodeClick(
          node,
          store.multiSelectionActive,
          addSelectedNodes,
          removeSelectedNodes,
          nodesSelectionActive,
          false,
          nodeEl,
        );
      },
      onDragStart: (event, _dragItems, node, nodes) => {
        dragging.value = true;
        onStart({ event, node, nodes });
      },
      onDrag: (event, _dragItems, node, nodes) => {
        onDrag({ event, node, nodes });
      },
      onDragStop: (event, _dragItems, node, nodes) => {
        flushPending();
        dragging.value = false;
        onStop({ event, node, nodes });
      },
    });

    dragInstance = instance;
    bind(instance, nodeEl);

    onCleanup(() => {
      flushPending();
      instance.destroy();
      dragInstance = undefined;
    });
  }, { immediate: true, flush: 'post' });

  watch(
    [() => store.noDragClassName, () => toValue(dragHandle), () => toValue(selectable), () => toValue(disabled), () => el.value],
    ([, , , isDisabled, nodeEl]) => {
      if (isDisabled || !nodeEl || !dragInstance) {
        return;
      }

      bind(dragInstance, nodeEl);
    },
    { flush: 'post' },
  );

  return dragging;
}
