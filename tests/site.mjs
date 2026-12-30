import assert from 'node:assert/strict';
import { checkCV } from './cv.mjs';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { load } from 'cheerio';
import { createHash } from 'node:crypto';

const data = (path) => JSON.parse(readFileSync(path, 'utf8'));
const projects = data('src/data/projects.json');
const service = data('src/data/volunteering.json');
const papers = data('src/data/publications.json').flatMap((g) => g.items);
const aliases = data('media/legacy-urls.json');
const profile = data('src/data/profile.json');
assert(aliases[profile.resumeUrl], 'CV download must reference an original document');
const origin = 'https://okayarpita.github.io';
const files = new Set(readdirSync('dist', { recursive: true }).map((p) => p.replaceAll('\\', '/')));
for (const file of files) {
  assert(!/transcript/i.test(file), 'Private transcript published: ' + file);
  assert(!/^(records\/.*|.*certificate.*)\.pdf$/i.test(file), 'Published certificate PDF: ' + file);
}
// A shared route directory can acquire the lowercase spelling on NTFS.
// Reconstruct its manifest case while still checking the actual file name.
if (process.platform === 'win32') {
  const normalize = (name) => name.replace(/^.*\//, (dir) => dir.toLowerCase());
  const physical = new Set([...files].map(normalize));
  for (const alias of Object.keys(aliases)) {
    const name = alias.slice(1);
    if (physical.has(normalize(name))) files.add(name);
  }
}
const pages = new Map();
const fingerprint = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
function unique(items, label) {
  assert.equal(items.length, new Set(items).size, 'Repeated ' + label);
  assert(items.every(Boolean), 'Blank ' + label);
}
for (const file of files) {
  if (!file.endsWith('/index.html') && file !== 'index.html' && file !== '404.html') continue;
  // NTFS merges public/Career and the /career route. Linux CI checks exact case.
  const route = '/' + file.replace(/index\.html$/, '').replace(/\/$/, '');
  const key = process.platform === 'win32' ? route.toLowerCase() : route;
  const $ = load(readFileSync('dist/' + file, 'utf8'));
  if (key === '/career/htic') {
    assert.equal($('meta[http-equiv="refresh"]').attr('content'), '0;url=/career/act-lab/');
    assert.equal($('link[rel="canonical"]').attr('href'), origin + '/career/act-lab/');
    continue;
  }
  assert.doesNotMatch($.html(), /\bHTIC\b|Healthcare Technology Innovation Centre/i, key);
  unique(
    $('[id]')
      .toArray()
      .map((el) => el.attribs.id),
    key + ' id',
  );
  assert.equal($('h1').length, 1, key + ' main heading');
  assert.equal($('img:not([alt])').length, 0, key + ' missing alt');
  assert.equal($('.fixed.top-4.left-4 > a:not([aria-label])').length, 0, key + ' unnamed Back link');
  if (key !== '/404.html') {
    assert.equal($('.cv-link').attr('href'), profile.resumeUrl, key + ' navigation CV');
    assert.equal(
      $('#print-document > .print-sheet').length,
      key === '/resume' ? 2 : 1,
      key + ' print layout',
    );
    assert.equal($('[data-open-print]').length, 1, key + ' print action');
    assert.equal($('[data-share]').length, 1, key + ' share action');
    assert.equal($('link[rel="canonical"]').attr('href'), origin + (key === '/' ? '/' : key + '/'));
    for (const selector of [
      'meta[name="description"]',
      'meta[property="og:title"]',
      'meta[property="og:image"]',
    ]) {
      const value = $(selector).attr('content');
      assert(value && !value.includes('undefined') && !value.includes('{'), key + ' ' + selector);
    }
    assert(JSON.parse($('script[type="application/ld+json"]').html()).name);
  }
  assert.equal(
    $('video[data-gallery-video]:not([controls][playsinline][muted][preload="none"][poster])').length,
    0,
    key + ' missing media controls or poster',
  );
  pages.set(key, $);
}
for (const route of data('tests/published-routes.json')) {
  assert(pages.has(route), 'Missing published page ' + route);
}
const home = pages.get('/');
assert.equal(home('.highlights a').length, 3);
assert.equal(home('#home a[href="/resume"]').length, 1);
const cv = pages.get('/resume');
assert.equal(cv('.cv-page [download]').attr('href'), profile.resumeUrl);
assert.equal(cv('#papers .cv-item').length, papers.length);
assert.equal(cv('#experience .cv-item').length, 3);
assert.equal(cv('#competitions .cv-item').length, 6);
assert.equal(pages.get('/404.html')('.missing a[href="/projects/maze-solver"]').length, 1);
for (const award of data('src/data/achievements.json')) {
  const overview = pages.get(award.link);
  assert.equal(home('#achievement-' + award.slug).attr('href'), award.link);
  for (const edition of award.editions) {
    const path = edition.slug ? award.link + '/' + edition.slug : award.link;
    if (edition.slug) assert.equal(overview('.edition[href="' + path + '"]').length, 1, path);
    const page = pages.get(path);
    assert.equal(page('.competition h1').text(), edition.event);
    assert.equal(page('.competition .outcome').text().trim(), edition.award);
    assert.equal(aliases[page('.event-cover').attr('href')], edition.photo);
    assert(page('#certificates [data-document] a[data-gallery-zoom]').length, path);
    assert.equal(page('#certificates object, #certificates iframe').length, 0, path);
    for (const el of page('.competition .chapters a').toArray()) {
      assert.equal(page(el.attribs.href).length, 1, path + ' ' + el.attribs.href);
    }
  }
}
const hmel = pages.get('/achievements/hmel');
assert.match(hmel('#submission').text(), /1\.25 MW/);
assert.match(hmel('#print-document').text(), /350 bar/);
assert.equal(
  aliases[hmel('.platform a[data-gallery-zoom]').attr('href')],
  'achievements/hmel/platform-concept.jpg',
);
assert.doesNotMatch(pages.get('/achievements/betic')('.competition').text(), /blood smear/i);
const studies = pages.get('/career/aktu');
assert.equal(studies('.semesters > li').length, 7);
assert.deepEqual(
  studies('.semesters [aria-current] ul li')
    .map((_, el) => studies(el).text())
    .get(),
  ['VLSI Design', 'Drone Systems: Design Control and Navigation'],
);
assert.doesNotMatch(studies('main').text(), /transcript|\b(?:sgpa|cgpa)\b/i);
assert(home && pages.has('/404.html') && pages.has('/resume'), 'Expected main pages');
const records = data('src/data/records.json');
assert.equal(records['iit-madras'].pages.length, 1);
assert.match(records['iit-madras'].pages[0].src, /certificate-act-lab/);
assert(![...files].some((file) => /certificate.*htic/i.test(file)), 'Retired certificate published');
for (const [id, routes] of Object.entries({
  'eyrc-2024-25': ['/projects/balancing-bot', '/achievements/e-yantra/2024-25'],
  'eyrc-2025-26': ['/projects/maze-solver', '/achievements/e-yantra/2025-26'],
  'eyrc-courses': ['/career/aktu'],
  'iit-madras': ['/projects/infusion', '/career/act-lab'],
  'medha-2024': ['/achievements/betic/medha'],
  'posture-belt': ['/projects/posture-belt'],
  'blood-smear': ['/projects/blood-smear', '/career/betic'],
  scanner: ['/projects/scanner'],
})) {
  for (const route of routes) {
    const $ = pages.get(route);
    const images = $('[data-record="' + id + '"] a[data-gallery-zoom]:has(img)');
    assert.deepEqual(
      images.map((_, el) => aliases[decodeURIComponent(el.attribs.href)]).get(),
      records[id].pages.map((p) => p.src),
      route + ' certificate images and ordering',
    );
  }
}
let checks = 0;
function check(url, from) {
  if (!url || url.startsWith('data:')) return;
  const u = new URL(url, origin + from + (from === '/' ? '' : '/'));
  if (u.origin !== origin) return;
  checks++;
  const path = decodeURIComponent(u.pathname);
  const route = path.replace(/\/$/, '') || '/';
  if (pages.has(route)) {
    if (u.hash)
      assert(
        pages
          .get(route)('[id]')
          .toArray()
          .some((el) => el.attribs.id === decodeURIComponent(u.hash.slice(1))),
        from + ' missing anchor ' + url,
      );
  } else {
    assert(files.has(path.slice(1)), from + ' missing file ' + url);
    assert(statSync('dist' + path).size > 0, from + ' empty file ' + path);
  }
}
for (const [route, $] of pages) {
  $('a[href],link[href],img,script[src],video,object,meta[property="og:image"],source').each((_, el) => {
    for (const name of ['href', 'src', 'data', 'poster', 'content']) check(el.attribs[name], route);
    for (const candidate of el.attribs.srcset?.split(',') ?? [])
      check(candidate.trim().split(' ')[0], route);
  });
}
const sitemap = load(readFileSync('dist/sitemap.xml', 'utf8'), { xml: true });
const indexed = sitemap('loc')
  .map((_, el) => sitemap(el).text())
  .get();
assert.deepEqual(
  indexed.sort(),
  [...pages]
    .filter(([route, p]) => route !== '/404.html' && !p('meta[name="robots"][content="noindex"]').length)
    .map(([, p]) => p('link[rel=canonical]').attr('href'))
    .sort(),
);
for (const [old, key] of Object.entries(aliases)) {
  assert(files.has(old.slice(1)), old);
  assert.equal(
    fingerprint('dist' + old),
    fingerprint('media/originals/' + key),
    old + ' original changed',
  );
}
for (const items of [projects, papers, data('src/data/career.json'), data('src/data/achievements.json')])
  unique(
    items.map((x) => x.slug),
    'slug',
  );
unique(
  service.map((s) => s.id),
  'volunteering id',
);
assert.equal(home('.project-gallery .work').length, projects.length);
const competitions = data('src/data/achievements.json');
const eyrc = competitions.find((a) => a.slug === 'e-yantra');
const hmelEdition = competitions.find((a) => a.slug === 'hmel').editions[0];
for (const p of projects) {
  const edition = eyrc.editions.find((e) =>
    p.links.some(([, href]) => href === eyrc.link + '/' + e.slug),
  );
  if (!edition) continue;
  assert.equal(p.dates, edition.year.replace(' - ', ' – '), p.slug + ' event dates');
  assert.equal(p.outcome, edition.award, p.slug + ' result');
  assert.equal(edition.shortAward, edition.award);
  assert(pages.get(p.link)('.project-hero').text().includes(edition.award));
}
for (const [path, page] of pages) {
  assert.doesNotMatch(
    page('body').text(),
    /(?:10th|tenth|top 10) (?:worldwide |among |of |out of )*682/i,
    path,
  );
}
await checkCV(profile, papers, [...eyrc.editions, hmelEdition], check);
assert.equal(home('#interests article').length, 3);
assert.equal(
  home('#tech .skill-line:has(.examples a)').length,
  data('src/data/skills.json').categories.length,
);
assert.equal(home('#home .availability').text(), profile.availability);
assert.equal(home('#publications .finding').length, papers.filter((p) => p.study).length);
const menuProjects = projects.filter((p) => p.navigationOrder !== null);
assert.deepEqual(menuProjects.map((p) => p.navigationOrder).sort(), [1, 2, 3, 4]);
assert.deepEqual(
  home('#main-nav .tile[href^="/projects/"]')
    .map((_, el) => el.attribs.href)
    .get(),
  menuProjects.sort((a, b) => a.navigationOrder - b.navigationOrder).map((p) => p.link),
);
for (const project of projects) {
  const page = pages.get(project.link);
  assert.equal(project.link, '/projects/' + project.slug);
  assert(page, project.link);
  assert.equal(home('#main-nav a[href="' + project.link + '"]').length, 1, project.slug + ' menu link');
  if (project.navigationOrder !== null) {
    const preview = home('#main-nav .tile[href="' + project.link + '"] img');
    assert.equal(preview.length, 1, project.slug + ' menu image');
    assert.equal(
      preview.hasClass('cad-render'),
      existsSync('src/assets/projects/' + project.slug + '/navigation.png'),
      project.slug + ' menu render selection',
    );
  }
  const tile = home('.project-face > a[href="' + project.link + '"]');
  assert.equal(
    home('.cad-link[href="' + project.link + '#assembly"]').length,
    Number(Boolean(project.assemblyUrl)),
  );
  assert.equal(page('#assembly .launch').length, Number(Boolean(project.assemblyUrl)));
  assert.equal(tile.length, 1);
  assert(project.topic && home('[data-filter="' + project.topic + '"]').length === 1);
  assert.equal(tile.closest('.work').attr('data-topic'), project.topic);
  assert.equal(page('#cad').length, Number(project.cadGallery), project.slug + ' CAD consistency');
  assert.equal(page('.fusion-viewer').length, Number(Boolean(project.modelUrl)));
  assert.equal(tile.parent().find('iframe[src]').length, 0, '3D embed loaded before consent');
  for (const [label, href] of project.links) {
    assert(label && href);
    check(href, project.link);
  }
}
for (const activity of service) {
  const story = pages.get('/volunteering/' + activity.id);
  assert.equal(story('.volunteering-story h1').text(), activity.title);
  assert(story('.service-story').text().includes(activity.role));
  assert(story('.end-links a[href="/#volunteering"]').length);
  const dest = activity.href ?? '/volunteering/' + activity.id;
  assert.equal(home('#volunteer-' + activity.id).attr('href'), dest);
  assert(home('#main-nav a[href="' + dest + '"]').length > 0, activity.id);
  if (activity.certificate) {
    const link = pages.get(dest)('#certificate a[data-gallery-zoom]:has(img)');
    assert.equal(aliases[link.attr('href')], activity.certificate.src, dest);
  }
}
for (const paper of papers) {
  const page = pages.get('/publications/' + paper.slug);
  assert(page && page('body').text().includes(paper.status), paper.slug);
  const study = paper.study;
  const article = page('article.publication-page');
  assert.equal(article.length, 1, paper.slug);
  const metadata = JSON.parse(page('script[type="application/ld+json"]').text());
  if (study) {
    const figures = [study.hero, study.detail, ...study.figures, ...study.certificates];
    assert.deepEqual(
      article
        .find('[data-gallery-zoom]')
        .map((_, el) => aliases[decodeURIComponent(el.attribs.href)])
        .get(),
      figures.map((fig) => 'research/' + paper.slug + '/' + fig.file + '.jpg'),
      paper.slug,
    );
    assert.equal(article.find('#recognition figure').length, study.certificates.length);
    assert.equal(article.find('tbody tr').length, study.rows.length);
    assert.equal(metadata.award, study.award ?? undefined);
    assert.deepEqual(
      metadata.author.map((a) => a.name),
      paper.authors,
    );
    assert.equal(article.find('.paper-authors strong').text(), profile.name);
    assert.equal(article.find('[download]').attr('href'), paper.preprint.pdf);
  } else {
    assert.equal(page('meta[name="robots"]').attr('content'), 'noindex');
    assert.equal(metadata.author, undefined);
    assert.equal(article.find('figure, object, iframe, [download], a[href$=".pdf"]').length, 0);
    assert(article.text().includes('double-blind review'));
  }
  if (paper.preprint) check(paper.preprint.pdf, paper.slug);
  if (paper.project) check(paper.project.url, paper.slug);
}
console.log(
  pages.size +
    ' pages, ' +
    checks +
    ' local references, ' +
    Object.keys(aliases).length +
    ' original media URLs verified',
);
