// The startup screen. With a sound it waits for a press; the tests of that need a sound in the configuration, and are
// skipped without one. The test site has none.
import config from '../../aero.config.js';
import { expect, listen, test } from './problems.js';

/** @typedef {import('@playwright/test').Page} Page */

/** The address of the site's own sound. @param {string} own */
const soundOf = (own) => new URL(config.sound ?? '', own).href;

/** Takes out what a sound that was given up brings, and nothing else. @param {string[]} problems @param {string} own */
const allowGivenUp = (problems, own) =>
  problems.push(
    ...problems
      .splice(0)
      .filter((line) => !config.sound || !line.includes(soundOf(own))),
  );

/** @param {Page} page */
const played = (page) =>
  page.evaluate(() =>
    /** @type {{ sounds: HTMLMediaElement[] }} */ (
      /** @type {unknown} */ (window)
    ).sounds.map((x) => x.src),
  );

/** @param {Page} page */
const sound = (page) =>
  page.evaluate(() => {
    const [audio] = /** @type {{ sounds: HTMLMediaElement[] }} */ (
      /** @type {unknown} */ (window)
    ).sounds;
    return { paused: audio.paused, src: audio.getAttribute('src') };
  });

/**
 * The page's clock stands still and moves only when a test moves it, so that a slow machine sees the same
 * moments as a fast one. Sounds still play in real time.
 * @param {Page} page
 */
async function stopClock(page) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
}

/** @param {Page} page */
const enter = (page) =>
  page.locator('#startup').getByRole('button', { name: 'Enter' });
/** @param {Page} page */
const state = (page) => page.locator('#startup').getAttribute('data-state');
/** Read at once: a waiting check would let the page's clock run on. @param {Page} page */
const gone = async (page) => (await page.locator('#startup').count()) === 0;

/** Whether everything on the page but the startup screen is out of reach. @param {Page} page */
const behind = (page) =>
  page.evaluate(() =>
    [...document.body.children]
      .filter((node) => node.id !== 'startup')
      .map((node) => /** @type {HTMLElement} */ (node).inert),
  );

test('with a sound it waits for a press, plays the sound once and brings up the desktop by itself', async ({
  page,
}, info) => {
  test.skip(!config.sound, 'no startup sound');
  await listen(page);
  await stopClock(page);
  await page.goto(info.config.metadata.own);
  await expect(enter(page)).toBeFocused();
  const name = page.locator('.startup-name');
  await expect(name).toHaveText(config.name);
  await expect(name).toBeVisible();
  const covered = await behind(page);
  expect(covered.length).toBeGreaterThanOrEqual(3);
  expect(covered.every(Boolean)).toBe(true);
  await page.clock.runFor(10_000);
  expect(await state(page)).toBe('ready');
  expect(await played(page)).toEqual([]);

  await page.keyboard.press('Enter');
  expect(await played(page)).toEqual([soundOf(info.config.metadata.own)]);
  await page.clock.runFor(4_700);
  expect(await state(page)).toBe('rising');
  await page.clock.runFor(200);
  expect(await state(page)).toBe('leaving');
  await page.clock.runFor(700);
  expect(await gone(page)).toBe(true);
  expect((await behind(page)).some(Boolean)).toBe(false);
  await expect(page.locator('.icon').first()).toBeFocused();
  expect(await played(page)).toHaveLength(1);
});

test('a sound that begins in time is not cut', async ({ page }, info) => {
  test.skip(!config.sound, 'no startup sound');
  await listen(page);
  await stopClock(page);
  await page.goto(info.config.metadata.own);
  await page.keyboard.press('Enter');
  await expect
    .poll(() => page.evaluate(() => 'begun' in window && window.begun))
    .toBe(true);
  await page.clock.runFor(1_100);
  expect(await sound(page)).toEqual({
    paused: false,
    src: soundOf(info.config.metadata.own),
  });
});

test('a sound that does not begin within a second is left out', async ({
  page,
  problems,
}, info) => {
  test.skip(!config.sound, 'no startup sound');
  await listen(page);
  await stopClock(page);
  let release = () => {};
  const held = new Promise((resolve) => (release = () => resolve(null)));
  await page.route(soundOf(info.config.metadata.own), async (route) => {
    await held;
    await route.continue().catch(() => {});
  });
  // Safari counts a sound that is still loading as part of the page.
  await page.goto(info.config.metadata.own, { waitUntil: 'domcontentloaded' });
  await expect(enter(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await page.clock.runFor(1_000);
  release();
  await page.waitForTimeout(1_000);
  expect(await sound(page)).toEqual({ paused: true, src: null });
  allowGivenUp(problems, info.config.metadata.own);
});

test('a skip lets the sound die away, and stops one that has not begun', async ({
  page,
  problems,
}, info) => {
  test.skip(!config.sound, 'no startup sound');
  await listen(page);
  await stopClock(page);
  await page.goto(info.config.metadata.own);
  await page.keyboard.press('Enter');
  await expect
    .poll(() => page.evaluate(() => 'begun' in window && window.begun))
    .toBe(true);
  await page.keyboard.press('Escape');
  expect((await sound(page)).paused).toBe(false);
  await page.clock.runFor(500);
  expect((await sound(page)).paused).toBe(true);

  let release = () => {};
  const held = new Promise((resolve) => (release = () => resolve(null)));
  await page.route(soundOf(info.config.metadata.own), async (route) => {
    await held;
    await route.continue().catch(() => {});
  });
  await page.goto(info.config.metadata.own, { waitUntil: 'domcontentloaded' });
  await expect(enter(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  release();
  await page.waitForTimeout(1_000);
  expect(await sound(page)).toMatchObject({ paused: true });
  expect(await page.evaluate(() => 'begun' in window && window.begun)).toBe(
    false,
  );
  allowGivenUp(problems, info.config.metadata.own);
});

test('a press while it runs goes straight to the desktop, but a double click only starts it', async ({
  page,
}, info) => {
  test.skip(!config.sound, 'no startup sound');
  await page.goto(info.config.metadata.own);
  await enter(page).dblclick();
  expect(await state(page)).toBe('rising');
  await page.locator('#startup').click();
  expect(await state(page)).toBe('leaving');
  await expect(page.locator('#startup')).toHaveCount(0);
  // After a mouse nothing has the focus, so no icon wears its ring.
  expect(
    await page.evaluate(() => document.activeElement === document.body),
  ).toBe(true);
});

test('the keyboard skips it from anywhere, and a held key does not', async ({
  page,
}, info) => {
  test.skip(!config.sound, 'no startup sound');
  await page.goto(info.config.metadata.own);
  // Away from the button, Enter still starts it.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  expect(await state(page)).toBe('rising');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  expect(await state(page)).toBe('leaving');

  await listen(page);
  await page.reload();
  await page.keyboard.press('Escape');
  expect(await state(page)).toBe('leaving');
  await expect(page.locator('#startup')).toHaveCount(0);
  expect(await played(page)).toEqual([]);
  await expect(page.locator('.icon').first()).toBeFocused();
});

test('without a sound it runs at once and plays nothing', async ({ page }) => {
  await listen(page);
  await stopClock(page);
  await page.goto('./');
  const startup = page.locator('#startup');
  expect(await state(page)).toBe('rising');
  await expect(startup.getByRole('button')).toHaveCount(0);
  await expect(startup).toBeFocused();
  // The bubbles set off one after another, not in a row.
  const delays = await startup
    .locator('.bubble:not(.lead)')
    .evaluateAll((nodes) =>
      nodes.map((node) =>
        parseFloat(getComputedStyle(node).getPropertyValue('--delay')),
      ),
    );
  expect(Math.max(...delays) - Math.min(...delays)).toBeGreaterThan(0.8);
  await page.clock.runFor(2_100);
  expect(await state(page)).toBe('rising');
  await page.clock.runFor(800);
  expect(await gone(page)).toBe(true);
  expect(await played(page)).toEqual([]);
});

test('without movement nothing moves and it ends sooner', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await stopClock(page);
  await page.goto('./');
  const moving = await page
    .locator('#startup')
    .evaluate((node) => node.getAnimations({ subtree: true }).length);
  expect(moving).toBe(0);
  await page.clock.runFor(1_400);
  expect(await state(page)).toBe('rising');
  await page.clock.runFor(700);
  expect(await gone(page)).toBe(true);
});

test('the screen is drawn before any code runs, and lets nothing show through', async ({
  page,
}, info) => {
  let release = () => {};
  const held = new Promise((resolve) => (release = () => resolve(null)));
  await page.route('**/src/main.js', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(info.config.metadata.own, { waitUntil: 'commit' });
  await expect(page.locator('.startup-name')).toHaveText(config.name);
  await expect(page.locator('#startup')).toBeVisible();
  await expect(page.locator('.icon')).toHaveCount(0);
  // With a sound there is a button. Its place is kept, unseen, until the code that answers it runs.
  await expect(page.locator('.startup-enter')).toBeHidden();
  const name = await page.locator('.startup-name').boundingBox();
  release();
  if (config.sound) {
    await expect(enter(page)).toBeVisible();
    expect(await page.locator('.startup-name').boundingBox()).toEqual(name);
  }

  await page.emulateMedia({ forcedColors: 'active' });
  const colour = await page
    .locator('#startup')
    .evaluate((node) => getComputedStyle(node).backgroundColor);
  // Fully opaque: a colour that lets anything through is written with an alpha.
  expect(colour).toMatch(/^rgb\(/);
});

test('the screen stays within reach on small screens, with a long name', async ({
  page,
  problems,
}, info) => {
  for (const [width, height] of [
    [320, 568],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('./');
    const card = await page.locator('.startup-card').boundingBox();
    expect(card && card.x >= 0 && card.x + card.width <= width).toBe(true);
    expect(card && card.y >= 0 && card.y + card.height <= height).toBe(true);
    await page.goto(info.config.metadata.own);
    await expect(
      config.sound ? enter(page) : page.locator('.startup-name'),
    ).toBeInViewport({ ratio: 1 });
  }
  // Leaving the page stops the sound that was loading, which is no fault.
  allowGivenUp(problems, info.config.metadata.own);
});
