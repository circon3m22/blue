import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { optimizeLauncherArt, versionBlueTile, versionGoTile, versionTapTile } from './optimize-launcher-art.mjs';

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

test('Knopik GO converts the exact restored source with the regular launcher encoder', async () => {
  const root = await mkdtemp(join(tmpdir(), 'go-tile-restored-'));
  const library = join(root, 'assets', 'library');
  const source = new URL('../launcher/assets/library/knopik-go.png', import.meta.url);
  const compatibilityName = 'knopik-go-tile-44980c7f4470.webp';
  const compatibility = await readFile(new URL('../launcher/assets/library/' + compatibilityName, import.meta.url));
  const launcher = "{id:'knopik-go',art:'knopik-go.webp',wallpaper:'knopik-go-wallpaper.webp'}";
  const digest = bytes => createHash('sha256').update(bytes).digest('hex');
  try {
    await mkdir(library, { recursive: true });
    const original = await readFile(source);
    assert.equal(digest(original), 'b6ed980252a9a978d6cc7bfb17551a9eeb5bfbd215e3da772cb0b6c9b4ddfff8');
    assert.equal(digest(compatibility), '44980c7f44709c06c8bd1d9c0c24b29b0107d441379b14a2c736eda7031d17fb');
    await writeFile(join(library, compatibilityName), compatibility);
    const ffmpeg = (args, options = {}) => execFileSync('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', '-y', ...args], options);
    const sample = join(root, 'tiny.png');
    ffmpeg(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '8x8', '-i', 'pipe:0', '-frames:v', '1', '-threads', '1', sample], { input: Buffer.alloc(8 * 8 * 3, 127) });
    const tiny = await readFile(sample);
    const ids = ['knopik-tap', 'knopik-go', 'irbis-game', 'ottisk', 'blue-game'];
    for (const id of ids) {
      await writeFile(join(library, id + '.png'), id === 'knopik-go' ? original : tiny);
      await writeFile(join(library, id + '-wallpaper.png'), tiny);
    }
    await writeFile(join(root, 'index.html'), launcher);
    const reference = join(root, 'standard.webp');
    ffmpeg(['-i', join(library, 'knopik-go.png'), '-vf', "scale='min(900,iw)':'min(900,ih)':force_original_aspect_ratio=decrease",
      '-frames:v', '1', '-c:v', 'libwebp', '-quality', '86', '-compression_level', '5', reference]);
    await optimizeLauncherArt(root);
    const canonical = await readFile(join(library, 'knopik-go.webp'));
    assert.equal(canonical.subarray(12, 16).toString('ascii'), 'VP8 ');
    assert.deepEqual(canonical, await readFile(reference));
    const filename = await versionGoTile(root);
    assert.equal(filename, 'knopik-go-tile-' + digest(canonical).slice(0, 12) + '.webp');
    assert.notEqual(filename, compatibilityName);
    assert.deepEqual(await readFile(join(library, compatibilityName)), compatibility);
    assert.deepEqual(await readFile(join(library, filename)), canonical);
    assert.equal(await readFile(join(root, 'index.html'), 'utf8'), launcher.replace("art:'knopik-go.webp'", "art:'" + filename + "'"));
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('Knopik Tap uses fresh artwork without changing the wallpaper or the old URL', async () => {
  const root = await mkdtemp(join(tmpdir(), 'tap-tile-'));
  const library = join(root, 'assets', 'library');
  try {
    await mkdir(library, {recursive:true});
    const template = "{art:'knopik-tap.webp',wallpaper:'knopik-tap-wallpaper.webp'}";
    await writeFile(join(root,'index.html'),template);
    await writeFile(join(library,'knopik-tap.webp'),'tap');
    const filename = await versionTapTile(root);
    assert.match(filename, /^knopik-tap-tile-[a-f0-9]{12}\.webp$/);
    assert.equal(await readFile(join(root,'index.html'),'utf8'),template.replace('knopik-tap.webp',filename));
    for (const name of [filename,'knopik-tap.webp']) assert.equal(await readFile(join(library,name),'utf8'),'tap');
  } finally { await rm(root,{recursive:true,force:true}); }
});
