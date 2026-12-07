import { test, expect, type Locator, type Page } from '@playwright/test';

import { FRAMEWORK } from './constants';
import { getTransform } from './utils';

const PANE = `.${FRAMEWORK}-flow__pane`;
const VIEWPORT = `.${FRAMEWORK}-flow__viewport`;
const NODE = `.${FRAMEWORK}-flow__node`;
const CONTROLS = `.${FRAMEWORK}-flow__controls`;

const getScale = async (page: Page) => (await getTransform(page.locator(VIEWPORT))).scale;

async function isInsidePane(page: Page, locator: Locator) {
  const pane = (await page.locator(PANE).boundingBox())!;
  const box = (await locator.boundingBox())!;

  return (
    box.x >= pane.x &&
    box.y >= pane.y &&
    box.x + box.width <= pane.x + pane.width &&
    box.y + box.height <= pane.y + pane.height
  );
}

// Position of a node in flow coordinates (the screen position also changes when the pane gets panned)
const getNodePosition = (node: Locator) => node.evaluate((element) => (element as HTMLElement).style.transform);

// A locked node gets `pointer-events: none`, so we click its position like a user would
async function clickNode(page: Page, node: Locator) {
  const box = (await node.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function dragNode(page: Page, node: Locator, delta: { x: number; y: number }) {
  const box = (await node.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + delta.x, box.y + box.height / 2 + delta.y, { steps: 10 });
  await page.mouse.up();
}

test.describe('Controls', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tests/generic/components/controls');
    await expect(page.locator(NODE).first()).toBeVisible();
  });

  test('renders the control buttons', async ({ page }) => {
    for (const button of ['zoomin', 'zoomout', 'fitview', 'interactive']) {
      await expect(page.locator(`${CONTROLS}-${button}`)).toBeVisible();
    }
  });

  test('zooms in', async ({ page }) => {
    await page.locator(`${CONTROLS}-zoomin`).click();

    await expect.poll(() => getScale(page)).toBeGreaterThan(1);
  });

  test('zooms out', async ({ page }) => {
    await page.locator(`${CONTROLS}-zoomout`).click();

    await expect.poll(() => getScale(page)).toBeLessThan(1);
  });

  test('fits the view', async ({ page }) => {
    const nodeOutsideOfView = page.locator(`${NODE}[data-id="b"]`);
    expect(await isInsidePane(page, nodeOutsideOfView)).toBe(false);

    await page.locator(`${CONTROLS}-fitview`).click();

    await expect.poll(() => isInsidePane(page, nodeOutsideOfView)).toBe(true);
    await expect.poll(() => isInsidePane(page, page.locator(`${NODE}[data-id="a"]`))).toBe(true);
  });

  test('toggles the interactivity', async ({ page }) => {
    const node = page.locator(`${NODE}[data-id="a"]`);
    const interactive = page.locator(`${CONTROLS}-interactive`);

    const positionBefore = await getNodePosition(node);

    // locked: nodes can't be selected or dragged
    await interactive.click();
    await clickNode(page, node);
    await page.waitForTimeout(100);
    await expect(node).not.toHaveClass(/selected/);

    await dragNode(page, node, { x: 100, y: 100 });
    expect(await getNodePosition(node)).toBe(positionBefore);

    // unlocked again
    await interactive.click();
    await clickNode(page, node);
    await expect(node).toHaveClass(/selected/);

    await dragNode(page, node, { x: 100, y: 100 });
    expect(await getNodePosition(node)).not.toBe(positionBefore);
  });
});
