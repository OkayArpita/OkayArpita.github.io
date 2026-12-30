import assert from 'node:assert/strict';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

export async function checkCV(profile, papers, events, check) {
  const pdf = await getDocument({ url: 'dist' + profile.resumeUrl, useSystemFonts: true, verbosity: 0 })
    .promise;
  try {
    assert.equal(pdf.numPages, 2, 'Public CV length');
    const destinations = new Set();
    const pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      // Embedded fonts may split a word or date across several text runs.
      pages.push(
        content.items
          .map((item) => item.str)
          .join('')
          .replace(/\s/g, ''),
      );
      for (const link of await page.getAnnotations()) {
        if (link.subtype !== 'Link') continue;
        assert.match(link.url ?? '', /^(https:\/\/|mailto:)/, 'Unsafe or missing PDF link on page ' + n);
        check(link.url, profile.resumeUrl);
        destinations.add(link.url);
      }
    }
    const email = profile.socials.find((s) => s.name === 'Email').url;
    assert(destinations.has(email), 'CV email must open a mail client');
    assert(pages[0].includes(email.slice(7)), 'CV email text must match the link');
    for (const paper of papers) {
      if (paper.preprint) assert(destinations.has(paper.preprint.url), paper.slug + ' preprint link');
      if (paper.study?.award)
        assert(pages[0].includes(paper.study.award.replaceAll(' ', '')), paper.slug + ' award');
      if (!paper.study && paper.status === 'Under review') {
        assert.match(pages[0], /double-blindreview/i);
        assert.doesNotMatch(pages[0], /AccessibleProsthetics/i);
      }
    }
    assert.match(pages[0], /AdvancedCardiovascularTechnologies\(ACT\)Lab/);
    for (const event of events) {
      const date = event.year.replace(' - ', '–').replaceAll(' ', '');
      assert(pages[1].includes(date), event.event + ' dates in PDF');
    }
    assert.match(pages[1], /Top10intheMazeSolverBot/);
    assert.match(pages[1], /4thof1,008/);
  } finally {
    await pdf.destroy();
  }
}
