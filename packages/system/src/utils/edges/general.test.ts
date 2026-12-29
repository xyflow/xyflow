import { describe, expect, it, vi } from 'vitest';

import type { EdgeBase } from '../../types';
import { addEdge, reconnectEdge } from './general';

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

  it('reports an error and returns the edges unchanged when source or target is missing', () => {
    const onError = vi.fn();
    const invalidEdge = { id: 'invalid', source: '', target: '3' };

    expect(addEdge(invalidEdge, edges, { onError })).toBe(edges);
    expect(onError).toHaveBeenCalledWith('006', "Can't create edge. An edge needs a source and a target.");
  });
});

describe('reconnectEdge', () => {
  it('omits null sourceHandle and targetHandle like addEdge', () => {
    const oldEdge = edges[0];
    const result = reconnectEdge(
      oldEdge,
      { source: '1', target: '4', sourceHandle: null, targetHandle: null },
      edges
    );
    const updated = result.find((e) => e.target === '4');
    expect(updated).toBeDefined();
    expect('sourceHandle' in updated!).toBe(false);
    expect('targetHandle' in updated!).toBe(false);
  });
});
