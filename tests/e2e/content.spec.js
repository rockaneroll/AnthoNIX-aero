// The windows that show content/: whatever the person, projects and notes are, they show all of it, in order,
// and say so while the person is made up.
import { spawnSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import config from '../../aero.config.js';
import notes from '../../content/notes.js';
import person from '../../content/person.js';
import projects from '../../content/projects.js';
import { createSite } from '../../scripts/serve.js';
import { copyProject } from '../site/make.js';
import { arrive, expect, opensSafely, test } from './problems.js';

/** @typedef {import('@playwright/test').Page} Page */

/** @param {Page} page @param {string} id */
async function show(page, id) {
  test.skip(
    !config.windows.some((entry) => entry.id === id),
    `no ${id} window`,
  );
  await page.locator(`[data-opens="${id}"]`).press('Enter');
  const body = page.locator(`[data-window="${id}"] .window-body`);
  await expect(body.locator('> *').first()).toBeVisible();
  // Nothing in it is wider than the window.
  expect(
    await body.evaluate((node) => node.scrollWidth <= node.clientWidth),
  ).toBe(true);
  return body;
}

/** @param {Page} page @param {string} id */
const hide = (page, id) =>
  page.locator(`[data-window="${id}"] .window-close`).click();

test('About shows the person, says when they are made up, and opens links safely', async ({
  page,
}, info) => {
  await arrive(page, info.config.metadata.own);
  // The first window says whose desktop it is, and whether they are made up.
  const welcome = await show(page, 'welcome');
  await expect(welcome).toContainText(
    person.fictional
      ? `It belongs to ${person.name}, a made-up person`
      : `It belongs to ${person.name}.`,
  );
  await hide(page, 'welcome');
  const body = await show(page, 'about');
  await expect(
    body.getByRole('heading', { name: person.name, exact: true }),
  ).toBeVisible();
  await expect(body.locator('.monogram')).toHaveAttribute(
    'aria-hidden',
    'true',
  );
  // It grows with the text around it: twice the letters, twice the circle.
  expect(
    await body.locator('.monogram').evaluate((node) => {
      const before = node.getBoundingClientRect().width;
      const size = parseFloat(getComputedStyle(node).fontSize);
      /** @type {HTMLElement} */ (node).style.fontSize = `${size * 2}px`;
      const after = node.getBoundingClientRect().width;
      /** @type {HTMLElement} */ (node).style.fontSize = '';
      return after / before;
    }),
  ).toBeCloseTo(2, 1);
  await expect(body.locator('.notice')).toHaveCount(person.fictional ? 1 : 0);
  await expect(body.locator('> p:not(.notice)')).toHaveText(person.about);
  await expect(body.getByRole('heading', { name: 'Elsewhere' })).toHaveCount(
    person.links.length ? 1 : 0,
  );
  const links = body.getByRole('link');
  await expect(links).toHaveCount(person.links.length);
  for (const [n, { label, href }] of person.links.entries())
    await opensSafely(links.nth(n), label, href);
});

test('Projects and Notes show every entry, newest first, and say when they are made up', async ({
  page,
}, info) => {
  await arrive(page, info.config.metadata.own);
  const cards = await show(page, 'projects');
  const newestProjects = projects.toSorted((a, b) => b.year - a.year);
  // In order; a linked title also says, unseen, that it opens a new tab.
  await expect(cards.locator('.card h3')).toContainText(
    newestProjects.map((x) => x.title),
  );
  await expect(cards.locator('.card h3')).toHaveCount(newestProjects.length);
  await expect(cards.locator('.notice')).toHaveCount(person.fictional ? 1 : 0);
  // Lists stay lists for a screen reader, though they are drawn without bullets.
  await expect(cards.locator('ul.cards')).toHaveAttribute('role', 'list');
  for (const tags of await cards.locator('ul.tags').all())
    await expect(tags).toHaveAttribute('role', 'list');
  for (const [n, { title, href }] of newestProjects.entries()) {
    const link = cards.locator('.card').nth(n).getByRole('link');
    if (href) await opensSafely(link, title, href);
    else await expect(link).toHaveCount(0);
  }
  await hide(page, 'projects');
  const writing = await show(page, 'notes');
  const newest = notes.toSorted((a, b) => b.date.localeCompare(a.date));
  await expect(writing.locator('.note h3')).toHaveText(
    newest.map((x) => x.title),
  );
  await expect(writing.locator('.notice')).toHaveCount(
    person.fictional ? 1 : 0,
  );
  expect(
    await writing
      .locator('.note time')
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('datetime'))),
  ).toEqual(newest.map((x) => x.date));
});

test('a new project or note is one entry, a real person is not called made up, and long words stay inside', async ({
  page,
}) => {
  const project = copyProject();
  const long = 'Lighthouse'.repeat(12);
  try {
    const write = (/** @type {string} */ name, /** @type {unknown} */ value) =>
      writeFileSync(
        join(project, 'content', name),
        `export default ${JSON.stringify(value)};\n`,
      );
    // Added at the end, so that only sorting can put them first.
    write('projects.js', [
      ...projects,
      {
        title: long,
        year: 2999,
        summary: `Added in one place: https://example.com/${long}`,
        tags: [long],
      },
    ]);
    write('notes.js', [
      ...notes,
      { date: '2999-01-01', title: 'From the far future', text: [long] },
    ]);
    write('person.js', {
      ...person,
      fictional: false,
      links: [],
      place: undefined,
    });
    const built = spawnSync('node', ['scripts/build.js'], {
      cwd: project,
      encoding: 'utf8',
    });
    expect(built.status, built.stderr).toBe(0);
    const server = createSite(join(project, 'dist'), '/');
    await new Promise((resolve) =>
      server.listen(0, '127.0.0.1', () => resolve(null)),
    );
    const { port } = /** @type {import('node:net').AddressInfo} */ (
      server.address()
    );
    try {
      await arrive(page, `http://127.0.0.1:${port}/`);
      const welcome = await show(page, 'welcome');
      await expect(welcome).toContainText(`It belongs to ${person.name}.`);
      await expect(welcome).not.toContainText(/made[ -]up/);
      await hide(page, 'welcome');
      const cards = await show(page, 'projects');
      await expect(cards.locator('.card h3').first()).toHaveText(long);
      await expect(cards.locator('.notice')).toHaveCount(0);
      await hide(page, 'projects');
      const about = await show(page, 'about');
      await expect(about.locator('.notice')).toHaveCount(0);
      await expect(
        about.getByRole('heading', { name: 'Elsewhere' }),
      ).toHaveCount(0);
      // Without a place, the line under the name is the role alone.
      await expect(about.locator('.profile .meta')).toHaveText(person.role);
      await hide(page, 'about');
      const writing = await show(page, 'notes');
      await expect(writing.locator('.note h3').first()).toHaveText(
        'From the far future',
      );
      await expect(writing.locator('.notice')).toHaveCount(0);
    } finally {
      server.close();
    }
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});
