import {writeFile,copyFile} from 'node:fs/promises';
import sharp from 'sharp';

// Same 5×7 type and yellow badge as GO 2, shortened by one glyph.
const glyphs = {
  K:[17,18,20,24,20,18,17], N:[17,25,21,19,17,17,17],
  O:[14,17,17,17,17,17,14], P:[30,17,17,30,16,16,16],
  I:[31,4,4,4,4,4,31], G:[14,17,16,23,17,17,14]
};
function letters(word,left,step,pitch){
  let d='';
  for(const [i,char] of [...word].entries()){
    glyphs[char].forEach((bits,y)=>{
      for(let x=0;x<5;x++)if(bits & (16>>x))d+='M'+(left+i*step+x*pitch)+' '+(9+y*4)+'h5v5h-5z';
    });
  }
  return d;
}
const name=letters('KNOPIK',5,25,4), go=letters('GO',166,29,5);
const logo=`<g data-app-icon-lettermark="KNOPIK GO">
  <path d="${name}" fill="#301224" stroke="#301224" stroke-width="7" transform="translate(0 3)"/>
  <path d="${name}" fill="#301224" stroke="#301224" stroke-width="5"/>
  <path d="${name}" fill="#fff1d1"/>
  <path fill="#291321" d="M162 0h62v4h5v42h-5v4h-62v-4h-5V4h5z"/>
  <path fill="#e98622" d="M162 4h62v39h-62z"/>
  <path fill="#ffd43f" d="M162 4h62v36h-62z"/>
  <path fill="#fff39a" d="M162 4h62v2h-62z"/>
  <path fill="#281933" d="${go}"/>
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
  return `<path fill="#270e20" fill-opacity=".29" d="${paths['#']}"/><path fill="#ffb38b" fill-opacity=".105" d="${paths['+']}"/>`;
}
const stamps=[];
for(const row of [-3,-2,-1,1,2,3]){
  for(let col=-1;col<6;col++){
    const gun=(row+col)%2===0;
    const angle=gun?(row%2?-26:23):0;
    stamps.push(`<use xlink:href="#${gun?'pistol':'burst'}" transform="translate(${col*52+12+row*16} ${128+row*40+Math.sign(row)*4}) rotate(${angle})"/>`);
  }
}
function source(maskable=false){
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="512" height="512" viewBox="0 0 256 256" shape-rendering="crispEdges">
<title>KNOPIK GO</title>
<defs>
  <radialGradient id="wine" cx="52%" cy="58%" r="74%">
    <stop stop-color="#982e42"/><stop offset=".62" stop-color="#741d33"/><stop offset="1" stop-color="#491126"/>
  </radialGradient>
  <g id="pistol">${stamp(pistol)}</g>
  <g id="burst">${stamp(burst)}</g>
</defs>
<rect width="256" height="256" fill="url(#wine)"/>
${stamps.join('\n')}
<g transform="translate(128 128) scale(${maskable ? 0.84 : 1}) translate(-115 -25)">${logo}</g>
</svg>\n`;
}

const svg=source();
await writeFile('public/go-icon.svg',svg);
async function raster(file,size,art=svg){
  await sharp(Buffer.from(art),{density:288}).resize(size,size).removeAlpha().png({compressionLevel:9}).toFile(file);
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
