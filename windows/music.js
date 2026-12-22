// Music: the songs of content/music.js, in a player as small as the ones people carried. What plays is on a dark display,
// the buttons on a bar of dark glass under it, with a round play button between Previous and Next, and the songs in a
// list at the foot. The browser itself plays a file. YouTube's own player plays a video; with one in the list it is
// there from the start, because Safari lets a press start a song only in a player that is ready, so YouTube hears of
// the visit when this window opens, and the window says so. A video plays alone too: its picture runs on under the
// list, so that a press on Video shows it there at once.
import music from '../content/music.js';
import { createAudio } from '../src/audio.js';
import { anchor, musicProblems } from '../src/content.js';
import { el } from '../src/dom.js';
import { createPlayer, YOUTUBE } from '../src/youtube.js';

/** @type {import('../src/types.js').WindowModule['problems']} */
export const problems = (has) => musicProblems(music, has);
export const frames = [YOUTUBE];

const SVG = 'http://www.w3.org/2000/svg';
/**
 * The signs on the buttons, drawn for this project on a grid of 24: filled shapes, and lines where a second value
 * is true.
 * @type {Record<string, [string, boolean?][]>}
 */
const GLYPHS = {
  play: [['M8 5.5v13l10.5-6.5z']],
  pause: [['M7 5h3.5v14H7zM13.5 5H17v14h-3.5z']],
  previous: [['M6 6h2.5v12H6zM19 6v12l-9-6z']],
  next: [['M15.5 6H18v12h-2.5zM5 6v12l9-6z']],
  shuffle: [
    [
      'M3 7h3.5c2 0 3 1 4.2 2.8l2.6 4.4C14.5 16 15.5 17 17.5 17H21M3 17h3.5c2 0 3-1 4.2-2.8M13.3 9.8C14.5 8 15.5 7 17.5 7H21M18 4l3 3-3 3M18 14l3 3-3 3',
      true,
    ],
  ],
  repeat: [
    [
      'M4 12V9.5A2.5 2.5 0 0 1 6.5 7H19M16 4l3 3-3 3M20 12v2.5a2.5 2.5 0 0 1-2.5 2.5H5M8 20l-3-3 3-3',
      true,
    ],
  ],
  speaker: [
    ['M4 9.5h3.5L12 6v12l-4.5-3.5H4z'],
    ['M15 9.5a3.5 3.5 0 0 1 0 5M17.5 7a7 7 0 0 1 0 10', true],
  ],
  muted: [
    ['M4 9.5h3.5L12 6v12l-4.5-3.5H4z'],
    ['M15.5 9.5l5 5M20.5 9.5l-5 5', true],
  ],
  screen: [['M4 5.5h16v11H4zM9 20h6', true], ['M10.5 8.5v5l4-2.5z']],
  note: [
    ['M9 18.5V6.5l10-2.5v11'],
    [
      'M9 18.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
    ],
  ],
};

/** @param {keyof typeof GLYPHS} name */
function glyph(name) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', 'glyph');
  for (const [d, line] of GLYPHS[name]) {
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', d);
    if (line) {
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', 'currentColor');
      path.setAttribute('stroke-width', '2');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
    } else path.setAttribute('fill', 'currentColor');
    svg.append(path);
  }
  return svg;
}

/** Minutes and seconds, as a player shows them. @param {number} seconds */
const clockOf = (seconds) => {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

/** Every song once, in a new order that starts with the one given. @param {number} count @param {number} first */
function shuffled(count, first) {
  const rest = [...Array(count).keys()].filter((n) => n !== first);
  for (let i = rest.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [first, ...rest];
}

/** @type {import('../src/types.js').WindowModule['render']} */
export function render(host) {
  const { tracks } = music;
  /** What a player knows each song by, and those that YouTube plays. */
  const songs = tracks.map(({ file, video }) => String(file ?? video));
  const videos = tracks.flatMap(({ video }) => video ?? []);
  host.classList.add('music');

  const disc = () => el('span', { class: 'music-disc' }, glyph('note'));
  const nowTitle = el('p', { class: 'music-now-title' });
  const nowMore = el('span', { class: 'music-now-more' });
  const watch = el('span', { class: 'music-watch' });
  const clock = el('span', { class: 'music-clock' }, '0:00');
  const seek = el('input', {
    class: 'music-seek',
    type: 'range',
    min: '0',
    max: '0',
    step: '1',
    value: '0',
    'aria-label': 'Position in the song',
    disabled: '',
  });

  const list = el('ol', {
    class: 'music-list',
    role: 'listbox',
    'aria-label': music.mix,
  });
  const rows = tracks.map((track, n) =>
    el(
      'li',
      {
        class: 'music-row',
        role: 'option',
        'aria-selected': 'false',
        tabindex: n === 0 ? '0' : '-1',
      },
      el('span', { class: 'music-number' }, String(n + 1)),
      el('span', { class: 'music-title' }, track.title),
      el('span', { class: 'music-artist' }, track.artist),
      el('span', { class: 'music-length' }, '–:––'),
    ),
  );
  list.append(...rows);

  /** @param {keyof typeof GLYPHS} name @param {string} label @param {Record<string, string>} [more] */
  const button = (name, label, more = {}) =>
    el(
      'button',
      {
        class: `music-button music-${name}`,
        type: 'button',
        'aria-label': label,
        ...more,
      },
      glyph(name),
    );
  const shuffle = button('shuffle', 'Shuffle', { 'aria-pressed': 'false' });
  const repeat = button('repeat', 'Repeat', { 'aria-pressed': 'false' });
  const previous = button('previous', 'Previous');
  const play = button('play', 'Play');
  const next = button('next', 'Next');
  const mute = button('speaker', 'Mute', { 'aria-pressed': 'false' });
  const volume = el('input', {
    class: 'music-volume',
    type: 'range',
    min: '0',
    max: '100',
    step: '5',
    value: '80',
    'aria-label': 'Volume',
  });
  const picture = button('screen', 'Video', { 'aria-pressed': 'false' });
  const said = el('p', { class: 'visually-hidden', 'aria-live': 'polite' });

  const stage = el(
    'div',
    { class: 'music-stage' },
    el('div', { class: 'music-cover' }, disc()),
    el(
      'div',
      { class: 'music-songs' },
      el(
        'p',
        { class: 'music-head' },
        el('span', {}, music.mix),
        el(
          'span',
          { class: 'music-count' },
          `${tracks.length} ${tracks.length === 1 ? 'song' : 'songs'}`,
        ),
      ),
      list,
      el(
        'p',
        { class: 'music-note' },
        tracks.length === 0
          ? 'List your MP3 files or YouTube videos in content/music.js, or let your AI agent do it.'
          : videos.length > 0
            ? 'YouTube plays its songs, and hears of your visit.'
            : '',
      ),
    ),
  );

  host.append(
    el(
      'div',
      { class: 'music-now' },
      disc(),
      el(
        'div',
        { class: 'music-names' },
        nowTitle,
        el('p', { class: 'music-now-line' }, nowMore, watch),
      ),
      picture,
      el('div', { class: 'music-place' }, seek, clock),
    ),
    el(
      'div',
      { class: 'music-bar' },
      el('div', { class: 'music-modes' }, shuffle, repeat),
      el('div', { class: 'music-transport' }, previous, play, next),
      el('div', { class: 'music-sound' }, mute, volume),
    ),
    stage,
    said,
  );

  // Without songs the window only says where they go, and YouTube hears of no visit.
  if (tracks.length === 0) {
    nowTitle.textContent = 'No songs yet';
    picture.hidden = true;
    for (const control of host.querySelectorAll('button, input'))
      control.toggleAttribute('disabled', true);
    return;
  }

  /** The song in hand, and the one picked in the list. */
  let current = 0;
  let picked = 0;
  let order = tracks.map((_, n) => n);
  let state = -1;
  let time = 0;
  let duration = 0;
  let seeking = false;
  /** Whether a song has been asked for. */
  let open = false;
  /** Whether YouTube's player has a video that is none of these songs. */
  let astray = false;
  /** Songs that would not play here. */
  const failed = new Set();

  /** @param {HTMLElement} node @param {string} name */
  const pressed = (node, name) => node.getAttribute(name) === 'true';
  const playing = () => state === 1 || state === 3;

  /** Puts a song on the display. Only a video has a picture, and an address to watch it at. @param {number} n */
  function show(n) {
    const { title, artist, album, year, video } = tracks[n];
    nowTitle.textContent = title;
    nowMore.textContent = [artist, album, year].filter(Boolean).join(' · ');
    watch.replaceChildren(
      ...(video
        ? [anchor(`https://www.youtube.com/watch?v=${video}`, 'YouTube')]
        : []),
    );
    picture.hidden = !video;
    frame();
  }

  /** Shows the picture in the place of the list, or the list. */
  const frame = () =>
    host.toggleAttribute(
      'data-video',
      !picture.hidden && pressed(picture, 'aria-pressed'),
    );

  /** Shows the song in hand as the one that plays, and says so. */
  function announce() {
    const { title, artist } = tracks[current];
    astray = false;
    show(current);
    said.textContent = `Playing ${title}, by ${artist}.`;
  }

  /** @param {number} n */
  function pick(n) {
    picked = n;
    rows.forEach((row, at) => {
      row.setAttribute('aria-selected', String(at === n));
      row.tabIndex = at === n ? 0 : -1;
    });
    if (!open) {
      current = n;
      show(n);
    }
  }

  function paint() {
    const busy = playing();
    host.toggleAttribute('data-on', state === 1);
    play.setAttribute('aria-label', busy ? 'Pause' : 'Play');
    play.replaceChildren(glyph(busy ? 'pause' : 'play'));
    seek.max = String(Math.floor(duration));
    if (!seeking) seek.value = String(Math.floor(time));
    seek.disabled = !open || !duration;
    seek.style.setProperty(
      '--at',
      `${duration ? Math.min(100, (Number(seek.value) / duration) * 100) : 0}%`,
    );
    clock.textContent = duration
      ? `${clockOf(time)} / ${clockOf(duration)}`
      : clockOf(time);
    rows.forEach((row, at) => {
      row.toggleAttribute('data-current', open && !astray && at === current);
      row.toggleAttribute('data-playing', busy && at === current);
    });
  }

  /** The song a step away in the order of play, passing over those that cannot play; null if none can. @param {number} by */
  function stepFrom(by) {
    const at = order.indexOf(current);
    for (let k = 1; k <= order.length; k += 1) {
      const n =
        order[(((at + by * k) % order.length) + order.length) % order.length];
      if (!failed.has(n)) return n;
    }
    return null;
  }

  /** Brings a song into sight in the list, and moves nothing around the list. @param {number} n */
  function reveal(n) {
    const top = rows[n].offsetTop - list.offsetTop;
    const least = top + rows[n].offsetHeight - list.clientHeight;
    list.scrollTop = Math.min(top, Math.max(list.scrollTop, least));
  }

  /** @param {number} n */
  function start(n) {
    if (open && playerOf(n) !== playerOf(current)) playerOf(current).pause();
    open = true;
    current = n;
    pick(n);
    reveal(n);
    failed.delete(n);
    rows[n].removeAttribute('data-failed');
    time = 0;
    duration = 0;
    state = 3;
    playerOf(n).play(songs[n]);
    announce();
    paint();
  }

  /** @type {Parameters<typeof createPlayer>[2]} */
  const listeners = {
    news(song, { state: now, time: at, duration: length, muted }) {
      if (muted !== undefined && muted !== pressed(mute, 'aria-pressed')) {
        mute.setAttribute('aria-pressed', String(muted));
        mute.replaceChildren(glyph(muted ? 'muted' : 'speaker'));
      }
      // Until a song is asked for the window stays as it opened, and a player's last words on the song before the one
      // in hand are too late.
      if (!open || song !== songs[current]) return;
      if (astray) announce();
      if (length !== undefined) {
        duration = length;
        const cell = rows[current].querySelector('.music-length');
        if (cell) cell.textContent = clockOf(length);
      }
      if (at !== undefined && !seeking) time = at;
      if (now !== undefined && now !== state) {
        state = now;
        // At the end of a song the next one plays; at the end of the list only when it repeats.
        if (now === 0) {
          const following = stepFrom(1);
          const round =
            following !== null &&
            order.indexOf(following) <= order.indexOf(current);
          if (following !== null && (!round || pressed(repeat, 'aria-pressed')))
            start(following);
        }
      }
      paint();
    },
    error(song) {
      const n = song === songs[current] ? current : songs.indexOf(song);
      failed.add(n);
      rows[n].toggleAttribute('data-failed', true);
      const cell = rows[n].querySelector('.music-length');
      if (cell) cell.textContent = 'Not here';
      said.textContent = `${tracks[n].title} cannot be played here.`;
      if (n !== current) return;
      const following = stepFrom(1);
      if (following === null) {
        state = -1;
        paint();
      } else if (open) start(following);
      else pick(following);
    },
    foreign() {
      if (!open || astray || !tracks[current].video) return;
      // None of these songs plays now, and Play brings the one in hand back.
      astray = true;
      state = -1;
      time = 0;
      duration = 0;
      nowTitle.textContent = 'Not in this mix';
      nowMore.textContent = '';
      watch.replaceChildren();
      said.textContent =
        'YouTube is playing something that is not in this mix.';
      paint();
    },
  };
  const audio = createAudio(listeners);
  const youtube =
    videos.length > 0 ? createPlayer(stage, videos, listeners) : audio;
  const players = new Set([audio, youtube]);
  /** @param {number} n */
  const playerOf = (n) => (tracks[n].video ? youtube : audio);

  play.addEventListener('click', () => {
    if (!open || astray || failed.has(current)) start(current);
    else if (playing()) playerOf(current).pause();
    else playerOf(current).resume();
  });
  previous.addEventListener('click', () => {
    // A song well under way starts again; near its start, the one before plays.
    if (open && time > 3) {
      playerOf(current).seek(0);
      time = 0;
      paint();
      return;
    }
    const before = stepFrom(-1);
    if (before !== null) start(before);
  });
  next.addEventListener('click', () => {
    const following = stepFrom(1);
    if (following !== null) start(following);
  });
  shuffle.addEventListener('click', () => {
    const on = !pressed(shuffle, 'aria-pressed');
    shuffle.setAttribute('aria-pressed', String(on));
    order = on ? shuffled(tracks.length, current) : tracks.map((_, n) => n);
  });
  repeat.addEventListener('click', () =>
    repeat.setAttribute(
      'aria-pressed',
      String(!pressed(repeat, 'aria-pressed')),
    ),
  );
  mute.addEventListener('click', () => {
    const on = !pressed(mute, 'aria-pressed');
    mute.setAttribute('aria-pressed', String(on));
    mute.replaceChildren(glyph(on ? 'muted' : 'speaker'));
    for (const player of players) player.mute(on);
  });
  const level = () => {
    volume.style.setProperty('--at', `${volume.value}%`);
    for (const player of players) player.volume(Number(volume.value));
  };
  volume.addEventListener('input', level);
  picture.addEventListener('click', () => {
    const on = !pressed(picture, 'aria-pressed');
    picture.setAttribute('aria-pressed', String(on));
    frame();
  });
  seek.addEventListener('input', () => {
    seeking = true;
    time = Number(seek.value);
    paint();
  });
  seek.addEventListener('change', () => {
    seeking = false;
    playerOf(current).seek(Number(seek.value));
  });

  // The list, as lists were: a click picks a song and a double click plays it; Enter plays the one picked, and the
  // arrow keys walk the list. A tap plays at once.
  let touch = false;
  list.addEventListener('pointerdown', (event) => {
    touch = event.pointerType === 'touch';
  });
  rows.forEach((row, n) => {
    row.addEventListener('click', () => {
      if (touch) start(n);
      else pick(n);
      row.focus({ preventScroll: true });
    });
    row.addEventListener('dblclick', () => start(n));
  });
  list.addEventListener('keydown', (event) => {
    const moves = {
      ArrowDown: picked + 1,
      ArrowUp: picked - 1,
      Home: 0,
      End: rows.length - 1,
    };
    if (Object.hasOwn(moves, event.key)) {
      event.preventDefault();
      const to = Math.max(
        0,
        Math.min(
          rows.length - 1,
          moves[/** @type {keyof typeof moves} */ (event.key)],
        ),
      );
      pick(to);
      rows[to].focus();
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      start(picked);
    }
  });

  pick(0);
  paint();
  level();
  // The play button takes the focus while this window still has it: Space then plays.
  if (host.closest('.window')?.contains(document.activeElement))
    play.focus({ preventScroll: true });

  return () => {
    for (const player of players) player.stop();
  };
}
