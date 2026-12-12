import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { optimizeKnopikGoAudio } from './optimize-irbis-audio.mjs';

test('GO export shrinks only the chase track at its original URL and preserves all playable samples', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'go-audio-test-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const audio = join(temp, 'audio');
  await mkdir(audio);
  const track = join(audio, 'sahur-chase.mp3'), source = join(audio, 'keep.mp3');
  execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=523:sample_rate=44100',
    '-t', '61', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '192k', source]);
  const original = await readFile(source);
  await copyFile(source, track);
  const result = await optimizeKnopikGoAudio(temp, join(temp, 'cache'));
  assert.equal(result.tracks, 1);
  assert.ok(result.bytesSaved > original.length * .35);
  assert.equal((await stat(track)).size, original.length - result.bytesSaved);
  const pcmLength = path => execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', path,
    '-f', 's16le', '-c:a', 'pcm_s16le', '-'], { maxBuffer: 16 * 1024 * 1024 }).length;
  assert.equal(pcmLength(track), pcmLength(source));
  assert.deepEqual(await readFile(source), original);
});
