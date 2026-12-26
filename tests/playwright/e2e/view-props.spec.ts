import { test, expect, type Locator, type Page } from '@playwright/test';

import { FRAMEWORK } from './constants';
import { expectToBeWithin, getTransform } from './utils';

const PANE = `.${FRAMEWORK}-flow__pane`;
const VIEWPORT = `.${FRAMEWORK}-flow__viewport`;
const NODE = `.${FRAMEWORK}-flow__node`;

async function gotoViewProps(page: Page, example: string) {
  await page.goto(`/tests/generic/view-props/${example}`);
  await expect(page.locator(NODE).first()).toBeVisible();
}

// Bounding box of `locator` relative to the pane, so the assertions are independent of the page layout
async function getBoxInPane(page: Page, locator: Locator) {
  const pane = (await page.locator(PANE).boundingBox())!;
  const box = (await locator.boundingBox())!;

  return {
    left: box.x - pane.x,
    top: box.y - pane.y,
    right: box.x + box.width - pane.x,
    bottom: box.y + box.height - pane.y,
    paneWidth: pane.width,
    paneHeight: pane.height,
  };
}

async function drag(page: Page, from: { x: number; y: number }, delta: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + delta.x, from.y + delta.y, { steps: 10 });
  await page.mouse.up();
}

async function dragNode(page: Page, node: Locator, delta: { x: number; y: number }) {
  const box = (await node.boundingBox())!;
  await drag(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 }, delta);
}

async function expectInsidePane(page: Page, locator: Locator) {
  const box = await getBoxInPane(page, locator);

  expect(box.left).toBeGreaterThanOrEqual(0);
  expect(box.top).toBeGreaterThanOrEqual(0);
  expect(box.right).toBeLessThanOrEqual(box.paneWidth);
  expect(box.bottom).toBeLessThanOrEqual(box.paneHeight);
}

test.describe('View props', () => {
  test('fitView fits nodes that are initially outside of the view', async ({ page }) => {
    await gotoViewProps(page, 'fit-view');

    const nodes = page.locator(NODE);
    await expect(nodes).toHaveCount(2);

    await expectInsidePane(page, nodes.nth(0));
    await expectInsidePane(page, nodes.nth(1));
  });

  test('fitViewOptions applies the padding', async ({ page }) => {
    await gotoViewProps(page, 'fit-view-options');

    const box = await getBoxInPane(page, page.locator(NODE).first());
    const paddings = [box.left, box.top, box.paneWidth - box.right, box.paneHeight - box.bottom];

    // the node is zoomed in until it hits the 100px padding on its constraining axis
    for (const padding of paddings) {
      expect(padding).toBeGreaterThanOrEqual(99);
    }
    expectToBeWithin(Math.min(...paddings), 100, 2);
  });

  test('clamps a default viewport zoom below minZoom', async ({ page }) => {
    await gotoViewProps(page, 'default-viewport-below-min-zoom');

    expect((await getTransform(page.locator(VIEWPORT))).scale).toBe(1);
  });

  test('clamps a default viewport zoom above maxZoom', async ({ page }) => {
    await gotoViewProps(page, 'default-viewport-above-max-zoom');

    expect((await getTransform(page.locator(VIEWPORT))).scale).toBe(1.5);
  });

  test('snapToGrid snaps dragged nodes to the snapGrid', async ({ page }) => {
    await gotoViewProps(page, 'snap-to-grid');

    // the node starts at (200, 200) and gets dragged by (130, 130), so it should snap to (300, 300)
    const node = page.locator(NODE).first();
    await dragNode(page, node, { x: 130, y: 130 });

    const box = await getBoxInPane(page, node);
    expectToBeWithin(box.left, 300);
    expectToBeWithin(box.top, 300);
  });

  test('onlyRenderVisibleElements only renders nodes inside of the view', async ({ page }) => {
    await gotoViewProps(page, 'only-render-visible-elements');

    await expect(page.locator(NODE)).toHaveCount(1);
    await expect(page.locator(`${NODE}[data-id="visible"]`)).toBeVisible();

    // zooming out brings the other node into view
    await page.locator(PANE).hover();
    await page.mouse.wheel(0, 5000);

    await expect(page.locator(NODE)).toHaveCount(2);
  });

  test('translateExtent restricts panning', async ({ page }) => {
    await gotoViewProps(page, 'translate-extent');

    const viewport = page.locator(VIEWPORT);
    const pane = (await page.locator(PANE).boundingBox())!;
    const emptySpot = { x: pane.x + 600, y: pane.y + 400 };

    // the viewport starts at the top left corner of the extent, so it can't be panned further up or left
    await drag(page, emptySpot, { x: 100, y: 100 });
    expect(await getTransform(viewport)).toEqual({ translateX: 0, translateY: 0, scale: 1 });

    await drag(page, emptySpot, { x: -100, y: -100 });
    expect(await getTransform(viewport)).toEqual({ translateX: -100, translateY: -100, scale: 1 });
  });

  test('fitView respects translateExtent', async ({ page }) => {
    await gotoViewProps(page, 'translate-extent-fit-view');

    const viewport = page.locator(VIEWPORT);
    const pane = (await page.locator(PANE).boundingBox())!;
    const initialTransform = await getTransform(viewport);

    // the extent is smaller than the pane, so there is no room for panning and the viewport must not jump
    await drag(page, { x: pane.x + pane.width - 50, y: pane.y + pane.height - 50 }, { x: -10, y: -10 });
    expect(await getTransform(viewport)).toEqual(initialTransform);
  });

  test('fitView respects translateExtent inside of a scaled parent', async ({ page }) => {
    await page.addInitScript(() => {
      const styleSheet = new CSSStyleSheet();
      styleSheet.replaceSync('body { transform: scale(0.5); }');
      document.adoptedStyleSheets = [styleSheet];
    });
    await gotoViewProps(page, 'translate-extent-fit-view');

    const viewport = page.locator(VIEWPORT);
    const pane = (await page.locator(PANE).boundingBox())!;
    expect(pane.width).toBe(page.viewportSize()!.width / 2);

    const initialTransform = await getTransform(viewport);

    await drag(page, { x: pane.x + pane.width - 25, y: pane.y + pane.height - 25 }, { x: -10, y: -10 });
    expect(await getTransform(viewport)).toEqual(initialTransform);
  });

  test('a changed translateExtent restricts panning', async ({ page }) => {
    test.skip(FRAMEWORK !== 'svelte', 'React Flow and Vue Flow update it in their stores');

    await gotoViewProps(page, 'translate-extent-change.svelte');
    await page.locator(NODE).click();

    // the new extent is 20px wider and higher than the pane
    const pane = (await page.locator(PANE).boundingBox())!;
    await drag(page, { x: pane.x + 600, y: pane.y + 400 }, { x: -100, y: -100 });
    expect(await getTransform(page.locator(VIEWPORT))).toEqual({ translateX: -20, translateY: -20, scale: 1 });
  });

  test('nodeExtent keeps nodes inside of the extent', async ({ page }) => {
    await gotoViewProps(page, 'node-extent');

    const node = page.locator(NODE).first();

    // the node is initially positioned at (500, 500), outside of the [[0, 0], [300, 300]] extent
    let box = await getBoxInPane(page, node);
    expectToBeWithin(box.right, 300);
    expectToBeWithin(box.bottom, 300);

    await dragNode(page, node, { x: 300, y: 300 });

    box = await getBoxInPane(page, node);
    expectToBeWithin(box.right, 300);
    expectToBeWithin(box.bottom, 300);
  });

  test.describe('preventScrolling', () => {
    // The flow stops the propagation of wheel events it handles, so we listen in the capture phase
    // and read `defaultPrevented` after the event has been dispatched.
    async function recordWheelEvents(page: Page) {
      await page.evaluate(() => {
        const events: boolean[] = [];
        (window as any).__wheelDefaultPrevented = events;
        window.addEventListener('wheel', (event) => setTimeout(() => events.push(event.defaultPrevented)), {
          capture: true,
        });
      });
    }

    function getWheelDefaultPrevented(page: Page) {
      return page.evaluate(() => (window as any).__wheelDefaultPrevented as boolean[]);
    }

    test('prevents page scrolling by default', async ({ page }) => {
      await page.goto('/tests/generic/pane/general');
      await expect(page.locator(NODE).first()).toBeVisible();
      await recordWheelEvents(page);

      await page.locator(PANE).hover();
      await page.mouse.wheel(0, 100);

      await expect.poll(() => getWheelDefaultPrevented(page)).toContain(true);
    });

    test('lets the page scroll and does not zoom when disabled', async ({ page }) => {
      await gotoViewProps(page, 'prevent-scrolling');
      await recordWheelEvents(page);

      await page.locator(PANE).hover();
      await page.mouse.wheel(0, 100);

      await expect.poll(() => getWheelDefaultPrevented(page)).toHaveLength(1);
      expect(await getWheelDefaultPrevented(page)).toEqual([false]);
      expect((await getTransform(page.locator(VIEWPORT))).scale).toBe(1);
    });

    // Safari doesn't scroll the page for wheel events over an element with a non-passive wheel listener
    // when the root sets `overscroll-behavior-y: none`, even if the listener never calls preventDefault().
    // The flow must not bind its wheel listener when no wheel interaction is enabled. See #6199.
    //
    // Playwright's WebKit can't be used to test this: with an `overscroll-behavior-y: none` root it never
    // scrolls the page on `mouse.wheel`, even without any wheel listener. So we inspect the bound listeners
    // through the Chrome DevTools Protocol instead.
    async function getNonPassiveWheelListenerCount(page: Page) {
      const cdp = await page.context().newCDPSession(page);
      const { result } = await cdp.send('Runtime.evaluate', {
        expression: `document.querySelector('.${FRAMEWORK}-flow')`,
      });
      const { listeners } = await cdp.send('DOMDebugger.getEventListeners', {
        objectId: result.objectId!,
        depth: -1,
        pierce: true,
      });
      await cdp.detach();

      return listeners.filter((listener) => listener.type === 'wheel' && !listener.passive).length;
    }

    test('binds a non-passive wheel listener by default', async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'uses the Chrome DevTools Protocol');

      await page.goto('/tests/generic/pane/general');
      await expect(page.locator(NODE).first()).toBeVisible();

      expect(await getNonPassiveWheelListenerCount(page)).toBeGreaterThan(0);
    });

    test('does not bind a non-passive wheel listener when no wheel interaction is enabled', async ({
      page,
      browserName,
    }) => {
      test.skip(browserName !== 'chromium', 'uses the Chrome DevTools Protocol');

      await gotoViewProps(page, 'prevent-scrolling-no-wheel');

      expect(await getNonPassiveWheelListenerCount(page)).toBe(0);
    });
  });

  test.describe('attributionPosition', () => {
    const ATTRIBUTION = `.${FRAMEWORK}-flow__attribution`;

    test('renders the attribution in the bottom right corner by default', async ({ page }) => {
      await page.goto('/tests/generic/pane/general');

      const box = await getBoxInPane(page, page.locator(ATTRIBUTION));
      expectToBeWithin(box.right, box.paneWidth);
      expectToBeWithin(box.bottom, box.paneHeight);
    });

    test('renders the attribution in the given position', async ({ page }) => {
      await gotoViewProps(page, 'attribution-position');

      const box = await getBoxInPane(page, page.locator(ATTRIBUTION));
      expectToBeWithin(box.left, 0);
      expectToBeWithin(box.top, 0);
    });
  });
});
