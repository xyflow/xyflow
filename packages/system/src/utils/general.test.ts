import { describe, expect, it } from 'vitest';

import { getViewportForBounds } from './general';
import { getNodesBounds } from './graph';

describe('getViewportForBounds', () => {
  it('centers empty node bounds at unit zoom by default', () => {
    expect(getViewportForBounds(getNodesBounds([]), 800, 600)).toEqual({ x: 400, y: 300, zoom: 1 });
  });

  it('respects zoom limits when fitting a point', () => {
    const point = { x: 20, y: 10, width: 0, height: 0 };

    expect(getViewportForBounds(point, 800, 600, 2)).toEqual({ x: 360, y: 280, zoom: 2 });
    expect(getViewportForBounds(point, 800, 600, 0, 3)).toEqual({ x: 340, y: 270, zoom: 3 });
  });

  it('still fits the nonzero dimension of a line', () => {
    expect(getViewportForBounds({ x: 10, y: 0, width: 0, height: 300 }, 800, 600)).toEqual({
      x: 380,
      y: 0,
      zoom: 2,
    });
  });
});
