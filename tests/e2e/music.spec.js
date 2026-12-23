// Music: a small player for the files in content/music.js. The browser itself plays them.
import config from '../../aero.config.js';
import music from '../../content/music.js';
import { arrive, expect, listen, openIcon, test } from './problems.js';

/** @typedef {import('@playwright/test').Page} Page */
/** @typedef {import('../../src/types.js').Track} Track */

// Songs of the tests' own, so that changing content/ never breaks them. Each is the startup sound, a little over five
// seconds long, at an address of its own.
const tracks = ['One', 'Two', 'Three', 'Four', 'Five'].map((name) => ({
  file: `${config.sound}?${name}`,
  title: `Song ${name}`,
  artist: `Band ${name}`,
}));
/** A song whose file is not there. @param {Track} track @returns {Track} */
const gone = (track) => ({ ...track, file: 'windows/music/gone.mp3' });

/** Opens Music with these songs in the place of the site's own. @param {Page} page @param {Track[]} songs */
async function open(page, songs) {
  await page.route('**/content/music.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `export default ${JSON.stringify({ mix: 'A mix', tracks: songs })}`,
    }),
  );
  await arrive(page, test.info().config.metadata.own);
  await openIcon(page, 'music');
  await expect(page.locator('.music-row')).toHaveCount(songs.length);
}

/** What the page's last sound does. @param {Page} page */
const sound = (page) =>
  page.evaluate(() => {
    const audio = /** @type {{ sounds: HTMLMediaElement[] }} */ (
      /** @type {unknown} */ (window)
    ).sounds.at(-1);
    return {
      paused: audio?.paused,
      // WebKit on Linux keeps it in 32 bits: 0.8 comes back as 0.800000011920929.
      volume: audio && Number(audio.volume.toFixed(2)),
      muted: audio?.muted,
      src: audio?.getAttribute('src'),
    };
  });
/** @param {Page} page */
const playButton = (page) => page.locator('.music-play');
/** @param {Page} page */
const position = (page) =>
  page.getByRole('slider', { name: 'Position in the song' });
/** @param {Page} page */
const clock = (page) => page.locator('.music-clock');
/** @param {Page} page @param {number} n */
const row = (page, n) => page.locator('.music-row').nth(n);
/** @param {import('@playwright/test').Locator} what */
const press = (what) =>
  test.info().project.use.hasTouch ? what.tap() : what.click();

/** Takes out what a missing file brings: a status of 404, and in WebKit on Linux a failed request as well. @param {string[]} problems */
const allowGone = (problems) =>
  problems.push(
    ...problems.splice(0).filter((line) => !/404|gone\.mp3/.test(line)),
  );

test.beforeEach(async ({ page }) => {
  test.skip(
    !config.sound || !config.windows.some(({ id }) => id === 'music'),
    'no music window, or no sound to play in it',
  );
  await listen(page);
});

test('every song that the site itself lists can be played', async ({
  page,
}, info) => {
  await arrive(page, info.config.metadata.own);
  await openIcon(page, 'music');
  for (const [n, { title }] of music.tracks.entries()) {
    await press(
      n === 0 ? playButton(page) : page.getByRole('button', { name: 'Next' }),
    );
    await expect(row(page, n)).toHaveAttribute('data-playing');
    await expect(page.locator('.music-now-title')).toHaveText(title);
    await expect(clock(page)).toHaveText(/^\d+:\d\d \/ \d+:\d\d$/);
  }
  await expect(page.locator('.music-row[data-failed]')).toHaveCount(0);
});

test('it lists the songs, asks for none of them before Play, and asks no other site for anything', async ({
  page,
}, info) => {
  /** @type {string[]} */
  const asked = [];
  page.on('request', (request) => asked.push(request.url()));
  await open(page, tracks);
  for (const [n, { title, artist }] of tracks.entries()) {
    await expect(row(page, n)).toContainText(title);
    await expect(row(page, n)).toContainText(artist);
  }
  await expect(page.locator('.music-count')).toHaveText('5 songs');
  await expect(page.locator('.music-now-title')).toHaveText(tracks[0].title);
  await expect(position(page)).toBeDisabled();
  expect(asked.filter((url) => url.includes('?'))).toEqual([]);
  await press(playButton(page));
  await expect(row(page, 0)).toHaveAttribute('data-playing');
  await expect(clock(page)).toHaveText(/ \/ 0:05$/);
  const { origin } = new URL(info.config.metadata.own);
  expect(new Set(asked.filter((url) => url.includes('?')))).toEqual(
    new Set([`${info.config.metadata.own}${tracks[0].file}`]),
  );
  expect(asked.filter((url) => new URL(url).origin !== origin)).toEqual([]);
});

test('a song plays, pauses and jumps; the next follows at its end, past one that is missing; closing ends the sound', async ({
  page,
  problems,
}) => {
  await open(page, [tracks[0], gone(tracks[1]), tracks[2]]);
  await press(playButton(page));
  await expect(playButton(page)).toHaveAttribute('aria-label', 'Pause');
  await expect(clock(page)).toHaveText(/^0:0\d \/ 0:05$/);
  await expect(page.locator('.music [aria-live="polite"]')).toHaveText(
    'Playing Song One, by Band One.',
  );
  expect(await sound(page)).toMatchObject({ paused: false, volume: 0.8 });
  await press(playButton(page));
  await expect(playButton(page)).toHaveAttribute('aria-label', 'Play');
  expect(await sound(page)).toMatchObject({ paused: true });
  await position(page).fill('5');
  await expect(clock(page)).toHaveText('0:05 / 0:05');
  await press(playButton(page));
  await expect(row(page, 2)).toHaveAttribute('data-playing');
  await expect(row(page, 0)).toContainText('0:05');
  await expect(row(page, 1)).toContainText('Not here');
  expect(await sound(page)).toMatchObject({ paused: false });
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-window="music"]')).toHaveCount(0);
  await expect
    .poll(() => sound(page))
    .toMatchObject({ paused: true, src: null });
  allowGone(problems);
});

test('a press on Pause counts, however long the button is held', async ({
  page,
}, info) => {
  test.skip(Boolean(info.project.use.hasTouch), 'a mouse is held down');
  await open(page, tracks);
  await playButton(page).click();
  await expect(clock(page)).toHaveText(/ \/ 0:05$/);
  const sign = page.locator('.music-play .glyph');
  await sign.hover({ force: true });
  await page.mouse.down();
  // The window shows the song go on meanwhile.
  const then = (await clock(page).textContent()) ?? '';
  await expect(clock(page)).not.toHaveText(then);
  await page.mouse.up();
  await expect(playButton(page)).toHaveAttribute('aria-label', 'Play');
  expect(await sound(page)).toMatchObject({ paused: true });
});

test('the volume and the mute button reach the song', async ({
  page,
}, info) => {
  test.skip(Boolean(info.project.use.hasTouch), 'a phone has keys for it');
  await open(page, tracks);
  await playButton(page).click();
  const volume = page.getByRole('slider', { name: 'Volume' });
  const mute = page.getByRole('button', { name: 'Mute' });
  await volume.fill('40');
  await mute.click();
  expect(await sound(page)).toMatchObject({ volume: 0.4, muted: true });
  await expect(mute).toHaveAttribute('aria-pressed', 'true');
  await volume.fill('60');
  expect(await sound(page)).toMatchObject({ volume: 0.6, muted: false });
  await expect(mute).toHaveAttribute('aria-pressed', 'false');
});

test('the first press may be on any song: a double click, or a tap on a phone, plays it', async ({
  page,
}, info) => {
  await open(page, tracks);
  if (info.project.use.hasTouch) await row(page, 2).tap();
  else await row(page, 2).dblclick();
  await expect(row(page, 2)).toHaveAttribute('data-playing');
  await expect(playButton(page)).toHaveAttribute('aria-label', 'Pause');
  await expect(page.locator('.music-now-title')).toHaveText('Song Three');
  expect(await sound(page)).toMatchObject({ src: tracks[2].file });
});

test('Next, Previous, a double click and Enter play the song asked for, and pass over one that is missing', async ({
  page,
  problems,
}, info) => {
  test.skip(Boolean(info.project.use.hasTouch), 'a mouse and keys');
  await open(page, [tracks[0], gone(tracks[1]), ...tracks.slice(2)]);
  await playButton(page).click();
  await expect(row(page, 0)).toHaveAttribute('data-playing');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(row(page, 1)).toHaveAttribute('data-failed');
  await expect(row(page, 2)).toHaveAttribute('data-playing');
  await page.getByRole('button', { name: 'Previous' }).click();
  await expect(row(page, 0)).toHaveAttribute('data-playing');
  await row(page, 4).dblclick();
  await expect(row(page, 4)).toHaveAttribute('data-playing');
  await row(page, 4).press('Home');
  await expect(row(page, 0)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(row(page, 0)).toHaveAttribute('data-playing');
  // Well into a song, Previous starts it again.
  await expect(clock(page)).toHaveText(/ \/ 0:05$/);
  await playButton(page).click();
  await position(page).fill('4');
  await expect(clock(page)).toHaveText('0:04 / 0:05');
  await page.getByRole('button', { name: 'Previous' }).click();
  await expect(clock(page)).toHaveText('0:00 / 0:05');
  await expect(page.locator('.music-now-title')).toHaveText('Song One');
  allowGone(problems);
});

test('a song that is missing is marked and passed over; at the end of the list it stops until somebody presses Play', async ({
  page,
  problems,
}) => {
  await open(page, [gone(tracks[0]), tracks[1], gone(tracks[2])]);
  await press(playButton(page));
  await expect(row(page, 1)).toHaveAttribute('data-playing');
  await expect(row(page, 0)).toHaveAttribute('data-failed');
  await expect(row(page, 0)).toContainText('Not here');
  await expect(clock(page)).toHaveText(/ \/ 0:05$/);
  await position(page).fill('5');
  await expect(row(page, 2)).toContainText('Not here');
  await expect(page.locator('.music-now-title')).toHaveText('Song Three');
  await expect(playButton(page)).toHaveAttribute('aria-label', 'Play');
  await press(playButton(page));
  await expect(row(page, 1)).toHaveAttribute('data-playing');
  allowGone(problems);
});

test('after the last song it stops, unless it repeats; Shuffle plays each song once', async ({
  page,
}, info) => {
  test.skip(Boolean(info.project.use.hasTouch), 'the same with a finger');
  await open(page, tracks.slice(0, 3));
  await row(page, 2).dblclick();
  await expect(clock(page)).toHaveText(/ \/ 0:05$/);
  await position(page).fill('5');
  await expect(playButton(page)).toHaveAttribute('aria-label', 'Play');
  await expect(page.locator('.music-now-title')).toHaveText('Song Three');
  await page.getByRole('button', { name: 'Repeat' }).click();
  await playButton(page).click();
  await position(page).fill('5');
  await expect(row(page, 0)).toHaveAttribute('data-playing');
  await page.getByRole('button', { name: 'Shuffle' }).click();
  const heard = new Set(['Song One']);
  for (let i = 0; i < 2; i += 1) {
    await page.getByRole('button', { name: 'Next' }).click();
    heard.add((await page.locator('.music-now-title').textContent()) ?? '');
  }
  expect(heard.size).toBe(3);
});

test('a song may name the page it comes from, and the player links to it', async ({
  page,
}) => {
  const source = 'https://example.com/a-song';
  await open(page, [{ ...tracks[0], source }, tracks[1]]);
  const link = page.locator('.music-now a');
  await expect(link).toContainText('Source');
  await expect(link).toHaveAttribute('href', source);
  await press(playButton(page));
  await expect(link).toBeVisible();
  await press(page.getByRole('button', { name: 'Next' }));
  await expect(page.locator('.music-now-title')).toHaveText('Song Two');
  await expect(link).toHaveCount(0);
});

test('every button is in full sight, on the narrowest phone too', async ({
  page,
}, info) => {
  const touch = Boolean(info.project.use.hasTouch);
  if (touch) await page.setViewportSize({ width: 320, height: 568 });
  await open(page, tracks);
  await expect(page.getByRole('button', { name: 'Mute' })).toBeVisible({
    visible: !touch,
  });
  const { room, aside } = await page.locator('.music').evaluate((body) => {
    const { left, right, top, bottom } = body.getBoundingClientRect();
    const boxes = [...body.querySelectorAll('button, .music-volume')]
      .map((node) => node.getBoundingClientRect())
      .filter(({ width }) => width > 0);
    const play = /** @type {Element} */ (
      body.querySelector('.music-play')
    ).getBoundingClientRect();
    return {
      room: Math.min(
        ...boxes.flatMap((box) => [
          box.left - left,
          right - box.right,
          box.top - top,
          bottom - box.bottom,
        ]),
      ),
      aside: Math.abs((play.left + play.right) / 2 - (left + right) / 2),
    };
  });
  expect(room).toBeGreaterThanOrEqual(6);
  // Where a mouse points there is room to keep Play at the middle.
  if (!touch) expect(aside).toBeLessThan(1);
});

test('the window is as wide as its buttons need, and keeps its size once somebody moves it', async ({
  page,
}, info) => {
  test.skip(Boolean(info.project.use.hasTouch), 'a phone has sheets');
  await open(page, tracks);
  const box = async () => {
    const found = await page.locator('[data-window="music"]').boundingBox();
    if (!found) throw new Error('No box');
    return found;
  };
  const before = await box();
  expect(before.width).toBe(360);
  await page.mouse.move(before.x + 80, before.y + 15);
  await page.mouse.down();
  await page.mouse.move(before.x + 140, before.y + 55, { steps: 4 });
  await page.mouse.up();
  expect(await box()).toEqual({
    ...before,
    x: before.x + 60,
    y: before.y + 40,
  });
});

test('the song in hand is in sight, in a long list too', async ({ page }) => {
  await open(page, Array(120).fill(tracks[0]));
  const last = page.locator('.music-row').last();
  await expect(last).not.toBeInViewport();
  // A number of three digits keeps to its line.
  const height = (await row(page, 0).boundingBox())?.height ?? 0;
  expect((await last.boundingBox())?.height).toBeCloseTo(height, 0);
  // From the first song, Previous goes round to the last.
  await press(page.getByRole('button', { name: 'Previous' }));
  await expect(last).toHaveAttribute('data-playing');
  await expect(last).toBeInViewport({ ratio: 0.9 });
  // And from the last, Next goes round to the first.
  await press(page.getByRole('button', { name: 'Next' }));
  await expect(row(page, 0)).toHaveAttribute('data-playing');
});

test('without songs it says where they go, and nothing can be pressed', async ({
  page,
}) => {
  await open(page, []);
  await expect(page.locator('.music-now-title')).toHaveText('No songs yet');
  await expect(page.locator('.music-note')).toContainText('content/music.js');
  await expect(page.locator('.music-count')).toHaveText('0 songs');
  await expect(
    page.locator('.music :is(button, input):not(:disabled)'),
  ).toHaveCount(0);
});
