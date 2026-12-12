import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

for (const name of ['prologue', 'finale']) {
  test('Ottisk ships the full ' + name + ' with stereo sound', () => {
    const path = fileURLToPath(new URL('../games/ottisk/media/motion/' + name + '.mp4', import.meta.url));
    const {streams} = JSON.parse(execFileSync('ffprobe', [
      '-v','error','-show_streams','-of','json',path
    ], {encoding:'utf8'}));
    const video = streams.find(stream => stream.codec_type === 'video');
    const audio = streams.find(stream => stream.codec_type === 'audio');
    assert.equal(video.codec_name, 'h264');
    assert.deepEqual([video.width,video.height,video.pix_fmt], [1920,1080,'yuv420p']);
    assert.equal(video.avg_frame_rate, '24/1');
    assert.equal(Number(video.nb_frames), 960);
    assert.equal(Number(video.duration), 40);
    assert.equal(audio.codec_name, 'aac');
    assert.equal(audio.channels, 2);
    assert.equal(Number(audio.sample_rate), 48000);
    assert.ok(Math.abs(Number(audio.duration) - 40) <= 1 / 24);
  });
}
