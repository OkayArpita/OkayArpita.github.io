// @ts-check
import { sitemap } from './scripts/sitemap.mjs';
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import icon from 'astro-icon';
import { mediaIntegration } from './scripts/prepare-media.mjs';

export default defineConfig({
  site: 'https://okayarpita.github.io',
  vite: { plugins: [tailwindcss()] },
  integrations: [
    icon({
      svgoOptions: {
        plugins: [{ name: 'preset-default', params: { overrides: { cleanupIds: false } } }],
      },
    }),
    mediaIntegration(),
    sitemap(),
  ],
});
