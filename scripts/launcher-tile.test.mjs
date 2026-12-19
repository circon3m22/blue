import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { encodeGoTile, versionBlueTile, versionGoTile } from './optimize-launcher-art.mjs';

test('a replaced Blue Game tile gets a fresh URL without changing the wallpaper', async () => {
  const root = await mkdtemp(join(tmpdir(),'blue-tile-'));
  const assets = join(root,'assets','library');
  const index = join(root,'index.html');
  const template = "{id:'blue-game',art:'blue-game.webp',wallpaper:'blue-game-wallpaper.webp'}";
  try {
    await mkdir(assets,{recursive:true});
    const names=[];
    for(const contents of ['fight', 'restored square tile']){
      await writeFile(index,template);
      await writeFile(join(assets,'blue-game.webp'),contents);
      const filename = await versionBlueTile(root);
      assert.match(filename,/^blue-game-tile-[a-f0-9]{12}\.webp$/);
      assert.equal(await readFile(index,'utf8'),template.replace('blue-game.webp',filename));
      assert.equal(await readFile(join(assets,filename),'utf8'),contents);
      names.push(filename);
    }
    assert.notEqual(names[0],names[1]);
  } finally { await rm(root,{recursive:true,force:true}); }
});


test('Knopik GO publishes one content URL and retains the canonical URL for earlier tabs', async () => {
  const root = await mkdtemp(join(tmpdir(), 'go-tile-release-'));
  const assets = join(root, 'assets', 'library');
  const index = join(root, 'index.html');
  const template = "{id:'knopik-go',art:'knopik-go.webp',wallpaper:'knopik-go-wallpaper.webp'},"
    + "{id:'blue-game',art:'blue-game-tile-previous.webp',wallpaper:'blue-game-wallpaper.webp'}";
  try {
    await mkdir(assets, { recursive: true });
    await writeFile(join(assets, 'knopik-go-wallpaper.webp'), 'leave the existing wallpaper untouched');
    const names = [];
    for (const contents of ['first square', 'second square']) {
      await writeFile(index, template);
      await writeFile(join(assets, 'knopik-go.webp'), contents);
      const filename = await versionGoTile(root);
      const digest = createHash('sha256').update(contents).digest('hex').slice(0, 12);
      assert.equal(filename, `knopik-go-tile-${digest}.webp`);
      assert.equal(await readFile(index, 'utf8'), template.replace("art:'knopik-go.webp'", `art:'${filename}'`));
      assert.equal(await readFile(join(assets, filename), 'utf8'), contents);
      assert.equal(await readFile(join(assets, 'knopik-go.webp'), 'utf8'), contents);
      assert.equal(await readFile(join(assets, 'knopik-go-wallpaper.webp'), 'utf8'), 'leave the existing wallpaper untouched');
      names.push(filename);
    }
    assert.notEqual(names[0], names[1]);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('Knopik GO encodes one-pixel color edges losslessly at the native square size', async () => {
  const root = await mkdtemp(join(tmpdir(), 'go-tile-pixels-'));
  const src = join(root, 'knopik-go.png');
  const dst = join(root, 'knopik-go.webp');
  const colors = [[232, 79, 24, 255], [6, 109, 207, 255], [254, 228, 163, 255], [17, 26, 34, 255]];
  const pixels = Buffer.from(Array.from({ length: 64 * 64 }, (_, i) => colors[(i + (i >> 6)) % colors.length]).flat());
  const ffmpeg = args => execFileSync('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', ...args], { input: pixels });
  try {
    ffmpeg(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '64x64', '-i', 'pipe:0', '-frames:v', '1', '-threads', '1', src]);
    encodeGoTile(src, dst);
    assert.equal((await readFile(dst)).subarray(12, 16).toString('ascii'), 'VP8L');
    assert.deepEqual(ffmpeg(['-i', dst, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', 'pipe:1']), pixels);
  } finally { await rm(root, { recursive: true, force: true }); }
});
