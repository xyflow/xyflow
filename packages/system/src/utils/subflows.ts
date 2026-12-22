import { InternalNodeBase, NodeLookup, NodeOrigin } from '../types';
import { getNodeDimensions } from './general';

function isSelfOrDescendant(id: string, ancestorId: string, nodeLookup: NodeLookup<InternalNodeBase>): boolean {
  const visited = new Set<string>();
  let currentId: string | undefined = id;

  // visited protects against parent cycles that already exist in the passed nodes
  while (currentId && !visited.has(currentId)) {
    if (currentId === ancestorId) {
      return true;
    }

    visited.add(currentId);
    currentId = nodeLookup.get(currentId)?.parentId;
  }

  return false;
}

export function changeParentNode(
  nodeId: string,
  nodeLookup: NodeLookup<InternalNodeBase>,
  parentId: string | null,
  nodeOrigin: NodeOrigin,
  updateNodeCallback: (args: { nodeId: string; parentId: string | null; x: number; y: number }) => void
) {
  const node = nodeLookup.get(nodeId);
  if (!node) {
    console.warn(`changeParent: Node "${nodeId}" does not exists`);
    return;
  }

  // a node can't be a child of itself or of one of its descendants
  if (parentId !== null && isSelfOrDescendant(parentId, nodeId, nodeLookup)) {
    return;
  }

  const childPosition = node.internals.positionAbsolute;
  const childOrigin = node.origin ?? nodeOrigin;
  const childDimensions = getNodeDimensions(node);

  const originCorrection = {
    x: childOrigin[0] * childDimensions.width,
    y: childOrigin[1] * childDimensions.height,
  };

  if (parentId === null) {
    updateNodeCallback({
      nodeId,
      parentId,
      x: childPosition.x + originCorrection.x,
      y: childPosition.y + originCorrection.y,
    });

    return;
  }

  const parentNode = nodeLookup.get(parentId);
  if (!parentNode) {
    console.warn(`changeParent: Parent node "${parentId}" does not exists`);
    return;
  }

  const parentPosition = parentNode.internals.positionAbsolute;

  updateNodeCallback({
    nodeId,
    parentId,
    x: childPosition.x + originCorrection.x - parentPosition.x,
    y: childPosition.y + originCorrection.y - parentPosition.y,
  });
}
