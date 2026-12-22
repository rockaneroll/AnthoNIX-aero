// YouTube's own player, in a frame of its own, driven by the messages its embed answers. No script of YouTube's runs
// in this page: the frame is YouTube's, and the page only talks to it.
//
// Five songs were tried on 2026-12-22, in Chrome and in WebKit on a Mac, and in Safari of the iPhone simulator:
// - From the privacy-enhanced address each one plays, with no error 150 and no page that asks for a person. So the
//   address stays.
// - With `autoplay` in the address Safari refused every first song: a press on this page does not reach a frame that is
//   still loading. So the frame is there from the start, silent, and the press itself sends the command.
// - In WebKit and in the iPhone's Safari a video that follows a file by itself waits for a press on Play, until a press
//   has started one video. From then on each follows the other. Chrome does not wait.
import { isRecord } from './content.js';
import { el } from './dom.js';

/** Where the player comes from: the one address the page lets into a frame, for the window that plays songs. */
export const YOUTUBE = 'https://www.youtube-nocookie.com';

/**
 * What the player says about itself, a little at a time.
 * @typedef {object} News
 * @property {boolean} [ready] It hears commands from now on.
 * @property {number} [error] It will not play the video: 2 a wrong id, 5 one this browser cannot play, 100 gone, 101
 *   and 150 not to be played on other sites.
 * @property {string} [video] The video it has.
 * @property {number} [state] -1 not started, 0 ended, 1 playing, 2 paused, 3 loading, 5 ready to play.
 * @property {number} [time] Seconds into the song.
 * @property {number} [duration] The song's length, in seconds.
 * @property {boolean} [muted]
 */

const STATES = [-1, 0, 1, 2, 3, 5];

/** @param {unknown} value @param {(n: number) => boolean} [fits] */
const number = (value, fits = () => true) =>
  typeof value === 'number' && Number.isFinite(value) && fits(value)
    ? value
    : undefined;

/**
 * Reads a message of the player's: only the text of a JSON object is one, and of what it says only what makes sense
 * counts.
 * @param {unknown} data
 * @returns {News | null} Null for anything else.
 */
export function read(data) {
  if (typeof data !== 'string') return null;
  /** @type {unknown} */
  let message;
  try {
    message = JSON.parse(data);
  } catch {
    return null;
  }
  if (!isRecord(message)) return null;
  const { event, info } = message;
  if (event === 'onReady') return { ready: true };
  if (event === 'onError') {
    const error = number(info);
    return error === undefined ? null : { error };
  }
  if (event !== 'infoDelivery' && event !== 'initialDelivery') return null;
  if (!isRecord(info)) return null;
  const { videoData, playerState, currentTime, duration, muted } = info;
  const video = isRecord(videoData) ? videoData.video_id : undefined;
  return {
    video: typeof video === 'string' && video ? video : undefined,
    state: number(playerState, (state) => STATES.includes(state)),
    time: number(currentTime, (time) => time >= 0),
    duration: number(duration, (length) => length > 0),
    muted: typeof muted === 'boolean' ? muted : undefined,
  };
}

/**
 * @param {HTMLElement} stage Where the frame goes.
 * @param {string[]} songs The ids of the videos it may play. The first is ready in it from the start.
 * @param {object} listeners
 * @param {(video: string, news: News) => void} listeners.news
 * @param {(video: string) => void} listeners.error Hears which song YouTube will not play here.
 * @param {() => void} listeners.foreign Hears that the player has a video that is none of the songs.
 */
export function createPlayer(stage, songs, { news, error, foreign }) {
  const query = new URLSearchParams({
    enablejsapi: '1',
    // The window has buttons of its own: none of YouTube's, no full screen, and none of its keys.
    controls: '0',
    fs: '0',
    disablekb: '1',
    playsinline: '1',
    rel: '0',
    origin: location.origin,
  });
  /** @type {HTMLIFrameElement | null} */
  let frame = el('iframe', {
    class: 'music-frame',
    src: `${YOUTUBE}/embed/${encodeURIComponent(songs[0])}?${query}`,
    title: 'YouTube video player',
    allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
    // YouTube plays nothing for a page that does not say where it is.
    referrerpolicy: 'strict-origin-when-cross-origin',
    // A pointer over the picture would bring YouTube's own buttons back.
    inert: '',
  });
  let ready = false;
  /** Said before the player was ready to hear it. @type {object[]} */
  let waiting = [];
  let knocking = 0;
  /** The video it named last: it does so now and then, and what it says in between is about that one. */
  let inside = songs[0];
  /** Whether that one is ready to play, and not yet started. */
  let cued = false;

  /** @param {object} message */
  const post = (message) =>
    frame?.contentWindow?.postMessage(
      JSON.stringify({ ...message, id: 1, channel: 'widget' }),
      YOUTUBE,
    );
  /** @param {string} func @param {unknown[]} [args] */
  const command = (func, args = []) => {
    const message = { event: 'command', func, args };
    if (ready) post(message);
    else if (frame) waiting.push(message);
  };

  /** @param {MessageEvent} event */
  function heard(event) {
    if (
      event.origin !== YOUTUBE ||
      !frame ||
      event.source !== frame.contentWindow
    )
      return;
    const told = read(event.data);
    if (!told) return;
    if (told.ready) {
      ready = true;
      clearInterval(knocking);
      post({ event: 'command', func: 'addEventListener', args: ['onError'] });
      for (const message of waiting) post(message);
      waiting = [];
      return;
    }
    inside = told.video ?? inside;
    if (told.state !== undefined) cued = told.state === 5;
    if (!songs.includes(inside)) foreign();
    else if (told.error !== undefined) error(inside);
    else news(inside, told);
  }
  addEventListener('message', heard);

  // It hears only once it has loaded, and may not hear the first knock: this page knocks until it answers.
  frame.addEventListener('load', () => {
    post({ event: 'listening' });
    clearInterval(knocking);
    knocking = window.setInterval(() => post({ event: 'listening' }), 250);
  });
  stage.append(frame);

  return {
    /** Plays a song: the one that is ready, or another in its place. @param {string} video */
    play(video) {
      if (cued && video === inside) command('playVideo');
      else command('loadVideoById', [video]);
    },
    resume: () => command('playVideo'),
    pause: () => command('pauseVideo'),
    /** @param {number} seconds */
    seek: (seconds) => command('seekTo', [seconds, true]),
    /** @param {number} level 0 to 100. */
    volume: (level) => command('setVolume', [level]),
    /** @param {boolean} on */
    mute: (on) => command(on ? 'mute' : 'unMute'),
    /** Takes the frame away, and with it the sound. */
    stop() {
      removeEventListener('message', heard);
      clearInterval(knocking);
      frame?.remove();
      frame = null;
      ready = false;
      waiting = [];
    },
  };
}
