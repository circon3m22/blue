// Bake the shader with render-go2-palm.py when the foliage changes.
// The yellow badge is taken directly from Campaign.brand().
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
const sharp=createRequire(new URL('../knopik-go/package.json',import.meta.url))('sharp');
const file=name=>new URL('../../go2/'+name,import.meta.url);
const campaign=readFileSync(file('campaign.js'),'utf8');
const start=campaign.indexOf('function brand(){');
const end=campaign.indexOf('// Preferences shared',start);
const logo=runInNewContext('('+campaign.slice(start,end).trim()+')()');
const badgeStart=logo.indexOf('<path fill="#24172f"');
if(badgeStart<0)throw Error('Missing Campaign.brand GO2 badge');
const badge=logo.slice(badgeStart);
if((badge.match(/<path /g)||[]).length!==5)throw Error('Unexpected Campaign.brand GO2 badge structure');
const pattern=new URL('./go2-palm-pattern.png',import.meta.url);
const background=await sharp(readFileSync(pattern)).removeAlpha().png({compressionLevel:9}).toBuffer();
if(process.argv.includes('--bake'))writeFileSync(pattern,background);
const info=await sharp(background).metadata();
if(info.width!==128||info.height!==128||info.hasAlpha)throw Error('Expected the opaque 128px palm pattern');
const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="128" height="128" viewBox="0 0 128 128" shape-rendering="crispEdges">
<title>KNOPIK GO2</title>
<image data-pixel-art-background="palm-pattern" width="128" height="128" image-rendering="pixelated" xlink:href="data:image/png;base64,${background.toString('base64')}"/>
<g data-app-icon-lettermark="GO2" transform="translate(64 64) scale(.8) translate(-207 -25)">${badge}</g>
</svg>\n`;
writeFileSync(file('icon.svg'),svg);
// Render once at the native pixel grid, then preserve it at all target sizes.
const native=await sharp(Buffer.from(svg)).removeAlpha().png({compressionLevel:9}).toBuffer();
for(const size of [32,180,192,512,1024]){
 const png=await sharp(native).resize(size,size,{kernel:'nearest'}).removeAlpha().png({compressionLevel:9}).toBuffer();
 writeFileSync(file('icon-'+size+'.png'),png);
}
const token='palm-pattern-'+createHash('sha256').update(readFileSync(file('icon-512.png'))).digest('hex').slice(0,10);
for(const name of ['index.html','winter.html','landscape.html','app.webmanifest','trailer/index.html','../launcher/index.html']){
 const path=file(name),html=readFileSync(path,'utf8');
 const next=html.replace(/(icon-(?:32|180|192|512)\.png\?v=)[a-z\d-]+/g,'$1'+token);
 if(next!==html)writeFileSync(path,next);
}
