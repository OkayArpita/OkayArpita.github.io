# Arpita Kumari | Soft and assistive robotics

[Portfolio](https://okayarpita.github.io/) · [Projects](https://okayarpita.github.io/#projects) · [Papers and patent](https://okayarpita.github.io/#publications)

This is a static Astro portfolio. It uses TypeScript, Tailwind CSS, local fonts and Astro Icon. All content lives in the repository. There is no API configuration or server database.

## Develop

Use Node.js 22.12 or a later supported release and npm. CI uses Node 22. Run from the repository root.

```sh
npm ci
npm run dev
```

The initial start generates responsive images with Sharp and prepares original public URLs. The cache lives in `.astro/media-cache`. Allow additional disk space for these files, dependencies and the production build.

| Command | Purpose |
| --- | --- |
| `npm run check` | Check Astro and strict TypeScript |
| `npm run build` | Create the static site in `dist/` |
| `npm run preview` | Serve that build locally |
| `npm test` | Check generated pages, local links, anchors, metadata, media integrity and content relationships |
| `npm run verify` | Run diagnostics, build and static tests |
| `npm run format:check` | Check shared source and test formatting |
| `npm run test:browser` | Run the Chromium regression suite against the built site |

For local browser tests, run `npx playwright install chromium` once or set `PLAYWRIGHT_CHANNEL=chrome` to use an installed Google Chrome, as the GitHub Actions runner does. The test server uses port 4379. FFmpeg is only needed when regenerating videos.

## Repository guide

- `src/pages/` contains public routes and original project, award and research narratives.
- `src/layouts/` holds the shared shell, detail page and project layouts.
- `src/components/` groups home sections, projects, research, navigation, media and visual effects.
- `src/data/` supplies profile, CV link, projects, institutions, research, awards and community entries.
- `src/lib/` centralizes asset lookup, publication state, route selection and model URL validation.
- `src/assets/` contains Astro-optimized portraits and thumbnails. `src/icons/` contains local brand SVGs.
- `media/originals/` holds published files with consistent source names. `media/legacy-urls.json` preserves their public addresses, including historical aliases.
- `public/` holds directly served files, including fonts, web video copies, posters and papers.
- Certificates and recommendations use flattened images. Reference them in `src/data/records.json` or `src/data/volunteering.json`. Keep certificate PDFs out of the published media and public directories.
- `scripts/` prepares media and the sitemap. `tests/` covers the production output and browser behavior.

See [the maintenance guide](CONTRIBUTING.md) for project, CAD, media and publication updates.

## Publishing

Pull requests to `master` run the verification workflow. A push to `master`, or a manual run from that branch, can deploy the verified artifact through GitHub Pages. Keep `astro.config.mjs`, the sitemap and `public/robots.txt` aligned with the repository domain.

## Attribution

Retain [the original license](LICENSE), font licenses under `public/fonts/`, and the Devicon and VGPU notices under `public/`. Only publish photographs, certificates, preprints, recommendations and design files cleared for public viewing.
