import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { unlink } from 'node:fs/promises';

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
