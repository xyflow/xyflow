import { expect, test, type Page } from '@playwright/test';

import { FRAMEWORK } from './constants';
import { expectToBeWithin } from './utils';

async function setup(page: Page) {
  await page.goto('/tests/generic/nodes/resize-expand-parent');

  const parent = page.locator(`.${FRAMEWORK}-flow__node[data-id="parent"]`);
  const child = page.locator(`.${FRAMEWORK}-flow__node[data-id="child"]`);
  const handle = child.locator(`.${FRAMEWORK}-flow__resize-control.handle.top.left`);
  await expect(handle).toBeVisible();

  const parentBox = (await parent.boundingBox())!;
  const childBox = (await child.boundingBox())!;
  expectToBeWithin(childBox.x - parentBox.x, 20);

  const handleBox = (await handle.boundingBox())!;
  const start = { x: handleBox.x + handleBox.width / 2, y: handleBox.y + handleBox.height / 2 };

  return { parent, child, parentBox, childBox, start };
}

async function dragLeft(page: Page, start: { x: number; y: number }, distance: number) {
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - distance / 2, start.y, { steps: 5 });
  await page.mouse.move(start.x - distance, start.y, { steps: 5 });
  await page.mouse.up();
}

test.describe('NodeResizer', () => {
  test.skip(FRAMEWORK === 'svelte', 'Svelte NodeResizer does not support expandParent');

  test('moves a child with expandParent to the parent edge when resized to position 0', async ({ page }) => {
    const { child, parentBox, childBox, start } = await setup(page);

    // move the left edge of the child exactly onto the left edge of the parent (x = 0)
    await dragLeft(page, start, 20);

    const resizedBox = (await child.boundingBox())!;
    expectToBeWithin(resizedBox.width, childBox.width + 20);
    expectToBeWithin(resizedBox.x - parentBox.x, 0);
    // the right edge stays where it was
    expectToBeWithin(resizedBox.x + resizedBox.width, childBox.x + childBox.width);
  });

  test('expands the parent and clamps the child at 0 when resized past the parent edge', async ({ page }) => {
    const { parent, child, parentBox, childBox, start } = await setup(page);

    // move the left edge of the child 20px past the left edge of the parent
    await dragLeft(page, start, 40);

    const resizedParentBox = (await parent.boundingBox())!;
    const resizedBox = (await child.boundingBox())!;

    // the parent grows to the left by 20px, its right edge stays where it was
    expectToBeWithin(resizedParentBox.x, parentBox.x - 20);
    expectToBeWithin(resizedParentBox.x + resizedParentBox.width, parentBox.x + parentBox.width);
    // the child sits at the left edge of the parent and keeps its right edge
    expectToBeWithin(resizedBox.x - resizedParentBox.x, 0);
    expectToBeWithin(resizedBox.width, childBox.width + 40);
    expectToBeWithin(resizedBox.x + resizedBox.width, childBox.x + childBox.width);
  });
});

test.describe('NodeResizer touch', () => {
  test.use({ hasTouch: true });

  test('keeps resizing when the resizer props change during the gesture', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'touch gestures are dispatched through CDP');

    await page.goto('/tests/generic/nodes/touch-resize');

    const node = page.locator(`.${FRAMEWORK}-flow__node`);
    const handle = node.locator(`.${FRAMEWORK}-flow__resize-control.handle.bottom.right`);
    await expect(handle).toBeVisible();

    const handleBox = (await handle.boundingBox())!;
    const x = handleBox.x + handleBox.width / 2;
    const y = handleBox.y + handleBox.height / 2;

    const cdp = await page.context().newCDPSession(page);
    const touch = (type: string, touchPoints: { x: number; y: number }[]) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints });

    await touch('touchStart', [{ x, y }]);
    for (const distance of [20, 40, 60]) {
      await touch('touchMove', [{ x: x + distance, y: y + distance }]);
      // every step renders the node again before the next one starts
      await expect(node).toHaveCSS('width', `${100 + distance}px`);
    }
    await touch('touchEnd', []);

    await expect(page.getByTestId('finished-width')).toHaveText('160');
  });
});
