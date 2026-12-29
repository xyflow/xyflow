import { describe, expect, it, vi } from 'vitest';

import { Position, type EdgeBase } from '../../types';
import { getBezierPath } from './bezier-edge';
import { getEdgeCenter } from './general';
import { getSmoothStepPath } from './smoothstep-edge';
import { getEdgeFocusCenter, isPointInViewport } from './focus';

const baseCoords = {
  sourceX: 0,
  sourceY: 0,
  targetX: 200,
  targetY: 100,
  sourcePosition: Position.Right,
  targetPosition: Position.Left,
};

const baseEdge: EdgeBase = {
  id: 'e1-2',
  source: '1',
  target: '2',
};

describe('isPointInViewport', () => {
  it('detects points inside and outside an unpanned viewport including boundaries', () => {
    const viewport = { width: 400, height: 300, transform: [0, 0, 1] as [number, number, number] };

    expect(isPointInViewport({ x: 100, y: 150 }, viewport)).toBe(true);
    expect(isPointInViewport({ x: 0, y: 0 }, viewport)).toBe(true);
    expect(isPointInViewport({ x: 400, y: 300 }, viewport)).toBe(true);

    expect(isPointInViewport({ x: -1, y: 150 }, viewport)).toBe(false);
    expect(isPointInViewport({ x: 401, y: 150 }, viewport)).toBe(false);
    expect(isPointInViewport({ x: 100, y: -1 }, viewport)).toBe(false);
    expect(isPointInViewport({ x: 100, y: 301 }, viewport)).toBe(false);
  });

  it('accounts for pan and zoom transform', () => {
    // At translate (-100, -50) and zoom 2 with 400x200 viewport:
    // visible flow X is [50, 250], visible flow Y is [25, 125]
    const viewport = { width: 400, height: 200, transform: [-100, -50, 2] as [number, number, number] };

    expect(isPointInViewport({ x: 150, y: 75 }, viewport)).toBe(true);
    expect(isPointInViewport({ x: 50, y: 25 }, viewport)).toBe(true);
    expect(isPointInViewport({ x: 250, y: 125 }, viewport)).toBe(true);
    expect(isPointInViewport({ x: 49, y: 75 }, viewport)).toBe(false);
    expect(isPointInViewport({ x: 251, y: 75 }, viewport)).toBe(false);
  });

  it('returns false when viewport dimensions or zoom are non-positive', () => {
    expect(isPointInViewport({ x: 0, y: 0 }, { width: 0, height: 200, transform: [0, 0, 1] })).toBe(false);
    expect(isPointInViewport({ x: 0, y: 0 }, { width: 200, height: 0, transform: [0, 0, 1] })).toBe(false);
    expect(isPointInViewport({ x: 0, y: 0 }, { width: 200, height: 200, transform: [0, 0, 0] })).toBe(false);
  });
});

describe('getEdgeFocusCenter', () => {
  it('returns null when autoPanOnEdgeFocus is false', () => {
    expect(
      getEdgeFocusCenter({
        edge: baseEdge,
        ...baseCoords,
        autoPanOnEdgeFocus: false,
      })
    ).toBeNull();
  });

  it('computes center for default/bezier edges and forwards curvature', () => {
    const [, expectedX, expectedY] = getBezierPath({ ...baseCoords, curvature: 0.5 });

    expect(
      getEdgeFocusCenter({
        edge: { ...baseEdge, type: 'default' },
        ...baseCoords,
        autoPanOnEdgeFocus: true,
        pathOptions: { curvature: 0.5 },
      })
    ).toEqual({ x: expectedX, y: expectedY });
  });

  it('computes center for smoothstep and step edges with pathOptions', () => {
    const [, smoothX, smoothY] = getSmoothStepPath({ ...baseCoords, offset: 30, stepPosition: 0.25 });
    expect(
      getEdgeFocusCenter({
        edge: { ...baseEdge, type: 'smoothstep' },
        ...baseCoords,
        autoPanOnEdgeFocus: true,
        pathOptions: { offset: 30, stepPosition: 0.25 },
      })
    ).toEqual({ x: smoothX, y: smoothY });

    const [, stepX, stepY] = getSmoothStepPath({ ...baseCoords, offset: 15, borderRadius: 0 });
    expect(
      getEdgeFocusCenter({
        edge: { ...baseEdge, type: 'step' },
        ...baseCoords,
        autoPanOnEdgeFocus: true,
        pathOptions: { offset: 15 },
      })
    ).toEqual({ x: stepX, y: stepY });
  });

  it('falls back to endpoint midpoint for straight and custom edge types', () => {
    const [centerX, centerY] = getEdgeCenter(baseCoords);

    expect(
      getEdgeFocusCenter({
        edge: { ...baseEdge, type: 'straight' },
        ...baseCoords,
        autoPanOnEdgeFocus: true,
      })
    ).toEqual({ x: centerX, y: centerY });

    expect(
      getEdgeFocusCenter({
        edge: { ...baseEdge, type: 'custom-edge' },
        ...baseCoords,
        autoPanOnEdgeFocus: true,
      })
    ).toEqual({ x: centerX, y: centerY });
  });

  it('supports a custom callback and skips panning when it returns nullish or non-finite values', () => {
    const callback = vi.fn(() => ({ x: 42, y: 84 }));

    expect(
      getEdgeFocusCenter({
        edge: baseEdge,
        ...baseCoords,
        autoPanOnEdgeFocus: callback,
      })
    ).toEqual({ x: 42, y: 84 });
    expect(callback).toHaveBeenCalledWith(baseEdge);

    expect(
      getEdgeFocusCenter({
        edge: baseEdge,
        ...baseCoords,
        autoPanOnEdgeFocus: () => null,
      })
    ).toBeNull();

    expect(
      getEdgeFocusCenter({
        edge: baseEdge,
        ...baseCoords,
        autoPanOnEdgeFocus: () => undefined,
      })
    ).toBeNull();

    expect(
      getEdgeFocusCenter({
        edge: baseEdge,
        ...baseCoords,
        autoPanOnEdgeFocus: () => ({ x: Number.NaN, y: 10 }),
      })
    ).toBeNull();
  });
});
