import { test, expect, type Page } from '@playwright/test';
import { FRAMEWORK } from './constants';

test.skip(FRAMEWORK !== 'react', 'React specific middleware');

type RecordedChange = { id: string; type: string };
const calls = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { edgeMiddlewareCalls: RecordedChange[][]; edgeChangeCalls: RecordedChange[][] };
    return { middleware: w.edgeMiddlewareCalls.flat(), callback: w.edgeChangeCalls.flat() };
  });
const edge = (page: Page) => page.locator('.react-flow__edge[data-id="a-b"]');

for (const { name, query } of [
  { name: 'controlled', query: '' },
  { name: 'uncontrolled', query: '?uncontrolled' },
]) {
  test(`${name} edge selection and deletion can be filtered`, async ({ page }) => {
    await page.goto(`/tests/react/on-edges-change-middleware${query}`);
    await expect(edge(page)).toBeAttached();
    await edge(page).click();
    await expect
      .poll(async () => (await calls(page)).middleware)
      .toContainEqual({ id: 'a-b', type: 'select', selected: true });
    await expect(edge(page)).not.toHaveClass(/selected/);
    await page.getByRole('button', { name: 'Delete edge' }).click();
    await expect.poll(async () => (await calls(page)).middleware).toContainEqual({ id: 'a-b', type: 'remove' });
    await expect(edge(page)).toBeAttached();
    expect((await calls(page)).callback).toEqual([]);
    await page.getByRole('button', { name: 'Remove middleware' }).click();
    await edge(page).click();
    await expect(edge(page)).toHaveClass(/selected/);
    await page.getByRole('button', { name: 'Delete edge' }).click();
    await expect(edge(page)).not.toBeAttached();
  });
}

test('controlled edge queue can block replacements', async ({ page }) => {
  await page.goto('/tests/react/on-edges-change-middleware');
  await expect(edge(page)).toBeAttached();
  await page.getByRole('button', { name: 'Update edge' }).click();
  await expect
    .poll(async () => (await calls(page)).middleware)
    .toContainEqual(expect.objectContaining({ id: 'a-b', type: 'replace' }));
  await expect(edge(page)).toContainText('Original');
  expect((await calls(page)).callback).toEqual([]);
});

test('controlled edge queue forwards transformed replacements', async ({ page }) => {
  await page.goto('/tests/react/on-edges-change-middleware?mode=transform');
  await expect(edge(page)).toBeAttached();
  await page.getByRole('button', { name: 'Update edge' }).click();
  await expect(edge(page)).toContainText('Transformed');
  expect((await calls(page)).callback).toContainEqual(
    expect.objectContaining({ id: 'a-b', type: 'replace', item: expect.objectContaining({ label: 'Transformed' }) })
  );
});

test('controlled edge queue works without middleware', async ({ page }) => {
  await page.goto('/tests/react/on-edges-change-middleware?mode=none');
  await expect(edge(page)).toBeAttached();
  await page.getByRole('button', { name: 'Update edge' }).click();
  await expect(edge(page)).toContainText('Updated');
  expect((await calls(page)).middleware).toEqual([]);
});
