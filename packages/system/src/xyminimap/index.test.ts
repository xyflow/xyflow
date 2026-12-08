import { describe, expect, it } from 'vitest';

import { getMinimapDimension } from '.';

describe('getMinimapDimension', () => {
  it('uses numbers as they are', () => {
    expect(getMinimapDimension(240, 200)).toBe(240);
  });

  it('parses pixel strings', () => {
    expect(getMinimapDimension('240px', 200)).toBe(240);
    expect(getMinimapDimension('240', 200)).toBe(240);
    expect(getMinimapDimension(' 240.5px ', 200)).toBe(240.5);
  });

  it('falls back for values that need measuring', () => {
    expect(getMinimapDimension('50%', 200)).toBe(200);
    expect(getMinimapDimension('10rem', 200)).toBe(200);
    expect(getMinimapDimension('auto', 200)).toBe(200);
  });

  it('falls back for missing values', () => {
    expect(getMinimapDimension(undefined, 200)).toBe(200);
    expect(getMinimapDimension(null, 200)).toBe(200);
  });
});
