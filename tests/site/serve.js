// Builds the two sites the browser tests look at, this project's own and the test site, each in a folder of its own,
// serves them where playwright.config.js expects them, and takes them away again.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createSite } from '../../scripts/serve.js';
import { buildProject, copyProject, makeProject } from './make.js';

// Without a proxy: no test asks a real one anything.
const own = copyProject({ proxy: null });
const project = makeProject();
process.on('exit', () => {
  for (const folder of [own, project])
    rmSync(folder, { recursive: true, force: true });
});
process.on('SIGTERM', () => process.exit());
process.on('SIGINT', () => process.exit());

// A song for the tests to play, whatever the site's own songs are.
writeFileSync(join(buildProject(own), 'song.wav'), silence(5.3));
// The project's own site is served as `npm start` serves it.
const served = spawn(
  'node',
  ['scripts/serve.js', '--port', '4180', '--base', '/own/'],
  { cwd: own, stdio: ['ignore', 'pipe', 'inherit'] },
);
process.on('exit', () => served.kill());
// It says its address once it answers there.
await once(served.stdout, 'data');
createSite(buildProject(project), '/some/path/').listen(4181, '127.0.0.1');

/**
 * A sound file with nothing to hear in it, as WAV: one channel, 8000 samples a second, two bytes each.
 * @param {number} seconds
 */
function silence(seconds) {
  const bytes = Math.round(seconds * 8000) * 2;
  const file = Buffer.alloc(44 + bytes);
  // The head is a row of names and numbers of four bytes; two of the numbers hold two smaller ones each.
  [
    ...['RIFF', 36 + bytes, 'WAVE', 'fmt ', 16, 0x10001, 8000, 16000],
    ...[0x100002, 'data', bytes],
  ].forEach((part, i) =>
    typeof part === 'string'
      ? file.write(part, i * 4)
      : file.writeUInt32LE(part, i * 4),
  );
  return file;
}
