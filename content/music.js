// The songs of the Music window, in the order they should play. A song is an MP3 file in windows/music/, with a line for
// it in media.json. Whoever visits the site can take it along, so put in only what you may publish: a song that you
// made, or one that is free to publish. "Adding songs" in AGENTS.md says how, for you and for your AI agent.
// `album`, `year` and `source`, the page a song comes from, may be left out.

/** @type {import('../src/types.js').Music} */
export default {
  mix: 'My mix',
  tracks: [
    {
      file: 'windows/music/sea-glass.mp3',
      title: 'Sea Glass',
      artist: 'AnthoNIX Aero',
      year: 2026,
    },
  ],
};
