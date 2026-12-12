import {build} from 'esbuild';
import {writeFile} from 'node:fs/promises';
import {crc32, deflateSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const compiled = await build({
  absWorkingDir: root, entryPoints: ['src/alpine-materials.ts'],
  bundle: true, platform: 'node', format: 'esm', write: false,
});
const {treeCrown, crags, gorgeWalls, detailMaterials} = await import('data:text/javascript;base64,' + Buffer.from(compiled.outputFiles[0].contents).toString('base64'));

function chunk(name, data) {
  const header = Buffer.alloc(8), checksum = Buffer.alloc(4);
  header.writeUInt32BE(data.length);
  header.write(name, 4);
  checksum.writeUInt32BE(crc32(Buffer.concat([header.subarray(4), data])));
  return Buffer.concat([header, data, checksum]);
}

function sprite(materials) {
  // The vector source consists of horizontal runs on the original art grid.
  // Composite the same colors in the same order and trim transparent padding.
  const pixels = new Map();
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const {fill, d} of materials) {
    const rgba = Buffer.from(fill.slice(1) + 'ff', 'hex');
    for (const run of d.matchAll(/M(-?\d+) (-?\d+)h(\d+)v1h-\d+Z/g)) {
      const [x, y, width] = run.slice(1).map(Number);
      left = Math.min(left, x); top = Math.min(top, y);
      right = Math.max(right, x + width); bottom = Math.max(bottom, y + 1);
      const row = pixels.get(y) ?? new Map();
      for (let xx = x; xx < x + width; xx++) row.set(xx, rgba);
      pixels.set(y, row);
    }
  }
  const w = right - left, h = bottom - top;
  if (w <= 0 || h <= 0) throw new Error('Empty sprite');
  const stride = 1 + w * 4;
  const scanlines = Buffer.alloc(h * stride);
  for (const [y, row] of pixels) {
    for (const [x, rgba] of row) rgba.copy(scanlines, (y - top) * stride + 1 + (x - left) * 4);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w); header.writeUInt32BE(h, 4);
  header[8] = 8; header[9] = 6;
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header), chunk('IDAT', deflateSync(scanlines, {level: 9})), chunk('IEND', Buffer.alloc(0)),
  ]);
  return {x:left*2, y:top*2, w:w*2, h:h*2, src:'data:image/png;base64,' + png.toString('base64')};
}

const trees = {};
for (const [kind,count] of [['fir',9],['tree',9],['shrub',5],['tallFir',4],['tallTree',3]]) {
  trees[kind] = Array.from({length:count}, (_, i) => {
    const crown = treeCrown(kind, i);
    return {
      rest: sprite([...crown.core, ...crown.limbs.flatMap(limb => limb.materials), ...crown.top]),
      core: sprite(crown.core), top: sprite(crown.top),
      limbs: crown.limbs.map(({materials, ...shape}) => ({...shape, sprite:sprite(materials)})),
    };
  });
}
const details=Object.fromEntries(Object.entries(detailMaterials).map(([kind,variants])=>[kind,variants.map(sprite)]));
await writeFile(new URL('../src/snow-sprites.json', import.meta.url), JSON.stringify({trees, crags: crags.map(sprite), walls:gorgeWalls.map(sprite), details}, null, 2) + '\n');
