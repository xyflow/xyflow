import { describe, expect, it, vi } from 'vitest';

import type { NodeBase, NodeLookup, ParentLookup } from '../types';
import { adoptUserNodes } from './store';
import { changeParentNode } from './subflows';

const nodes: NodeBase[] = [
  { id: 'group', position: { x: 300, y: 250 }, data: {} },
  { id: 'child', parentId: 'group', position: { x: 50, y: 60 }, data: {} },
  { id: 'grandchild', parentId: 'child', position: { x: 10, y: 10 }, data: {} },
];

function changeParent(nodeId: string, parentId: string | null, userNodes = nodes) {
  const nodeLookup: NodeLookup = new Map();
  const parentLookup: ParentLookup = new Map();
  adoptUserNodes(userNodes, nodeLookup, parentLookup);

  const updateNode = vi.fn();
  changeParentNode(nodeId, nodeLookup, parentId, [0, 0], updateNode);
  return updateNode;
}

describe('changeParentNode', () => {
  it('keeps the absolute position when the parent changes', () => {
    const updateNode = changeParent('grandchild', 'group');

    expect(updateNode).toHaveBeenCalledWith({ nodeId: 'grandchild', parentId: 'group', x: 60, y: 70 });
  });

  it('ignores a node as its own parent', () => {
    expect(changeParent('group', 'group')).not.toHaveBeenCalled();
  });

  it.each(['child', 'grandchild'])('ignores the descendant "%s" as parent', (parentId) => {
    expect(changeParent('group', parentId)).not.toHaveBeenCalled();
  });

  it('terminates when the new parent is already part of a cycle', () => {
    const updateNode = changeParent('node', 'a', [
      { id: 'node', position: { x: 0, y: 0 }, data: {} },
      { id: 'a', parentId: 'b', position: { x: 0, y: 0 }, data: {} },
      { id: 'b', parentId: 'a', position: { x: 0, y: 0 }, data: {} },
    ]);

    expect(updateNode).toHaveBeenCalledOnce();
  });
});
