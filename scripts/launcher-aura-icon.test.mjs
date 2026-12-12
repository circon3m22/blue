import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../'+path,import.meta.url));
test('the AURA header ships with a prerendered transparent icon, while the wallet remains interactive on demand',()=>{
  const shell=read('launcher/index.html').toString('utf8');
  assert.match(shell,/<button[^>]+id="bAura"[^>]*><img src="aura-icon.png" alt="">/);
  assert.doesNotMatch(shell,/frog-orb\.html\?mode=icon|loadAuraIcon/);
  assert.match(shell,/q\('#bAura'\)\.onclick=[\s\S]+?frog-orb\.html\?mode=wallet/);
  const icon=read('launcher/aura-icon.png');
  assert.equal(icon.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(icon.readUInt32BE(16),128);
  assert.equal(icon.readUInt32BE(20),128);
  assert.equal(icon[25],6,'the existing shader artwork has an alpha channel');
  assert.ok(icon.length<64*1024);
  const assemble=read('scripts/assemble-pages.mjs').toString('utf8');
  assert.match(assemble,/const shell = \[[\s\S]*?'aura-icon\.png'/,'the icon is cached with the offline shell');
  assert.match(assemble,/const optional = \[[\s\S]*?'frog-orb\.html'.*'three\.min\.js'/);
});
