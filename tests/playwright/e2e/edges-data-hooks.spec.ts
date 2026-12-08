import { expect, test } from '@playwright/test';

import { FRAMEWORK } from './constants';

test.describe('useEdgesData', () => {
  test('skips selection renders but updates for changed data', async ({ page }) => {
    await page.goto('/tests/generic/edges/data-updates');
    await expect(page.getByTestId('edge-data')).toHaveText('0');
    await expect(page.getByTestId('edges-data')).toHaveText('a-b:0,b-c:');
    await expect(page.locator(`.${FRAMEWORK}-flow__edge[data-id="a-b"]`)).toBeAttached();
    const renders = await page.getByTestId('data-renders').textContent();

    await page.getByRole('button', { name: 'Select observed edge', exact: true }).click();
    await expect(page.locator(`.${FRAMEWORK}-flow__edge[data-id="a-b"]`)).toHaveClass(/selected/);
    await expect(page.getByTestId('data-renders')).toHaveText(renders!);

    await page.getByRole('button', { name: 'Increment observed data', exact: true }).click();
    await expect(page.getByTestId('edge-data')).toHaveText('1');
    await expect(page.getByTestId('edges-data')).toHaveText('a-b:1,b-c:');
  });

  test('returns null for an unknown edge id', async ({ page }) => {
    await page.goto('/tests/generic/edges/data-updates');
    await expect(page.getByTestId('edge-data')).toHaveText('0');
    await expect(page.getByTestId('missing-edge-data')).toHaveText('null');
  });
});
