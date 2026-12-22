import assert from 'node:assert/strict';
import { test } from 'node:test';
import { read } from '../../src/youtube.js';

/** @param {unknown} event @param {unknown} [info] */
const told = (event, info) =>
  read(JSON.stringify({ event, info, id: 1, channel: 'widget' }));

/** What `read` gives of the player's word on itself, without what it leaves out. @param {unknown} info */
const news = (info) => JSON.parse(JSON.stringify(told('infoDelivery', info)));

test("only the text of a JSON object is a message of the player's", () => {
  for (const data of [
    { event: 'onReady' },
    undefined,
    null,
    7,
    '',
    'onReady',
    '{"event":"onReady"',
    '"onReady"',
    '7',
    'null',
    '[{"event":"onReady"}]',
  ])
    assert.equal(read(data), null, JSON.stringify(data));
});

test('it hears that the player is ready, and of an error by its number; other events are nothing to it', () => {
  assert.deepEqual(told('onReady', null), { ready: true });
  assert.deepEqual(told('onError', 150), { error: 150 });
  for (const info of ['150', null, undefined, { code: 150 }, [150]])
    assert.equal(told('onError', info), null, JSON.stringify(info));
  for (const event of ['onStateChange', 'apiInfoDelivery', '', 1, null])
    assert.equal(told(event, { playerState: 1 }), null, String(event));
});

test('of what the player says about itself it takes the video, the state, the time, the length and the sound', () => {
  const info = {
    videoData: { video_id: 'A2zKARkpDW4', title: 'Dayvan Cowboy' },
    playerState: 1,
    currentTime: 0,
    duration: 277,
    muted: false,
    volume: 80,
  };
  const all = {
    video: 'A2zKARkpDW4',
    state: 1,
    time: 0,
    duration: 277,
    muted: false,
  };
  assert.deepEqual(told('infoDelivery', info), all);
  assert.deepEqual(told('initialDelivery', info), all);
  assert.deepEqual(news({ currentTime: 12.5 }), { time: 12.5 });
  for (const nothing of [null, 'playing', 1, [info]])
    assert.equal(told('infoDelivery', nothing), null, JSON.stringify(nothing));
});

test('a state is one of the six the player has', () => {
  for (const state of [-1, 0, 1, 2, 3, 5])
    assert.deepEqual(news({ playerState: state }), { state });
  for (const state of [4, 6, -2, 1.5, '1', null, true])
    assert.deepEqual(news({ playerState: state }), {}, JSON.stringify(state));
});

test('what makes no sense is left out, and the rest of the message counts', () => {
  // JSON has no word for more than the largest number: it reads as no end of them.
  const endless = read(
    '{"event":"infoDelivery","info":{"currentTime":1e999,"duration":1e999,"muted":true}}',
  );
  assert.deepEqual(JSON.parse(JSON.stringify(endless)), { muted: true });
  assert.deepEqual(
    news({ currentTime: -1, duration: 0, muted: 'no', playerState: 2 }),
    { state: 2 },
  );
  for (const videoData of [null, 'A2zKARkpDW4', {}, { video_id: '' }, [1]])
    assert.deepEqual(news({ videoData, currentTime: 3 }), { time: 3 });
  assert.deepEqual(news({ videoData: { video_id: 7 } }), {});
});
