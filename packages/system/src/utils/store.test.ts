import { afterEach, describe, expect, it, vi } from 'vitest';

import type { InternalNodeBase, InternalNodeUpdate, NodeBase } from '../types';

import { adoptUserNodes, updateNodeInternals } from './store';

type TestNode = NodeBase & { measured: { width: number; height: number } };

class DOMMatrixReadOnly {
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
    DOMMatrixReadOnly,
  });

  const nodeLookup = new Map<string, InternalNodeBase<TestNode>>();
  const parentLookup = new Map<string, Map<string, InternalNodeBase<TestNode>>>();
  adoptUserNodes<TestNode>(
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

  updateNodeInternals<InternalNodeBase<TestNode>>(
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

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('updateNodeInternals handle bounds', () => {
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
