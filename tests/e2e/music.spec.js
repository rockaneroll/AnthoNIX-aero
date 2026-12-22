// Music: the songs play in YouTube's player, which is there from the start, silent, and plays when a song is asked for.
// A player of the tests' own stands in for YouTube's: it answers as YouTube's embed does, and keeps what it was told.
import config from '../../aero.config.js';
import music from '../../content/music.js';
import { arrive, expect, openIcon, test } from './problems.js';

/** @typedef {import('@playwright/test').Page} Page */

const YOUTUBE = 'https://www.youtube-nocookie.com';
const { tracks } = music;

/**
 * A player that answers as YouTube's embed did on 2026-12-22: it names the video it has, tells what it does a little at
 * a time, and names a video it will not play before it says so.
 * @param {string} broken The video it will not play.
 */
const player = (broken) => `<!doctype html><body><script>
const to = new URLSearchParams(location.search).get('origin');
let video = location.pathname.split('/').pop();
let state = 5;
let time = 0;
let timer = 0;
window.heard = [];
const say = (event, info) => parent.postMessage(JSON.stringify({ event, info, id: 1, channel: 'widget' }), to);
const now = (playerState, duration) => {
  state = playerState;
  say('infoDelivery', { playerState, currentTime: time, duration, videoData: { video_id: video } });
};
const play = () => {
  clearInterval(timer);
  timer = setInterval(() => say('infoDelivery', { currentTime: (time += 1) }), 1000);
  now(1, 200);
};
addEventListener('message', (event) => {
  const data = JSON.parse(event.data);
  heard.push(data.event === 'command' ? data.func + ' ' + JSON.stringify(data.args) : data.event);
  if (data.event === 'listening' && !window.ready) {
    window.ready = true;
    say('initialDelivery', { playerState: 5, currentTime: 0, duration: 200, volume: 100, muted: false, videoData: { video_id: video } });
    say('onReady', null);
  }
  if (data.event !== 'command') return;
  const [first] = data.args;
  if (data.func === 'playVideo') {
    if (state === 5) now(-1, 200);
    now(3, 200);
    play();
  }
  if (data.func === 'pauseVideo') {
    clearInterval(timer);
    now(2, 200);
  }
  if (data.func === 'seekTo') {
    time = first;
    now(3, 200);
    play();
  }
  if (data.func === 'loadVideoById') {
    clearInterval(timer);
    video = first;
    time = 0;
    now(3, 0);
    if (first === ${JSON.stringify(broken)}) {
      say('onError', 150);
      now(-1, 0);
    } else play();
  }
  if (data.func === 'setVolume') say('infoDelivery', { volume: first, muted: false });
  if (data.func === 'mute') say('infoDelivery', { volume: 80, muted: true });
});
</script></body>`;

/** @param {Page} page */
const inside = (page) => page.frameLocator('.music-frame').locator('body');
/** What the stand-in player has been told. @param {Page} page */
const heard = (page) =>
  inside(page).evaluate(
    () => /** @type {string[]} */ (/** @type {any} */ (window).heard),
  );
/** Has the stand-in player say something. @param {Page} page @param {string} event @param {unknown} info */
const say = (page, event, info) =>
  inside(page).evaluate(
    (_, words) => parent.postMessage(words, '*'),
    JSON.stringify({ event, info, id: 1, channel: 'widget' }),
  );
/** The command that puts a song in the place of the one the player has. @param {number} n */
const load = (n) => `loadVideoById ${JSON.stringify([tracks[n].video])}`;
/** @param {Page} page */
const playButton = (page) => page.locator('.music-play');
/** @param {Page} page */
const status = (page) => page.locator('.music [aria-live="polite"]');
/** @param {Page} page @param {'click' | 'tap'} how @param {import('@playwright/test').Locator} [what] */
const press = (page, how, what = playButton(page)) =>
  how === 'tap' ? what.tap() : what.click();

test.beforeEach(async ({ page }, info) => {
  test.skip(
    !config.windows.some(({ id }) => id === 'music'),
    'no music window',
  );
  await page.route(`${YOUTUBE}/**`, (route) =>
    route.fulfill({ contentType: 'text/html', body: player(tracks[1].video) }),
  );
  await arrive(page, info.config.metadata.own);
  await openIcon(page, 'music');
  await expect(page.locator('.music-row')).toHaveCount(tracks.length);
  // The player is ready once it has heard how loud to be.
  await expect.poll(() => heard(page)).toContain('setVolume [80]');
});

test("it lists the songs and says where they play from; YouTube's player is ready, silent and out of sight", async ({
  page,
}, info) => {
  for (const [n, { title, artist }] of tracks.entries()) {
    const row = page.locator('.music-row').nth(n);
    await expect(row).toContainText(title);
    await expect(row).toContainText(artist);
  }
  await expect(page.locator('.music-cover')).toContainText(tracks[0].title);
  await expect(page.locator('.music-cover')).toContainText(
    'The songs play from YouTube',
  );
  const frame = page.locator('.music-frame');
  await expect(frame).toHaveCount(1);
  const address = new URL((await frame.getAttribute('src')) ?? '');
  expect(address.origin + address.pathname).toBe(
    `${YOUTUBE}/embed/${tracks[0].video}`,
  );
  // None of YouTube's own buttons and keys, and nothing that plays by itself.
  expect(Object.fromEntries(address.searchParams)).toEqual({
    enablejsapi: '1',
    controls: '0',
    fs: '0',
    disablekb: '1',
    playsinline: '1',
    rel: '0',
    origin: new URL(info.config.metadata.own).origin,
  });
  await expect(frame).toHaveAttribute(
    'referrerpolicy',
    'strict-origin-when-cross-origin',
  );
  await expect(frame).toHaveAttribute('inert');
  await expect(frame).toHaveCSS('opacity', '0');
  expect((await heard(page)).join()).not.toMatch(/playVideo|loadVideoById/);
  await expect(playButton(page)).toHaveAttribute('aria-label', 'Play');
  // The page lets that one player into a frame, and nothing else.
  expect(
    await page
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute('content'),
  ).toContain(`frame-src ${YOUTUBE}`);
});

test('Play starts the song that is ready, and the buttons and the picture follow it', async ({
  page,
}, info) => {
  const how = info.project.use.hasTouch ? 'tap' : 'click';
  const frame = page.locator('.music-frame');
  await press(page, how, page.getByRole('button', { name: 'Video' }));
  await press(page, how);
  await expect(playButton(page)).toHaveAttribute('aria-label', 'Pause');
  await expect(page.locator('.music-clock')).toContainText('/ 3:20');
  await expect(page.locator('.music-row').first()).toHaveAttribute(
    'data-playing',
  );
  await expect(page.locator('.music-row').first()).toContainText('3:20');
  await expect(status(page)).toHaveText(
    `Playing ${tracks[0].title}, by ${tracks[0].artist}.`,
  );
  expect(await heard(page)).toContain('playVideo []');
  expect((await heard(page)).join()).not.toContain('loadVideoById');
  // The picture waits until YouTube has taken its own title and buttons off it.
  await expect(frame).toHaveCSS('opacity', '0');
  const waits = await frame.evaluate((node) =>
    node.getAnimations().map((coming) => {
      const delay = coming.effect?.getTiming().delay;
      coming.finish();
      return delay;
    }),
  );
  expect(waits).toEqual([4500]);
  await expect(frame).toHaveCSS('opacity', '1');
  await press(page, how);
  await expect(playButton(page)).toHaveAttribute('aria-label', 'Play');
  await expect(frame).toHaveCSS('opacity', '0');
  expect(await heard(page)).toContain('pauseVideo []');
});

test('a song plays alone, under its cover; Video shows its picture at once, and the song runs on', async ({
  page,
}, info) => {
  const how = info.project.use.hasTouch ? 'tap' : 'click';
  const video = page.getByRole('button', { name: 'Video' });
  /** What lies in front on the stage. The frame is inert, which would hide it from the question. */
  const front = () =>
    page.locator('.music-frame').evaluate((node) => {
      const frame = /** @type {HTMLElement} */ (node);
      const { left, top } = frame.getBoundingClientRect();
      frame.inert = false;
      const found = document.elementFromPoint(left + 20, top + 20);
      frame.inert = true;
      return found?.className;
    });
  await press(page, how);
  await expect(page.locator('.music')).toHaveAttribute('data-on');
  const told = await heard(page);
  expect(await front()).toBe('music-cover');
  // Nothing shines through it, nor with a contrast theme, which takes the gradient away and leaves only a colour.
  const cover = page.locator('.music-cover');
  await expect(cover).toHaveCSS('background-image', /gradient/);
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(cover).toHaveCSS('background-color', /^rgb\(/);
  await page.emulateMedia({ forcedColors: 'none' });
  await press(page, how, video);
  await expect(video).toHaveAttribute('aria-pressed', 'true');
  expect(await front()).toBe('music-frame');
  await press(page, how, video);
  await expect(video).toHaveAttribute('aria-pressed', 'false');
  expect(await front()).toBe('music-cover');
  // The player has been told nothing of all this, and plays.
  expect(await heard(page)).toEqual(told);
  await expect(playButton(page)).toHaveAttribute('aria-label', 'Pause');
});

test('every button of the bar is in full sight, on the narrowest phone too', async ({
  page,
}, info) => {
  const touch = Boolean(info.project.use.hasTouch);
  if (touch) await page.setViewportSize({ width: 320, height: 568 });
  await expect(page.getByRole('button', { name: 'Video' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mute' })).toBeVisible({
    visible: !touch,
  });
  const { room, aside } = await page.locator('.music-bar').evaluate((bar) => {
    const { left, right } = bar.getBoundingClientRect();
    const [first, last, play] = [
      '.music-shuffle',
      '.music-screen',
      '.music-play',
    ].map((name) =>
      /** @type {Element} */ (bar.querySelector(name)).getBoundingClientRect(),
    );
    return {
      room: Math.min(first.left - left, right - last.right),
      aside: Math.abs((play.left + play.right) / 2 - (left + right) / 2),
    };
  });
  expect(room).toBeGreaterThanOrEqual(6);
  // Where a mouse points there is room to keep Play at the middle.
  if (!touch) expect(aside).toBeLessThan(1);
});

test('the first press may be on any song: a double click, or a tap on a phone, plays it', async ({
  page,
}, info) => {
  const third = page.locator('.music-row').nth(2);
  if (info.project.use.hasTouch) await third.tap();
  else await third.dblclick();
  await expect(third).toHaveAttribute('data-playing');
  await expect(playButton(page)).toHaveAttribute('aria-label', 'Pause');
  await expect(page.locator('.music-clock')).toContainText('/ 3:20');
  expect(await heard(page)).toContain(load(2));
  expect(await heard(page)).not.toContain('playVideo []');
});

test('a press before the player is ready is kept until it is', async ({
  page,
}, info) => {
  await page.keyboard.press('Escape');
  await expect(page.locator('.music-frame')).toHaveCount(0);
  /** @type {() => void} */
  let arrives = () => {};
  const slow = new Promise((resolve) => (arrives = () => resolve(null)));
  await page.route(`${YOUTUBE}/**`, async (route) => {
    await slow;
    await route.fulfill({ contentType: 'text/html', body: player('') });
  });
  await openIcon(page, 'music');
  await press(page, info.project.use.hasTouch ? 'tap' : 'click');
  await expect(playButton(page)).toHaveAttribute('aria-label', 'Pause');
  await expect(page.locator('.music-clock')).toHaveText('0:00');
  arrives();
  await expect(page.locator('.music-clock')).toContainText('/ 3:20');
  expect(await heard(page)).toEqual(
    expect.arrayContaining(['setVolume [80]', load(0)]),
  );
});

test('Next, a double click and Enter play the song asked for; one YouTube will not play is passed over', async ({
  page,
}, info) => {
  test.skip(Boolean(info.project.use.hasTouch), 'a mouse and keys');
  await playButton(page).click();
  await expect(playButton(page)).toHaveAttribute('aria-label', 'Pause');
  // The second song will not play here: it is marked, and the third plays.
  await page.getByRole('button', { name: 'Next' }).click();
  const second = page.locator('.music-row').nth(1);
  await expect(second).toHaveAttribute('data-failed');
  await expect(second).toContainText('Not here');
  await expect(page.locator('.music-row').nth(2)).toHaveAttribute(
    'data-playing',
  );
  await expect
    .poll(() => heard(page))
    .toEqual(expect.arrayContaining([load(1), load(2)]));
  // Back from the third, it passes over the second again: the first plays, and the second is not asked for twice.
  await page.getByRole('button', { name: 'Previous' }).click();
  await expect(page.locator('.music-row').first()).toHaveAttribute(
    'data-playing',
  );
  expect((await heard(page)).filter((line) => line === load(1))).toHaveLength(
    1,
  );
  await page.locator('.music-row').nth(4).dblclick();
  await expect(page.locator('.music-row').nth(4)).toHaveAttribute(
    'data-playing',
  );
  await page.locator('.music-row').nth(4).press('Home');
  await expect(page.locator('.music-row').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.music-row').first()).toHaveAttribute(
    'data-playing',
  );
  // Well into a song, Previous starts it again.
  const seek = page.getByRole('slider', { name: 'Position in the song' });
  await seek.fill('30');
  await seek.dispatchEvent('change');
  await page.getByRole('button', { name: 'Previous' }).click();
  await expect
    .poll(() => heard(page))
    .toEqual(expect.arrayContaining(['seekTo [30,true]', 'seekTo [0,true]']));
});

test('the volume and the mute button reach the player, and closing the window stops the music', async ({
  page,
}, info) => {
  const how = info.project.use.hasTouch ? 'tap' : 'click';
  await press(page, how);
  await expect(playButton(page)).toHaveAttribute('aria-label', 'Pause');
  const volume = page.getByRole('slider', { name: 'Volume' });
  if (await volume.isVisible()) {
    await volume.fill('40');
    await expect
      .poll(() => heard(page))
      .toEqual(expect.arrayContaining(['setVolume [40]']));
  }
  const mute = page.getByRole('button', { name: 'Mute' });
  if (await mute.isVisible()) {
    await mute.click();
    await expect(mute).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => heard(page)).toContain('mute []');
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-window="music"]')).toHaveCount(0);
  await expect(page.locator('.music-frame')).toHaveCount(0);
});

test('a first song that YouTube will not play is marked at once, and Play starts the next that it will', async ({
  page,
}, info) => {
  await say(page, 'onError', 150);
  const first = page.locator('.music-row').first();
  await expect(first).toHaveAttribute('data-failed');
  await expect(first).toContainText('Not here');
  await expect(status(page)).toHaveText(
    `${tracks[0].title} cannot be played here.`,
  );
  await expect(page.locator('.music-cover')).toContainText(tracks[1].title);
  await expect(playButton(page)).toHaveAttribute('aria-label', 'Play');
  // The second song will not play either.
  await press(page, info.project.use.hasTouch ? 'tap' : 'click');
  await expect(page.locator('.music-row').nth(2)).toHaveAttribute(
    'data-playing',
  );
  await expect(page.locator('.music-row[data-failed]')).toHaveCount(2);
});

test('a video that is none of the songs is told apart, and Play brings the song back', async ({
  page,
}, info) => {
  const how = info.project.use.hasTouch ? 'tap' : 'click';
  await press(page, how);
  await expect(page.locator('.music-clock')).toContainText('/ 3:20');
  await say(page, 'infoDelivery', {
    playerState: 1,
    currentTime: 30,
    duration: 60,
    videoData: { video_id: 'not-of-ours' },
  });
  await expect(status(page)).toHaveText(
    'YouTube is playing something that is not in this mix.',
  );
  await expect(page.locator('.music-now-title')).toHaveText('Not in this mix');
  await expect(page.locator('.music-watch')).toBeEmpty();
  await expect(page.locator('.music-frame')).toHaveCSS('opacity', '0');
  await expect(playButton(page)).toHaveAttribute('aria-label', 'Play');
  await expect(page.locator('.music-row[data-current]')).toHaveCount(0);
  await press(page, how);
  await expect(page.locator('.music-row').first()).toHaveAttribute(
    'data-playing',
  );
  await expect(page.locator('.music-now-title')).toContainText(tracks[0].title);
  await expect(page.locator('.music-watch a')).toHaveAttribute(
    'href',
    `https://www.youtube.com/watch?v=${tracks[0].video}`,
  );
  await expect.poll(() => heard(page)).toContain(load(0));
});

test('only the player is heard, and of what it says only what makes sense', async ({
  page,
}, info) => {
  await press(page, info.project.use.hasTouch ? 'tap' : 'click');
  await expect(page.locator('.music-clock')).toContainText('/ 3:20');
  // The page itself says that the song has failed, and that another video plays.
  await page.evaluate(() => {
    for (const message of [
      { event: 'onError', info: 150 },
      { event: 'infoDelivery', info: { videoData: { video_id: 'other' } } },
    ])
      postMessage(JSON.stringify(message), '*');
  });
  // The player says what no player has.
  await say(page, 'infoDelivery', { playerState: 4, duration: -1 });
  await say(page, 'onError', 'broken');
  await inside(page).evaluate(() => {
    parent.postMessage('not a message', '*');
    parent.postMessage('[1]', '*');
    parent.postMessage({ event: 'onError', info: 150 }, '*');
  });
  // Its last word on another song comes too late to count.
  await say(page, 'infoDelivery', {
    playerState: 0,
    duration: 60,
    videoData: { video_id: tracks[3].video },
  });
  // The next one makes sense: once it is heard, so were the others.
  await say(page, 'infoDelivery', {
    currentTime: 100,
    videoData: { video_id: tracks[0].video },
  });
  await expect(page.locator('.music-clock')).toHaveText(/^1:4\d \/ 3:20$/);
  await expect(playButton(page)).toHaveAttribute('aria-label', 'Pause');
  await expect(page.locator('.music-row').first()).toHaveAttribute(
    'data-playing',
  );
  await expect(page.locator('.music-row[data-failed]')).toHaveCount(0);
  await expect(page.locator('.music-now-title')).toContainText(tracks[0].title);
});
