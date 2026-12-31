import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CoordinateExtent, InternalNodeUpdate, NodeBase, NodeLookup, NodeOrigin, ParentLookup } from '../types';
import { adoptUserNodes, updateNodeInternals } from './store';

function setup(nodes: NodeBase[], options?: Parameters<typeof adoptUserNodes>[3]) {
  const nodeLookup: NodeLookup = new Map();
  const parentLookup: ParentLookup = new Map();
  adoptUserNodes(nodes, nodeLookup, parentLookup, options);
  return nodeLookup;
}

describe('adoptUserNodes', () => {
  it('builds the node lookup', () => {
    const nodeLookup = setup([
      { id: '1', data: { label: 'node' }, position: { x: 250, y: 5 }, measured: { width: 100, height: 50 } },
    ]);

    expect(nodeLookup.size).toBe(1);
    expect(nodeLookup.get('1')).toHaveProperty('internals');
  });

  it('removes the automatic parent z-index when an unchanged node loses its last child', () => {
    const parent: NodeBase = { id: 'p', data: {}, position: { x: 0, y: 0 }, zIndex: 3, selected: true };
    const child: NodeBase = { id: 'c', data: {}, position: { x: 10, y: 10 }, parentId: parent.id };
    const options = { zIndexMode: 'auto' } as const;
    const nodeLookup: NodeLookup = new Map();
    const parentLookup: ParentLookup = new Map();

    adoptUserNodes([parent, child], nodeLookup, parentLookup, options);
    const before = nodeLookup.get(parent.id)!.internals;
    adoptUserNodes([parent], nodeLookup, parentLookup, options);
    const after = nodeLookup.get(parent.id)!.internals;

    expect(after.z).toBe(setup([parent], options).get(parent.id)!.internals.z);
    expect(after.z).toBeLessThan(before.z);
  });

  it('keeps the stacking order when groups regain their children in reverse order', () => {
    const a: NodeBase = { id: 'a', data: {}, position: { x: 0, y: 0 } };
    const b: NodeBase = { ...a, id: 'b' };
    const childA: NodeBase = { ...a, id: 'A', parentId: a.id };
    const childB: NodeBase = { ...b, id: 'B', parentId: b.id };
    const nodeLookup: NodeLookup = new Map();
    const parentLookup: ParentLookup = new Map();
    const update = (nodes: NodeBase[]) => {
      adoptUserNodes(nodes, nodeLookup, parentLookup, { zIndexMode: 'auto' });
      return nodes.map(({ id }) => nodeLookup.get(id)!.internals.z);
    };

    const initial = update([a, childA, b, childB]);
    expect(update([a, b])).toEqual([0, 0]);
    update([a, b, childB]);
    expect(update([a, childA, b, childB])).toEqual(initial);
  });

  it('calculates positionAbsolute with nodeOrigin', () => {
    const nodeLookup = setup(
      [{ id: '1', data: { label: 'node' }, position: { x: 250, y: 5 }, measured: { width: 100, height: 50 } }],
      { nodeOrigin: [0.5, 0.5] }
    );

    expect(nodeLookup.get('1')?.internals.positionAbsolute).toEqual({ x: 250 - 100 / 2, y: 5 - 50 / 2 });
  });

  it('calculates positionAbsolute with nodeExtent', () => {
    const nodeExtent: CoordinateExtent = [
      [0, 0],
      [100, 100],
    ];
    const nodeLookup = setup(
      [{ id: '1', data: { label: 'node' }, position: { x: 500, y: 500 }, measured: { width: 50, height: 25 } }],
      { nodeExtent }
    );

    expect(nodeLookup.get('1')?.internals.positionAbsolute).toEqual({ x: 100 - 50, y: 100 - 25 });
  });

  it('calculates positionAbsolute for a sub flow', () => {
    const nodeLookup = setup([
      { id: '1', data: { label: 'node' }, position: { x: 100, y: 100 }, measured: { width: 100, height: 50 } },
      {
        id: '2',
        data: { label: 'child' },
        position: { x: 0, y: 0 },
        measured: { width: 100, height: 50 },
        parentId: '1',
      },
    ]);

    expect(nodeLookup.size).toBe(2);
    expect(nodeLookup.get('2')?.internals.positionAbsolute).toEqual({ x: 100, y: 100 });
  });

  it('calculates positionAbsolute for a sub flow with nodeOrigin', () => {
    const nodeOrigin: NodeOrigin = [0.5, 0.5];
    const nodeLookup = setup(
      [
        { id: '1', data: { label: 'node' }, position: { x: 100, y: 100 }, measured: { width: 100, height: 50 } },
        {
          id: '2',
          data: { label: 'child' },
          position: { x: 0, y: 0 },
          measured: { width: 100, height: 50 },
          parentId: '1',
        },
      ],
      { nodeOrigin }
    );

    const expectedParent = { x: 100 - 100 * 0.5, y: 100 - 50 * 0.5 };
    expect(nodeLookup.get('1')?.internals.positionAbsolute).toEqual(expectedParent);
    expect(nodeLookup.get('2')?.internals.positionAbsolute).toEqual({
      x: 0 - 100 * 0.5 + expectedParent.x,
      y: 0 - 50 * 0.5 + expectedParent.y,
    });
  });

  it('calculates positionAbsolute for a sub flow with nodeExtent', () => {
    const nodeExtent: CoordinateExtent = [
      [0, 0],
      [200, 200],
    ];
    const nodeLookup = setup(
      [
        { id: 'a', data: { label: 'node' }, position: { x: 500, y: 500 }, measured: { width: 100, height: 50 } },
        { id: 'b', data: { label: 'node' }, position: { x: 0, y: 0 }, measured: { width: 100, height: 50 } },
        {
          id: 'c',
          data: { label: 'child' },
          position: { x: 1000, y: 1000 },
          measured: { width: 100, height: 50 },
          parentId: 'a',
        },
      ],
      { nodeExtent }
    );

    // outside of the nodeExtent: gets clamped
    expect(nodeLookup.get('a')?.internals.positionAbsolute).toEqual({ x: 200 - 100, y: 200 - 50 });
    // inside of the nodeExtent: not affected
    expect(nodeLookup.get('b')?.internals.positionAbsolute).toEqual({ x: 0, y: 0 });
    // child outside of the nodeExtent: gets clamped as well
    expect(nodeLookup.get('c')?.internals.positionAbsolute).toEqual({ x: 200 - 100, y: 200 - 50 });
  });
});

describe('updateNodeInternals', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // Tests run in node, so we only stub the DOM APIs updateNodeInternals touches.
  function stubDom() {
    vi.stubGlobal('window', {
      getComputedStyle: () => ({ transform: 'matrix(1, 0, 0, 1, 0, 0)' }),
      DOMMatrixReadOnly: class {
        m22 = 1;
      },
    });

    const domNode = { querySelector: () => ({}) } as unknown as HTMLElement;
    const nodeElement = (width: number, height: number) =>
      ({
        offsetWidth: width,
        offsetHeight: height,
        getBoundingClientRect: () => ({ x: 0, y: 0, width, height }),
        querySelectorAll: () => [],
      }) as unknown as HTMLDivElement;

    return { domNode, nodeElement };
  }

  // Regression test for https://github.com/xyflow/xyflow/issues/5835
  // A node can reference a `parentId` that is absent from `nodeLookup` (for example the parent
  // was removed while the child's ResizeObserver still fires). This used to crash with a
  // `TypeError` because the missing parent was accessed.
  it('does not crash when a node parent is absent from nodeLookup', () => {
    const { domNode, nodeElement } = stubDom();
    const nodeLookup: NodeLookup = new Map();
    const parentLookup: ParentLookup = new Map();

    adoptUserNodes(
      [
        { id: 'parent', data: { label: 'parent' }, position: { x: 0, y: 0 }, measured: { width: 200, height: 200 } },
        {
          id: 'child',
          data: { label: 'child' },
          position: { x: 0, y: 0 },
          parentId: 'parent',
          extent: 'parent',
          measured: { width: 50, height: 50 },
        },
      ],
      nodeLookup,
      parentLookup
    );
    // the parent gets removed, but the child is still measured
    nodeLookup.delete('parent');
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const updates = new Map<string, InternalNodeUpdate>([
      ['child', { id: 'child', nodeElement: nodeElement(50, 50), force: true }],
    ]);

    expect(() => updateNodeInternals(updates, nodeLookup, parentLookup, domNode, [0, 0])).not.toThrow();
  });
});
