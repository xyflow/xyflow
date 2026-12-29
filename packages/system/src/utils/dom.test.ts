import { describe, expect, it } from 'vitest';

import { escapeAttributeValue } from './dom';

describe('escapeAttributeValue', () => {
  it('keeps ids without special characters', () => {
    expect(escapeAttributeValue('node-1 [a] (b) ü')).toBe('node-1 [a] (b) ü');
  });

  it('escapes quotes, backslashes and line breaks', () => {
    expect(escapeAttributeValue('C:\\flows\\"a"')).toBe('C:\\\\flows\\\\\\"a\\"');
    expect(escapeAttributeValue('a\nb')).toBe('a\\a b');
  });
});
