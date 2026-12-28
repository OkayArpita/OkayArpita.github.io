import { copyFile, mkdir, readFile, stat } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import sirv from 'sirv';
import sharp from 'sharp';

const root = resolve('media/originals');
const urls = JSON.parse(await readFile('media/legacy-urls.json', 'utf8'));
const cache = resolve('.astro/media-cache');

// Keep the original URL of every published download. Multiple historical
// names may point at a single source. Never publish the source directory itself.
function inside(base, name) {
  const file = resolve(base, name);
  if (!file.startsWith(base + sep)) throw new Error('Invalid media path: ' + name);
  return file;
}

const outputs = new Set();
async function prepare(file, output, width) {
  outputs.add(output);
  const source = await stat(file);
  const saved = await stat(output).catch(() => null);
  // A replacement CV may retain its original download date, older than the cache.
  if (saved && saved.size && saved.mtimeMs >= source.mtimeMs && !file.endsWith('.pdf')) return;
  await mkdir(dirname(output), { recursive: true });
  if (!width) return copyFile(file, output);
  await sharp(file, { density: file.endsWith('.svg') ? 240 : 72 })
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 85 })
    .toFile(output);
}

export async function prepareMedia() {
  for (const [url, key] of Object.entries(urls)) {
    const file = inside(root, key);
    await prepare(file, inside(cache, url.slice(1)));
    if (key.startsWith('images/') || !/\.(jpe?g|png)$/.test(key)) continue;
    for (const width of [480, 960]) {
      await prepare(file, inside(cache, 'previews/' + key + '.' + width + '.webp'), width);
    }
  }
  for (const logo of ['Technoxian', 'AKTU', 'CINS26']) {
    await prepare(
      inside(root, urls['/' + logo + '.svg']),
      inside(cache, 'previews/' + logo + '.webp'),
      640,
    );
  }
}

// Serve exactly the same assets in development and on GitHub Pages.
// Only files selected by this build are copied from the persistent cache.
export function mediaIntegration() {
  return {
    name: 'portfolio-media',
    hooks: {
      'astro:config:setup': async ({ command }) => {
        if (command === 'dev' || command === 'build') await prepareMedia();
      },
      'astro:server:setup': ({ server }) => {
        server.middlewares.use(sirv(cache, { dev: true, extensions: [] }));
      },
      'astro:build:done': async ({ dir }) => {
        for (const file of outputs) {
          const target = new URL(
            file
              .slice(cache.length + 1)
              .split(sep)
              .map(encodeURIComponent)
              .join('/'),
            dir,
          );
          await mkdir(new URL('.', target), { recursive: true });
          await copyFile(file, target);
        }
      },
    },
  };
}
