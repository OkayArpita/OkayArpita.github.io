import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

test('mobile keyboard can enter and leave nested navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Menu', exact: true });
  await menu.press('Enter');
  await expect(page.locator('#main-nav').getByRole('link', { name: 'Home', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  const research = page.getByRole('button', { name: 'Research', exact: true });
  await expect(research).toBeFocused();
  await research.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.locator('#main-nav a[href="/#publications"]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(research).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
});

test('only Projects uses thumbnails and each research section has a direct link', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const nav = page.locator('#main-nav');
  for (const label of ['Research', 'Projects', 'Experience', 'Community']) {
    const trigger = nav.getByRole('button', { name: label, exact: true });
    await trigger.hover();
    const panel = nav.locator('#' + (await trigger.getAttribute('aria-controls')));
    await expect(panel).not.toHaveAttribute('inert');
    await expect(panel.locator('img')).toHaveCount(label === 'Projects' ? 4 : 0);
    if (label !== 'Projects') await expect(panel.locator('.link-list').first()).toBeVisible();
  }
  for (const id of ['career', 'education', 'publications', 'patent']) {
    await expect(nav.locator('a[href="/#' + id + '"]')).toHaveCount(1);
    await expect(page.locator('section#' + id + ' h2')).toBeVisible();
  }
  await expect(page.locator('#education #career-aktu')).toHaveCount(1);
  await expect(page.locator('#career #career-aktu, #publications #patent')).toHaveCount(0);
});

test('video controls and enlarged photos keep their own keyboard events', async ({ page }) => {
  await page.goto('/projects/oph/');
  const video = page.locator('video[data-gallery-video]').first();
  await video.press('ArrowLeft');
  await expect(page).toHaveURL(/\/projects\/oph\/$/);
  const photo = page.locator('a[data-gallery-zoom]').first();
  const original = await photo.evaluate((link) => link.href);
  await photo.press('Enter');
  const viewer = page.getByRole('dialog', { name: 'Fullscreen image' });
  await expect(viewer).toBeVisible();
  await expect(viewer.locator('img')).toHaveJSProperty('src', original);
  await expect.poll(() => viewer.locator('img').evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  await page.keyboard.press('ArrowLeft');
  await expect(viewer).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(photo).toBeFocused();
});

test('project shortcuts land at the matching interactive assembly', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const slug of ['balancing-bot', 'maze-solver', 'infusion']) {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.locator('.cad-link[href="/projects/' + slug + '#assembly"]').click();
    await expect(page.locator('#assembly[data-assembly="' + slug + '"] .launch')).toBeInViewport();
  }
});

test('web CV, volunteering and missing page links work on phones', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 810 });
  await page.goto('/');
  await page.locator('#home a[href="/resume"]').click();
  await expect(page.locator('.cv-page h1')).toBeVisible();
  await page.locator('.chapters a[href="#papers"]').click();
  await expect(page.locator('#papers-heading')).toBeInViewport();
  await page.goto('/volunteering/eysip/');
  await expect(page.locator('.volunteering-story figure')).toHaveCount(6);
  await page.locator('.end-links a[href="/#volunteering"]').click();
  await expect(page.locator('#volunteering-heading')).toBeInViewport();
  await page.goto('/404.html');
  await page.locator('.missing .maze').click();
  await expect(page.locator('h1')).toContainText('Maze Solver');
});

test('filters, themes and breakpoint changes', async ({ page }) => {
  await page.goto('/');
  const cards = page.locator('.project-gallery .work');
  await expect(page.locator('.work:visible')).toHaveCount(4);
  await page.getByRole('button', { name: /View all 8 projects/ }).click();
  await expect(page.locator('.work:visible')).toHaveCount(8);
  await expect(page.locator('.work:not(.featured) .project-link').first()).toBeFocused();
  for (const filter of await page.locator('button[data-filter]').all()) {
    const name = await filter.getAttribute('data-filter');
    await filter.click();
    const count =
      name === 'Featured'
        ? 4
        : name === 'All'
          ? await cards.count()
          : await page.locator('.work[data-topic="' + name + '"]').count();
    await expect(page.locator('.work:visible')).toHaveCount(count);
  }
  await page.locator('button[data-filter="All"]').click();
  await page.getByRole('button', { name: 'Toggle Theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', /-dark$/);
  for (const width of [320, 390, 920, 921, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.locator('.mobile-trigger')).toBeVisible({ visible: width <= 920 });
    expect(await page.locator('body').evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.goto('/career/epfl/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', /-dark$/);
});

for (const [slug, width, height, seconds, action = 'Explore design'] of [
  ['balancing-bot', 952, 534, 23],
  ['oph', 1224, 696, 10],
  ['infusion', 1440, 810, 8],
  ['posture-belt', 576, 532, 10],
  ['maze-solver', 624, 480, 14],
  ['line-follower', 560, 440, 5],
  ['scanner', 504, 396, 6, 'Explore study'],
  ['blood-smear', 510, 400, 6],
]) {
  test(slug + ' plays the cropped hero loop and respects pause', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/projects/' + slug + '/', { waitUntil: 'domcontentloaded' });
    const film = page.locator('#project-film');
    await expect.poll(() => film.evaluate((v) => v.currentTime)).toBeGreaterThan(0);
    const clip = await film.evaluate((v) => [v.videoWidth, v.videoHeight, v.duration, v.muted, v.loop]);
    expect(clip).toEqual([width, height, seconds, true, true]);
    await page.getByRole('button', { name: 'Pause video' }).click();
    await expect(film).toHaveJSProperty('paused', true);
    await page.getByRole('button', { name: 'Play video' }).click();
    await expect(film).toHaveJSProperty('paused', false);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(film).toHaveJSProperty('paused', true);
    await page.getByRole('link', { name: action }).click();
    await expect(page.locator('.project-story .overview h2')).toBeInViewport();
  });
}

test('old IIT Madras bookmarks open the ACT Lab certificate', async ({ page }) => {
  await page.goto('/career/htic/#recognition');
  await expect(page).toHaveURL(/\/career\/act-lab\/#recognition$/);
  await expect(page.locator('#recognition [data-gallery-zoom]')).toHaveCount(1);
  await expect(page.locator('#recognition img')).toHaveAttribute('src', /certificate-act-lab/);
});

for (const [slug, film, record] of [
  ['epfl', 'oph', '#certificate [data-gallery-zoom]'],
  ['act-lab', 'infusion', '[data-record="iit-madras"] a[data-gallery-zoom]'],
  ['betic', 'blood-smear', '[data-record="blood-smear"] a[data-gallery-zoom]'],
]) {
  test(slug + ' connects the internship to its project, chapters and records', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/career/' + slug + '/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#project-film')).toHaveAttribute('src', '/' + film + '-loop.mp4');
    await expect(page.getByRole('button', { name: 'Play video' })).toBeVisible();
    await expect(page.locator('#project-film')).toHaveJSProperty('paused', true);
    await expect(page.locator('.project-hero .caption a')).toHaveAttribute('href', '/projects/' + film);
    await expect(page.locator('.project-hero .back')).toHaveAttribute('href', '/#career');
    await page.getByRole('link', { name: 'Explore work' }).click();
    await expect(page.locator('#overview h2')).toBeInViewport();
    await expect(page.locator('#recognition ' + record)).toHaveCount(slug === 'betic' ? 2 : 1);
    if (slug === 'betic') {
      await page.locator('.chapters a[href="#eyantra-volunteer"]').click();
      await page.locator('#eyantra-volunteer summary').click();
      await expect(page.locator('#eyantra-volunteer details figure').first()).toBeVisible();
    }
    for (const width of [320, 390, 921, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });
}

for (const [slug, clip, summary] of [
  ['balancing-bot', 'balance-test', 'Pick and drop sequence'],
  ['maze-solver', 'probe-test', 'Compare FPGA resource use'],
]) {
  test(slug + ' shows the hardware test and expandable engineering data', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/projects/' + slug + '/', { waitUntil: 'domcontentloaded' });
    const video = page.locator('video[src$="/' + clip + '.mp4"]');
    await video.scrollIntoViewIfNeeded();
    await video.evaluate((el) => el.play());
    await expect.poll(() => video.evaluate((el) => el.currentTime)).toBeGreaterThan(0);
    await expect(video).toHaveJSProperty('muted', true);
    await page.locator('summary').filter({ hasText: summary }).press('Enter');
    await expect(page.locator('.task-data')).toBeVisible();
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(320);
  });
}

test('line follower illustrates differential steering and links to the race', async ({ page }) => {
  await page.goto('/projects/line-follower/', { waitUntil: 'domcontentloaded' });
  const offset = page.getByRole('slider', { name: 'Move the line across the sensors' });
  const result = page.locator('#line-steering output');
  await expect(result).toContainText('Equal wheel speeds');
  await offset.press('Home');
  await expect(result).toContainText('Right wheel faster');
  await offset.press('End');
  await expect(result).toContainText('Left wheel faster');
  await page.getByRole('link', { name: 'Track run', exact: true }).first().click();
  const video = page.locator('#hardware-run video');
  await expect(video).toBeInViewport();
  await video.evaluate((el) => el.play());
  await expect.poll(() => video.evaluate((el) => el.currentTime)).toBeGreaterThan(0);
});

for (const [slug, demo, clips] of [
  ['scanner', 'Scan demo', ['scanning', 'scanned']],
  ['blood-smear', 'Device demo', ['blood-smear-demo-video', 'final-prototype-demo']],
]) {
  test(slug + ' links to both full recordings and the BETIC records', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/projects/' + slug + '/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: demo }).click();
    const videos = page.locator('#hardware-run video');
    await expect(videos.first()).toBeInViewport();
    for (const [index, clip] of clips.entries()) {
      const video = videos.nth(index);
      await expect(video).toHaveAttribute('src', '/media/projects/' + slug + '/' + clip + '.mp4');
      await expect(video).toHaveJSProperty('controls', true);
      await video.scrollIntoViewIfNeeded();
      await video.evaluate((el) => el.play());
      await expect.poll(() => video.evaluate((el) => el.currentTime)).toBeGreaterThan(0);
    }
    await expect(page.locator('#recognition [data-gallery-zoom] img')).toHaveCount(2);
  });
}

test('competition overviews compare editions and the HMEL proposal enlarges', async ({ page }) => {
  for (const slug of ['betic', 'e-yantra']) {
    await page.goto('/achievements/' + slug + '/');
    const cards = page.locator('.edition');
    await expect(cards).toHaveCount(2);
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 850 });
      const [a, b] = await cards.evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().top));
      if (width === 1280) expect(a).toBe(b);
      else expect(a).toBeLessThan(b);
    }
    await cards.first().click();
    await expect(page.locator('.event-actions a[href^="/projects/"]')).toBeVisible();
  }
  await page.goto('/achievements/hmel/');
  await page.locator('.event-actions a[href="#submission"]').click();
  const figure = page.locator('.platform a[data-gallery-zoom]');
  await figure.click();
  const dialog = page.getByRole('dialog', { name: 'Fullscreen image' });
  await expect(dialog.locator('img')).toHaveAttribute('src', /platform-concept\.jpg$/);
  await page.keyboard.press('Escape');
  await expect(figure).toBeFocused();
});

test('paper award opens the conference record and full-size scan', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('#publications .paper-award').click();
  await expect(page).toHaveURL(/publications\/magnav\/?#recognition$/);
  const award = page.locator('#recognition [data-gallery-zoom]').first();
  await award.click();
  const viewer = page.getByRole('dialog', { name: 'Fullscreen image' });
  await expect(viewer.locator('img')).toHaveAttribute('src', /magnav\/award\.jpg$/);
  await page.keyboard.press('Escape');
  await expect(award).toBeFocused();
});

test('certificate frames match landscape, portrait and rotated scans', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const route of [
    '/career/aktu/',
    '/career/epfl/',
    '/career/act-lab/',
    '/career/betic/',
    '/projects/oph/',
    '/projects/infusion/',
    '/projects/scanner/',
    '/projects/line-follower/',
    '/projects/balancing-bot/',
    '/projects/maze-solver/',
    '/projects/blood-smear/',
    '/projects/posture-belt/',
    '/achievements/hmel/',
    '/achievements/technoxian/',
    '/achievements/betic/medha/',
    '/achievements/betic/medic/',
    '/achievements/e-yantra/2024-25/',
    '/achievements/e-yantra/2025-26/',
    '/volunteering/alumni-meet/',
    '/volunteering/sih/',
    '/volunteering/mathematics-day/',
    '/publications/magnav/',
    '/publications/lqr-aruco-fusion/',
  ]) {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    const scans = page.locator('figure[data-document] img');
    expect(await scans.count(), route).toBeGreaterThan(0);
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      const mismatches = await scans.evaluateAll(async (images) => {
        // Let the browser select the new srcset candidate after a viewport change.
        for (const img of images) img.loading = 'eager';
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        await Promise.all(images.map((img) => img.decode()));
        return images
          .filter((img) => {
            const frame = img.closest('figure').firstElementChild;
            const box = img.getBoundingClientRect();
            const aspect = img.hasAttribute('data-rotate-left')
              ? img.naturalHeight / img.naturalWidth
              : img.naturalWidth / img.naturalHeight;
            return (
              Math.abs(frame.clientWidth - frame.clientHeight * aspect) > 3 ||
              Math.abs(box.width - frame.clientWidth) > 2 ||
              Math.abs(box.height - frame.clientHeight) > 2
            );
          })
          .map((img) => img.alt);
      });
      expect(mismatches, route + ' at ' + width).toEqual([]);
    }
  }
});

test('flat certificates enlarge on desktop and mobile without PDF controls', async ({ page }) => {
  for (const [route, selector, width] of [
    ['/projects/posture-belt/', '[href$="incpt-aiims-2024.jpg"]', 1440],
    ['/volunteering/alumni-meet/', '#certificate a', 390],
    ['/achievements/e-yantra/2024-25/', '#certificates a[data-gallery-zoom]', 320],
  ]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('object[type="application/pdf"], a[href*="/records/"]')).toHaveCount(0);
    const link = page.locator(selector).first();
    await link.click();
    const viewer = page.locator('#image-viewer');
    await expect(viewer).toBeVisible();
    await expect
      .poll(() => viewer.locator('img').evaluate((img) => img.naturalWidth))
      .toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test('all original media addresses resolve over HTTP', async ({ request }) => {
  const aliases = JSON.parse(readFileSync('media/legacy-urls.json', 'utf8'));
  for (const path of Object.keys(aliases)) {
    const response = await request.head(path.split('/').map(encodeURIComponent).join('/'));
    expect(response.status(), path).toBe(200);
    expect(response.headers()['content-type'], path).not.toContain('text/html');
    await response.dispose();
  }
});

for (const colorScheme of ['light', 'dark']) {
  test('detail layouts remain readable in ' + colorScheme, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const route of [
      '/projects/oph/',
      '/projects/balancing-bot/',
      '/projects/infusion/',
      '/projects/posture-belt/',
      '/projects/maze-solver/',
      '/projects/line-follower/',
      '/projects/scanner/',
      '/projects/blood-smear/',
      '/career/epfl/',
      '/career/aktu/',
      '/achievements/e-yantra/',
      '/achievements/e-yantra/2024-25/',
      '/achievements/e-yantra/2025-26/',
      '/achievements/betic/',
      '/achievements/betic/medha/',
      '/achievements/betic/medic/',
      '/achievements/hmel/',
      '/achievements/technoxian/',
      '/publications/magnav/',
      '/publications/lqr-aruco-fusion/',
      '/publications/accessible-prosthetics/',
      '/volunteering/sih/',
      '/volunteering/eysip/',
      '/volunteering/mathematics-day/',
      '/volunteering/alumni-meet/',
      '/resume/',
      '/404.html',
    ]) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute(
        'data-theme',
        new RegExp('-' + colorScheme + '$'),
      );
      await page.evaluate(() => document.fonts.ready);
      for (const width of [320, 390, 920, 921, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        await expect(page.locator('h1')).toBeVisible();
        const overflow = await page.evaluate(() => document.body.scrollWidth - innerWidth);
        expect(overflow, route + ' at ' + width).toBeLessThanOrEqual(0);
      }
    }
  });
}

test('offscreen videos defer loading and respect manual pause', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const videos = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'media' && !request.url().endsWith('/blood-smear-loop.mp4'))
      videos.push(request.url());
  });
  for (const path of ['/career/betic/', '/achievements/betic/medha/']) {
    await page.goto(path);
    expect(videos, path).toEqual([]);
  }
  const video = page.locator('video[data-gallery-video]').first();
  await video.scrollIntoViewIfNeeded();
  await expect.poll(() => video.evaluate((v) => v.currentTime)).toBeGreaterThan(0);
  await video.evaluate((v) => v.pause());
  await page.locator('h1').scrollIntoViewIfNeeded();
  await expect(video).not.toBeInViewport();
  await video.scrollIntoViewIfNeeded();
  await expect(video).toBeInViewport();
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  expect(await video.evaluate((v) => v.paused)).toBe(true);
});

test('featured projects and research paths remain usable on phones', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('.work:visible h3')).toHaveText([
    'Open Parametric Hand',
    'Balancing Builder Bot',
    'Multichannel Infusion System',
    'Maze Solver Bot',
  ]);
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  const nav = page.locator('#main-nav');
  await expect(nav.locator('.email-link')).toBeVisible();
  await expect(nav.locator('[data-share]')).toBeVisible();
  const toolPositions = await nav
    .locator('.contact-tools > *')
    .evaluateAll((controls) => controls.map((c) => c.getBoundingClientRect().top));
  expect(new Set(toolPositions).size).toBe(1);
  await nav.locator('[data-open-print]').click();
  await expect(page.locator('#print-options')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await nav.getByRole('button', { name: 'Projects', exact: true }).click();
  await nav.getByRole('link', { name: 'All projects', exact: true }).click();
  await expect(page.locator('.work:visible')).toHaveCount(8);
  await page.reload();
  await expect(page.locator('.work:visible')).toHaveCount(8);
  await page.locator('#interests a[href="/publications/magnav"]').click();
  await expect(page.locator('h1')).toContainText('MagNav');
});
