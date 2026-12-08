import { test, expect, type Page } from '@playwright/test';

import { FRAMEWORK } from './constants';

const PANE = `.${FRAMEWORK}-flow__pane`;
const NODE = `.${FRAMEWORK}-flow__node`;
const MINIMAP = `.${FRAMEWORK}-flow__minimap`;
const MINIMAP_NODE = `${MINIMAP}-node`;
const MINIMAP_MASK = `${MINIMAP}-mask`;

const getMaskPath = (page: Page) => page.locator(MINIMAP_MASK).getAttribute('d');

async function drag(page: Page, from: { x: number; y: number }, delta: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + delta.x, from.y + delta.y, { steps: 10 });
  await page.mouse.up();
}

async function getEmptySpot(page: Page) {
  const pane = (await page.locator(PANE).boundingBox())!;
  return { x: pane.x + 700, y: pane.y + 500 };
}

test.describe('MiniMap', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tests/generic/components/minimap');
    await expect(page.locator(NODE).first()).toBeVisible();
  });

  test('renders the minimap with a viewport mask', async ({ page }) => {
    await expect(page.locator(MINIMAP)).toBeVisible();
    await expect(page.locator(MINIMAP_MASK)).toBeAttached();
  });

  test('renders one minimap node per visible node', async ({ page }) => {
    // the config has a third, hidden node that is neither rendered in the flow nor in the minimap
    await expect(page.locator(NODE)).toHaveCount(2);
    await expect(page.locator(MINIMAP_NODE)).toHaveCount(2);
  });

  test('moves the minimap node when a node is dragged', async ({ page }) => {
    const minimapNode = page.locator(MINIMAP_NODE).first();
    await expect(minimapNode).toHaveAttribute('x', '100');
    await expect(minimapNode).toHaveAttribute('y', '100');

    const node = (await page.locator(`${NODE}[data-id="a"]`).boundingBox())!;
    await drag(page, { x: node.x + node.width / 2, y: node.y + node.height / 2 }, { x: 100, y: 50 });

    // minimap nodes are positioned in flow coordinates
    await expect(minimapNode).toHaveAttribute('x', '200');
    await expect(minimapNode).toHaveAttribute('y', '150');
  });

  test('updates the viewport mask when the pane is dragged', async ({ page }) => {
    const maskBefore = await getMaskPath(page);

    await drag(page, await getEmptySpot(page), { x: 100, y: 50 });

    await expect.poll(() => getMaskPath(page)).not.toBe(maskBefore);
  });

  test('updates the viewport mask when the pane is zoomed', async ({ page }) => {
    const maskBefore = await getMaskPath(page);

    const emptySpot = await getEmptySpot(page);
    await page.mouse.move(emptySpot.x, emptySpot.y);
    await page.mouse.wheel(0, -100);

    await expect.poll(() => getMaskPath(page)).not.toBe(maskBefore);
  });
});

test.describe('MiniMap size', () => {
  async function getViewBox(page: Page) {
    return (await page.locator(`${MINIMAP}-svg`).getAttribute('viewBox'))!.split(' ').map(Number);
  }

  test('uses the width and height props for the minimap svg', async ({ page }) => {
    await page.goto('/tests/generic/components/minimap-size');

    const svg = page.locator(`${MINIMAP}-svg`);
    await expect(page.locator(MINIMAP_NODE)).toHaveCount(2);
    await expect(svg).toHaveAttribute('width', '240');
    await expect(svg).toHaveAttribute('height', '180');

    const viewBox = await getViewBox(page);
    expect(viewBox).toHaveLength(4);
    viewBox.forEach((value) => expect(value).not.toBeNaN());
  });

  test('supports string width and height in the style prop', async ({ page }) => {
    test.skip(FRAMEWORK === 'svelte', 'Svelte only reads the minimap size from the `width` and `height` props');

    await page.goto('/tests/generic/components/minimap-style-dimensions');

    const svg = page.locator(`${MINIMAP}-svg`);
    await expect(page.locator(MINIMAP_NODE)).toHaveCount(2);
    await expect(svg).toHaveAttribute('width', '240');
    await expect(svg).toHaveAttribute('height', '180');

    const viewBox = await getViewBox(page);
    expect(viewBox).toHaveLength(4);
    viewBox.forEach((value) => expect(value).not.toBeNaN());
  });
});
