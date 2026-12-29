import { describe, expect, it } from 'vitest';

import { getViewportForBounds } from './general';

describe('getViewportForBounds', () => {
  const bounds = { x: 0, y: 0, width: 100, height: 100 };

  it('keeps both edges inside the viewport with an odd horizontal padding difference', () => {
    const viewport = getViewportForBounds(bounds, 101, 100, 0.5, 2, { left: 1 });
    expect(viewport).toEqual({ x: 1, y: 0, zoom: 1 });
  });

  it('preserves the top padding when shifting toward the top', () => {
    const viewport = getViewportForBounds(bounds, 100, 105, 0.5, 2, { top: 2, bottom: 3 });
    expect(viewport).toEqual({ x: 0, y: 2, zoom: 1 });
  });
});
