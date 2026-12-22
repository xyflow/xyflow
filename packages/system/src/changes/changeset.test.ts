import { describe, expect, it } from 'vitest';

import type { EdgeBase, NodeBase, XYPosition } from '../types';
import { addChange } from './create';
import { EdgeChangeset, NodeChangeset } from './index';
import type { EdgeChange, NodeChange } from './types';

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

describe('NodeChangeset / EdgeChangeset', () => {
  it('adds a node/edge', () => {
    const nextNodes = new NodeChangeset([addChange(nodes[0])]).applyTo([]);
    expect(nextNodes).toEqual([nodes[0]]);

    const nextEdges = new EdgeChangeset([addChange(edges[0])]).applyTo([]);
    expect(nextEdges).toEqual([edges[0]]);
  });

  it('adds multiple nodes/edges', () => {
    const nodeChanges: NodeChange[] = [
      { type: 'add', item: nodes[0], id: nodes[0].id },
      { type: 'add', item: nodes[1], id: nodes[1].id },
    ];
    expect(new NodeChangeset(nodeChanges).applyTo([])).toHaveLength(nodeChanges.length);

    const edgeChanges: EdgeChange[] = [
      { type: 'add', item: edges[0], id: edges[0].id },
      { type: 'add', item: edges[1], id: edges[1].id },
    ];
    expect(new EdgeChangeset(edgeChanges).applyTo([])).toHaveLength(edgeChanges.length);
  });

  it('adds nodes/edges at their index', () => {
    const nextNodes = new NodeChangeset([
      { type: 'remove', id: '2' },
      { type: 'add', id: 'a', item: { ...nodes[0], id: 'a' }, index: 0 },
      { type: 'add', id: 'b', item: { ...nodes[0], id: 'b' }, index: 2 },
      { type: 'select', id: 'b', selected: true },
      { type: 'add', id: 'c', item: { ...nodes[0], id: 'c' } },
    ]).applyTo(nodes);
    expect(nextNodes.map((node) => node.id)).toEqual(['a', '1', 'b', '3', '4', 'c']);
    expect(nextNodes[2].selected).toBe(true);

    const nextEdges = new EdgeChangeset([
      { type: 'add', id: 'new', item: { ...edges[0], id: 'new' }, index: 1 },
    ]).applyTo(edges);
    expect(nextEdges.map((edge) => edge.id)).toEqual(['e1-2', 'new', 'e1-3', 'e2-3']);
  });

  it('removes a node/edge without mutating the input', () => {
    const nodesLength = nodes.length;
    const nextNodes = new NodeChangeset([{ type: 'remove', id: '1' }]).applyTo(nodes);
    expect(nextNodes).toHaveLength(nodesLength - 1);
    expect(nodes).toHaveLength(nodesLength);

    const edgesLength = edges.length;
    const nextEdges = new EdgeChangeset([{ type: 'remove', id: 'e1-2' }]).applyTo(edges);
    expect(nextEdges).toHaveLength(edgesLength - 1);
    expect(edges).toHaveLength(edgesLength);
  });

  it('removes multiple nodes/edges without mutating the input', () => {
    const nodesLength = nodes.length;
    const nodeChanges: NodeChange[] = [
      { type: 'remove', id: '1' },
      { type: 'remove', id: '2' },
    ];
    expect(new NodeChangeset(nodeChanges).applyTo(nodes)).toHaveLength(nodesLength - nodeChanges.length);
    expect(nodes).toHaveLength(nodesLength);

    const edgesLength = edges.length;
    const edgeChanges: EdgeChange[] = [
      { type: 'remove', id: 'e1-2' },
      { type: 'remove', id: 'e1-3' },
    ];
    expect(new EdgeChangeset(edgeChanges).applyTo(edges)).toHaveLength(edgesLength - edgeChanges.length);
    expect(edges).toHaveLength(edgesLength);
  });

  it('selects a node/edge', () => {
    const nextNodes = new NodeChangeset([{ type: 'select', id: '1', selected: true }]).applyTo(nodes);
    expect(nextNodes[0].selected).toBe(true);

    const nextEdges = new EdgeChangeset([{ type: 'select', id: 'e1-2', selected: true }]).applyTo(edges);
    expect(nextEdges[0].selected).toBe(true);
  });

  it('deselects a node/edge', () => {
    const nextNodes = new NodeChangeset([{ type: 'select', id: '1', selected: false }]).applyTo(
      nodes.map((n) => ({ ...n, selected: true }))
    );
    expect(nextNodes[0].selected).toBe(false);
    expect(nextNodes[1].selected).toBe(true);

    const nextEdges = new EdgeChangeset([{ type: 'select', id: 'e1-2', selected: false }]).applyTo(
      edges.map((e) => ({ ...e, selected: true }))
    );
    expect(nextEdges[0].selected).toBe(false);
    expect(nextEdges[1].selected).toBe(true);
  });

  it('updates node position', () => {
    const newPosition: XYPosition = { x: 100, y: 100 };
    const nextNodes = new NodeChangeset([{ type: 'position', id: '1', position: newPosition }]).applyTo(nodes);

    expect(nextNodes[0].position).toEqual(newPosition);
  });

  it('updates node dimensions', () => {
    const dimensions = { width: 200, height: 200 };
    const nextNodes = new NodeChangeset([{ type: 'dimensions', id: '1', dimensions }]).applyTo(nodes);

    expect(nodes[0].measured).toBeUndefined();
    expect(nextNodes[0].measured).toEqual(dimensions);
    expect(nextNodes[0].width).toBeUndefined();
    expect(nextNodes[0].height).toBeUndefined();
  });

  it('updates node position and dimensions', () => {
    const newPosition: XYPosition = { x: 100, y: 100 };
    const dimensions = { width: 200, height: 200 };
    const nextNodes = new NodeChangeset([
      { type: 'position', id: '1', position: newPosition },
      { type: 'dimensions', id: '1', dimensions },
    ]).applyTo(nodes);

    expect(nextNodes[0].position).toEqual(newPosition);
    expect(nextNodes[0].measured).toEqual(dimensions);
  });

  it('replaces nodes/edges', () => {
    const nextNodes = new NodeChangeset([{ type: 'replace', id: nodes[0].id, item: nodes[1] }]).applyTo(nodes);
    expect(nodes).toHaveLength(4);
    expect(nextNodes).toHaveLength(4);
    expect(nextNodes[0]).toEqual(nodes[1]);

    const nextEdges = new EdgeChangeset([{ type: 'replace', id: edges[0].id, item: edges[1] }]).applyTo(edges);
    expect(edges).toHaveLength(3);
    expect(nextEdges).toHaveLength(3);
    expect(nextEdges[0]).toEqual(edges[1]);
  });
});
