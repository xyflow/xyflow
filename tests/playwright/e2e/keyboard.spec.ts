import { test, expect, type Page } from '@playwright/test';

import { FRAMEWORK } from './constants';
import { getTransform } from './utils';

type Modifiers = Partial<Record<'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey', boolean>>;

/*
 * Dispatches a keydown without a keyup, like the browser does when the keyup gets lost (e.g. Chromium on macOS
 * when the screenshot tool opens). We can't use page.keyboard.down, because Playwright would then report the
 * modifier as pressed in all following mouse events.
 */
async function keydownWithoutKeyup(page: Page, key: string, code: string, modifiers: Modifiers = {}) {
  await page.evaluate(
    ({ key, code, modifiers }) => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true, ...modifiers }));
    },
    { key, code, modifiers }
  );
}

async function dragPane(page: Page) {
  const pane = page.locator(`.${FRAMEWORK}-flow__pane`);
  const bounds = await pane.boundingBox();
  const start = { x: bounds!.x + bounds!.width * 0.75, y: bounds!.y + bounds!.height * 0.75 };

  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - 50, start.y - 50, { steps: 4 });
}

test.describe('Keyboard', () => {
  test.describe('lost keyup', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/tests/generic/keyboard/general');
      await page.waitForSelector('[data-id="ab"]', { timeout: 5000 });
    });

    test('a key press releases the selection key', async ({ page }) => {
      const pane = page.locator(`.${FRAMEWORK}-flow__pane`);
      const viewport = page.locator(`.${FRAMEWORK}-flow__viewport`);

      await keydownWithoutKeyup(page, 'Shift', 'ShiftLeft', { shiftKey: true });
      await expect(pane).toHaveClass(/selection/);

      await page.keyboard.press('a');
      await expect(pane).not.toHaveClass(/selection/);

      const transformBefore = await getTransform(viewport);
      await dragPane(page);
      await expect(page.locator(`.${FRAMEWORK}-flow__selection`)).toHaveCount(0);
      await expect.poll(async () => (await getTransform(viewport)).translateX).not.toBe(transformBefore.translateX);
      await page.mouse.up();
    });

    test('a click releases the selection key', async ({ page }) => {
      const pane = page.locator(`.${FRAMEWORK}-flow__pane`);

      await keydownWithoutKeyup(page, 'Shift', 'ShiftLeft', { shiftKey: true });
      await expect(pane).toHaveClass(/selection/);

      await page.mouse.click(5, 5);
      await expect(pane).not.toHaveClass(/selection/);
    });

    test('a click releases the multi selection key', async ({ page }) => {
      const nodeA = page.locator('[data-id="a"]');
      const nodeB = page.locator('[data-id="b"]');

      await keydownWithoutKeyup(page, 'Alt', 'AltLeft', { altKey: true });

      await nodeA.click();
      await expect(nodeA).toHaveClass(/selected/);

      await nodeB.click();
      await expect(nodeB).toHaveClass(/selected/);
      await expect(nodeA).not.toHaveClass(/selected/);
    });
  });

  test.describe('lost keyup of the pan activation key', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/tests/generic/pane/activation-keys');
      await page.waitForSelector('[data-id="first-edge"]', { timeout: 5000 });
    });

    test('a key press releases the pan activation key', async ({ page }) => {
      const viewport = page.locator(`.${FRAMEWORK}-flow__viewport`);

      await keydownWithoutKeyup(page, 'Control', 'ControlLeft', { ctrlKey: true });
      await page.keyboard.press('a');

      const transformBefore = await getTransform(viewport);
      await dragPane(page);
      await page.mouse.up();

      expect(await getTransform(viewport)).toEqual(transformBefore);
    });
  });

  test.describe('useKeyPress', () => {
    test.skip(FRAMEWORK === 'svelte', 'Svelte Flow has no useKeyPress');

    test.beforeEach(async ({ page }) => {
      await page.goto('/tests/generic/keyboard/use-key-press');
      await page.waitForSelector('[data-testid="combo-count"]', { timeout: 5000 });
    });

    test('a combination triggers again while the modifier stays pressed', async ({ page }) => {
      const comboCount = page.getByTestId('combo-count');

      await page.keyboard.down('Shift');
      await expect(page.getByTestId('shift-pressed')).toHaveText('true');

      await page.keyboard.press('Z');
      await expect(comboCount).toHaveText('1');
      await page.keyboard.press('Z');
      await expect(comboCount).toHaveText('2');

      await page.keyboard.up('Shift');
      await expect(page.getByTestId('shift-pressed')).toHaveText('false');
      await expect(page.getByTestId('combo-pressed')).toHaveText('false');
    });

    test('a combination triggers again after pressing the modifier again while the key is held', async ({ page }) => {
      const comboCount = page.getByTestId('combo-count');

      await page.keyboard.down('Shift');
      await page.keyboard.down('Z');
      await expect(comboCount).toHaveText('1');

      await page.keyboard.up('Shift');
      await expect(page.getByTestId('combo-pressed')).toHaveText('false');

      // the held key repeats as 'z' without Shift and as 'Z' with Shift
      await page.keyboard.down('z');
      await page.keyboard.down('Shift');
      await page.keyboard.down('Z');
      await expect(comboCount).toHaveText('2');

      await page.keyboard.up('Shift');
      await page.keyboard.up('z');
      await expect(page.getByTestId('combo-pressed')).toHaveText('false');
    });

    test('the second combination of a list gets released', async ({ page }) => {
      await page.keyboard.down('Control');
      await page.keyboard.down('z');
      await expect(page.getByTestId('combo-pressed')).toHaveText('true');

      await page.keyboard.up('z');
      await expect(page.getByTestId('combo-pressed')).toHaveText('false');
      await page.keyboard.up('Control');
    });

    test('a key press releases a combination whose modifier keyup got lost', async ({ page }) => {
      await keydownWithoutKeyup(page, 'Control', 'ControlLeft', { ctrlKey: true });
      await keydownWithoutKeyup(page, 'z', 'KeyZ', { ctrlKey: true });
      await expect(page.getByTestId('combo-pressed')).toHaveText('true');

      await page.keyboard.press('z');
      await expect(page.getByTestId('combo-pressed')).toHaveText('false');
    });

    test('keys pressed with a lost Meta keyup do not block other keys', async ({ page }) => {
      // macOS doesn't send keyup events for other keys while Meta is pressed
      await keydownWithoutKeyup(page, 'Meta', 'MetaLeft', { metaKey: true });
      await keydownWithoutKeyup(page, 'x', 'KeyX', { metaKey: true });
      await page.mouse.click(5, 5);

      await page.keyboard.down('Shift');
      await expect(page.getByTestId('shift-pressed')).toHaveText('true');
      await page.keyboard.up('Shift');
    });
  });
});
