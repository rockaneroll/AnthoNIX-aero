// Music: the songs of content/music.js, in a player as small as the ones people carried. What plays is on a dark display,
// the buttons on a bar of dark glass under it, with a round play button between Previous and Next, and the songs in a
// list at the foot. The browser itself plays them, and loads nothing of a song before somebody asks for it.
import music from '../content/music.js';
import { anchor, musicProblems } from '../src/content.js';
import { el } from '../src/dom.js';

/** @type {import('../src/types.js').WindowModule['problems']} */
export const problems = (has) => musicProblems(music, has);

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
  host.classList.add('music');

  const nowTitle = el('p', { class: 'music-now-title' });
  const nowMore = el('span', { class: 'music-now-more' });
  const source = el('span', { class: 'music-source' });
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
  const lengths = tracks.map(() =>
    el('span', { class: 'music-length' }, '–:––'),
  );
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
      lengths[n],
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
  const said = el('p', { class: 'visually-hidden', 'aria-live': 'polite' });

  host.append(
    el(
      'div',
      { class: 'music-now' },
      el('span', { class: 'music-disc' }, glyph('note')),
      el(
        'div',
        { class: 'music-names' },
        nowTitle,
        el('p', { class: 'music-now-line' }, nowMore, source),
      ),
      el('div', { class: 'music-place' }, seek, clock),
    ),
    el(
      'div',
      { class: 'music-bar' },
      el('div', { class: 'music-modes' }, shuffle, repeat),
      el('div', { class: 'music-transport' }, previous, play, next),
      el('div', { class: 'music-sound' }, mute, volume),
    ),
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
    said,
  );

  // Without songs the window only says where they go.
  if (tracks.length === 0) {
    nowTitle.textContent = 'No songs yet';
    list.replaceWith(
      el(
        'p',
        { class: 'music-note' },
        'List your songs in content/music.js, or let your AI agent do it.',
      ),
    );
    for (const control of host.querySelectorAll('button, input'))
      control.toggleAttribute('disabled', true);
    return;
  }

  // One <audio> plays them all: Safari lets a press start a sound only in the element that the press reached, and from
  // then on the next song may follow there by itself.
  const audio = new Audio();
  /** The song in hand, and the one picked in the list. */
  let current = 0;
  let picked = 0;
  let order = tracks.map((_, n) => n);
  let seeking = false;
  /** Whether a song has been asked for. */
  let open = false;
  /** Whether a press asked for the song in hand; if not, it followed another by itself. */
  let asked = false;
  /** Songs that would not play here. */
  const failed = new Set();

  /** @param {HTMLElement} node */
  const pressed = (node) => node.getAttribute('aria-pressed') === 'true';
  const playing = () => !audio.paused && !audio.error;
  /** A browser that refuses to play leaves the song paused. */
  const go = () => void audio.play().catch(paint);

  /** Puts a song on the display. @param {number} n */
  function show(n) {
    const { title, artist, album, year, source: page } = tracks[n];
    nowTitle.textContent = title;
    nowMore.textContent = [artist, album, year].filter(Boolean).join(' · ');
    source.replaceChildren(...(page ? [anchor(page, 'Source')] : []));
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
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    const time = seeking ? Number(seek.value) : audio.currentTime;
    play.setAttribute('aria-label', busy ? 'Pause' : 'Play');
    play.replaceChildren(glyph(busy ? 'pause' : 'play'));
    mute.setAttribute('aria-pressed', String(audio.muted));
    mute.replaceChildren(glyph(audio.muted ? 'muted' : 'speaker'));
    seek.max = String(Math.floor(duration));
    if (!seeking) seek.value = String(Math.floor(time));
    seek.disabled = !duration;
    seek.style.setProperty(
      '--at',
      `${duration ? Math.min(100, (Number(seek.value) / duration) * 100) : 0}%`,
    );
    clock.textContent = duration
      ? `${clockOf(time)} / ${clockOf(duration)}`
      : clockOf(time);
    if (duration) lengths[current].textContent = clockOf(duration);
    rows.forEach((row, at) => {
      row.toggleAttribute('data-current', open && at === current);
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

  /** @param {number} n @param {boolean} [byPress] */
  function start(n, byPress = true) {
    const { file, title, artist } = tracks[n];
    open = true;
    asked = byPress;
    current = n;
    pick(n);
    reveal(n);
    failed.delete(n);
    rows[n].removeAttribute('data-failed');
    show(n);
    said.textContent = `Playing ${title}, by ${artist}.`;
    audio.src = file;
    go();
    paint();
  }

  /** The next song plays; after the last of the list only for a press, or when it repeats. @param {boolean} byPress */
  function goOn(byPress) {
    const following = stepFrom(1);
    if (
      following !== null &&
      (byPress ||
        pressed(repeat) ||
        order.indexOf(following) > order.indexOf(current))
    )
      start(following, byPress);
    else paint();
  }

  for (const event of [
    'playing',
    'pause',
    'timeupdate',
    'durationchange',
    'volumechange',
  ])
    audio.addEventListener(event, paint);
  audio.addEventListener('ended', () => goOn(false));
  audio.addEventListener('error', () => {
    failed.add(current);
    rows[current].toggleAttribute('data-failed', true);
    lengths[current].textContent = 'Not here';
    said.textContent = `${tracks[current].title} cannot be played here.`;
    goOn(asked);
  });

  play.addEventListener('click', () => {
    if (!open || failed.has(current)) start(current);
    else if (playing()) audio.pause();
    else go();
  });
  previous.addEventListener('click', () => {
    // A song well under way starts again; near its start, the one before plays.
    const before = stepFrom(-1);
    if (audio.currentTime > 3) audio.currentTime = 0;
    else if (before !== null) start(before);
  });
  next.addEventListener('click', () => goOn(true));
  shuffle.addEventListener('click', () => {
    const on = !pressed(shuffle);
    shuffle.setAttribute('aria-pressed', String(on));
    order = on ? shuffled(tracks.length, current) : tracks.map((_, n) => n);
  });
  repeat.addEventListener('click', () =>
    repeat.setAttribute('aria-pressed', String(!pressed(repeat))),
  );
  mute.addEventListener('click', () => {
    audio.muted = !audio.muted;
  });
  const level = () => {
    volume.style.setProperty('--at', `${volume.value}%`);
    audio.volume = Number(volume.value) / 100;
    // Whoever moves it wants to hear something.
    audio.muted = false;
  };
  volume.addEventListener('input', level);
  seek.addEventListener('input', () => {
    seeking = true;
    paint();
  });
  seek.addEventListener('change', () => {
    seeking = false;
    audio.currentTime = Number(seek.value);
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
  level();
  paint();
  // The play button takes the focus while this window still has it: Space then plays.
  if (host.closest('.window')?.contains(document.activeElement))
    play.focus({ preventScroll: true });

  // Stops the sound, and what is still loading of it.
  return () => {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  };
}
