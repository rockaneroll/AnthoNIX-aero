// The songs of the Music window. It comes empty, for songs of your own: put them in, in the order they should play. A
// song is one of these two, and `album` and `year` may be left out:
//
//   { file: 'windows/music/a-song.mp3', title: 'A song', artist: 'Who made it', album: 'An album', year: 2026 },
//   { video: 'the-id-here', title: 'Another song', artist: 'Who made it' },
//
// `file` is a file of yours. Put it there, with a line for it in media.json, and only if you may publish it: whoever
// visits the site can take it along. `video` is the id at the end of a YouTube address: YouTube's own player plays it
// inside the window, and nothing of the music itself is kept here.

/** @type {import('../src/types.js').Music} */
export default {
  mix: 'My mix',
  tracks: [],
};
