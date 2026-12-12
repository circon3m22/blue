import type {BirdKind} from './snow-wildlife';

type Ink=readonly [string,string];
type BirdInk={body:Ink[];feet:Ink[];folded:Ink[];alert:Ink[];
  wing:readonly [string,string,string,string];stretch:readonly [number,number]};

const birds:Record<BirdKind,BirdInk>={
  raven:{
    body:[
      ['#1d2835','M-31-3h8v-4h7v-4h11v-6h10v-6h14v4h6v5h7v4h-8v4h-8v7h-5v5h-21V4h-10V3h-11Z'],
      ['#344758','M-17-7h11v-5H4v-6h11v-2h6v4h-5v5h-7v7h-7v6H-8v-5h-9Z'],
      ['#495f73','M-12-5h7v-4h9v-5h5v5H5v4H0v5h-12Zm26-14h7v2h-7Z'],
      ['#283746','M-27-1h12v-3h6v4h-9v3h-9Zm15 3H3v2h-15Z'],
      ['#647283','M22-15h6v2h4v2h-9Z'],
      ['#151e29','M18-17h4v4h-4Zm9 6h5v2h-5Z'],
      ['#d3d5c9','M19-17h2v2h-2Z'],
    ],
    feet:[['#6f7376','M-4 3h3v7h6v2h-9Zm10-1h3v6h6v2H6Z'],['#37404a','M-5 10h10v2H-5Zm10-2h10v2H5Z']],
    folded:[['#263746','M-23-4h9v-6H4v3h5v6H5v3h-14v2h-14Z'],
      ['#45596d','M-16-5h17v2h-17Zm5 3H4v2h-15Zm-6 3H0v2h-17Z'],['#58697b','M-16-7h10v2h-10Z']],
    alert:[['#6a7e8d','M10-20h8v2h-8Zm-1 6h5v2H9Z']],
    wing:['#29384a','#43586d','#667c8d','#1b2938'],stretch:[1.02,.96],
  },
  owl:{
    body:[
      ['#42363d','M-26-4h7v-5h12v-5h5v-12h5v-7h5v6h10v-6h5v6h5v13h-4v8h-7v8h-10v4h-19V4h-13v-3h-3Z'],
      ['#8a6c58','M-22-3h9v-8h11v-4h4v-9h9v-3h7v3h6v12h-4v9h-5v5H7v4H-7V3h-11Z'],
      ['#ac896c','M-10-11h7v-3H5v8h8v7H4v3H-7V1h-10v-4h7Z'],
      ['#c5ac8b','M4-21h7v-4h8v4h6v9h-4v6H8v-4H3v-6h1Zm-5 14h6v5H1v5h-6v-8h4Z'],
      ['#6c4d48','M5-23h7v3H7v4H4Zm13 0h7v6h-3v-3h-4ZM-10-5h4v3h-4Zm-5 5h4v2h-4ZM-3-4h3v3h-3Z'],
      ['#f1bc69','M8-19h5v5H8Zm10 0h5v5h-5Z'],
      ['#302732','M10-18h2v3h-2Zm8 0h2v3h-2Zm-4 4h3v6h-4v-3h1Z'],
      ['#dfc197','M12-11h3v3h-3Z'],
    ],
    feet:[['#aa8c69','M-4 4h4v6h7v3H-4Zm12-1h4v6h6v3H8Z'],['#5d4944','M0 10h7v2H0Zm12-1h6v2h-6Z']],
    folded:[['#705451','M-21-6h7v-6h15v4h6v8H1v4h-18v-4h-4Z'],
      ['#98765d','M-17-7h10v-2h8v4h-8v3h-10Zm4 7H2v3h-15Z'],
      ['#bc9771','M-13-7h3v3h-3Zm6 4h3v3h-3Zm-9 4h4v2h-4Z']],
    alert:[['#e3c9a1','M4-23h6v3H4Zm17 0h5v3h-5Z'],['#ffe2a0','M8-19h2v2H8Zm11 0h2v2h-2Z']],
    wing:['#695254','#95745f','#d3ac83','#513f44'],stretch:[1.08,1.10],
  },
  ptarmigan:{
    body:[
      ['#77858f','M-24-2h6v-6h6v-6h12v-3h7v-8h14v4h6v6h5v3h-8v8h-6v7H9v4H-7V4h-12v-3h-5Z'],
      ['#c2d0d2','M-20-4h7v-7h8v-3H8v-8h13v6h4v5h-4v8h-7v4H7v5H-8V3h-10Z'],
      ['#f2efe1','M-13-9h8v-4H7v-2h4v-6h9v7h4v3h-6v7h-7v5H-4v-4h-9Z'],
      ['#e5e9e4','M-15-6h10v2H5v-5h8v4H8v5H-4v2h-10Z'],
      ['#5b6976','M-24-2h9v4h-8Zm42-15h4v3h-4Zm9 3h5v3h-5Z'],
      ['#b77870','M16-21h6v2h-6Z'],['#f5d6ae','M19-19h2v1h-2Z'],['#2a3440','M19-17h2v2h-2Z'],
    ],
    feet:[['#c4c9c1','M-8 3h6v5h6v4H-8Zm13 1h6v4h5v4H5Z'],
      ['#7b7975','M-6 9h9v2h-9Zm14 0h7v2H8Z']],
    folded:[['#e8e9df','M-18-5h7v-7H4v4h6v6H3v5h-15v-3h-6Z'],
      ['#c3d0d5','M-13-6h13v3h-13Zm3 4H4v2h-14Zm-4 3H0v2h-14Z'],['#f7f3e7','M-9-10H4v2H-9Z']],
    alert:[['#faf3dd','M11-22h8v2h-8Z'],['#a9615d','M15-22h7v2h-7Z']],
    wing:['#9eafb9','#d1dce0','#f4f0e2','#647785'],stretch:[.82,.80],
  },
};

const wingFrames=[
  [
    'M-6-4h12v-11H1v-10h-6v-7h-7v-6h-8v-5h-7v-5h-10v4h3v7h5v7h5v6h6v9h6v7h6Z',
    'M-30-43h5v6h7v5h7v6h6v8h4v10h-8v-9h-6v-8h-5v-6h-6v-6h-4Z',
    'M-26-37h4v5h6v5h7v7h4v6h-5v-7h-6v-5h-5v-5h-5Z',
    'M-35-44h3v6h4v6h-4v-6h-3Zm10 16h3v6h-3Zm7 6h4v7h-4Z',
  ],
  [
    'M-7-5H7v-13H2v-7h-11v-4h-9v-5h-13v-4h-13v4h4v6h7v6h7v5h10v6h9Z',
    'M-34-31h10v4h9v5h10v5h6v8h-10v-7h-10v-5h-7v-5h-8Z',
    'M-29-28h7v3h9v4h7v4h-5v-3h-8v-4h-10Z',
    'M-40-33h5v5h-5Zm7 6h6v4h-6Zm7 5h6v4h-6Zm9 5h6v4h-6Z',
  ],
  [
    'M-50 1h7v-5h13v-4h14v-4H5v4h5v8H4v5H-9v5h-15v4h-13v-3h-9V6h-4Z',
    'M-43 1h14v-4h12v-4H3v5h-8v5h-16v5h-16V5h-6Z',
    'M-35 1h13v-3h11v-3H1v3H-8v4h-12v3h-15Z',
    'M-46 5h10v4h-10Zm10 4h9v4h-9Zm11-3h9v3h-9Zm12-4h9v3h-9Z',
  ],
  [
    'M-8-7H6V4H1v8h-8v6h-9v6h-10v5h-16v-4h4v-7h7v-6h8V6h7V0h8Z',
    'M-34 20h8v-6h9V8h7V1H1v8h-7v6h-9v6h-11v4h-8Z',
    'M-27 21h7v-5h8v-5h6V6h4v6h-6v5h-8v5h-11Z',
    'M-40 24h9v4h-9Zm8-6h8v4h-8Zm10-6h7v4h-7Zm9-6h5v4h-5Z',
  ],
  [
    'M-9-7H6V5H2v10h-6v9h-7v7h-8v8h-9v5h-14v-4h5v-8h6v-8h6v-9h7V7h5V0h4Z',
    'M-32 31h6v-8h7v-8h6V8h5V0H3v11h-7v9h-7v8h-8v8h-13Z',
    'M-27 30h6v-7h6v-7h6V9h5v7h-5v8h-7v6h-11Z',
    'M-39 39h10v4h-10Zm7-8h8v5h-8Zm7-8h7v5h-7Zm7-8h6v5h-6Z',
  ],
] as const;

export const BIRD_ORIGIN={x:58,y:55};
type BirdFrames={idle:HTMLCanvasElement[];motion:HTMLCanvasElement[]};
const atlas=new Map<BirdKind,BirdFrames>();

function stamp(kind:BirdKind,frame:number,watching=false){
  const canvas=document.createElement('canvas');
  canvas.width=116;canvas.height=108;
  const c=canvas.getContext('2d')!,ink=birds[kind];
  c.translate(BIRD_ORIGIN.x,BIRD_ORIGIN.y);
  const draw=(items:Ink[])=>{
    for(const [color,d] of items){
      c.fillStyle=color;
      c.fill(new Path2D(d));
    }
  };
  if(frame>=0){
    c.save();
    c.translate(3,-7);
    c.scale(ink.stretch[0]*.78,ink.stretch[1]*.83);
    draw([[ink.wing[3],wingFrames[frame][0]],[ink.wing[0],wingFrames[frame][1]]]);
    c.restore();
  }else draw(ink.feet);
  draw(ink.body);
  if(frame>=0){
    c.save();
    c.scale(ink.stretch[0],ink.stretch[1]);
    draw(wingFrames[frame].map((d,i)=>[ink.wing[i],d]));
    c.restore();
  }else draw(ink.folded);
  if(watching)draw(ink.alert);
  return canvas;
}

export function birdSprites(kind:BirdKind){
  const saved=atlas.get(kind);
  if(saved)return saved;
  const frames={idle:[stamp(kind,-1),stamp(kind,-1,true)],motion:wingFrames.map((_,frame)=>stamp(kind,frame))};
  atlas.set(kind,frames);
  return frames;
}
