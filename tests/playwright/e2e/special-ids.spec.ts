import { test, expect } from '@playwright/test';

import { FRAMEWORK } from './constants';

test('connects to the closest handle when the node ids contain quotes and backslashes', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/tests/generic/pane/connect-special-ids');

  const source = (await page.locator(`.${FRAMEWORK}-flow__handle.source`).boundingBox())!;
  const target = (await page.locator(`.${FRAMEWORK}-flow__handle.target`).boundingBox())!;

  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  // release next to the target handle, but inside of the connection radius
  await page.mouse.move(target.x + target.width / 2, target.y - 8, { steps: 10 });
  await page.mouse.up();

  await expect(page.locator(`.${FRAMEWORK}-flow__edge`)).toHaveCount(1);
  expect(errors).toEqual([]);
});
