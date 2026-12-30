import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { dirname, join, parse } from 'node:path';

const base = 'media/originals';
function ffmpeg(input, ...args) {
  const result = spawnSync(
    process.env.FFMPEG || 'ffmpeg',
    ['-nostdin', '-v', 'error', '-y', '-i', input, ...args],
    { stdio: 'inherit' },
  );
  if (result.status !== 0) throw result.error ?? new Error('Encoding failed for ' + input);
}

// Optional offline preparation. CI uses the committed posters and smaller copies.
for (const relative of readdirSync(base, { recursive: true }).sort()) {
  if (!/\.(mov|mp4)$/i.test(relative)) continue;
  const source = join(base, relative);
  const { dir, name } = parse(relative);
  const stem = join('public/media', dir, name);
  mkdirSync(dirname(stem), { recursive: true });
  const size =
    "scale='min(iw,1280)':'min(ih,1280)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2";
  // The camera turns to landscape just after the first frame of the trackside clip.
  const seek = name === 'last-minute-debugging' ? ['-ss', '1.2'] : [];
  ffmpeg(source, ...seek, '-vf', size, '-frames:v', '1', '-q:v', '3', stem + '.jpg');
  const target = stem + '.mp4';
  ffmpeg(
    source,
    '-vf',
    size,
    '-c:v',
    'libx264',
    '-crf',
    '24',
    '-threads',
    '4',
    '-preset',
    'veryfast',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    target,
  );
  if (statSync(target).size >= statSync(source).size * 0.9 && !relative.endsWith('.mov'))
    unlinkSync(target);
  console.log(relative, existsSync(target) ? statSync(target).size : 'keeping original');
}
