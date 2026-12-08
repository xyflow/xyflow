import { describe, expect, it } from 'vitest';

import { parsePixelValue } from './general';

describe('parsePixelValue', () => {
  it('uses numbers as they are', () => {
    expect(parsePixelValue(240, 200)).toBe(240);
  });

  it('parses pixel strings', () => {
    expect(parsePixelValue('240px', 200)).toBe(240);
    expect(parsePixelValue('240', 200)).toBe(240);
    expect(parsePixelValue(' 240.5px ', 200)).toBe(240.5);
  });

  it('falls back for values that need measuring', () => {
    expect(parsePixelValue('50%', 200)).toBe(200);
    expect(parsePixelValue('10rem', 200)).toBe(200);
    expect(parsePixelValue('auto', 200)).toBe(200);
  });

  it('falls back for missing values', () => {
    expect(parsePixelValue(undefined, 200)).toBe(200);
    expect(parsePixelValue(null, 200)).toBe(200);
  });
});
