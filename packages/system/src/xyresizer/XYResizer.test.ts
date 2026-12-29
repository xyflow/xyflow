import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CoordinateExtent, NodeBase, NodeLookup, ParentLookup } from '../types';
import { adoptUserNodes, updateAbsolutePositions } from '../utils/store';
import { XYResizer, type XYResizerChange } from './XYResizer';

type DragHandler = (event: { sourceEvent: { touches: { clientX: number; clientY: number }[] } }) => void;

const dragHandlers = vi.hoisted(() => new Map<string, unknown>());

// there is no DOM in this environment, so we capture the drag handlers and call them directly
vi.mock('d3-drag', () => ({
  drag: () => {
    const behavior = {
      on: (type: string, handler: unknown) => {
        dragHandlers.set(type, handler);
        return behavior;
      },
    };
    return behavior;
  },
}));
vi.mock('d3-selection', () => ({ select: () => ({ call: () => {}, on: () => {} }) }));
vi.stubGlobal('MouseEvent', class {});

const flowExtent: CoordinateExtent = [
  [0, 0],
  [500, 400],
];

function setup(nodes: NodeBase[], nodeId: string) {
  const nodeLookup: NodeLookup = new Map();
  const parentLookup: ParentLookup = new Map();
  adoptUserNodes(nodes, nodeLookup, parentLookup, { nodeExtent: flowExtent });

  const onChange = vi.fn<(change: XYResizerChange) => void>();
  const resizer = XYResizer({
    domNode: {} as HTMLDivElement,
    nodeId,
    getStoreItems: () => ({
      nodeLookup,
      transform: [0, 0, 1],
      snapToGrid: false,
      nodeOrigin: [0, 0],
      nodeExtent: flowExtent,
      paneDomNode: null,
    }),
    onChange,
  });

  const resize = (controlPosition: 'top-left' | 'bottom-right') => {
    resizer.update({
      controlPosition,
      boundaries: { minWidth: 0, minHeight: 0, maxWidth: Number.MAX_VALUE, maxHeight: Number.MAX_VALUE },
      keepAspectRatio: false,
      onResizeStart: undefined,
      onResize: undefined,
      onResizeEnd: undefined,
      shouldResize: undefined,
    });
    (dragHandlers.get('start') as DragHandler)({ sourceEvent: { touches: [{ clientX: 0, clientY: 0 }] } });

    return (clientX: number, clientY: number) =>
      (dragHandlers.get('drag') as DragHandler)({ sourceEvent: { touches: [{ clientX, clientY }] } });
  };

  return { nodeLookup, parentLookup, onChange, resize };
}

const node = (id: string, x: number, y: number, rest?: Partial<NodeBase>): NodeBase => ({
  id,
  data: {},
  position: { x, y },
  measured: { width: 150, height: 80 },
  ...rest,
});

describe('XYResizer with nodeExtent', () => {
  afterEach(() => dragHandlers.clear());

  it('stops at the right and bottom of the nodeExtent', () => {
    const { onChange, resize } = setup([node('A', 300, 200)], 'A');

    resize('bottom-right')(200, 200);

    expect(onChange.mock.lastCall?.[0]).toEqual({ width: 200, height: 200 });
  });

  it('stops at the left and top of the nodeExtent', () => {
    const { onChange, resize } = setup([node('A', 100, 50)], 'A');

    resize('top-left')(-200, -200);

    expect(onChange.mock.lastCall?.[0]).toEqual({ x: 0, y: 0, width: 250, height: 130 });
  });

  it('applies the nodeExtent to the absolute position of a child node', () => {
    const parent = node('parent', 200, 100, { measured: { width: 200, height: 200 } });
    const { onChange, resize } = setup([parent, node('A', 100, 100, { parentId: 'parent' })], 'A');

    resize('bottom-right')(200, 200);

    expect(onChange.mock.lastCall?.[0]).toEqual({ width: 200, height: 200 });
  });

  it('follows a parent that moves while an expandParent child is resized', () => {
    const parent = node('parent', 200, 100, { measured: { width: 200, height: 200 } });
    const child = node('A', 0, 0, { parentId: 'parent', expandParent: true });
    const { nodeLookup, parentLookup, onChange, resize } = setup([parent, child], 'A');
    const drag = resize('top-left');

    drag(-100, -50);
    // the parent expands to the new top left corner of its child
    nodeLookup.get('parent')!.internals.userNode.position = { x: 100, y: 50 };
    nodeLookup.get('parent')!.position = { x: 100, y: 50 };
    updateAbsolutePositions(nodeLookup, parentLookup, { nodeExtent: flowExtent });
    drag(-300, -300);

    // x and y are relative to the moved parent, so this is the corner of the nodeExtent
    expect(onChange.mock.lastCall?.[0]).toMatchObject({ x: -100, y: -50, width: 350, height: 180 });
  });

  it('prefers the extent of the node over the nodeExtent', () => {
    const extent: CoordinateExtent = [
      [0, 0],
      [600, 400],
    ];
    const { onChange, resize } = setup([node('A', 300, 200, { extent })], 'A');

    resize('bottom-right')(400, 0);

    expect(onChange.mock.lastCall?.[0]).toEqual({ width: 300, height: 80 });
  });
});
