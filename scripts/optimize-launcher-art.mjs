import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const ids = ['knopik-tap', 'knopik-go', 'irbis-game', 'ottisk', 'blue-game'];

export async function optimizeLauncherArt(target) {
  const library = join(target, 'assets', 'library');
  for (const [name, maxEdge] of [
    ...ids.map(id => [id, 900]),
    ...ids.map(id => [id + '-wallpaper', 1920]),
  ]) {
    const source = join(library, name + '.png');
    const output = join(library, name + '.webp');
    // Keep originals in the repository. Only the Pages artifact is converted.
    if (name === 'knopik-go') {
      // Preserve the cover's pixel edges and exact colors (no YUV subsampling).
      encodeGoTile(source, output, maxEdge);
    } else {
      execFileSync('ffmpeg', [
        '-nostdin', '-hide_banner', '-loglevel', 'error', '-y', '-i', source,
        '-vf', `scale='min(${maxEdge},iw)':'min(${maxEdge},ih)':force_original_aspect_ratio=decrease`,
        '-frames:v', '1', '-c:v', 'libwebp', '-quality', '86', '-compression_level', '5', output,
      ], { stdio: 'inherit' });
    }
    await unlink(source);
  }
}

export function encodeGoTile(source, output, maxEdge = 900) {
  execFileSync('ffmpeg', [
    '-nostdin', '-hide_banner', '-loglevel', 'error', '-y', '-i', source,
    '-vf', `scale='min(${maxEdge},iw)':'min(${maxEdge},ih)':force_original_aspect_ratio=decrease:flags=neighbor`,
    '-frames:v', '1', '-c:v', 'libwebp',
    '-pix_fmt', 'bgra', '-lossless', '1', '-quality', '100', '-compression_level', '6', output,
  ], { stdio: 'inherit' });
}

// A fresh URL avoids reusing artwork from a prior release's HTTP cache.
export function versionBlueTile(target) {
  return versionTile(target, 'blue-game', 'Blue Game');
}

export function versionGoTile(target) {
  // Retain the canonical file for older already-open launcher tabs.
  // The new catalog points only to the hashed file.
  return versionTile(target, 'knopik-go', 'Knopik GO');
}

async function versionTile(target, id, label) {
  const library = join(target, 'assets', 'library');
  const bytes = await readFile(join(library, `${id}.webp`));
  const suffix = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
  const filename = `${id}-tile-${suffix}.webp`;
  const launcher = join(target, 'index.html');
  const html = await readFile(launcher, 'utf8');
  const tag = `art:'${id}.webp'`;
  if (html.split(tag).length !== 2) throw new Error(`Expected one ${label} cover in the launcher catalog`);
  await writeFile(join(library, filename), bytes);
  await writeFile(launcher, html.replace(tag, `art:'${filename}'`));
  return filename;
}
