import { afterEach, describe, expect, it, vi } from 'vitest';

import type {
  CoordinateExtent,
  InternalNodeBase,
  InternalNodeUpdate,
  NodeBase,
  NodeLookup,
  NodeOrigin,
  ParentLookup,
} from '../types';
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

type HandleTestNode = NodeBase & { measured: { width: number; height: number } };

class ScaleDOMMatrixReadOnly {
  m22: number;

  constructor(transform: string) {
    const match = /scale\(([^)]+)\)/.exec(transform || '');
    this.m22 = match ? Number.parseFloat(match[1]) : 1;
  }
}

function measureHandleBounds({
  viewportScale = 1,
  paneOffsetWidth = 400,
  paneBoundingWidth = 400,
  nodeScreen = { left: 0, top: 0, width: 100, height: 50 },
  handleScreen = { left: 90, top: 20, width: 10, height: 10 },
} = {}) {
  vi.stubGlobal('window', {
    getComputedStyle: (element: { style?: { transform?: string } }) => ({
      transform: element.style?.transform || 'none',
    }),
    DOMMatrixReadOnly: ScaleDOMMatrixReadOnly,
  });

  const nodeLookup = new Map<string, InternalNodeBase<HandleTestNode>>();
  const parentLookup = new Map<string, Map<string, InternalNodeBase<HandleTestNode>>>();
  adoptUserNodes<HandleTestNode>(
    [{ id: 'n', data: { label: 'n' }, position: { x: 0, y: 0 }, measured: { width: 100, height: 50 } }],
    nodeLookup,
    parentLookup
  );

  const handle = {
    offsetWidth: 10,
    offsetHeight: 10,
    getBoundingClientRect: () => handleScreen,
    getAttribute: (name: string) => (name === 'data-handleid' ? 's' : 'right'),
  };

  const nodeElement = {
    offsetWidth: 100,
    offsetHeight: 50,
    getBoundingClientRect: () => nodeScreen,
    querySelectorAll: (selector: string) => (String(selector).includes('source') ? [handle] : []),
  };

  const viewportNode = {
    style: { transform: `translate(0px, 0px) scale(${viewportScale})` },
  };

  const domNode = {
    offsetWidth: paneOffsetWidth,
    getBoundingClientRect: () => ({ width: paneBoundingWidth, height: 300 }),
    querySelector: (selector: string) => (selector === '.xyflow__viewport' ? viewportNode : null),
  };

  updateNodeInternals<InternalNodeBase<HandleTestNode>>(
    new Map<string, InternalNodeUpdate>([
      ['n', { id: 'n', nodeElement: nodeElement as unknown as HTMLDivElement, force: true }],
    ]),
    nodeLookup,
    parentLookup,
    domNode as unknown as HTMLDivElement,
    [0, 0]
  );

  return nodeLookup.get('n')?.internals.handleBounds?.source?.[0];
}

describe('updateNodeInternals handle bounds', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps unscaled handle offsets when ancestor scale is 1', () => {
    const source = measureHandleBounds();

    expect(source?.x).toBe(90);
    expect(source?.y).toBe(20);
  });

  it('divides screen offsets by viewport zoom times ancestor scale', () => {
    // 600 / 400 = 1.5 ancestor scale; screen offset is 1.5x layout offset (90, 20)
    const source = measureHandleBounds({
      paneOffsetWidth: 400,
      paneBoundingWidth: 600,
      nodeScreen: { left: 0, top: 0, width: 150, height: 75 },
      handleScreen: { left: 135, top: 30, width: 15, height: 15 },
    });

    expect(source?.x).toBe(90);
    expect(source?.y).toBe(20);
  });

  it('composes viewport zoom with ancestor scale', () => {
    // viewport 0.5 x ancestor 2 = handleZoom 1; combined screen scale is 1
    const source = measureHandleBounds({
      viewportScale: 0.5,
      paneOffsetWidth: 400,
      paneBoundingWidth: 800,
      nodeScreen: { left: 0, top: 0, width: 100, height: 50 },
      handleScreen: { left: 90, top: 20, width: 10, height: 10 },
    });

    expect(source?.x).toBe(90);
    expect(source?.y).toBe(20);
  });

  it('treats a zero-width bounding rect as ancestor scale 1', () => {
    const source = measureHandleBounds({
      paneOffsetWidth: 400,
      paneBoundingWidth: 0,
    });

    expect(source?.x).toBe(90);
    expect(source?.y).toBe(20);
    expect(Number.isFinite(source?.x)).toBe(true);
    expect(Number.isFinite(source?.y)).toBe(true);
  });

  it('treats a zero offsetWidth as ancestor scale 1', () => {
    const source = measureHandleBounds({
      paneOffsetWidth: 0,
      paneBoundingWidth: 600,
    });

    expect(source?.x).toBe(90);
    expect(source?.y).toBe(20);
    expect(Number.isFinite(source?.x)).toBe(true);
    expect(Number.isFinite(source?.y)).toBe(true);
  });
});
