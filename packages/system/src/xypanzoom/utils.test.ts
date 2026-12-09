import { describe, expect, it } from 'vitest';

import { shouldHandleWheel } from './utils';

const disabledWheelGestures = {
  panOnScroll: false,
  zoomOnScroll: false,
  zoomOnPinch: false,
  preventScrolling: false,
};

describe('shouldHandleWheel', () => {
  it('skips the wheel listener when every wheel gesture is disabled', () => {
    expect(shouldHandleWheel(disabledWheelGestures)).toBe(false);
  });

  it('binds the wheel listener for pan on scroll', () => {
    expect(shouldHandleWheel({ ...disabledWheelGestures, panOnScroll: true })).toBe(true);
  });

  it('binds the wheel listener for zoom on scroll', () => {
    expect(shouldHandleWheel({ ...disabledWheelGestures, zoomOnScroll: true })).toBe(true);
  });

  it('binds the wheel listener for zoom on pinch', () => {
    expect(shouldHandleWheel({ ...disabledWheelGestures, zoomOnPinch: true })).toBe(true);
  });

  it('binds the wheel listener when page scrolling is prevented', () => {
    expect(shouldHandleWheel({ ...disabledWheelGestures, preventScrolling: true })).toBe(true);
  });
});
