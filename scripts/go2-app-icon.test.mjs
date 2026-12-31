import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
const file=name=>readFileSync(new URL('../'+name,import.meta.url));
test('GO2 icon uses only the exact original yellow badge over the selected native palm crown',()=>{
 const campaign=file('go2/campaign.js').toString();
 const start=campaign.indexOf('function brand(){');
 const logo=runInNewContext('('+campaign.slice(start,campaign.indexOf('// Preferences shared',start)).trim()+')()');
 const badge=logo.slice(logo.indexOf('<path fill="#24172f"'));
 const svg=file('go2/icon.svg').toString();
 assert.ok(svg.includes(badge));
 assert.ok(!svg.includes(logo));
 assert.match(svg,/data-app-icon-lettermark="GO2" transform="translate\(64 64\) scale\(\.5\) translate\(-207 -25\)"/);
 const illustration=file('games/goat/go2-icon-crown-background.png');
 assert.equal(illustration.readUInt32BE(16),128);
 assert.equal(illustration.readUInt32BE(20),128);
 assert.equal(illustration[25],2,'Opaque RGB source');
 assert.equal((svg.match(/<image /g)||[]).length,1);
 assert.match(svg,/data-pixel-art-background="native-palm-crown"/);
 assert.ok(svg.includes('data:image/png;base64,'+illustration.toString('base64')));
 assert.doesNotMatch(svg,/<(?:use|filter|text)\b/); // one actual palm only
});
test('GO2 icon sizes and content hashed URLs agree',()=>{
 const suffix='palm-crown-'+createHash('sha256').update(file('go2/icon-512.png')).digest('hex').slice(0,10);
 for(const size of [32,180,192,512,1024]){
 const png=file('go2/icon-'+size+'.png');
 assert.equal(png.subarray(1,4).toString(),'PNG');
 assert.equal(png.readUInt32BE(16),size);
 assert.equal(png.readUInt32BE(20),size);
 assert.equal(png[25],2,'Opaque RGB icons');
 }
 for(const name of ['go2/index.html','go2/winter.html','go2/landscape.html','go2/app.webmanifest','go2/trailer/index.html','launcher/index.html']){
 const content=file(name).toString();
 assert.ok(content.includes('?v='+suffix),name);
 assert.ok(!content.includes('palm2'),name);
 }
});
