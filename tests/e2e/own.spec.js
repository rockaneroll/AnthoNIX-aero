// The site as aero.config.js describes it, whatever that is.
import config from '../../aero.config.js';
import { arrive, expect, openIcon, opensSafely, test } from './problems.js';

test('every configured window opens from its icon and closes again', async ({
  page,
}, info) => {
  await arrive(page, info.config.metadata.own);
  await expect(page).toHaveTitle(config.title);
  await page.locator('.start-button').click();
  await expect(page.locator('.start-name')).toHaveText(config.name);
  await page.keyboard.press('Escape');
  for (const { id } of config.windows) {
    const opened = page.locator(`[data-window="${id}"]`);
    await openIcon(page, id);
    // Words, or a picture, a player or a field alone.
    const body = opened.locator('.window-body');
    const other = page.locator(
      'img, [role="img"], svg, canvas, video, audio, input, textarea',
    );
    await expect(
      body.filter({ hasText: /\S/ }).or(body.filter({ has: other })),
    ).toBeVisible();
    await expect(opened.getByRole('alert')).toHaveCount(0);
    await opened.locator('.window-close').click();
    await expect(opened).toHaveCount(0);
  }
});

test('Make it yours leads to the source, when the configuration says where that is', async ({
  page,
}, info) => {
  const id = 'make-it-yours';
  test.skip(!config.windows.some((entry) => entry.id === id), 'not listed');
  await arrive(page, info.config.metadata.own);
  await openIcon(page, id);
  const opened = page.locator(`[data-window="${id}"]`);
  await expect(opened).toContainText('Fork the repository');
  const link = opened.getByRole('link', { name: 'the repository' });
  if (config.repository)
    await opensSafely(link, 'the repository', config.repository);
  else await expect(link).toHaveCount(0);
});

test('the page lets nothing run or load but its own files', async ({
  page,
  problems,
}, info) => {
  await page.goto(info.config.metadata.own);
  const ran = await page.evaluate(async () => {
    const script = document.createElement('script');
    script.textContent = 'window.ran = true';
    document.body.append(script);
    const call = await fetch('./index.html').then(
      () => 'fetched',
      () => 'blocked',
    );
    return { ran: 'ran' in window, call };
  });
  expect(ran).toEqual({ ran: false, call: 'blocked' });
  expect(problems.length).toBeGreaterThan(0);
  problems.length = 0;
});
