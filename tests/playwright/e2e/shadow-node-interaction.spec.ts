import { expect, test, type Locator, type Page } from '@playwright/test';

import { FRAMEWORK } from './constants';
import { expectToStay, getTransform } from './utils';

const NODE = `.${FRAMEWORK}-flow__node`;
const VIEWPORT = `.${FRAMEWORK}-flow__viewport`;

async function mountControl(node: Locator, className: string, marker: 'inner' | 'host' | 'light' = 'inner') {
  await node.evaluate(
    (element, { className, marker }) => {
      const host = document.createElement('div');
      host.style.cssText = 'position:absolute;inset:5px;overflow:hidden';
      const root = marker === 'light' ? host : host.attachShadow({ mode: 'open' });
      const control = document.createElement('div');
      control.dataset.testid = 'shadow-control';
      control.style.cssText = 'height:100%;overflow:auto;background:white';
      const content = document.createElement('div');
      content.style.height = '300px';
      content.textContent = 'control';
      control.append(content);
      (marker === 'host' ? host : control).className = className;
      root.append(control);
      element.append(host);
    },
    { className, marker }
  );
  return node.getByTestId('shadow-control');
}

async function dragControl(page: Page, control: Locator) {
  await control.hover();
  const box = (await control.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.down();
  await page.mouse.move(x + 70, y + 50, { steps: 10 });
  await page.mouse.up();
}

const getPosition = (node: Locator) => node.evaluate((element) => (element as HTMLElement).style.transform);

test.describe('Interaction markers in custom nodes', () => {
  for (const marker of ['inner', 'host', 'light'] as const) {
    test(`nokey on ${marker} blocks node movement and deletion from the control`, async ({ page }) => {
      await page.goto('/tests/generic/nodes/general');
      const node = page.locator(`${NODE}[data-id="Node-1"]`);
      await node.click();
      await expect(node).toHaveClass(/selected/);
      const control = await mountControl(node, 'nokey', marker);
      await control.evaluate((element) => (element.tabIndex = 0));
      const before = await getPosition(node);
      await control.press('ArrowRight');
      await expectToStay(() => getPosition(node), before);
      await control.press('d');
      await expectToStay(() => node.count(), 1);
      await node.press('ArrowRight');
      await expect.poll(() => getPosition(node)).not.toBe(before);
    });

    test(`nokey on ${marker} lets the control receive Shift+pointerdown`, async ({ page }) => {
      await page.goto('/tests/generic/nodes/general');
      const node = page.locator(`${NODE}[data-id="Node-1"]`);
      await expect(node).toBeVisible();
      const control = await mountControl(node, 'nokey', marker);
      await control.evaluate((element) => {
        element.addEventListener('pointerdown', () => element.setAttribute('data-pressed', 'true'));
      });
      await page.keyboard.down('Shift');
      await expect(page.locator(`.${FRAMEWORK}-flow__pane`)).toHaveClass(/selection/);
      await control.click();
      await page.keyboard.up('Shift');
      await expect(control).toHaveAttribute('data-pressed', 'true');
    });

    test(`nodrag on ${marker} prevents node dragging`, async ({ page }) => {
      await page.goto('/tests/generic/pane/interaction');
      const node = page.locator(`${NODE}[data-id="a"]`);
      await expect(node).toBeVisible();
      const control = await mountControl(node, 'nodrag', marker);
      const before = await getPosition(node);
      await dragControl(page, control);
      await expectToStay(() => getPosition(node), before);
    });

    test(`nopan on ${marker} prevents viewport panning`, async ({ page }) => {
      await page.goto('/tests/generic/nodes/general');
      const node = page.locator(`${NODE}[data-id="notDraggable"]`);
      await expect(node).toBeVisible();
      const control = await mountControl(node, 'nopan', marker);
      const viewport = page.locator(VIEWPORT);
      const before = await getTransform(viewport);
      await dragControl(page, control);
      await expectToStay(() => getTransform(viewport), before);
    });

    test(`nowheel on ${marker} permits scrolling without zooming`, async ({ page }) => {
      await page.goto('/tests/generic/pane/interaction');
      const node = page.locator(`${NODE}[data-id="a"]`);
      await expect(node).toBeVisible();
      const control = await mountControl(node, 'nowheel', marker);
      const viewport = page.locator(VIEWPORT);
      const before = await getTransform(viewport);
      await control.hover();
      await page.mouse.wheel(0, 100);
      await expect.poll(() => control.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      await expectToStay(() => getTransform(viewport), before);
    });

    test(`dragHandle on ${marker} starts dragging`, async ({ page }) => {
      await page.goto('/tests/generic/nodes/general');
      const node = page.locator(`${NODE}[data-id="drag-handle"]`);
      await expect(node).toBeVisible();
      const control = await mountControl(node, 'custom-drag-handle', marker);
      const before = await getPosition(node);
      await dragControl(page, control);
      await expect.poll(() => getPosition(node)).not.toBe(before);
    });
  }

  test('nowheel inside a shadow root prevents panOnScroll', async ({ page }) => {
    await page.goto('/tests/generic/pane/non-defaults');
    const node = page.locator(`${NODE}[data-id="3"]`);
    await expect(node).toBeVisible();
    const control = await mountControl(node, 'nowheel');
    const viewport = page.locator(VIEWPORT);
    const before = await getTransform(viewport);
    await control.hover();
    await page.mouse.wheel(0, 100);
    await expect.poll(() => control.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await expectToStay(() => getTransform(viewport), before);
  });

  test('an outer nowheel marker does not disable zoom inside a shadow-root flow', async ({ page }) => {
    await page.goto('/examples/shadow-dom');
    const pane = page.locator(`.${FRAMEWORK}-flow__pane`);
    const viewport = page.locator(VIEWPORT);
    await pane.evaluate((element) => (element.getRootNode() as ShadowRoot).host.classList.add('nowheel'));
    await pane.hover();
    const before = await getTransform(viewport);
    await page.mouse.wheel(0, -100);
    await expect.poll(async () => (await getTransform(viewport)).scale).toBeGreaterThan(before.scale);
  });

  test('a drag handle outside the node does not start dragging', async ({ page }) => {
    await page.goto('/tests/generic/nodes/general');
    const node = page.locator(`${NODE}[data-id="drag-handle"]`);
    await expect(node).toBeVisible();
    await node.evaluate((element) => element.parentElement!.classList.add('custom-drag-handle'));
    const control = await mountControl(node, '');
    const before = await getPosition(node);
    await dragControl(page, control);
    await expectToStay(() => getPosition(node), before);
  });
});
