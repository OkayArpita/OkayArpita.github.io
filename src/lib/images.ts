import type { ImageMetadata } from 'astro';

const images = import.meta.glob<{ default: ImageMetadata }>(
  '/src/assets/**/*.{jpeg,jpg,png,gif,webp,svg}',
);

export async function resolveAssetImage(filename: string): Promise<ImageMetadata> {
  const load = images['/src/assets/' + filename];
  if (!load) throw new Error('Missing local image: ' + filename);
  return (await load()).default;
}

export async function projectMenuImage(project: { slug: string; thumbnail: string }) {
  const render = images[`/src/assets/projects/${project.slug}/navigation.png`];
  if (render) return { src: (await render()).default, isRender: true };
  return { src: await resolveAssetImage(project.thumbnail), isRender: false };
}
