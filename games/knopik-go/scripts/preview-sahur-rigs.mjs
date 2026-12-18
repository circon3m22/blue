// Run from games/knopik-go: node scripts/preview-sahur-rigs.mjs <output-directory>
// These sheets use the exact game components, not exported artwork or author mockups.
// Each SVG contains the game font and can be opened directly or rendered as a PNG.
import '../tests/helpers/tsx-loader.mjs';
import { readFile,mkdir,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createElement as h } from 'react';
import { renderToStaticMarkup as render } from 'react-dom/server';
const { SahurRig, SahurRigDefs }=await import('../app/sahur-sprite.tsx');
const { ADVENTURE_LEVELS }=await import('../app/adventure-levels.ts');
const out=process.argv[2];if(!out)throw Error('Supply an output folder outside public/.');
await mkdir(out,{recursive:true});
const font=(await readFile(new URL('../public/fonts/tiny5.woff2',import.meta.url))).toString('base64');
const names={grunt:'Сахур с битой',charger:'Таран',stalker:'Следопыт',armored:'Броненосец',gunner:'Стрелок',marksman:'Дальний стрелок',demolisher:'Подрывник',boss:'Вожак'};
const melee=['grunt','charger','stalker','armored'],special=['gunner','marksman','demolisher','boss'];
const label=(s,x,y,props='')=>`<text x="${x}" y="${y}" ${props}>${s}</text>`;
const kinds=k=>({kind:k,zone:k==='boss'?5:1,name:names[k]});
const palettes={paper:'#e8e4d7',ink:'#192828',shade:'#52625d',rule:'#b8bcae',orange:'#a94630',arena:'#a6aaa0',panel:'#d2d3c6'};
const c=palettes;
const directors=['front','front-right','right','back-right','back','back-left','left','front-left'];
const compass=['Спереди','¾ справа','Справа','Сзади справа','Сзади','Сзади слева','Слева','¾ слева'];
const phases=['Покой','Шаг I','Шаг II','Подготовка','Действие','Возврат'];
const poses=[['idle',0,'front'],['walk',2,'front-right'],['walk',5,'front-right'],['windup',2,'front-right'],['strike',0,'front-right'],['recoil',0,'front-right']];
const bossRows=ADVENTURE_LEVELS.filter(l=>l.enemies.some(e=>e.boss&&e.species!=='verity')).map(l=>({kind:'boss',zone:l.zone,name:l.name??l.title??('Зона '+l.zone)}));
const base=[
 ['01-melee','Ближний бой','Движение и бой',melee.map(kinds),false],
 ['02-special','Особые классы','Движение и бой',special.map(kinds),false],
 ['03-turntable','Восемь ракурсов','Повороты модели',[...melee,...special].map(kinds),true],
 ['04-bosses','Вожаки зон','Варианты экипировки',bossRows,false]
];
for(const [id,title,sub,rows,turn] of base){
 const W=turn?1936:1800, pad=56, left=turn?220:260,top=218, rh=turn?136:190;
 const headings=turn?compass:phases, cols=headings.length, cw=(W-pad*2-left)/cols,H=top+rh*rows.length+63;
 const pref='proof-'+id.slice(0,2);
 let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><style>@font-face{font-family:Tiny;src:url(data:font/woff2;base64,${font})}text{font-family:DejaVu Sans,sans-serif;fill:${c.ink}}.pixel{font-family:Tiny,monospace}.mono{font-family:DejaVu Sans Mono,monospace}.muted{fill:${c.shade}}</style><rect width="${W}" height="${H}" fill="${c.paper}"/>`;
 svg+=render(h(SahurRigDefs,{prefix:pref,models:rows}));
 svg+=`<path d="M56 35h14v14H56z" fill="${c.orange}"/>`+label('KNOPIK GO    /    ПОЛЕВОЙ СПРАВОЧНИК',82,48,'class="mono" font-size="17" letter-spacing="2"')+label('ГРАФИКА ПЕРСОНАЖЕЙ',W-pad,48,'text-anchor="end" class="mono muted" font-size="16" letter-spacing="2"');
 svg+=label(title,pad,131,'class="pixel" font-size="82"')+label(sub,W-pad,122,'text-anchor="end" class="muted" font-size="25"');
 svg+=`<path d="M${pad} 157H${W-pad}" stroke="${c.ink}" stroke-width="2"/>`;
 svg+=label(id==='04-bosses'?'МИССИЯ':'МОДЕЛЬ',pad,196,'class="muted mono" font-size="15" letter-spacing="2"');
 headings.forEach((v,i)=>{svg+=label(v,pad+left+cw*(i+.5),196,'text-anchor="middle" font-size="21"');});
 for(let r=0;r<rows.length;r++){
  const m=rows[r],y=top+r*rh;
  svg+=`<rect x="${pad+left}" y="${y}" width="${W-2*pad-left}" height="${rh-3}" fill="${r%2?c.panel:'#d9dacf'}"/>`;
  svg+=label(m.kind==='boss'?'ЗОНА '+m.zone+(id==='04-bosses'?' / УР. '+(m.zone*5):''):String(r+1).padStart(2,'0'),pad,y+36,'class="mono" font-size="16" style="fill:'+c.orange+'"');
  const words=m.name.split(' '); const split= m.name.length>14? Math.ceil(words.length/2):words.length;
  [words.slice(0,split),words.slice(split)].filter(a=>a.length).forEach((a,i)=>{svg+=label(a.join(' '),pad,y+76+i*31,'font-size="26" font-weight="650"');});
  for(let i=0;i<cols;i++){
   const x=pad+left+cw*(i+.5), baseline=y+rh-(turn?16:30);
   const [action,step,facing]=turn?['idle',0,directors[i]]:poses[i];
   // Charge actors enter a moving lunge instead of the club strike.
   const runAction=!turn&&i===4&&['stalker','charger'].includes(m.kind)?'walk':action;
   const args={prefix:pref,kind:m.kind,zone:m.zone,facing,action:runAction,step:runAction!==action?2:step};
   svg+=`<path d="M${x-cw*.39} ${baseline+6}h${cw*.78}" stroke="${c.rule}" stroke-width="1"/><g transform="translate(${x} ${baseline}) scale(${turn?1.26:1.55})" shape-rendering="crispEdges">${render(h(SahurRig,args))}</g>`;
  }
 }
 svg+=label('KNOPIK GO  /  САХУРЫ',pad,H-24,'class="mono muted" font-size="15" letter-spacing="2"')+label(id.slice(0,2)+'  /  04',W-pad,H-24,'text-anchor="end" class="mono" font-size="17"')+'</svg>';
 await writeFile(join(out,id+'.svg'),svg);
}
