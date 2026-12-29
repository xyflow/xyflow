import { describe, expect, it, vi } from 'vitest';

import type { EdgeBase } from '../../types';
import { addEdge } from './general';

const edges: EdgeBase[] = [
  { id: 'e1-2', source: '1', target: '2', animated: true },
  { id: 'e1-3', source: '1', target: '3' },
  { id: 'e2-3', source: '2', target: '3' },
];

describe('addEdge', () => {
  it('adds an edge', () => {
    const newEdge: EdgeBase = { id: 'new-edge-1-4', source: '1', target: '4' };

    expect(addEdge(newEdge, edges)).toEqual([...edges, newEdge]);
  });

  it('does not add an edge for an existing connection', () => {
    const newEdge: EdgeBase = { id: 'new-edge-2-3', source: '2', target: '3' };

    expect(addEdge(newEdge, edges)).toBe(edges);
  });

  it('creates different ids for connections whose node and handle ids join to the same text', () => {
    const connections = [
      { source: '1', sourceHandle: '0', target: '2', targetHandle: null },
      { source: '10', sourceHandle: null, target: '2', targetHandle: null },
      { source: '10', sourceHandle: null, target: '2', targetHandle: null },
    ];
    const result = connections.reduce<EdgeBase[]>((acc, connection) => addEdge(connection, acc), []);

    expect(result.map((edge) => edge.id)).toEqual(['xy-edge__10-2', 'xy-edge__10-2-2']);
    expect(result.map((edge) => edge.source)).toEqual(['1', '10']);
  });

  it('uses the id of a custom getEdgeId unchanged', () => {
    const connection = { source: '1', sourceHandle: null, target: '4', targetHandle: null };

    expect(addEdge(connection, edges, { getEdgeId: () => 'e1-2' }).at(-1)?.id).toBe('e1-2');
  });

  it('reports an error and returns the edges unchanged when source or target is missing', () => {
    const onError = vi.fn();
    const invalidEdge = { id: 'invalid', source: '', target: '3' };

    expect(addEdge(invalidEdge, edges, { onError })).toBe(edges);
    expect(onError).toHaveBeenCalledWith('006', "Can't create edge. An edge needs a source and a target.");
  });
});
