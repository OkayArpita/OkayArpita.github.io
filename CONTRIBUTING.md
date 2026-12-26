# Portfolio maintenance

## Add a project

1. Choose a permanent lowercase kebab-case slug. Add `src/pages/projects/<slug>.astro` with the shared ProjectLayout and the original case-study content. Use the OPH page as a minimal example.
2. Add the matching record to `src/data/projects.json`. Set the title, summary, role, dates, topic, technology list, research links and optional supervisors. The topic determines its filter. Set `featured` for a wide card. Use `navigationOrder` values 1 through 4 for the four menu previews and `null` for text links. Menu order is independent of the homepage grid.
3. Put portrait and thumbnail files under `src/assets/projects/<slug>/`. Paths in the record are relative to `src/assets/`. Set `usePortraitForCard` only when the project card should use the portrait.
4. Retain the `media` and `recognition` section IDs. Set `cadGallery` only for a page with a real `cad` section. Add original screenshots or drawings with MediaGallery and MediaCard.
5. Run verification, check keyboard navigation and inspect the card in both themes.

## Project menu renders

For a project with a menu preview, save a transparent Fusion PNG as `src/assets/projects/<slug>/navigation.png`. A 1600 × 1000 canvas works well. Keep the same lighting across projects and frame the model towards the bottom right. Restart the dev server or rebuild after adding files. The Projects menu uses an optimized WebP and falls back to the project thumbnail if the PNG is absent. Project cards and detail pages use their own images.

## Interactive Fusion models

Use a design cleared for sharing. In the Fusion web client use Share > Embed. Copy the HTTPS URL inside the iframe's src attribute into the project's `modelUrl` field, decoding any HTML entities. Leave it empty until the model is ready. The application accepts Autodesk viewer hosts, opens a dialog only on demand and unloads the iframe on close. Test model access in a signed-out browser before publishing. Never add private tokens.

## Media and permanent links

- Choose a stable file key, for example `projects/oph/the-hand.jpg`. Store the original at `media/originals/<key>`. Add a public path and its key to `media/legacy-urls.json`. For new files use a URL such as `/originals/projects/oph/the-hand.jpg`. Use the key in MediaCard or records.json. Several old URLs may point to one file.
- Restart the development server after changing media. The build generates 480 and 960 px WebP previews. Gallery links open the original. Use descriptive alt text and captions. A linked card can point to a paper or external post.
- With FFmpeg on PATH, run `npm run media:video` after adding videos. Alternatively set the FFMPEG environment variable to the executable path. The script regenerates posters and H.264 copies under `public/media/`. Review and commit these generated files. The browser uses the original MP4 if the derivative does not save enough space.
- Do not change a published URL when reorganizing a file. Update the mapping. Keep filenames case-sensitive and check generated pages on Linux.
- Everything in public and every mapped original is downloadable even without a link. Review all documents for public release.

## Research and profile updates

- Edit profile.json for identity, contact and social links. Replace the CV at the path mapped from `/Curriculum_Vitae_Arpita.pdf`. Maintain the separate HTML resume narrative for direct visitors.
- Edit publications.json for papers, authors, venue, decision date, status, projects and cleared preprints. Store released PDFs under `public/papers/`. The hand paper drives the `{submission}` and `{paperLabel}` phrases. Check surrounding narrative after any decision. Preserve the project link while the manuscript is under review.
- Update patent.json for application details and faculty.json for faculty links. Keep stable IDs and existing legacyId values when reordering records.
- Keep volunteer destinations consistent with the optional href in volunteering.json. Existing standalone routes retain their historical content.

## Review before release

Run `npm run format:check`, `npm run verify`, then `npm run test:browser`. Check representative projects, media, institutional pages and publications at phone and desktop widths. Verify each new external destination manually. A passing local link test cannot confirm third-party permissions or external content.
