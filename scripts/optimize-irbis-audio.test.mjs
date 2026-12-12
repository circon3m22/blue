import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { optimizeIrbisAudio } from './optimize-irbis-audio.mjs';

test('Irbis export replaces only oversized music, preserves playback, and reuses the result', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'irbis-audio-test-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const cache = join(temp, 'cache'), source = join(temp, 'original.mp3');
  const first = join(temp, 'first'), second = join(temp, 'second');
  execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=523:sample_rate=44100',
    '-t', '61', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '320k', source]);
  const original = await readFile(source);
  const effect = join(temp, 'effect.wav');
  execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=880', '-t', '0.1', effect]);
  for (const dir of [first, second]) {
    const assets = join(dir, 'assets');
    await mkdir(assets, { recursive: true });
    await copyFile(source, join(assets, 'music.mp3'));
    await copyFile(effect, join(assets, 'effect.wav'));
  }
  const changed = await optimizeIrbisAudio(first, cache);
  assert.equal(changed.tracks, 1);
  assert.ok(changed.bytesSaved >= original.length * 0.15);
  assert.deepEqual((await readdir(join(first, 'assets'))).sort(), ['effect.wav', 'music.mp3']);
  assert.deepEqual(await readFile(join(first, 'assets/effect.wav')), await readFile(effect));
  // LAME/Xing metadata compensates for encoder delay: both decode to the same PCM length.
  const pcmLength = path => execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', path,
    '-f', 's16le', '-c:a', 'pcm_s16le', '-'], { maxBuffer: 16 * 1024 * 1024 }).length;
  assert.equal(pcmLength(join(first, 'assets/music.mp3')), pcmLength(source));
  assert.deepEqual(await optimizeIrbisAudio(second, cache), changed);
  assert.deepEqual(await readFile(join(first, 'assets/music.mp3')), await readFile(join(second, 'assets/music.mp3')));
  assert.deepEqual(await readFile(source), original);
});
