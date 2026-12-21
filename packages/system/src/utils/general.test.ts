import { describe, expect, it } from 'vitest';

import { parsePixelValue } from './general';

describe('parsePixelValue', () => {
  it('returns finite numbers directly', () => {
    expect(parsePixelValue(240, 100)).toBe(240);
    expect(parsePixelValue(0, 100)).toBe(0);
  });

  it('returns fallback for non-finite numbers', () => {
    expect(parsePixelValue(NaN, 100)).toBe(100);
    expect(parsePixelValue(Infinity, 100)).toBe(100);
    expect(parsePixelValue(-Infinity, 100)).toBe(100);
  });

  it('parses pixel strings and falls back on unsupported strings', () => {
    expect(parsePixelValue(' 240px ', 100)).toBe(240);
    expect(parsePixelValue('50%', 100)).toBe(100);
  });
});
