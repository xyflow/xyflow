import { test, expect } from '@playwright/test';

import { FRAMEWORK } from './constants';

test.describe('Edges', () => {
  test.beforeEach(async ({ page }) => {
    // Go to the starting url before each test.
    await page.goto('/tests/generic/edges/general');

    // Timeout gets ignored and tests timeout after 200ms ???
    // page.waitForSelector('[data-id="edge-with-class"]', { timeout: 5000 });
  });

  test.describe('selection', () => {
    test('selecting an edge by click', async ({ page }) => {
      const edge = page.locator(`[data-id="edge-with-class"]`);

      await expect(edge).toBeAttached();
      await edge.click();
      await expect(edge).toHaveClass(/selected/);
    });

    test('selecting multiple edges by meta-click', async ({ page }) => {
      const edge1 = page.locator('[data-id="edge-with-class"]');
      const edge2 = page.locator('[data-id="edge-with-style"]');

      await expect(edge1).toBeAttached();
      await expect(edge2).toBeAttached();

      await edge1.click();
      await expect(edge1).toHaveClass(/selected/);

      // we are using "s" here because Meta doesn't work for some reason
      await page.keyboard.down('s');
      await edge2.click();
      await page.keyboard.up('s');

      await expect(edge2).toHaveClass(/selected/);
      await expect(edge1).toHaveClass(/selected/);
    });
  });

  test.describe('properties', () => {
    test('classes get applied', async ({ page }) => {
      const edge = page.locator('[data-id="edge-with-class"]');

      await expect(edge).toHaveClass(/edge-class-test/);
    });

    test('styles get applied', async ({ page }) => {
      const edge = page.locator('[data-id="edge-with-style"]').locator(`.${FRAMEWORK}-flow__edge-path`);

      await expect(edge).toHaveCSS('stroke', 'rgb(255, 0, 0)');
    });

    test('hidden=true hides edge', async ({ page }) => {
      const edge = page.locator('#hidden-edge');

      await expect(edge).not.toBeVisible();
    });

    test('animated=true add "animated" class', async ({ page }) => {
      const edge = page.locator('[data-id="animated-edge"]');

      await expect(edge).toHaveClass(/animated/);
    });

    test('selectable=false prevents selecting of edges', async ({ page }) => {
      const edge = page.locator('[data-id="not-selectable-edge"]');

      await expect(edge).toBeAttached();
      await expect(edge).not.toHaveClass(/selected/);

      // For some reason these commands do not work
      // await expect(edge).toBeInViewport();
      // await edge.click();

      const edgeBox = await edge.boundingBox();

      await page.mouse.move(edgeBox!.x + edgeBox!.width * 0.5, edgeBox!.y + edgeBox!.height * 0.5);
      await page.mouse.down();
      await page.mouse.up();

      await expect(edge).not.toHaveClass(/selected/);
    });

    test('deleting edges is possible', async ({ page }) => {
      const edge = page.locator('[data-id="edge-with-class"]');

      await expect(edge).toBeAttached();

      await edge.click();
      await expect(edge).toHaveClass(/selected/);

      await page.keyboard.press('d');

      await expect(edge).not.toBeAttached();
    });

    test('deletable=false prevents deleting of edges', async ({ page }) => {
      const edge = page.locator('[data-id="not-deletable"]');

      await expect(edge).toBeAttached();

      // For some reason these commands do not work
      // await expect(edge).toBeInViewport();
      // await edge.click();

      const edgeBox = await edge.boundingBox();

      await page.mouse.move(edgeBox!.x + edgeBox!.width * 0.5, edgeBox!.y + edgeBox!.height * 0.5);
      await page.mouse.down();
      await page.mouse.up();

      await expect(edge).toHaveClass(/selected/);

      await page.keyboard.press('d');
      await expect(edge).toBeAttached();
    });

    test('zIndex sets z-index of edge svgs', async ({ page }) => {
      const svg = page.locator('svg', { has: page.locator('[data-id="z-index"]') });

      await expect(svg).toBeAttached();
      await expect(svg).toHaveCSS('z-index', '3141592');
    });

    test('aria-lable is working', async ({ page }) => {
      const edge = page.locator('[data-id="aria-label"]');

      await expect(edge).toHaveAttribute('aria-label', 'aria-label-test');
    });

    test('edge wrapper svg has presentation role and marker svg is aria-hidden', async ({ page }) => {
      const edge = page.locator('[data-id="edge-with-class"]');
      const svg = page.locator('svg', { has: edge });
      const customLabelEdge = page.locator('[data-id="aria-label"]');
      const customLabelSvg = page.locator('svg', { has: customLabelEdge });
      const markerSvg = page.locator(`svg.${FRAMEWORK}-flow__marker`);

      await expect(svg).toHaveAttribute('role', 'presentation');
      await expect(svg).not.toHaveAttribute('aria-hidden', 'true');
      await expect(edge).toHaveAttribute('role', 'group');
      await expect(edge).toHaveAttribute('aria-label', 'Edge from 1 to 2');
      await expect(edge).toHaveAttribute('aria-roledescription', 'edge');
      await expect(edge).toHaveAttribute('aria-describedby', new RegExp(`^${FRAMEWORK}-flow__edge-desc-`));

      if (FRAMEWORK !== 'vue') {
        await expect(edge).toHaveAttribute('tabindex', '0');
        await edge.focus();
        await expect(edge).toBeFocused();
      }

      await expect(customLabelSvg).toHaveAttribute('role', 'presentation');
      await expect(customLabelEdge).toHaveAttribute('aria-label', 'aria-label-test');

      await expect(markerSvg).toHaveAttribute('aria-hidden', 'true');

      const edgesSnapshot = await page.locator(`.${FRAMEWORK}-flow__edges`).ariaSnapshot();
      expect(edgesSnapshot).not.toContain('- img');
      expect(edgesSnapshot).toContain('- group "Edge from 1 to 2"');
      expect(edgesSnapshot).toContain('- group "aria-label-test"');
    });

    test('interactionWidth is working', async ({ page }) => {
      const edge = page.locator('[data-id="interaction-width"]');

      await expect(edge).toBeAttached();

      const edgeBox = await edge.boundingBox();

      await page.mouse.move(edgeBox!.x + edgeBox!.width * 0.5 + 21, edgeBox!.y + edgeBox!.height * 0.5);
      await page.mouse.down();
      await page.mouse.up();

      await expect(edge).toHaveClass(/selected/);
    });

    test('marker-start, marker-end set markers', async ({ page }) => {
      const edge = page.locator('[data-id="markers"]').locator(`.${FRAMEWORK}-flow__edge-path`);

      await expect(edge).toBeAttached();

      await expect(edge).toHaveAttribute('marker-start', "url('#1__type=arrowclosed')");
      await expect(edge).toHaveAttribute('marker-end', "url('#1__type=arrow')");
    });

    test('z-index', async ({ page }) => {
      const svg = page.locator('svg', { has: page.locator('[data-id="edge-with-class"]') });

      await expect(svg).toBeAttached();
      await expect(svg).toHaveCSS('z-index', '0');
    });

    test('sub flow: normal node to child node, z-index', async ({ page }) => {
      const svg = page.locator('svg', { has: page.locator('[data-id="subflow-edge"]') });

      await expect(svg).toBeAttached();
      await expect(svg).toHaveCSS('z-index', '1');
    });

    test('sub flow: child node to child node, z-index', async ({ page }) => {
      const svg = page.locator('svg', { has: page.locator('[data-id="subflow-edge-2"]') });

      await expect(svg).toBeAttached();
      await expect(svg).toHaveCSS('z-index', '1');
    });
  });
});

test.describe('elevate edges on select for overlapping reconnect anchors', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tests/generic/edges/reconnect');
  });

  test('selected edge gets elevated z-index above non-selected overlapping edge', async ({ page }) => {
    const edge1 = page.locator('[data-id="reconnect-1"]');

    await edge1.click();
    await expect(edge1).toHaveClass(/selected/);

    const svg1 = page.locator('svg', { has: page.locator('[data-id="reconnect-1"]') });
    const svg2 = page.locator('svg', { has: page.locator('[data-id="reconnect-2"]') });

    await expect(svg1).toHaveCSS('z-index', '1000');
    await expect(svg2).toHaveCSS('z-index', '0');
    const z1 = await svg1.evaluate((el) => parseInt(getComputedStyle(el).zIndex, 10));
    const z2 = await svg2.evaluate((el) => parseInt(getComputedStyle(el).zIndex, 10));
    expect(z1).toBeGreaterThan(z2);
  });
});
