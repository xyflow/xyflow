import { test, expect, type Locator, type Page } from '@playwright/test';

import { FRAMEWORK } from './constants';
import { expectToStay } from './utils';

// React specific wiring that can't be expressed with the shared FlowConfig of the generic tests.
// The pages live in examples/react/src/react-tests/pages
test.skip(FRAMEWORK !== 'react', 'React specific wiring');

type StoreCheck = { nodes: number; nodeLookup: number };

const getStoreChecks = (page: Page) =>
  page.evaluate(() => (window as unknown as { storeChecks: StoreCheck[] }).storeChecks);

const getNodeChanges = (page: Page) =>
  page.evaluate(() => (window as unknown as { nodeChanges: unknown[][] }).nodeChanges);

const getNodePosition = (node: Locator) => node.evaluate((element) => (element as HTMLElement).style.transform);

async function dragNode(page: Page, node: Locator, delta: { x: number; y: number }) {
  const box = (await node.boundingBox())!;
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + delta.x, start.y + delta.y, { steps: 10 });
  await page.mouse.up();
}

test.describe('Store availability after a <ReactFlow> key remount', () => {
  for (const { name, query } of [
    { name: 'useEffect with nodes', query: '' },
    { name: 'useLayoutEffect with nodes', query: '?effect=layout' },
    { name: 'useEffect with defaultNodes', query: '?mode=default' },
  ]) {
    test(`custom nodes see a populated store in ${name}`, async ({ page }) => {
      // StoreUpdater resets the store in a useEffect cleanup, so after a remount the node layout effects
      // run against an empty store. It was fixed with layout effects in 6db2bd053 and regressed since then.
      test.fail(query === '?effect=layout', 'regression: the layout effects of the nodes see an empty store');

      await page.goto(`/tests/react/store-remount${query}`);
      await expect.poll(async () => (await getStoreChecks(page)).length).toBeGreaterThan(0);
      expect(await getStoreChecks(page)).toContainEqual({ nodes: 2, nodeLookup: 2 });

      await page.evaluate(() => ((window as unknown as { storeChecks: StoreCheck[] }).storeChecks = []));
      await page.getByRole('button', { name: 'Remount', exact: true }).click();

      await expect.poll(async () => (await getStoreChecks(page)).length).toBeGreaterThan(0);
      for (const check of await getStoreChecks(page)) {
        expect(check).toEqual({ nodes: 2, nodeLookup: 2 });
      }
    });
  }
});

test.describe('Multiple instances', () => {
  test('each provider renders its own edge labels', async ({ page }) => {
    await page.goto('/tests/react/multi-instance');

    const renderers = page.locator('.react-flow__edgelabel-renderer');
    await expect(renderers).toHaveCount(2);
    await expect(renderers.nth(0).locator('.label')).toHaveText(['flow-a-edge']);
    await expect(renderers.nth(1).locator('.label')).toHaveText(['flow-b-edge']);
  });
});

test.describe('onNodesChange', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tests/react/on-nodes-change');
  });

  test('receives the initial dimensions change', async ({ page }) => {
    await expect
      .poll(() => getNodeChanges(page))
      .toEqual([
        [
          { id: '1', type: 'dimensions', dimensions: { width: 100, height: 40 } },
          { id: '2', type: 'dimensions', dimensions: { width: 80, height: 50 } },
        ],
      ]);
  });

  test('receives a replace and a dimensions change when a node gets updated', async ({ page }) => {
    await expect.poll(async () => (await getNodeChanges(page)).length).toBe(1);
    await page.getByRole('button', { name: 'Resize node', exact: true }).click();

    await expect.poll(() => getNodeChanges(page)).toHaveLength(3);
    const [, replaceChanges, dimensionChanges] = await getNodeChanges(page);
    expect(replaceChanges).toMatchObject([{ id: '1', type: 'replace', item: { style: { width: 200, height: 100 } } }]);
    expect(dimensionChanges).toEqual([{ id: '1', type: 'dimensions', dimensions: { width: 200, height: 100 } }]);
  });

  test('receives select changes', async ({ page }) => {
    const node = page.locator('.react-flow__node[data-id="1"]');
    await node.click();
    await expect
      .poll(async () => (await getNodeChanges(page)).flat())
      .toContainEqual({
        id: '1',
        type: 'select',
        selected: true,
      });

    const pane = (await page.locator('.react-flow__pane').boundingBox())!;
    await page.mouse.click(pane.x + 700, pane.y + 500);
    await expect
      .poll(async () => (await getNodeChanges(page)).flat())
      .toContainEqual({
        id: '1',
        type: 'select',
        selected: false,
      });
  });

  test('receives position changes', async ({ page }) => {
    await dragNode(page, page.locator('.react-flow__node[data-id="1"]'), { x: 200, y: 25 });

    await expect
      .poll(async () => (await getNodeChanges(page)).flat())
      .toContainEqual(
        expect.objectContaining({ id: '1', type: 'position', dragging: false, position: { x: 200, y: 25 } })
      );
  });

  test('receives a remove change', async ({ page }) => {
    await page.locator('.react-flow__node[data-id="1"]').click();
    await page.keyboard.press('Backspace');

    await expect.poll(async () => (await getNodeChanges(page)).flat()).toContainEqual({ id: '1', type: 'remove' });
  });
});

test.describe('useNodesInitialized', () => {
  for (const { mode, expected } of [
    { mode: 'controlled', expected: 'false,true' },
    { mode: 'default', expected: 'false,true' },
  ]) {
    test(`switches to true with ${mode} nodes`, async ({ page }) => {
      await page.goto(`/tests/react/use-nodes-initialized?mode=${mode}`);
      await expect(page.getByTestId('nodes-initialized')).toHaveText(expected);
    });
  }

  for (const mode of ['empty', 'controlled-without-handler']) {
    test(`stays false with ${mode} nodes`, async ({ page }) => {
      await page.goto(`/tests/react/use-nodes-initialized?mode=${mode}`);
      const output = page.getByTestId('nodes-initialized');
      await expect(output).toHaveText('false');
      await expectToStay(() => output.textContent(), 'false');
    });
  }
});

test.describe('Controlled nodes without a change handler', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tests/react/controlled-props');
  });

  test('does not drag a node', async ({ page }) => {
    const node = page.locator('.react-flow__node[data-id="a"]');
    const positionBefore = await getNodePosition(node);

    await dragNode(page, node, { x: 200, y: 25 });

    await expectToStay(() => getNodePosition(node), positionBefore);
  });

  test('falls back to the default node and edge type for unknown types', async ({ page }) => {
    await expect(page.locator('.react-flow__node[data-id="unknown"]')).toHaveClass(/react-flow__node-default/);
    await expect(page.locator('.react-flow__edge[data-id="a-unknown"]')).toHaveClass(/react-flow__edge-default/);
    await expect(page.locator('.react-flow__node-unknown, .react-flow__edge-unknown')).toHaveCount(0);
  });
});

test.describe('useReactFlow updates in the same event as a change', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tests/react/queued-updates');
  });

  test('setNodes in onNodeDrag keeps the dragged position', async ({ page }) => {
    const node = page.locator('.react-flow__node[data-id="1"]');
    const before = (await node.boundingBox())!;
    const start = { x: before.x + before.width / 2, y: before.y + before.height / 2 };

    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + 100, start.y + 50, { steps: 5 });

    // the mouse button is still down
    await expect(page.locator('.react-flow__node[data-id="2"]')).toHaveClass(/highlight/);
    await expect.poll(async () => Math.abs((await node.boundingBox())!.x - before.x - 100)).toBeLessThan(5);
    await expect.poll(async () => Math.abs((await node.boundingBox())!.y - before.y - 50)).toBeLessThan(5);

    await page.mouse.up();
  });

  test('updateEdge in onEdgeClick keeps the selection', async ({ page }) => {
    const edge = page.locator('.react-flow__edge[data-id="1-2"]');
    await edge.click();

    await expect(edge).toHaveClass(/animated/);
    await expect(edge).toHaveClass(/selected/);
  });

  test('setNodes with an array keeps a node that was just added', async ({ page }) => {
    await page.getByRole('button', { name: 'Add node', exact: true }).click();

    await expect(page.locator('.react-flow__node.highlight')).toHaveCount(2);
    await expect(page.locator('.react-flow__node')).toHaveCount(3);
  });
});
