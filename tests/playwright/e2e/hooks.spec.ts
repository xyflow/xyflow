import { test, expect, type Page } from '@playwright/test';

import { FRAMEWORK } from './constants';

const PANE = `.${FRAMEWORK}-flow__pane`;
const NODE = `.${FRAMEWORK}-flow__node`;

// The probe node renders the hook results, see examples/{framework}/src/generic-tests/hooks
const output = (page: Page, name: string) => page.getByTestId(`hook-${name}`);

async function drag(page: Page, from: { x: number; y: number }, delta: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + delta.x, from.y + delta.y, { steps: 10 });
  await page.mouse.up();
}

async function dragPane(page: Page, delta: { x: number; y: number }) {
  const pane = (await page.locator(PANE).boundingBox())!;
  await drag(page, { x: pane.x + 700, y: pane.y + 500 }, delta);
}

async function zoomIn(page: Page) {
  const pane = (await page.locator(PANE).boundingBox())!;
  await page.mouse.move(pane.x + 700, pane.y + 500);
  await page.mouse.wheel(0, -100);
}

test.describe('Hooks', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tests/generic/hooks/general');
    await expect(output(page, 'nodes-initialized')).toHaveText(/true$/);
  });

  test.describe('useNodes', () => {
    test('returns the measured nodes', async ({ page }) => {
      await expect(output(page, 'nodes')).toHaveText('a@100,300:measured;b@300,300:measured');
    });

    test('updates when a node is dragged', async ({ page }) => {
      const node = (await page.locator(`${NODE}[data-id="a"]`).boundingBox())!;
      await drag(page, { x: node.x + node.width / 2, y: node.y + node.height / 2 }, { x: 100, y: 50 });

      await expect(output(page, 'nodes')).toHaveText('a@200,350:measured;b@300,300:measured');
    });

    test('updates when a node is added', async ({ page }) => {
      await page.getByRole('button', { name: 'Add node', exact: true }).click();

      await expect(output(page, 'nodes')).toHaveText('a@100,300:measured;b@300,300:measured;c@500,200:measured');
    });
  });

  test.describe('useEdges', () => {
    test('returns the edges', async ({ page }) => {
      await expect(output(page, 'edges')).toHaveText('ab');
    });

    test('updates when an edge is deleted', async ({ page }) => {
      await page.getByRole('button', { name: 'Delete edge', exact: true }).click();

      await expect(output(page, 'edges')).toBeEmpty();
    });
  });

  test.describe('useNodesInitialized', () => {
    test('switches from false to true once the nodes are measured', async ({ page }) => {
      await expect(output(page, 'nodes-initialized')).toHaveText('false,true');
    });

    test('is true again after a node was added and measured', async ({ page }) => {
      await page.getByRole('button', { name: 'Add node', exact: true }).click();

      await expect(output(page, 'nodes')).toContainText('c@500,200:measured');
      await expect(output(page, 'nodes-initialized')).toHaveText(/true$/);
    });
  });

  test.describe('useViewport', () => {
    test('returns the default viewport', async ({ page }) => {
      await expect(output(page, 'viewport')).toHaveText('0,0,1');
    });

    test('updates when the pane is dragged', async ({ page }) => {
      await dragPane(page, { x: 100, y: 50 });

      await expect(output(page, 'viewport')).toHaveText('100,50,1');
    });

    test('updates when the pane is zoomed', async ({ page }) => {
      await zoomIn(page);

      await expect
        .poll(async () => Number((await output(page, 'viewport').textContent())!.split(',')[2]))
        .toBeGreaterThan(1);
    });
  });

  // React uses useOnViewportChange, Svelte the onmovestart/onmove/onmoveend props and Vue onMoveStart/onMove/onMoveEnd
  test.describe('viewport change events', () => {
    test('fire start, change and end when the pane is dragged', async ({ page }) => {
      await dragPane(page, { x: 100, y: 50 });

      await expect(output(page, 'viewport-events')).toHaveText('start:0,0,1;end:100,50,1');
      expect(Number(await output(page, 'viewport-changes').textContent())).toBeGreaterThan(0);
    });

    test('fire start, change and end when the pane is zoomed', async ({ page }) => {
      await zoomIn(page);

      await expect(output(page, 'viewport-events')).toHaveText(/^start:0,0,1;end:[\d.-]+,[\d.-]+,[\d.]+$/);
      const zoom = Number((await output(page, 'viewport-events').textContent())!.split(',').at(-1));
      expect(zoom).toBeGreaterThan(1);
      expect(Number(await output(page, 'viewport-changes').textContent())).toBeGreaterThan(0);
    });
  });
});
