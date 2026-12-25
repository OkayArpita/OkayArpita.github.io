import type { ImageMetadata } from 'astro';

const images = import.meta.glob<{ default: ImageMetadata }>(
  '/src/assets/**/*.{jpeg,jpg,png,gif,webp,svg}',
);

export async function resolveAssetImage(filename: string): Promise<ImageMetadata> {
  const load = images['/src/assets/' + filename];
  if (!load) throw new Error('Missing local image: ' + filename);
  return (await load()).default;
}
