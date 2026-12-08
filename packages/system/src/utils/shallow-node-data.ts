import type { EdgeBase, NodeBase } from '../types';

type ElementData = Pick<NodeBase, 'id' | 'type' | 'data'> | Pick<EdgeBase, 'id' | 'type' | 'data'>;

export function shallowNodeData(a: ElementData | ElementData[] | null, b: ElementData | ElementData[] | null) {
  if (a === null || b === null) {
    return false;
  }

  const _a = Array.isArray(a) ? a : [a];
  const _b = Array.isArray(b) ? b : [b];

  if (_a.length !== _b.length) {
    return false;
  }

  for (let i = 0; i < _a.length; i++) {
    if (_a[i].id !== _b[i].id || _a[i].type !== _b[i].type || !Object.is(_a[i].data, _b[i].data)) {
      return false;
    }
  }

  return true;
}

/**
 * Compares the `id`, `type` and `data` of one or multiple edges.
 */
export const shallowEdgeData = shallowNodeData;
