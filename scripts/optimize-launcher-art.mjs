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
    ['blue-pass', 180],
  ]) {
    const source = join(library, name + '.png');
    const output = join(library, name + '.webp');
    // Keep originals in the repository. Only the Pages artifact is converted.
    execFileSync('ffmpeg', [
      '-nostdin', '-hide_banner', '-loglevel', 'error', '-y', '-i', source,
      '-vf', `scale='min(${maxEdge},iw)':'min(${maxEdge},ih)':force_original_aspect_ratio=decrease`,
      '-frames:v', '1', '-c:v', 'libwebp', '-quality', '86', '-compression_level', '5', output,
    ], { stdio: 'inherit' });
    await unlink(source);
  }
}

// The cover previously shared a long-lived URL with a different picture.
export async function versionBlueTile(target) {
  const library = join(target, 'assets', 'library');
  const bytes = await readFile(join(library,'blue-game.webp'));
  const suffix = createHash('sha256').update(bytes).digest('hex').slice(0,12);
  const filename = `blue-game-tile-${suffix}.webp`;
  const launcher = join(target,'index.html');
  const html = await readFile(launcher,'utf8');
  const tag = "art:'blue-game.webp'";
  if (html.split(tag).length !== 2) throw new Error('Expected one Blue Game cover in the launcher catalog');
  await writeFile(join(library,filename),bytes);
  await writeFile(launcher,html.replace(tag,`art:'${filename}'`));
  return filename;
}
