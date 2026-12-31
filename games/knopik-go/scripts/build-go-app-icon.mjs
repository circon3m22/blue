import {writeFile,copyFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const sharp=createRequire(import.meta.url)('sharp');

// The exact flat 5×7 wordmark from PixelLogoDrawing in app/pixel-artwork.tsx.
const glyphs = {
  K:[17,18,20,24,20,18,17], N:[17,25,21,19,17,17,17],
  O:[14,17,17,17,17,17,14], P:[30,17,17,30,16,16,16],
  I:[31,4,4,4,4,4,31], G:[14,17,16,23,17,17,14]
};
function letters(word,left,step){
  let d='';
  for(const [i,char] of [...word].entries()){
    glyphs[char].forEach((bits,y)=>{
      for(let x=0;x<5;x++)if(bits & (16>>x))d+='M'+(left+i*step+x)+' '+(y+2)+'h1v1h-1z';
    });
  }
  return d;
}
const name=letters('KNOPIK',0,6), go=letters('GO',41,7);
// Original PixelLogoDrawing badge color (no bevel / fake depth).
const logo=`<g data-app-icon-lettermark="KNOPIK GO">
  <path d="${name}" fill="#fff5da"/>
  <path fill="#8e473d" d="M38 0h18v11H38Z"/>
  <path fill="#fff1d1" d="${go}"/>
</g>`;

// Staggered rows of two hand-pixelled, two-tone stamps.
const pistol=[
  '  +         +  ',
  ' ++++++++++++++',
  ' ##+#++++++++++',
  ' ##############',
  '  #######   ## ',
  '  ###  # #     ',
  ' +###    #     ',
  ' ####+###      ',
  ' +###          ',
  '####           ',
  '++++           '
];
const burst=[
  '       +     + ',
  '  +    ++      ',
  '   +#  +#   #  ',
  '   +##  ## ##  ',
  '    ########   ',
  ' +###++##+###++',
  '   ##++++###   ',
  '  ###+++++##   ',
  ' ###+++++####  ',
  '++###++##+###+ ',
  '    ######     ',
  '   ### # ##  + ',
  '  +#   #  #    ',
  '       +   +   ',
  ' +             '
];
function stamp(rows){
  const paths={'#':'','+':''};
  rows.forEach((row,y)=>[...row].forEach((pixel,x)=>{
    if(pixel!==' ')paths[pixel]+='M'+(x*2-15)+' '+(y*2-rows.length)+'h2v2h-2z';
  }));
  return `<path fill="#081727" fill-opacity=".38" d="${paths['#']}"/><path fill="#8194b2" fill-opacity=".16" d="${paths['+']}"/>`;
}
const stamps=[];
for(const row of [-3,-2,-1,1,2,3]){
  for(let col=-1;col<6;col++){
    const gun=(row+col)%2===0;
    stamps.push(`<use xlink:href="#${gun?'pistol':'burst'}" transform="translate(${col*52+12+row*16} ${128+row*40+Math.sign(row)*4})"/>`);
  }
}
function source(maskable=false){
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="512" height="512" viewBox="0 0 256 256" shape-rendering="crispEdges">
<title>KNOPIK GO</title>
<defs>
  <radialGradient id="night" cx="52%" cy="58%" r="74%">
    <stop stop-color="#20334b"/><stop offset=".62" stop-color="#19213e"/><stop offset="1" stop-color="#101d2c"/>
  </radialGradient>
  <g id="pistol">${stamp(pistol)}</g>
  <g id="burst">${stamp(burst)}</g>
</defs>
<rect width="256" height="256" fill="url(#night)"/>
${stamps.join('\n')}
<g transform="translate(128 128) scale(${maskable ? 3.35 : 4}) translate(-28 -5.5)">${logo}</g>
</svg>\n`;
}

const svg=source();
await writeFile('public/go-icon.svg',svg);
async function raster(file,size,art=svg){
  await sharp(Buffer.from(art),{density:288}).resize(size,size,{kernel:'nearest'}).removeAlpha().png({compressionLevel:9}).toFile(file);
}
await raster('../../launcher/assets/library/knopik-go.png',2048);
await raster('public/go-512.png',512);
await raster('public/go-192.png',192);
await raster('public/go-apple-touch.png',180);
await raster('public/go-maskable-512.png',512,source(true));
await copyFile('public/go-512.png','public/go-cover.png');
for(const alias of ['go-button','go-mark']){
  await copyFile('public/go-icon.svg','public/'+alias+'.svg');
  for(const suffix of ['192','512','apple-touch'])await copyFile('public/go-'+suffix+'.png','public/'+alias+'-'+suffix+'.png');
}
await copyFile('public/go-maskable-512.png','public/go-button-maskable-512.png');
