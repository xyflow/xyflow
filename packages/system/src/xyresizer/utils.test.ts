import { describe, expect, it } from 'vitest';

import type { CoordinateExtent } from '../types';
import type { ControlPosition } from './types';
import { getControlDirection, getDimensionsAfterResize } from './utils';

const boundaries = { minWidth: 100, minHeight: 50, maxWidth: 200, maxHeight: 100 };

function resize(
  size: { width: number; height: number },
  controlPosition: ControlPosition,
  [x, y]: [number, number],
  { keepAspectRatio = false, extent }: { keepAspectRatio?: boolean; extent?: CoordinateExtent } = {}
) {
  return getDimensionsAfterResize(
    { ...size, x: 0, y: 0, pointerX: 0, pointerY: 0, aspectRatio: size.width / size.height },
    getControlDirection(controlPosition),
    { x, y, xSnapped: x, ySnapped: y },
    boundaries,
    keepAspectRatio,
    [0, 0],
    extent
  );
}

describe('getDimensionsAfterResize', () => {
  it('stops at the limits', () => {
    const size = { width: 150, height: 80 };

    expect(resize(size, 'bottom-right', [-100, -100])).toEqual({ x: 0, y: 0, width: 100, height: 50 });
    expect(resize(size, 'bottom-right', [100, 100])).toEqual({ x: 0, y: 0, width: 200, height: 100 });
    expect(resize(size, 'top-left', [100, 100])).toEqual({ x: 50, y: 30, width: 100, height: 50 });
  });

  it('resizes a node that is smaller than its limits to the minimum size', () => {
    const size = { width: 60, height: 20 };

    expect(resize(size, 'bottom-right', [10, 10])).toEqual({ x: 0, y: 0, width: 100, height: 50 });
    expect(resize(size, 'top-left', [-10, -10])).toEqual({ x: -40, y: -30, width: 100, height: 50 });
  });

  it('resizes a node that is larger than its limits to the maximum size', () => {
    const size = { width: 300, height: 150 };

    expect(resize(size, 'bottom-right', [-10, -10])).toEqual({ x: 0, y: 0, width: 200, height: 100 });
    expect(resize(size, 'top-left', [10, 10])).toEqual({ x: 100, y: 50, width: 200, height: 100 });
  });

  it('keeps the size of the side that is not being resized', () => {
    expect(resize({ width: 60, height: 60 }, 'bottom', [0, 10])).toEqual({ x: 0, y: 0, width: 60, height: 70 });
    expect(resize({ width: 120, height: 20 }, 'right', [10, 0])).toEqual({ x: 0, y: 0, width: 130, height: 20 });
  });

  it('keeps the aspect ratio of a node that is smaller than its limits', () => {
    const size = { width: 60, height: 40 };

    expect(resize(size, 'right', [1, 0], { keepAspectRatio: true })).toMatchObject({ width: 100, height: 200 / 3 });
    expect(resize(size, 'bottom-right', [1, 1], { keepAspectRatio: true })).toMatchObject({
      width: 100,
      height: 200 / 3,
    });
  });

  it('does not grow a node beyond its extent to reach the minimum size', () => {
    const extent: CoordinateExtent = [
      [0, 0],
      [80, 80],
    ];

    expect(resize({ width: 60, height: 60 }, 'right', [1, 0], { extent })).toMatchObject({ width: 80, height: 60 });
  });
});
