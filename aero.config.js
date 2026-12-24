// Change this file, and the texts in content/, to make this desktop yours.
// `npm run build` checks it, and stops with the name of the field when something is wrong.

/** @type {import('./src/types.js').Config} */
export default {
  name: 'AnthoNIX Aero',
  title: 'AnthoNIX Aero: a Frutiger Aero website template',
  description:
    'A free website template that looks and works like a Windows Vista desktop, in the Frutiger Aero style.',
  lang: 'en',

  // The picture shown when somebody shares a link to the site. This one has this project's name and logo on it: give
  // the path of your own, 1280 by 640 pixels, or null for none.
  preview: 'brand/social-preview.png',

  // Whether search engines may show the page. Set it to false while they should wait.
  listed: true,

  // The tint of the glass, as #rrggbb. The wallpaper shows through it: over the blue one a warm tint turns greyish.
  tint: '#3aa0e8',

  // Both files come with their own terms: see brand/LICENSE.md.
  logo: 'brand/logo.svg',
  wallpaper: 'brand/wallpaper.svg',

  // Played as the startup screen begins, after a press, since a browser plays nothing before one.
  // null for none: then the startup screen runs at once, without waiting for a press.
  sound: 'sounds/startup.mp3',

  // Where the source is: "Make it yours" links to it, and llms.txt and content.json point programs to it.
  // null for none.
  repository: 'https://github.com/rockaneroll/AnthoNIX-aero',

  // Where the assistant sends a question for a language model to answer: the address of a proxy you deploy yourself,
  // which keeps the key. docs/proxy.md says what it must do. null for none: it then answers from the desktop alone.
  proxy: null,

  // The desktop's windows, in the order of their icons.
  // `id` is also the file that draws the window: windows/<id>.js.
  // `icon` is one of the names in src/icons.js.
  windows: [
    { id: 'welcome', title: 'Welcome', icon: 'globe' },
    { id: 'about', title: 'About', icon: 'person' },
    { id: 'projects', title: 'Projects', icon: 'folder' },
    { id: 'notes', title: 'Notes', icon: 'book' },
    { id: 'music', title: 'Music', icon: 'note' },
    { id: 'ask', title: 'AskAnthony', icon: 'chat' },
    { id: 'shell', title: 'Shell', icon: 'terminal' },
    { id: 'make-it-yours', title: 'Make it yours', icon: 'brush' },
  ],
};
