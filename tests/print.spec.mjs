import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const routes = [...readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(
  (m) => new URL(m[1]).pathname,
);
// Include manuscripts intentionally excluded from search results.
for (const group of JSON.parse(readFileSync('src/data/publications.json', 'utf8'))) {
  for (const paper of group.items) {
    if (!paper.study) routes.push('/publications/' + paper.slug + '/');
  }
}

async function pageCount(page, format) {
  const pdf = await page.pdf({ format, printBackground: false });
  return (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length;
}

test('each page prints its standalone brief on A4 and Letter', async ({ page }) => {
  test.setTimeout(180000);
  expect(routes.length).toBeGreaterThan(20);
  await page.emulateMedia({ colorScheme: 'dark', media: 'print' });
  for (const path of routes) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    const document = page.locator('#print-document');
    await expect(document).toBeVisible();
    await expect(page.locator('main')).toBeHidden();
    await expect(document).toContainText('Arpita Kumari');
    await expect(document.locator('a[href^="mailto:"]').first()).toBeVisible();
    if (path.startsWith('/projects/')) {
      await expect(document).toContainText('My contribution');
      await expect(document).toContainText('Results and limits');
      await expect
        .poll(() => document.locator('img').evaluate((img) => img.naturalWidth))
        .toBeGreaterThan(0);
    }
    for (const format of ['A4', 'Letter']) {
      expect(await pageCount(page, format), path + ' ' + format).toBe(path === '/resume/' ? 2 : 1);
    }
  }
});

test('build a project pack from a detail page and restore default printing', async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => {
      window.printRequested = true;
    };
  });
  await page.goto('/projects/oph/');
  await page.locator('[data-open-print]').click();
  await page.getByText('Build a portfolio', { exact: false }).click();
  const dialog = page.locator('#print-options');
  await expect(dialog).toBeVisible();
  for (const box of await dialog.getByRole('checkbox').all()) await box.check();
  await dialog.getByRole('button', { name: /9 pages/ }).click();
  await expect.poll(() => page.evaluate(() => window.printRequested)).toBe(true);
  await expect(dialog).toBeHidden();
  await expect(page.locator('#print-document img')).toHaveCount(8);
  expect(await pageCount(page, 'Letter')).toBe(9);
  await expect(page.locator('#print-document > section')).toHaveCount(1);
  expect(await pageCount(page, 'Letter')).toBe(1);
});

test('share sends the current URL or copies it when native sharing is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data) => {
        window.shared = data.url;
      },
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text) => {
          window.copied = text;
        },
      },
    });
  });
  await page.goto('/projects/maze-solver/#hardware-run');
  await page.locator('[data-share]').click();
  expect(await page.evaluate(() => window.shared)).toBe(page.url());
  await page.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined }));
  await page.locator('[data-share]').click();
  await expect(page.locator('#share-status')).toHaveText('Page link copied');
  expect(await page.evaluate(() => window.copied)).toBe(page.url());
});

test('print summaries ignore screen filters and technical notes include closed disclosures', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.print = () => {};
  });
  await page.goto('/');
  const print = page.locator('#print-document');
  const initial = await print.textContent();
  await page.locator('[data-filter="Robotics"]').click();
  expect(await print.textContent()).toBe(initial);
  expect(await pageCount(page, 'A4')).toBe(1);
  await page.goto('/projects/maze-solver/');
  await expect(page.locator('.project-story details[open]')).toHaveCount(0);
  await expect(print).toContainText('fallback values');
  await expect(print.locator('table')).toHaveCount(0);
  await page.locator('[data-open-print]').click();
  await page.locator('#print-appendix').check();
  await page.locator('#print-options [type="submit"]').click();
  await expect(print.locator('table')).toContainText('4,001');
  await expect(print).toContainText('DHT11');
  expect(await pageCount(page, 'A4')).toBeGreaterThan(1);
  await expect(print.locator('table')).toHaveCount(0);
  await expect(page.locator('.project-story details[open]')).toHaveCount(0);
});

test('CV is reachable through the header and the download matches the source', async ({ page }) => {
  await page.goto('/');
  const cv = page.locator('.cv-link');
  await expect(cv).toHaveAccessibleName('View CV');
  await expect(cv).toHaveAttribute('target', '_blank');
  await expect(page.locator('.email-link')).toHaveAttribute(
    'href',
    await page.locator('#contact .mail').getAttribute('href'),
  );
  await expect(page.locator('[data-open-print]')).toHaveAccessibleName('Print / Save PDF');
  await expect(page.locator('[data-open-print]')).toHaveText('');
  const download = page.getByRole('link', { name: 'Download CV' }).first();
  await expect(download).toHaveAttribute('href', await cv.getAttribute('href'));
  const response = await page.request.get(await cv.getAttribute('href'));
  expect(response.ok()).toBeTruthy();
  const file = readFileSync('media/originals/documents/curriculum-vitae-arpita.pdf');
  expect(file.equals(await response.body())).toBe(true);
  for (const width of [320, 390, 921, 1201, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    for (const action of [
      '.email-link',
      '[data-share]',
      '[data-open-print]',
      '.cv-link',
      '.cv-link svg',
    ]) {
      if (width <= 920 && !action.startsWith('.cv-link')) {
        await expect(page.locator('#main-nav ' + action)).toBeHidden();
      } else {
        await expect(page.locator('.utilities ' + action)).toBeInViewport({ ratio: 1 });
      }
    }
  }
});
