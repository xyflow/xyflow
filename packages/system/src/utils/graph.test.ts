import { describe, expect, it, vi } from 'vitest';

import type { EdgeBase, InternalNodeBase, NodeBase, NodeLookup, PanZoomInstance, ParentLookup } from '../types';
import {
  calculateNodePosition,
  fitViewport,
  getElementsToRemove,
  getIncomers,
  getNodesBounds,
  getOutgoers,
  getPositionAfterMove,
  hasMovingAncestor,
  isEdgeBase,
  isNodeBase,
} from './graph';
import { adoptUserNodes } from './store';

const parent: NodeBase = { id: 'parent', data: {}, position: { x: 0, y: 0 } };
const child: NodeBase = { ...parent, id: 'child', parentId: 'parent' };
const grandchild: NodeBase = { ...parent, id: 'grandchild', parentId: 'child' };
const edge: EdgeBase = { id: 'child-grandchild', source: 'child', target: 'grandchild' };

describe('getElementsToRemove', () => {
  it.each([
    [parent, grandchild, child],
    [child, parent, grandchild],
  ])('removes the full subtree in input order: %j, %j, %j', async (...nodes) => {
    const result = await getElementsToRemove({ nodesToRemove: [parent], edgesToRemove: [], nodes, edges: [edge] });
    expect(result.nodes).toEqual(nodes);
    expect(result.edges).toEqual([edge]);
  });

  it('preserves protected subtrees but allows explicitly selected descendants to be removed', async () => {
    const nodes = [grandchild, { ...child, deletable: false }, parent];
    const result = await getElementsToRemove({ nodesToRemove: [parent], edgesToRemove: [], nodes, edges: [edge] });
    expect(result.nodes).toEqual([parent]);
    expect(result.edges).toEqual([]);

    const explicit = await getElementsToRemove({
      nodesToRemove: [parent, grandchild],
      edgesToRemove: [],
      nodes,
      edges: [edge],
    });
    expect(explicit.nodes).toEqual([grandchild, parent]);
    expect(explicit.edges).toEqual([edge]);
  });

  it('passes the complete unordered subtree to onBeforeDelete and respects a veto', async () => {
    const nodes = [grandchild, child, parent];
    const onBeforeDelete = vi.fn().mockResolvedValue(false);
    const result = await getElementsToRemove({
      nodesToRemove: [parent],
      edgesToRemove: [],
      nodes,
      edges: [edge],
      onBeforeDelete,
    });
    expect(onBeforeDelete).toHaveBeenCalledWith({ nodes, edges: [edge] });
    expect(result).toEqual({ nodes: [], edges: [] });
  });
});

describe('fitViewport', () => {
  function createInternalNode(id: string, x: number, y: number, hidden = false): InternalNodeBase {
    return {
      id,
      data: {},
      position: { x, y },
      hidden,
      measured: { width: 100, height: 50 },
      internals: { positionAbsolute: { x, y }, z: 0, isParent: false, userNode: { id, data: {}, position: { x, y } } },
    };
  }

  function setup() {
    const nodes = new Map<string, InternalNodeBase>([
      ['a', createInternalNode('a', 0, 0)],
      ['b', createInternalNode('b', 400, 300)],
      ['hidden', createInternalNode('hidden', 800, 600, true)],
    ]);
    const setViewport = vi.fn().mockResolvedValue(true);
    const panZoom = { setViewport } as unknown as PanZoomInstance;

    // `nodes` is read from the fit view options at runtime (React Flow passes its `fitViewOptions`)
    const fit = (options: { nodes: { id: string }[] }) =>
      fitViewport(
        { nodes, width: 1000, height: 800, panZoom, minZoom: 0.5, maxZoom: 2 },
        options as Parameters<typeof fitViewport>[1]
      );

    return { fit, setViewport };
  }

  it('fits the given nodes', async () => {
    const { fit, setViewport } = setup();

    await expect(fit({ nodes: [{ id: 'a' }] })).resolves.toBe(true);
    expect(setViewport).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['an empty nodes array', []],
    ['ids that do not exist', [{ id: 'missing' }]],
    ['hidden nodes only', [{ id: 'hidden' }]],
  ])('keeps the current viewport when %s is passed', async (_, nodesToFit) => {
    const { fit, setViewport } = setup();

    await expect(fit({ nodes: nodesToFit })).resolves.toBe(true);
    expect(setViewport).not.toHaveBeenCalled();
  });
});

describe('graph helpers', () => {
  const nodes: NodeBase[] = [
    { id: '1', type: 'input', data: { label: 'Node 1' }, position: { x: 250, y: 5 } },
    { id: '2', data: { label: 'Node 2' }, position: { x: 100, y: 100 } },
    { id: '3', data: { label: 'Node 3' }, position: { x: 400, y: 100 } },
    { id: '4', data: { label: 'Node 4' }, position: { x: 400, y: 200 } },
  ];

  const edges: EdgeBase[] = [
    { id: 'e1-2', source: '1', target: '2', animated: true },
    { id: 'e1-3', source: '1', target: '3' },
    { id: 'e2-3', source: '2', target: '3' },
  ];

  it('isNodeBase / isEdgeBase distinguish nodes and edges', () => {
    expect(isNodeBase(nodes[0])).toBe(true);
    expect(isNodeBase(edges[0])).toBe(false);
    expect(isEdgeBase(edges[0])).toBe(true);
    expect(isEdgeBase(nodes[0])).toBe(false);
  });

  it('getOutgoers returns the targets of a node', () => {
    expect(getOutgoers(nodes[0], nodes, edges).map((n) => n.id)).toEqual(['2', '3']);
    expect(getOutgoers(nodes[2], nodes, edges)).toEqual([]);
  });

  it('getIncomers returns the sources of a node', () => {
    expect(getIncomers(nodes[2], nodes, edges).map((n) => n.id)).toEqual(['1', '2']);
    expect(getIncomers(nodes[0], nodes, edges)).toEqual([]);
  });
});

describe('getNodesBounds', () => {
  function setup(nodes: NodeBase[]) {
    const nodeLookup: NodeLookup = new Map();
    const parentLookup: ParentLookup = new Map();
    adoptUserNodes(nodes, nodeLookup, parentLookup);
    return nodeLookup;
  }

  const node = (id: string, x: number, y: number, parentId?: string): NodeBase => ({
    id,
    data: { label: 'node' },
    position: { x, y },
    measured: { width: 100, height: 50 },
    parentId,
  });

  it.each([
    ['a single node', [node('1', 10, 10)], { x: 10, y: 10, width: 100, height: 50 }],
    ['a single node at (-x, -y)', [node('1', -10, -10)], { x: -10, y: -10, width: 100, height: 50 }],
    ['multiple nodes', [node('1', -10, 10), node('2', 100, 100)], { x: -10, y: 10, width: 210, height: 140 }],
    [
      'a node with child nodes',
      [node('1', 10, 10), node('2', 200, 100, '1'), node('3', 0, 200, '1')],
      { x: 10, y: 10, width: 300, height: 250 },
    ],
  ])('calculates the bounds of %s', (_, nodes, expected) => {
    const nodeLookup = setup(nodes);
    expect(getNodesBounds(nodes, { nodeLookup })).toEqual(expected);
  });

  it('calculates the bounds of child nodes only', () => {
    const nodes = [node('1', 10, 10), node('2', 20, 20, '1'), node('3', 20, 200, '1')];
    const nodeLookup = setup(nodes);

    expect(getNodesBounds([nodes[1], nodes[2]], { nodeLookup })).toEqual({ x: 30, y: 30, width: 100, height: 230 });
  });

  it('ignores unresolvable ids instead of stretching the bounds to the origin', () => {
    const nodeLookup = setup([node('1', 100, 100)]);

    // '2' is not in the lookup (e.g. a stale id after that node was removed)
    expect(getNodesBounds(['1', '2'], { nodeLookup })).toEqual({ x: 100, y: 100, width: 100, height: 50 });
  });
});

describe('calculateNodePosition', () => {
  it("clamps a child with extent 'parent' to a parent that has an intrinsic size but is not measured yet", () => {
    const nodeLookup: NodeLookup = new Map();
    const parentLookup: ParentLookup = new Map();

    adoptUserNodes(
      [
        {
          id: 'parent',
          data: { label: 'parent' },
          position: { x: 0, y: 0 },
          // intrinsic size, but no measured dimensions yet (e.g. before measuring / SSR)
          initialWidth: 200,
          initialHeight: 100,
        },
        {
          id: 'child',
          data: { label: 'child' },
          position: { x: 0, y: 0 },
          measured: { width: 50, height: 50 },
          parentId: 'parent',
          extent: 'parent',
        },
      ],
      nodeLookup,
      parentLookup
    );

    const { positionAbsolute } = calculateNodePosition({
      nodeId: 'child',
      nextPosition: { x: 500, y: 500 },
      nodeLookup,
    });

    // the child must stay inside the parent: max x = 200 - 50, max y = 100 - 50
    expect(positionAbsolute).toEqual({ x: 150, y: 50 });
  });
});

describe('moving nodes with their ancestors', () => {
  const nodeLookup: NodeLookup = new Map();
  adoptUserNodes(
    [
      { ...grandchild, position: { x: 5, y: 5 } },
      { ...child, position: { x: 10, y: 10 } },
      { ...parent, position: { x: 100, y: 100 } },
    ],
    nodeLookup,
    new Map()
  );
  const getNode = (id: string) => nodeLookup.get(id)!;

  it('hasMovingAncestor checks all ancestors but not the node itself', () => {
    expect(hasMovingAncestor(getNode('grandchild'), nodeLookup, (node) => node.id === 'parent')).toBe(true);
    expect(hasMovingAncestor(getNode('grandchild'), nodeLookup, (node) => node.id === 'grandchild')).toBe(false);
  });

  it('getPositionAfterMove derives the position from the closest moved ancestor', () => {
    const moved = (id: string, x: number, y: number) => {
      const node = getNode(id);
      return new Map([[id, { ...node, internals: { ...node.internals, positionAbsolute: { x, y } } }]]);
    };

    expect(getPositionAfterMove(getNode('grandchild'), nodeLookup, moved('parent', 120, 100))).toEqual({
      x: 135,
      y: 115,
    });
    // a moved node keeps its own position, even if it does not add up with the relative ones (e.g. a clamped parent)
    expect(getPositionAfterMove(getNode('child'), nodeLookup, moved('child', 50, 50))).toEqual({ x: 50, y: 50 });
  });
});
