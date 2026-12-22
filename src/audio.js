// The site's own music files, played by the browser itself. One <audio> plays them all: Safari lets a press start a sound
// only in the element that the press reached, and from then on the next song may follow there by itself.

/** @typedef {import('./youtube.js').News} News */

/**
 * It is told what to do, and tells what it does, as YouTube's player in src/youtube.js is and does.
 * @param {object} listeners
 * @param {(file: string, news: News) => void} listeners.news
 * @param {(file: string) => void} listeners.error Hears which file cannot be played.
 */
export function createAudio({ news, error }) {
  const audio = new Audio();
  let file = '';

  /** Says how things stand now, so that a late event of the song before says nothing wrong. */
  function tell() {
    if (audio.error) return;
    const { ended, paused, readyState, duration, muted } = audio;
    news(file, {
      state: ended
        ? 0
        : paused
          ? 2
          : readyState < audio.HAVE_FUTURE_DATA
            ? 3
            : 1,
      time: audio.currentTime,
      duration: Number.isFinite(duration) ? duration : undefined,
      muted,
    });
  }
  for (const event of [
    'playing',
    'pause',
    'waiting',
    'ended',
    'timeupdate',
    'durationchange',
    'volumechange',
  ])
    audio.addEventListener(event, tell);
  audio.addEventListener('error', () => error(file));

  /** A browser that refuses to play leaves the song paused. */
  const go = () => void audio.play().catch(tell);

  return {
    /** @param {string} name */
    play(name) {
      file = name;
      audio.src = new URL(file, document.baseURI).href;
      go();
    },
    resume: go,
    pause: () => audio.pause(),
    /** @param {number} seconds */
    seek(seconds) {
      audio.currentTime = seconds;
    },
    /** A new volume ends the silence, as it does in YouTube's player. @param {number} level 0 to 100. */
    volume(level) {
      audio.volume = level / 100;
      audio.muted = false;
    },
    /** @param {boolean} on */
    mute(on) {
      audio.muted = on;
    },
    /** Stops the sound, and what is still loading of it. */
    stop() {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    },
  };
}
