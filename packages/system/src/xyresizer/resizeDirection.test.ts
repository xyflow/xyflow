import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { NodeBase, NodeLookup, NodeOrigin, ParentLookup } from '../types';
import { adoptUserNodes, updateAbsolutePositions } from '../utils/store';
import type { ControlPosition, ResizeControlDirection } from './types';
import { XYResizer } from './XYResizer';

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

const parent: NodeBase = {
  id: 'parent',
  position: { x: 300, y: 250 },
  measured: { width: 150, height: 80 },
  data: {},
};
const child: NodeBase = {
  id: 'child',
  parentId: 'parent',
  position: { x: 10, y: 20 },
  measured: { width: 20, height: 20 },
  data: {},
};

function resize(
  controlPosition: ControlPosition,
  resizeDirection: ResizeControlDirection,
  delta: { x: number; y: number },
  nodeOrigin: NodeOrigin = [0, 0]
) {
  const nodeLookup: NodeLookup = new Map();
  const parentLookup: ParentLookup = new Map();
  adoptUserNodes([parent, child], nodeLookup, parentLookup, { nodeOrigin });
  updateAbsolutePositions(nodeLookup, parentLookup, { nodeOrigin });

  const onChange = vi.fn();
  const onResize = vi.fn();

  XYResizer({
    domNode: {} as HTMLDivElement,
    nodeId: 'parent',
    getStoreItems: () => ({
      nodeLookup,
      transform: [0, 0, 1],
      snapToGrid: false,
      nodeOrigin,
      paneDomNode: null,
    }),
    onChange,
  }).update({
    controlPosition,
    boundaries: { minWidth: 10, minHeight: 10, maxWidth: Infinity, maxHeight: Infinity },
    keepAspectRatio: false,
    resizeDirection,
    onResizeStart: undefined,
    onResize,
    onResizeEnd: undefined,
    shouldResize: undefined,
  });

  (dragHandlers.get('start') as DragHandler)({ sourceEvent: { touches: [{ clientX: 0, clientY: 0 }] } });
  (dragHandlers.get('drag') as DragHandler)({ sourceEvent: { touches: [{ clientX: delta.x, clientY: delta.y }] } });

  return { onChange, onResize };
}

describe('XYResizer with a resizeDirection', () => {
  beforeEach(() => {
    vi.stubGlobal('MouseEvent', class {});
  });

  afterEach(() => {
    dragHandlers.clear();
    vi.unstubAllGlobals();
  });

  it('keeps the vertical position when a corner control only resizes horizontally', () => {
    const { onChange } = resize('top-left', 'horizontal', { x: -60, y: -80 });

    expect(onChange).toHaveBeenCalledWith({ x: 240, y: 250, width: 210, height: 80 }, [
      expect.objectContaining({ id: 'child', position: { x: 70, y: 20 } }),
    ]);
  });

  it('keeps the horizontal position when a corner control only resizes vertically', () => {
    const { onChange } = resize('top-left', 'vertical', { x: -60, y: -80 });

    expect(onChange).toHaveBeenCalledWith({ x: 300, y: 170, width: 150, height: 160 }, [
      expect.objectContaining({ id: 'child', position: { x: 10, y: 100 } }),
    ]);
  });

  it('keeps the vertical position with a node origin', () => {
    const { onChange } = resize('bottom-right', 'horizontal', { x: 60, y: 80 }, [0.5, 0.5]);

    expect(onChange.mock.calls[0][0]).toEqual({ x: 330, y: 250, width: 210, height: 80 });
  });

  it('does not report a resize when the pointer only moves on the other axis', () => {
    const { onChange, onResize } = resize('top-left', 'horizontal', { x: 0, y: -80 });

    expect(onChange).not.toHaveBeenCalled();
    expect(onResize).not.toHaveBeenCalled();
  });
});
