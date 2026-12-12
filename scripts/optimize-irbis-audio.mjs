import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rename, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const minimumDuration = 60;
const minimumBitrate = 180_000;
const maxDurationDifference = 0.06; // At most a couple of MP3 frames.
const lameArgs = quality => ['-map', '0:a:0', '-map_metadata', '0', '-c:a', 'libmp3lame', ...quality,
  '-write_xing', '1', '-threads', '1'];

async function run(command, args) {
  try {
    return (await exec(command, args, { timeout: 180_000, maxBuffer: 1024 * 1024 })).stdout;
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`${command} is required to build BLUE Launcher. Install FFmpeg first.`);
    throw error;
  }
}
async function probe(path) {
  const { streams } = JSON.parse(await run('ffprobe', ['-v', 'error', '-select_streams', 'a:0',
    '-show_entries', 'stream=codec_name,channels,sample_rate,bit_rate,duration', '-of', 'json', path]));
  if (!streams[0]) throw new Error(`No audio stream in ${path}`);
  return streams[0];
}

/**
 * Optimize only long, high-bitrate MP3 tracks in the copied site. Keep their game URLs,
 * codec, sample rate, channels and playable duration; leave effects and other formats intact.
 */
export function optimizeIrbisAudio(destination, cacheDir) {
  return optimizeAudio(join(destination, 'assets'), cacheDir, 'Irbis');
}

export async function optimizeKnopikGoAudio(destination, cacheDir) {
  const audio = join(destination, 'audio');
  const track = 'sahur-chase.mp3';
  if (!(await stat(join(audio, track), { throwIfNoEntry: false }))?.isFile()) {
    throw new Error('Knopik GO export is missing its chase music');
  }
  return optimizeAudio(audio, cacheDir, 'Knopik GO', [track], ['-b:a', '112k']);
}

async function optimizeAudio(assets, cacheDir, game, selection, quality = ['-q:a', '4']) {
  const files = selection ?? (await readdir(assets, { withFileTypes: true }))
    .filter(file => file.isFile() && file.name.endsWith('.mp3')).map(file => file.name).sort();
  const args = lameArgs(quality);
  if (!files.length) return { tracks: 0, bytesSaved: 0 };
  const ffmpegVersion = await run('ffmpeg', ['-version']);
  const recipe = JSON.stringify([ffmpegVersion, args]);
  await mkdir(cacheDir, { recursive: true });
  const result = { tracks: 0, bytesSaved: 0 };
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, files.length) }, async () => {
    while (next < files.length) {
      const file = files[next++];
      const path = join(assets, file);
      const old = await probe(path);
      if (old.codec_name !== 'mp3' || !(Number(old.duration) >= minimumDuration) ||
          !(Number(old.bit_rate) >= minimumBitrate)) continue;
      const original = await readFile(path);
      const key = createHash('sha256').update(recipe).update(original).digest('hex');
      const cached = join(cacheDir, `${key}.mp3`);
      if (!(await stat(cached, { throwIfNoEntry: false }))?.isFile()) {
        const temp = await mkdtemp(join(cacheDir, 'encode-'));
        const encoded = join(temp, 'track.mp3');
        try {
          await run('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', '-i', path,
            ...args, encoded]);
          await rename(encoded, cached);
        } finally {
          await rm(temp, { recursive: true, force: true });
        }
      }
      const saved = original.length - (await stat(cached)).size;
      if (saved < original.length * 0.15) continue;
      const optimized = await probe(cached);
      if (optimized.codec_name !== old.codec_name || optimized.channels !== old.channels ||
          optimized.sample_rate !== old.sample_rate || !Number.isFinite(Number(optimized.duration)) ||
          Math.abs(Number(optimized.duration) - Number(old.duration)) > maxDurationDifference) {
        throw new Error(`${game} audio optimization changed the playback format or duration: ${file}`);
      }
      await copyFile(cached, path);
      result.tracks++;
      result.bytesSaved += saved;
    }
  }));
  return result;
}
