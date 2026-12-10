import { expect, type Locator } from '@playwright/test';

const NUMBER = String.raw`-?\d*\.?\d+(?:e[-+]?\d+)?`;
const MATCH_TRANSLATE = new RegExp(String.raw`translate\(\s*(${NUMBER})px(?:\s*,\s*(${NUMBER})px)?\s*\)`, 'i');
const MATCH_SCALE = new RegExp(String.raw`scale\(\s*(${NUMBER})\s*\)`, 'i');

/**
 * Parses an inline transform like "translate(590px, 324px) scale(2)".
 * Firefox and WebKit serialize a zero y translation as "translate(590px)", so a missing y means 0.
 */
export async function getTransform(element: Locator) {
  const transformString = await element.evaluate((el) => (el as HTMLElement).style.transform);
  const translate = transformString.match(MATCH_TRANSLATE);
  const scale = transformString.match(MATCH_SCALE);

  if (!translate || !scale) {
    throw new Error(`Could not parse transform "${transformString}"`);
  }

  return {
    translateX: parseFloat(translate[1]),
    translateY: translate[2] === undefined ? 0 : parseFloat(translate[2]),
    scale: parseFloat(scale[1]),
  };
}

/**
 * Asserts that `actual` is within `tolerance` (inclusive) of `expected`.
 * Useful for pixel positions that can differ slightly due to subpixel rounding.
 */
export function expectToBeWithin(actual: number, expected: number, tolerance = 1) {
  expect(
    Math.abs(actual - expected),
    `expected ${actual} to be within ${tolerance} of ${expected}`
  ).toBeLessThanOrEqual(tolerance);
}

/**
 * Asserts that `getValue` keeps returning `expected` for `duration` ms.
 * Use it for things that must not happen, a single check after a sleep would miss a late change.
 */
export async function expectToStay<T>(getValue: () => Promise<T>, expected: T, duration = 500) {
  const deadline = Date.now() + duration;
  let value: unknown;
  do {
    value = await getValue();
    expect(value).toEqual(expected);
    await new Promise((resolve) => setTimeout(resolve, 50));
  } while (Date.now() < deadline);
  value = await getValue();
  expect(value).toEqual(expected);
}

/** Checks the class directly, so it can be used with `expectToStay` */
export async function isSelected(locator: Locator) {
  return /\bselected\b/.test((await locator.getAttribute('class')) ?? '');
}
