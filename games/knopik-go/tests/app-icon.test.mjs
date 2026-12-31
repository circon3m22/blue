import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';

const asset=file=>readFile(new URL('../public/'+file,import.meta.url));
test('KNOPIK GO uses a single-line pixel wordmark over a burgundy arcade pattern',async()=>{
  const svg=(await asset('go-icon.svg')).toString();
  assert.match(svg,/data-app-icon-lettermark="KNOPIK GO"/);
  assert.match(svg,/#741d33/);
  for(const stamp of ['pistol','burst'])assert.ok(svg.includes('xlink:href="#'+stamp+'"'));
  assert.doesNotMatch(svg,/<(?:image|filter|text)\b/);
  assert.equal((await asset('go-button.svg')).toString(),svg);
  const manifest=JSON.parse(await asset('manifest.webmanifest'));
  assert.equal(manifest.icons.filter(i=>i.purpose==='maskable').length,1);
  for(const [file,size] of [
    ...manifest.icons.map(icon=>[icon.src,parseInt(icon.sizes,10)]),
    ['go-button-apple-touch.png',180]
  ]){
    const info=await sharp(await asset(file)).metadata();
    assert.equal(info.width,size);
    assert.equal(info.height,size);
    assert.equal(info.hasAlpha,false);
  }
});

test('cream type and yellow GO badge fit the Android safe circle',async()=>{
  const data=await sharp(await asset('go-button-maskable-512.png')).removeAlpha().raw().toBuffer();
  let cream=0,gold=0;
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    const i=(y*512+x)*3;
    if(data[i]<200)continue; // The muted pattern is designed to bleed beyond the mask.
    if(data[i+2]>160)cream++;else gold++;
    assert.ok(Math.hypot(x+.5-256,y+.5-256)<=204.8,`Unsafe foreground at ${x},${y}`);
  }
  assert.ok(cream>2000&&gold>2000);
});
