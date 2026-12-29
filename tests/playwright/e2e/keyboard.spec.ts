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
  test.describe('moving a selection in a sub flow', () => {
    test('a child moves only once when its parent is moved too', async ({ page }) => {
      await page.goto('/tests/generic/keyboard/sub-flow');

      const node = (id: string) => page.locator(`.${FRAMEWORK}-flow__node[data-id="${id}"]`);
      // the position of a node in flow coordinates
      const position = (id: string) =>
        node(id).evaluate((el) => {
          const { e: x, f: y } = new DOMMatrix((el as HTMLElement).style.transform);
          return { x, y };
        });
      await expect(node('child')).toHaveCSS('visibility', 'visible');

      await node('child').focus();
      await page.keyboard.press('Shift+ArrowRight');

      await expect.poll(() => position('parent')).toEqual({ x: 20, y: 0 });
      await expect.poll(() => position('child')).toEqual({ x: 70, y: 60 });
      // the parent of this child can't be moved, so the child moves on its own
      await expect.poll(() => position('locked-parent')).toEqual({ x: 400, y: 0 });
      await expect.poll(() => position('locked-child')).toEqual({ x: 470, y: 60 });
      await expect(page.locator(`[id^="${FRAMEWORK}-flow__aria-live"]`)).toHaveText(
        'Moved selected node right. New position, x: 70, y: 60'
      );
    });
  });

  test.describe('lost keyup', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/tests/generic/keyboard/general');
      await page.waitForSelector('[data-id="ab"]', { timeout: 5000 });
    });

    test('the first drag after a lost keyup pans instead of selecting', async ({ page }) => {
      const pane = page.locator(`.${FRAMEWORK}-flow__pane`);
      const viewport = page.locator(`.${FRAMEWORK}-flow__viewport`);

      await keydownWithoutKeyup(page, 'Shift', 'ShiftLeft', { shiftKey: true });
      await expect(pane).toHaveClass(/selection/);

      // the pointerdown that releases the key is the same one that starts the drag
      const transformBefore = await getTransform(viewport);
      await dragPane(page);
      await expect(page.locator(`.${FRAMEWORK}-flow__selection`)).toHaveCount(0);
      await expect.poll(async () => (await getTransform(viewport)).translateX).not.toBe(transformBefore.translateX);
      await page.mouse.up();

      // the release must not leave a selection behind that starts on the next hover
      await page.keyboard.down('Shift');
      await page.mouse.move(200, 200, { steps: 4 });
      await page.mouse.move(400, 300, { steps: 4 });
      await expect(page.locator(`.${FRAMEWORK}-flow__selection`)).toHaveCount(0);
      await page.keyboard.up('Shift');
    });

    test('a wheel event releases the zoom activation key', async ({ page }) => {
      const pane = page.locator(`.${FRAMEWORK}-flow__pane`);
      const viewport = page.locator(`.${FRAMEWORK}-flow__viewport`);
      const bounds = await pane.boundingBox();

      await keydownWithoutKeyup(page, 'Meta', 'MetaLeft', { metaKey: true });
      await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);

      const transformBefore = await getTransform(viewport);
      await page.mouse.wheel(0, 100);
      await page.waitForTimeout(100);
      await page.mouse.wheel(0, 100);
      await page.waitForTimeout(100);

      expect((await getTransform(viewport)).scale).toBe(transformBefore.scale);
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

    test('a combination triggers again when the keyup of the key got lost', async ({ page }) => {
      const comboCount = page.getByTestId('combo-count');

      await page.keyboard.down('Control');
      await page.keyboard.down('z');
      await expect(comboCount).toHaveText('1');

      // macOS doesn't send the keyup of 'z' while Meta is pressed, so the next press is another keydown
      await keydownWithoutKeyup(page, 'z', 'KeyZ', { ctrlKey: true });
      await expect(comboCount).toHaveText('2');

      await page.keyboard.up('z');
      await page.keyboard.up('Control');
      await expect(page.getByTestId('combo-pressed')).toHaveText('false');
    });

    test('releasing another key keeps a key pressed', async ({ page }) => {
      await page.keyboard.down('Shift');
      await page.keyboard.down('Meta');
      await page.keyboard.up('Meta');
      await expect(page.getByTestId('shift-pressed')).toHaveText('true');

      await page.keyboard.up('Shift');
      await expect(page.getByTestId('shift-pressed')).toHaveText('false');
    });

    test('releasing another key keeps a combination pressed', async ({ page }) => {
      await page.keyboard.down('Shift');
      await page.keyboard.down('Z');
      await page.keyboard.press('x');
      await expect(page.getByTestId('combo-pressed')).toHaveText('true');

      await page.keyboard.up('Z');
      await expect(page.getByTestId('combo-pressed')).toHaveText('false');
      await page.keyboard.up('Shift');
    });

    test('releasing a key keeps another key of the list pressed', async ({ page }) => {
      const shiftOrSpacePressed = page.getByTestId('shift-or-space-pressed');

      await page.keyboard.down('Shift');
      await page.keyboard.press('Space');
      await expect(shiftOrSpacePressed).toHaveText('true');

      await page.keyboard.up('Shift');
      await expect(shiftOrSpacePressed).toHaveText('false');
    });

    test('releasing Meta releases a key whose keyup got lost', async ({ page }) => {
      const shiftOrSpacePressed = page.getByTestId('shift-or-space-pressed');

      // macOS doesn't send the Space keyup while Meta is pressed, so we release Space after Meta
      await page.keyboard.down('Space');
      await page.keyboard.down('Meta');
      await expect(shiftOrSpacePressed).toHaveText('true');

      await page.keyboard.up('Meta');
      await expect(shiftOrSpacePressed).toHaveText('false');
      await page.keyboard.up('Space');
    });

    test('the space bar can be passed as a key', async ({ page }) => {
      const spacePressed = page.getByTestId('space-pressed');

      await page.keyboard.down('Space');
      await expect(spacePressed).toHaveText('true');

      await page.keyboard.up('Space');
      await expect(spacePressed).toHaveText('false');
    });

    test('the second combination of a list gets released', async ({ page }) => {
      await page.keyboard.down('Control');
      await page.keyboard.down('z');
      await expect(page.getByTestId('combo-pressed')).toHaveText('true');

      await page.keyboard.up('z');
      await expect(page.getByTestId('combo-pressed')).toHaveText('false');
      await page.keyboard.up('Control');
    });

    test('a combination with three keys gets pressed and released', async ({ page }) => {
      const threeKeysPressed = page.getByTestId('three-keys-pressed');

      await page.keyboard.down('Control');
      await page.keyboard.down('Shift');
      await page.keyboard.down('Z');
      await expect(threeKeysPressed).toHaveText('true');

      await page.keyboard.up('Z');
      await expect(threeKeysPressed).toHaveText('false');
      await page.keyboard.up('Shift');
      await page.keyboard.up('Control');
    });

    test('a click releases a single modifier key in a list', async ({ page }) => {
      await keydownWithoutKeyup(page, 'Shift', 'ShiftLeft', { shiftKey: true });
      await expect(page.getByTestId('shift-or-space-pressed')).toHaveText('true');

      await page.mouse.click(5, 5);
      await expect(page.getByTestId('shift-or-space-pressed')).toHaveText('false');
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

  test.describe('key definition with a modifier', () => {
    test.skip(FRAMEWORK !== 'svelte', 'only Svelte Flow supports key definitions with a modifier');

    test('a click releases the key when its modifier is not pressed anymore', async ({ page }) => {
      await page.goto('/tests/generic/keyboard/modifier-key');
      await page.waitForSelector('[data-id="ab"]', { timeout: 5000 });
      const pane = page.locator(`.${FRAMEWORK}-flow__pane`);

      // macOS doesn't send the keyup for 's' while Meta is pressed
      await keydownWithoutKeyup(page, 'Meta', 'MetaLeft', { metaKey: true });
      await keydownWithoutKeyup(page, 's', 'KeyS', { metaKey: true });
      await expect(pane).toHaveClass(/selection/);

      await page.mouse.click(5, 5);
      await expect(pane).not.toHaveClass(/selection/);
    });
  });
});
