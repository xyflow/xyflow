import { describe, expect, it } from 'vitest';

import type { NodeBase, NodeLookup, ParentLookup } from '../types';
import { adoptUserNodes } from '../utils/store';
import { getDragItems } from './utils';

const parent: NodeBase = { id: 'parent', position: { x: 150, y: 150 }, data: {}, selected: true };
const child: NodeBase = { id: 'child', parentId: 'parent', position: { x: 50, y: 60 }, data: {}, selected: true };

function draggedIds(nodes: NodeBase[], nodesDraggable: boolean, onlyDragNode = false) {
  const nodeLookup: NodeLookup = new Map();
  const parentLookup: ParentLookup = new Map();
  adoptUserNodes(nodes, nodeLookup, parentLookup);
  return [...getDragItems(nodeLookup, nodesDraggable, { x: 210, y: 220 }, 'child', onlyDragNode).keys()];
}

describe('getDragItems', () => {
  it('drags a selected child of a selected non-draggable parent', () => {
    expect(draggedIds([{ ...parent, draggable: false }, child], true)).toEqual(['child']);
  });

  it('respects the global draggable setting and explicit overrides', () => {
    expect(draggedIds([parent, { ...child, draggable: true }], false)).toEqual(['child']);
    expect(
      draggedIds(
        [
          { ...parent, draggable: true },
          { ...child, draggable: true },
        ],
        false
      )
    ).toEqual(['parent']);
    expect(draggedIds([parent, child], false)).toEqual([]);
  });

  it('does not drag a child separately when a selected ancestor can move it', () => {
    const grandparent: NodeBase = { id: 'grandparent', position: { x: 0, y: 0 }, data: {}, selected: true };
    const lockedParent = { ...parent, parentId: 'grandparent', draggable: false };

    expect(draggedIds([grandparent, lockedParent, child], true)).toEqual(['grandparent']);
    expect(draggedIds([{ ...grandparent, selected: false }, lockedParent, child], true)).toEqual(['child']);
  });

  it('keeps the existing behavior for movable parents and single-node drags', () => {
    expect(draggedIds([parent, child], true)).toEqual(['parent']);
    expect(draggedIds([parent, child], true, true)).toEqual(['child']);
    expect(draggedIds([{ ...parent, selected: false }, child], true)).toEqual(['child']);
  });
});
