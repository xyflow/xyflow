import { test, expect, type Locator, type Page } from '@playwright/test';

import { FRAMEWORK } from './constants';
import { expectToStay, getTransform, isSelected } from './utils';

const PANE = `.${FRAMEWORK}-flow__pane`;
const VIEWPORT = `.${FRAMEWORK}-flow__viewport`;
const NODE = `.${FRAMEWORK}-flow__node`;
const EDGE = `.${FRAMEWORK}-flow__edge`;
const HANDLE = `.${FRAMEWORK}-flow__handle`;

const getScale = async (page: Page) => (await getTransform(page.locator(VIEWPORT))).scale;

// Position of a node in flow coordinates (the screen position also changes when the pane gets panned)
const getNodePosition = (node: Locator) => node.evaluate((element) => (element as HTMLElement).style.transform);

// Non-interactive elements get `pointer-events: none`, so we use the mouse like a user would instead of
// `locator.click()`, which waits until the element can receive pointer events
async function getCenter(locator: Locator) {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function getEmptySpot(page: Page) {
  const pane = (await page.locator(PANE).boundingBox())!;
  return { x: pane.x + 700, y: pane.y + 500 };
}

// Every interaction is tested with the default props and with
// nodesDraggable, nodesConnectable, elementsSelectable, zoomOnScroll and zoomOnDoubleClick set to false
for (const { example, enabled } of [
  { example: 'interaction', enabled: true },
  { example: 'interaction-disabled', enabled: false },
]) {
  test.describe(`Interaction (${enabled ? 'enabled' : 'disabled'})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`/tests/generic/pane/${example}`);
      await expect(page.locator(NODE).first()).toBeVisible();
    });

    test(`${enabled ? 'selects' : 'does not select'} a node by click`, async ({ page }) => {
      const node = page.locator(`${NODE}[data-id="a"]`);
      const center = await getCenter(node);
      await page.mouse.click(center.x, center.y);

      if (enabled) {
        await expect(node).toHaveClass(/selected/);
      } else {
        await expectToStay(() => isSelected(node), false);
      }
    });

    test(`${enabled ? 'selects' : 'does not select'} an edge by click`, async ({ page }) => {
      const edge = page.locator(`${EDGE}[data-id="ab"]`);
      // the center of the bounding box of the bezier edge lies on its path
      const center = await getCenter(edge);
      await page.mouse.click(center.x, center.y);

      if (enabled) {
        await expect(edge).toHaveClass(/selected/);
      } else {
        await expectToStay(() => isSelected(edge), false);
      }
    });

    test(`${enabled ? 'drags' : 'does not drag'} a node`, async ({ page }) => {
      const node = page.locator(`${NODE}[data-id="a"]`);
      const positionBefore = await getNodePosition(node);
      const center = await getCenter(node);

      await page.mouse.move(center.x, center.y);
      await page.mouse.down();
      await page.mouse.move(center.x + 100, center.y + 100, { steps: 10 });
      await page.mouse.up();

      if (enabled) {
        expect(await getNodePosition(node)).not.toBe(positionBefore);
      } else {
        expect(await getNodePosition(node)).toBe(positionBefore);
      }
    });

    test(`${enabled ? 'connects' : 'does not connect'} two nodes`, async ({ page }) => {
      const source = await getCenter(page.locator(`${HANDLE}.source[data-nodeid="b"]`));
      const target = await getCenter(page.locator(`${HANDLE}.target[data-nodeid="a"]`));

      await page.mouse.move(source.x, source.y);
      await page.mouse.down();
      await page.mouse.move(target.x, target.y, { steps: 10 });
      await page.mouse.up();

      await expect(page.locator(EDGE)).toHaveCount(enabled ? 2 : 1);
    });

    test(`${enabled ? 'zooms' : 'does not zoom'} on scroll`, async ({ page }) => {
      const emptySpot = await getEmptySpot(page);
      await page.mouse.move(emptySpot.x, emptySpot.y);
      await page.mouse.wheel(0, -100);

      if (enabled) {
        await expect.poll(() => getScale(page)).toBeGreaterThan(1);
      } else {
        await expectToStay(() => getScale(page), 1);
      }
    });

    test(`${enabled ? 'zooms' : 'does not zoom'} on double click`, async ({ page }) => {
      const emptySpot = await getEmptySpot(page);
      await page.mouse.dblclick(emptySpot.x, emptySpot.y);

      if (enabled) {
        await expect.poll(() => getScale(page)).toBeGreaterThan(1);
      } else {
        await expectToStay(() => getScale(page), 1);
      }
    });
  });
}

test.describe('Selection box started on a node', () => {
  const getSelectedNodes = (page: Page) =>
    page.locator(`${NODE}.selected`).evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-id')));

  for (const releasedFirst of ['mouse', 'selection key']) {
    test(`keeps the selection when the ${releasedFirst} is released first`, async ({ page }) => {
      await page.goto('/tests/generic/pane/interaction');
      await expect(page.locator(NODE).first()).toBeVisible();

      const start = await getCenter(page.locator(`${NODE}[data-id="a"]`));
      const emptySpot = await getEmptySpot(page);

      await page.keyboard.down('Shift');
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(emptySpot.x, emptySpot.y, { steps: 10 });

      await expect(page.locator(`${NODE}[data-id="b"]`)).toHaveClass(/selected/);
      const selectedNodes = await getSelectedNodes(page);

      if (releasedFirst === 'mouse') {
        await page.mouse.up();
        await page.keyboard.up('Shift');
      } else {
        await page.keyboard.up('Shift');
        await page.mouse.up();
      }

      // releasing the mouse dispatches a click on node a
      await expectToStay(() => getSelectedNodes(page), selectedNodes);

      // only that click is prevented, the next one unselects the nodes
      await page.mouse.click(emptySpot.x, emptySpot.y);
      await expect.poll(() => getSelectedNodes(page)).toEqual([]);
    });
  }
});
