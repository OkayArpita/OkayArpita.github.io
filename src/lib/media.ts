import { existsSync } from 'node:fs';
import urls from '../../media/legacy-urls.json';

// Keep one physical original for byte-identical photos with several public URLs.
const originals = new Map(Object.entries(urls).map(([url, key]) => [key, url]));

export function mediaSource(key: string) {
  if (key.startsWith('/')) return { src: key, original: key };
  const original = originals.get(key);
  if (!original) throw new Error('Missing media mapping: ' + key);
  if (/\.(mp4|mov)$/.test(key)) {
    const stem = '/media/' + key.replace(/\.\w+$/, '');
    return {
      original,
      src: existsSync('public' + stem + '.mp4') ? stem + '.mp4' : original,
      poster: existsSync('public' + stem + '.jpg') ? stem + '.jpg' : undefined,
    };
  }
  const stem = '/previews/' + key;
  return {
    original,
    src: stem + '.960.webp',
    srcset: stem + '.480.webp 480w, ' + stem + '.960.webp 960w',
  };
}

export function logoUrl(name: string) {
  return ['Technoxian.svg', 'AKTU.svg', 'CINS26.svg'].includes(name)
    ? '/previews/' + name.replace('.svg', '.webp')
    : '/' + name;
}
