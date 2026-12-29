import type { NodeDragItem, XYPosition } from '@xyflow/system';
import type { Node } from '../types';
import { calculateNodePosition, getNodeDimensions, hasMovingAncestor, snapPosition } from '@xyflow/system';
import { toRaw } from 'vue';
import { useVueFlow } from './useVueFlow';
import { useVueFlowStore } from './useVueFlowStore';

/**
 * Composable for updating the position of nodes.
 * Returns the computed drag items (including snapped and extent-clamped positions), keyed by node id.
 *
 * @internal
 */
export function useUpdateNodePositions() {
  const { getSelectedNodes, updateNodePositions, getInternalNode } = useVueFlow();
  const store = useVueFlowStore();

  return (positionDiff: XYPosition, isShiftPressed = false): Map<string, NodeDragItem> => {
    // by default a node moves 5px on each key press, or 20px if shift is pressed
    // if snap grid is enabled, we use that for the velocity.
    const xVelo = store.snapToGrid ? store.snapGrid[0] : 5;
    const yVelo = store.snapToGrid ? store.snapGrid[1] : 5;
    const factor = isShiftPressed ? 4 : 1;

    const positionDiffX = positionDiff.x * xVelo * factor;
    const positionDiffY = positionDiff.y * yVelo * factor;

    const nodeUpdates = new Map<string, NodeDragItem>();
    const isDraggable = (node: Node) => node.draggable || (store.nodesDraggable && typeof node.draggable === 'undefined');
    for (const node of getSelectedNodes.value) {
      if (isDraggable(node)) {
        const internalNode = getInternalNode(node.id);
        if (!internalNode || hasMovingAncestor(internalNode, toRaw(store.nodeLookup), n => n.selected && isDraggable(n))) {
          continue;
        }

        let nextPosition = {
          x: internalNode.internals.positionAbsolute.x + positionDiffX,
          y: internalNode.internals.positionAbsolute.y + positionDiffY,
        };

        if (store.snapToGrid) {
          nextPosition = snapPosition(nextPosition, toRaw(store.snapGrid));
        }

        const { position, positionAbsolute } = calculateNodePosition({
          nodeId: node.id,
          nextPosition,
          nodeLookup: toRaw(store.nodeLookup),
          nodeExtent: toRaw(store.nodeExtent),
          nodeOrigin: toRaw(store.nodeOrigin),
        });

        nodeUpdates.set(node.id, {
          id: node.id,
          position,
          distance: { x: positionDiff.x, y: positionDiff.y },
          measured: getNodeDimensions(internalNode),
          internals: { positionAbsolute },
        });
      }
    }

    updateNodePositions([...nodeUpdates.values()], true, false);

    return nodeUpdates;
  };
}
