# AnthoNIX Aero

A Frutiger Aero desktop for the web: glass windows over a bright sea, a desktop
shell in the style of Windows Vista, and a portfolio that you fill from one
folder. Plain JavaScript and CSS, with no runtime dependencies. Made to be
forked, and to be read and driven by AI agents.

[![CI](https://github.com/rockaneroll/AnthoNIX-aero/actions/workflows/ci.yml/badge.svg)](https://github.com/rockaneroll/AnthoNIX-aero/actions/workflows/ci.yml)

**[Open the live desktop](https://rockaneroll.github.io/AnthoNIX-aero/)**

![AnthoNIX Aero, a Frutiger Aero desktop for the web: its logo beside the desktop, with the About and Projects windows open over the sea](brand/social-preview.png)

## What is in it

- **Windows** that move, size, fill a half or the whole desktop, go down to
  the taskbar and come back the size they were. On a phone each is a sheet with
  three heights.
- **A desktop of its time.** A click selects an icon and a double click opens
  it; a box drawn on the empty desktop selects several; the arrow keys walk
  between them.
- **A taskbar** with a button for every open window, a Start menu, and the
  time, which opens a month of the calendar and a clock face.
- **A startup screen** where bubbles rise towards the light, to a sound made
  for it. Escape skips it.
- **AskAnthony**, an assistant that answers questions about the person and the
  desktop from what its windows hold: it quotes and lists, and opens the window
  that says more. When it is not sure, it says it cannot find the answer
  rather than guess. It needs no server and no model.
- **Music**, a small player as people carried then: a dark display, a round play
  button that glows blue, and the list of songs. It comes with one song, made
  for it from sine waves and noise, and plays the MP3 files that you add.
- **A Shell window**, a command line for anyone who would rather type: `dir`,
  `start`, `type`, `ask`, `date` and more.
- **Your content as data.** A person, their projects and their notes live in
  `content/`. It comes with a made-up person, Mira Tidewell, and says so.
- **Ready for AI agents.** `AGENTS.md` for the code, `content.json` and
  `llms.txt` for the content, links such as `./#projects`, and `window.aero`
  for scripts, which can ask questions too.
- **For every reader.** The keyboard reaches every window, icon and menu, and
  it all works with less motion and with the reader's own colours. A strict
  Content Security Policy that lets in the page's own files, and your proxy if
  you add one; and under 80 KB of compressed code on the first visit.

| The startup screen                                                               | A box selection, and the calendar                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Bubbles rising around the logo](docs/screenshots/startup.jpg)                  | ![Icons selected by a box, and the calendar open](docs/screenshots/calendar.jpg)                                                                                                                                                                                                            |
| **AskAnthony**                                                                   | **Music**                                                                                                                                                                                                                                                                                   |
| ![AskAnthony answering which projects are open source](docs/screenshots/ask.jpg) | ![Music playing the song that it comes with](docs/screenshots/music.jpg)                                                                                                                                                                                                                    |
| **The Shell window**                                                             | **On a phone**                                                                                                                                                                                                                                                                              |
| ![The Shell window listing notes](docs/screenshots/shell.jpg)                    | <img src="docs/screenshots/phone.jpg" alt="About as a sheet on a phone" width="30%"> <img src="docs/screenshots/phone-ask.jpg" alt="AskAnthony listing the projects on a phone" width="30%"> <img src="docs/screenshots/phone-startup.jpg" alt="The startup screen on a phone" width="30%"> |

AskAnthony can also have a language model answer, through a small proxy of
your own that keeps the model's key. This repository holds none:
[docs/proxy.md](docs/proxy.md) is the brief for building one, written so that
an AI coding agent can build it from that page alone, with a check that says
whether it keeps to the brief. Without a proxy, AskAnthony answers from the
desktop, as it does here.

## Make it yours

1. Fork this repository, or press **Use this template**.
2. In your repository, open **Settings → Pages** and choose **GitHub Actions**
   as the source. A fork also needs its workflows turned on, in the **Actions**
   tab. Every push to `main` then publishes the site, and **Settings → Pages**
   shows its address. To publish it at once, choose **Pages** in the **Actions**
   tab and press **Run workflow**. A run that failed before this setting does no
   harm.
3. In `aero.config.js`, change the name, the texts and the tint, and set
   `repository` to your own address. The pictures, the startup sound and the
   list of windows are there too. You can take a window off the list, but keep
   its files, because the tests use them. Its pictures and sounds are published
   all the same, and so are the texts in `content/` about you, your projects and
   your notes. At the top of this README, point the CI badge and the link to the
   live desktop at your own repository and site, and change the picture, which
   shows this project's name and logo.
4. Put yourself in `content/`: `person.js`, `projects.js` and `notes.js`. Set
   `fictional` to `false` in `person.js`. A new project or note is one more
   entry in its file, and AskAnthony knows it at once. As [NOTICE.md](NOTICE.md)
   stands, your texts are under the MIT licence, like the code. To give the
   assistant another name, change the title of its window, `ask`. Your songs go
   in `music.js`: MP3 files that you made, or that are free to publish. An AI
   agent can make or find them with you: see
   [AGENTS.md](AGENTS.md#adding-songs).
5. When you are ready to be found, set `listed` to `true` in `aero.config.js`.
   Until then the page asks search engines to stay away.
6. To have a language model answer too, build the proxy that
   [docs/proxy.md](docs/proxy.md) describes, yourself or with an AI agent, and
   set `proxy` in `aero.config.js` to its address.

`npm run build` checks these files, and names the file, the entry and the field
when something is wrong.

A new window is one more entry in the list of windows, and one file in
`windows/`, with its styles, if any, in a file of the same name ending in
`.css`: see [AGENTS.md](AGENTS.md#adding-a-window). AskAnthony answers from
`content/`, so it does not know what a new window says.

The startup screen plays its sound after a press, since a browser plays nothing
before one. Set `sound` to `null` and it runs at once, without a sound.

The logo is also the page's icon. A browser that shows no SVG icon in its tabs,
and a phone's home screen, need small pictures made from it: after changing the
logo, run `npm install` and `npx playwright install chromium` once, and then
`npm run icons`, which puts them beside the logo. Until you do, the page shows
the logo alone, and `npm run check` fails and says why.

A picture or sound for a window goes into `windows/`. A logo or a wallpaper of
your own goes into a new folder, such as `pictures/`: the terms in `brand/` are
for everything in that folder. Each new file needs a line in `media.json` that
says where it comes from and under which terms, and so do the two icons made
from a logo and a new picture for this README. The leak scan asks for that line,
and stops keys, addresses and other things that should not be public. It stops a
real email address too: to publish yours, put a line such as
`email you@example.org`, with your own address, into a new file,
`scan-allow.txt`. It is then allowed everywhere: in the files, the history and
the built site.

## Use it

| To                         | With a mouse                                                                   | With keys                                                       | On a phone                                  |
| -------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------- | ------------------------------------------- |
| Select icons               | Click one; Ctrl or ⌘ and click for more; Shift and click for a run; drag a box | Arrow keys; Shift and arrows for a run; Ctrl or ⌘ and A for all |                                             |
| Open                       | Double-click an icon                                                           | Enter                                                           | Tap an icon                                 |
| Move a window              | Drag the title bar                                                             | Arrow keys, while the window has the focus                      |                                             |
| Size a window              | Drag an edge or a corner                                                       | Shift and arrow keys                                            | Pull the title bar up or down               |
| Fill a half                | Drag to the left or right edge and wait a moment                               |                                                                 |                                             |
| Fill the desktop           | Drag to the top, or double-click the title bar                                 | The button in the title bar                                     | The button in the title bar                 |
| See the calendar           | Click the time                                                                 | Tab to the time, then Enter                                     | Tap the time                                |
| Start, or skip the startup | Click to start it; click again to skip the rest                                | Enter to start it; Escape to skip it                            | Tap to start it; tap again to skip the rest |
| Ask a question             | Type it in AskAnthony, or click a question it offers                           | Type it, then Enter                                             | Tap a question it offers, or type one       |
| Close                      | The red button                                                                 | Escape                                                          | The red button                              |

## For AI agents

- **To work on the code**, read [AGENTS.md](AGENTS.md): the commands, where
  everything is, how to make the desktop someone's own, and how to add songs and
  windows.
- **To read the site**, fetch `content.json` or `llms.txt` from its root: the
  person, the projects and the notes from `content/`, and a link to every
  window.
- **To drive the site**, press Escape to skip the startup screen, open a link
  such as `./#projects`, call `window.aero.open('projects')`, or type into the
  Shell window.
- **To ask it something**, call `await window.aero.ask('What has Mira made?')`:
  the answer AskAnthony gives, as data, with the content's own words. It never
  goes through a model, so it costs nothing and gives the same answer each
  time. `src/answers.js` answers the same way outside a browser.

## Run it

You need [Node.js](https://nodejs.org) 22.15 or later and nothing else.

```bash
git clone https://github.com/rockaneroll/AnthoNIX-aero.git
cd AnthoNIX-aero
npm start
```

Then open the address it prints. To work on the code, run `npm install`, then
`npm run check`, and `npx playwright install chromium webkit` with
`npm run e2e`.

## How it is put together

| Folder           | What is in it                                                          |
| ---------------- | ---------------------------------------------------------------------- |
| `src/`           | The desktop itself                                                     |
| `windows/`       | One file for each window, and the song in Music                        |
| `content/`       | The person, the projects and the notes that the windows show           |
| `brand/`         | The default logo, its icons and the wallpaper, with terms of their own |
| `sounds/`        | The startup sound, made from sine waves and noise                      |
| `scripts/steps/` | The build: small numbered steps, run in order                          |
| `docs/`          | The pictures in this file, and the brief for a proxy                   |

## Licence

The code, the startup sound and the song in Music are under the
[MIT licence](LICENSE). The name, the logo and the default wallpaper are not: see
[NOTICE.md](NOTICE.md). Not affiliated with Microsoft.
