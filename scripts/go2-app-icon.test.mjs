import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
const file=name=>readFileSync(new URL('../'+name,import.meta.url));
test('GO2 icon uses the exact original sequel logo over the contour pattern extracted from the approved palm',()=>{
 const campaign=file('go2/campaign.js').toString();
 const start=campaign.indexOf('function brand(){');
 const logo=runInNewContext('('+campaign.slice(start,campaign.indexOf('// Preferences shared',start)).trim()+')()');
 const svg=file('go2/icon.svg').toString();
 assert.ok(svg.includes(logo));
 assert.match(svg,/data-app-icon-lettermark="KNOPIK GO2"/);
 const illustration=file('games/goat/go2-icon-background.png');
 assert.equal(illustration.readUInt32BE(16),256);
 assert.equal(illustration.readUInt32BE(20),256);
 assert.equal(illustration[25],2,'Opaque RGB source');
 const sourceHash=createHash('sha256').update(illustration).digest('hex');
 assert.ok(svg.includes('data-source-sha256="'+sourceHash+'"'));
 assert.match(svg,/id="palm-outline" data-palm-contour="approved-centered-palm"/);
 assert.equal((svg.match(/xlink:href="#palm-outline"/g)||[]).length,8);
 assert.equal((svg.match(/xlink:href="#palm-shape"/g)||[]).length,8);
 assert.match(svg,/#20142e/); // deep violet backdrop
 assert.doesNotMatch(svg,/<(?:image|filter|text)\b/); // contour only, never the detailed artwork

});
test('GO2 icon sizes and content hashed URLs agree',()=>{
 const suffix='pattern-'+createHash('sha256').update(file('go2/icon-512.png')).digest('hex').slice(0,10);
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
