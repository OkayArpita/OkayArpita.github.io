import { writeFile } from 'node:fs/promises';
import publications from '../src/data/publications.json' with { type: 'json' };

export function sitemap() {
  return {
    name: 'portfolio-sitemap',
    hooks: {
      'astro:build:done': async ({ pages, dir, logger }) => {
        const withheld = new Set(
          publications
            .flatMap((group) => group.items)
            .filter((paper) => !paper.study)
            .map((paper) => 'publications/' + paper.slug),
        );
        const urls = pages
          .map(({ pathname }) => pathname)
          .filter((path) => !withheld.has(path.replace(/^\/|\/$/g, '')))
          .filter((path) => !/^\/?404(?:\.html)?\/?$/.test(path))
          .map((path) => new URL(path, 'https://okayarpita.github.io').href);
        const xml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...urls.map((url) => '<url><loc>' + url + '</loc></url>'),
          '</urlset>',
        ];
        await writeFile(new URL('sitemap.xml', dir), xml.join('\n'));
        logger.info('Indexed ' + urls.length + ' routes');
      },
    },
  };
}
