import { expect, test } from '@playwright/test';

import { FRAMEWORK } from './constants';

test.describe('Shadow DOM node clicks', () => {
  test.skip(FRAMEWORK !== 'react', 'Uses the React Shadow DOM example');

  test.beforeEach(async ({ page }) => {
    await page.goto('/examples/shadow-dom');
  });

  test('selects a node and calls onNodeClick', async ({ page }) => {
    const node = page.locator('.react-flow__node').getByText('Node A');
    await node.click();

    await expect(page.getByTestId('last-click')).toHaveText('Node a');
    await expect(page.locator('.react-flow__node')).toHaveClass(/selected/);
  });

  test('still suppresses a click when the mouse is released outside the node', async ({ page }) => {
    const node = page.locator('.react-flow__node');
    await expect(node).toBeVisible();
    const box = (await node.boundingBox())!;
    const right = box.x + box.width;
    const y = box.y + box.height / 2;

    await page.mouse.move(right - 2, y);
    await page.mouse.down();
    await page.mouse.move(right + 6, y);
    await page.mouse.up();

    await expect(page.getByTestId('last-click')).toHaveText('No clicks');
    await expect(node).not.toHaveClass(/selected/);
  });
});
