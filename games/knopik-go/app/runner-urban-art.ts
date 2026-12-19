import {runnerMixColor} from "./runner-atmosphere.ts";

/** Finish schedules for the Run storefronts. Geometry is drawn in the same
 * world-space building mesh as the playable street, not on skyline sprites. */
export type RunnerUrbanUse = 'bakery'|'cafe'|'post'|'gate'|'tea'|'pharmacy'|'garage'|'clock'|'produce'|'cloth'|'flowers'|'fish'|'cinema'|'bar'|'music'|'club'|'taxi'|'arcade'|'lantern'|'noodles'|'pantry'|'lobby'|'warehouse';
type Theme = { facade: string; side: string; roof: string; mortar: string; trim: string; recess: string; glass: string; warm: string };
const brick:Theme={facade:'#bd826b',side:'#805956',roof:'#766364',mortar:'#a66e62',trim:'#e2bc95',recess:'#493b46',glass:'#526c70',warm:'#eeb173'};
const stone:Theme={facade:'#bda383',side:'#8b7b6c',roof:'#6d7675',mortar:'#a18e78',trim:'#e9cfaa',recess:'#494d55',glass:'#5a7575',warm:'#e7ba86'};
const market:Theme={facade:'#b99572',side:'#806655',roof:'#6a6d61',mortar:'#a58467',trim:'#e0bd88',recess:'#573f3c',glass:'#637c72',warm:'#f0be78'};
const warehouse:Theme={facade:'#a58e78',side:'#786a60',roof:'#646f73',mortar:'#8d7a70',trim:'#cab69a',recess:'#484754',glass:'#62828a',warm:'#d5b083'};
const neon:Theme={facade:'#6e687f',side:'#514e66',roof:'#42445b',mortar:'#605b73',trim:'#a2a3b6',recess:'#34324c',glass:'#537489',warm:'#e5a5bd'};
const lacquer:Theme={facade:'#ac6d5f',side:'#785150',roof:'#435e59',mortar:'#975f52',trim:'#dfb27a',recess:'#56383f',glass:'#537767',warm:'#edb176'};
const office:Theme={facade:'#688498',side:'#4d6277',roof:'#596c77',mortar:'#577388',trim:'#bbcccd',recess:'#354c61',glass:'#668d99',warm:'#d8c99e'};

type Schedule = readonly [label:string,use:RunnerUrbanUse,accent:string,theme?:Theme];
const districtUses: Record<number, readonly Schedule[]> = {
  0: [['ПЕКАРНЯ','bakery','#a9635d',brick], ['КАФЕ','cafe','#59877a',stone], ['ПОЧТА','post','#546f87',stone], ['ДВОР','gate','#705756',brick], ['ЧАЙ','tea','#708a68',stone], ['АПТЕКА','pharmacy','#537b6f',stone], ['РЕМОНТ','garage','#a37d64',brick], ['ЧАСЫ','clock','#7b6d84',brick]],
  1: [['ОВОЩИ','produce','#98774e'], ['ТКАНИ','cloth','#9a646e'], ['ЦВЕТЫ','flowers','#71917a'], ['РЫБА','fish','#668c9b'], ['ЧАЙ','tea','#938357'], ['ПЕКАРНЯ','bakery','#a16e64'], ['ГОРОДСКОЙ РЯД','gate','#8b6252'], ['СПЕЦИИ','pantry','#a57e50']],
  2: [['ДОК 01','warehouse','#8d665a'], ['СКЛАД','warehouse','#7e8581'], ['ПОРТ','warehouse','#698590'], ['МОРЕ','warehouse','#7b8b8b'], ['ДОК 02','warehouse','#b18465'], ['МАСТЕРСКАЯ','garage','#8e7c68'], ['ГРУЗЫ','warehouse','#9c735c'], ['ДОК 03','warehouse','#7c8b87']],
  3: [['КИНО','cinema','#df9abc'], ['БАР','bar','#c69776'], ['МУЗЫКА','music','#88cbc7'], ['КЛУБ','club','#b5a0de'], ['ЛАПША','noodles','#d8917c'], ['ТАКСИ','taxi','#dfba7c'], ['АРКАДА','arcade','#7bcbbe'], ['24 ЧАСА','pantry','#da91a7']],
  6: [['ЧАЙ','tea','#729780'], ['ЛАПША','noodles','#d78b62'], ['ДИМСАМ','cafe','#ce785b'], ['ШЁЛК','cloth','#ba7183'], ['СПЕЦИИ','pantry','#bd9151'], ['ПЕКИН','gate','#b97855'], ['ФОНАРИ','lantern','#dd875b'], ['РИС','produce','#8f9b68']],
  9: [['БАНК','lobby','#8ca8b0'], ['ТЕХНО','lobby','#7fa7ab'], ['ГОУ','lobby','#8e96b2'], ['АТЛАС','lobby','#a6b0bd'], ['ОРБИТА','lobby','#80a9b0'], ['ОФИСЫ','lobby','#80a399'], ['АРКАДА','lobby','#93a3ba'], ['ПЛАЗА','lobby','#99b0af']],
};
const districtTheme:Record<number,Theme>={0:brick,1:market,2:warehouse,3:neon,6:lacquer,9:office};
export type RunnerUrbanStyle = Theme & { label:string; use:RunnerUrbanUse; accent:string; district:number; variant:number; sidePalette: readonly string[] };
const styles = new Map<number, RunnerUrbanStyle[]>();
for(const district of [0,1,2,3,6,9]) styles.set(district,districtUses[district].map(([label,use,accent,base],variant)=> {
  const theme={...(base??districtTheme[district])};
  if(district===1||district===3||district===6) {
    theme.facade=runnerMixColor(theme.facade,accent,.19+(variant%3)*.07);
    theme.side=runnerMixColor(theme.side,accent,.11+(variant%3)*.045);
  }
  const sidePalette=[runnerMixColor(theme.side,theme.recess,.28),theme.recess,
    runnerMixColor(theme.recess,theme.glass,.58),theme.glass,theme.warm,
    runnerMixColor(theme.side,theme.recess,.55),runnerMixColor(theme.side,theme.trim,.54),accent];
  return {...theme,label,use,accent,district,variant,sidePalette};
}));
export function runnerUrbanStyle(district:number,variant:number):RunnerUrbanStyle | undefined {
  return styles.get(district)?.[variant%8];
}

type Face = (left:number,right:number,bottom:number,top:number)=>string;
type Point = [x:number,height:number];
export type UrbanPaint = { path: string; color: string; luminous?: boolean };

/** Each storefront uses the existing 12 trim paths, in paint order. Local
 * coordinates never change when the camera moves. Heights are capped for
 * pooled meshes even if a small custom course supplies a short building. */
export function runnerUrbanFront(style:RunnerUrbanStyle, half:number, height:number, detailed:boolean):UrbanPaint[] {
  const {district,variant,use,recess,glass,warm,trim,roof,accent,mortar} = style;
  const top = Math.min(87, Math.floor(height*.45));
  const left = -half+9, right = half-9;
  const width = right-left;
  const rect:Face = (x1,x2,y1,y2)=>x2>x1&&y2>y1 ? `M${x1} ${-y1}L${x2} ${-y1} ${x2} ${-y2} ${x1} ${-y2}Z` : '';
  const pixel = (points:Point[])=>`M${points.map(([x,y])=>`${x} ${-y}`).join('L')}Z`;
  const gate = use==='gate', shutter=use==='garage'||use==='taxi'||use==='warehouse', lobby=use==='lobby';
  const masonry = district===0||district===1;
  const showCounter = district===1 && !gate && use!=='tea';
  const ticket = use==='cinema'||use==='arcade'||use==='music';
  const doorX = gate||lobby||ticket||shutter ? 0 : (variant%2?1:-1)*Math.floor(half*.24);
  const doorW = gate||shutter ? Math.min(31,width*.24) : lobby ? 22 : 14;
  const panelL = left+7, panelR = right-7;
  const windowH = Math.min(53,top-21);
  const entrance = gate ? pixel([[doorX-doorW,4],[doorX+doorW,4],[doorX+doorW,windowH-8],[doorX+doorW-5,windowH-8],[doorX+doorW-5,windowH],[doorX-doorW+5,windowH],[doorX-doorW+5,windowH-8],[doorX-doorW,windowH-8]]) : rect(doorX-doorW,doorX+doorW,4,windowH+2);
  const displayL = [panelL,doorX-doorW-6] as const, displayR = [doorX+doorW+6,panelR] as const;
  const display = (bottom:number,y:number,margin=0)=>[displayL,displayR].map(([x1,x2])=>rect(x1+margin,x2-margin,bottom,y)).join('');
  const around = rect(left-3,right+3,0,top-3)+rect(left,right,top-3,top);
  const column = rect(left,left+4,0,top-6)+rect(right-4,right,0,top-6);
  const parapet = district===6 ? pixel([[-half-9,height+3],[-half-9,height+11],[-half-1,height+11],[-half-1,height+7],[-half+10,height+7],[-half+10,height+4],[half-10,height+4],[half-10,height+7],[half+1,height+7],[half+1,height+11],[half+9,height+11],[half+9,height+3],[half-7,height-4],[-half+7,height-4]]) : rect(-half-3,half+3,height-8,height+6);
  let roofShape = parapet;
  let roofTrim = rect(-half,half,height+1,height+4);
  if(district===6) {
    roofShape += rect(-half+13,half-13,height+5,height+12)+rect(-half*.42,half*.42,height+12,height+19);
    roofTrim = rect(-half+2,half-2,height-3,height)+rect(-half*.40,half*.40,height+15,height+18);
  } else if (masonry && variant%3===0) {
    roofShape += pixel([[left,height+5],[left,height+14],[left+width*.21,height+14],[left+width*.21,height+20],[-17,height+20],[-17,height+32],[17,height+32],[17,height+20],[right-width*.21,height+20],[right-width*.21,height+14],[right,height+14],[right,height+5]]);
    roofTrim += rect(-12,12,height+24,height+27);
  } else if (district===2) {
    roofShape += rect(left+12,right-13,height+5,height+11)+rect(right-34,right-25,height+11,height+18);
    roofTrim = rect(left,right,height-3,height);
  } else if (district===3) {
    roofShape += rect(left+12,right-13,height+6,height+12)+rect(left+15,left+35,height+12,height+24);
    roofTrim=rect(-half+6,half-4,height-4,height-1)+rect(left+14,right-14,height+10,height+12);
  } else {
    roofShape += rect(left+9,left+23,height+6,height+20);
  }
  let joints='';
  if(detailed) {
    const bays=Math.max(2,Math.floor((height-top)/75));
    for(let i=1;i<=bays;i++) {
      const y=top+Math.floor((height-top)*i/(bays+1));
      joints+=rect(left-1,left+17,y,y+2)+rect(right-19,right+1,y+5,y+7);
      if(masonry) joints+=rect(left+3,left+5,y+2,y+7)+rect(right-9,right-7,y,y+5);
    }
  }
  if(district===2&&detailed)for(let x=left+7;x<right-4;x+=12) joints+=rect(x,x+1.5,top+8,height-16);
  let fine=column+rect(left,right,3,6)+rect(left,right,top-19,top-17);
  let inset=entrance, windows='', fixtures='', highlights='';
  if(shutter) {
    windows+=rect(doorX-doorW+3,doorX+doorW-3,8,windowH-3);
    for(let y=10;y<windowH-4;y+=6)fine+=rect(doorX-doorW+4,doorX+doorW-4,y,y+1.5);
    fixtures+=rect(panelL+5,panelL+15,13,35)+rect(panelR-15,panelR-5,13,35);
    highlights+=rect(panelL+8,panelL+12,26,32)+rect(panelR-12,panelR-8,26,32);
  } else if(gate) {
    for (let x=doorX-doorW+6;x<=doorX+doorW-5;x+=7)fine+=rect(x,x+2,8,windowH-6);
    fine+=rect(doorX-doorW+3,doorX+doorW-3,12,15)+rect(doorX-doorW+3,doorX+doorW-3,windowH-12,windowH-10);
    fixtures+=rect(panelL+2,panelL+9,16,24)+rect(panelR-9,panelR-2,16,24);
  } else {
    inset+=display(11,windowH-3);
    windows+=display(showCounter?27:16,windowH-6,2)+rect(doorX-doorW+3,doorX+doorW-3,27,windowH-4);
    fine+=rect(doorX-1,doorX+1,7,windowH-1);
    const step = lobby?8:district===6?8:12;
    for(const [a,b] of [displayL,displayR]) for(let x=a+step;x<b-3;x+=step)fine+=rect(x,x+1.5,showCounter?26:15,windowH-5);
    if (showCounter) fine+=display(23,26)+display(31,33);
    if (district===6) fine+=display(35,37);
    if(use==='post') {
      fixtures+=rect(panelR-10,panelR,10,31);
      highlights+=rect(panelR-8,panelR-2,25,27);
    } else if(use==='pharmacy') {
      const x=panelR-8;
      highlights+=rect(x-1,x+1,30,43)+rect(x-6,x-1,35,38)+rect(x+1,x+6,35,38);
    } else if(use==='produce'||use==='flowers'||use==='pantry'||use==='bakery'||use==='fish') {
      for(const [a,b] of [displayL,displayR]) for(let x=a+2;x<b-7;x+=8) {
        const y=showCounter ? 20 : 13;
        fixtures+=rect(x,x+7,y,y+5);
        highlights+=rect(x+1,x+5,y+5,y+7+((variant+x)&1));
      }
    } else if (ticket) {
      highlights+=display(40,42,3)+rect(panelL+1,panelL+6,15,37)+rect(panelR-6,panelR-1,15,37);
    } else if(use==='cloth') {
      fixtures+=display(21,24,2);
      highlights+=display(31,34,4)+display(36,38,6);
    } else {
      highlights+=display(38,40,4);
    }
    highlights+=rect(doorX+4,doorX+7,19,21);
  }
  if (district===6) {
    // Lanterns hang from the eaves; posts below are open, not scenery billboards.
    for(const x of [left+7,right-7]) {
      fixtures+=rect(x-5,x+5,top-29,top-20)+rect(x-1,x+1,top-34,top-14);
      highlights+=rect(x-2,x+2,top-27,top-23);
    }
  }
  if (use==='clock') {
    const y=height-26;
    inset+=rect(-10,10,y-9,y+8);
    highlights+=rect(-6,6,y-5,y+4);
    fine+=rect(0,1.5,y-2,y+4)+rect(1.5,4,y-2,y-.5);
  }
  const signWidth=lobby?Math.min(50,width):Math.min(width*.82,Math.max(44,style.label.length*8.6+10));
  const sign=rect(-signWidth/2,signWidth/2,top-15,top-2);
  if(district===3) highlights+=rect(-signWidth/2-5,-signWidth/2-2,top-15,top-3)+rect(signWidth/2+2,signWidth/2+5,top-15,top-3);
  return [
    {path:joints,color:mortar},{path:around,color:district===3?mortar:accent},{path:inset,color:recess},
    {path:windows,color:glass},{path:fixtures,color:accent},{path:fine,color:trim},{path:roofShape,color:roof},
    {path:roofTrim,color:trim},{path:rect(left,right,top-2,top),color:accent},{path:sign,color:recess},
    {path:highlights,color:warm,luminous:district===3||district===6},{path:'',color:trim},
  ];
}

export function runnerUrbanCanopy(style:RunnerUrbanStyle,half:number,height:number) {
  const { district, use }=style;
  const top=Math.min(87,Math.floor(height*.45));
  const roof=district===6 || use==='gate';
  const fabric=!roof&&(district===1||use==='bakery'||use==='cafe'||use==='tea'||use==='flowers');
  const center=roof||fabric?0:(use==='pharmacy'?half*.27:0);
  const width=roof?half+6:fabric?half-9:use==='garage'||district===2||district===3||district===9?half*.72:half*.47;
  return {x1:center-width,x2:center+width,zSpan:roof?3.7:fabric?3.4:district===3?2.9:2.4,high:top+5,low:top+(fabric?-3:1),fabric};
}
