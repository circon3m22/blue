import type { SahurArtProps } from './sahur-rig-types';

/*
 * The fighter is a polished wooden log, not a helmet with feet: the whole face
 * between brow and collar stays exposed. Each chief's silhouette comes from
 * its room: sluice teeth, furnace vents, officer's peak, diving bonnet, relays,
 * ranger's feather, and the antlered huntsman's crown.
 *
 * These are hand-pixelled metal/enamel pieces, NOT images or frame sheets.
 * Each plate compiles once, to one path per material. Origins are in the same
 * integer grid as the wooden rig. These parts ride the corresponding bones.
 */
type Paint = readonly [string,string,string,string,string,string];
type Cell = readonly [number, string];
type Plate = readonly Cell[];
type Pattern = readonly string[];
type Kit = { paint: Paint; helm: Pattern; badge: Pattern; rear: Pattern };
const chars='Xsmhab'; // outline, shade, main metal, lit edge, enamel, accent
const kit=(paint:Paint,helm:Pattern,badge:Pattern,rear:Pattern):Kit=>({paint,helm,badge,rear});
const kits: readonly Kit[] = [
  // Bronenosets: open crown, hard steel band, two chunky sloping cheek guards.
  kit(['#343a3b','#545d59','#7b8c81','#b7bbaa','#a58054','#dcbb7b'],
    ['XXXX...........XXXX','XhhhX.........XmmmX','XhmmXXXXXXXXXXXmmsX','XhmmmmmmhhhhmmmmmsX','XhmmmssssssssmmmmsX','XmsXXX.......XXXmsX','XssX...........XssX','XXXX...........XXXX'],
    ['XaaX','XbbX','.XX.'],['XX..XX','.XX.X.','..aa..','..XX..']),
  // Sluice: a silhouette of square dam teeth and a single brass keyhole.
  kit(['#373c32','#5d6651','#77846a','#a7aa83','#b58f58','#e7c688'],
    ['XXX....XXX....XXX','XbX....XbX....XaX','XaXXXXXXaXXXXXXaX','XhhmmmmmmmmmhhhX','XmmmmmmmmmmmmmmX','XsssssssXaXssssX','.XXXXXXXaXaXXXX.','.......XXX......'],
    ['.bb.','.ba.','.a..'],['XaaX','XmmX','XaaX','.XX.']),
  // Stoker: squared blackened casting and two embers behind a broad grille.
  kit(['#45322e','#6a4b3b','#9c6747','#be9264','#cb7640','#f0af66'],
    ['.XXXX.....XXXX.','.XbaX.....XbaX.','.XssXXXXXXXssX.','.XhmmmmmmmmhmXX','XXmmmmmmmmmmmssX','XhmmXabXabXmmmsX','XmmmXaaXaaXmmssX','XssssssssssssssX','.XXXXXXXXXXXXXX.'],
    ['.bb.','baab','.aa.'],['XssX','XaXX','XmmX','.XX.']),
  // Arsenal captain: broad stepped cap, officer's piping and brass cockade.
  kit(['#453332','#694545','#955a52','#c68568','#b68d55','#e5c181'],
    ['...XXXXXXXXX...','..XhhhhmmmmmXXX','.XmmmmmmmmmmsssX','XmmmmmmmmsssssX','XmmmmaammmssssX','.XaaaabaaaaaaaX','..XssssssssssXXX','...XXXXXXXXsssssX','...........XXXXX'],
    ['aa..','..aa','.bbb'],['XaaX','.aa.','.aa.','XaaX']),
  // Breakwater: solid bathysphere collar, open face and brassy side locks.
  kit(['#344248','#46616a','#628686','#a1b5a5','#af9358','#dcbd75'],
    ['.....XXXXXXXX..','...XXhhmmmaaXXX','.XXhhmmmaammmssX','XhhhmmmmmmmsssXsX','XmmmaaaaaaaaasssX','XmmaX.......XamsX','XmbsX.......XsbsX','XsssX.......XsssX','.XXX.........XXX.'],
    ['.bb.','bamb','.aa.'],['XhhX','XmmX','XaaX','XssX','.XX.']),
  // Reactor sovereign: square induction terminals, one small cyan emitter.
  kit(['#3d3442','#5e5263','#796681','#af9aac','#63a29d','#a9cebd'],
    ['XXX...........XXX','XbX.....XX....XbX','XaX....XbaX...XaX','XhXXXXXXaaXXXXXhX','XhmmmmmhaammmmhmX','XmmmmmmXbbXmmmmsX','XsssssssssssssssX','.XXXXXXXXXXXXXXX.'],
    ['.bb.','baab','.aa.'],['XaaX','XmXX','XaaX','.XX.']),
  // Preserve keeper: flattened felt, a squared brim and a single feather.
  kit(['#393c31','#57604b','#73815e','#aaa881','#b48351','#dac08a'],
    ['.XX............','.XbX...........','..XbX....XXXX..','...XaX..XhmmmXX','....XaXXhmmmmmsX','...XhhhhmmmmmssX','..XaaaaaaaaaaasX','XXhmmmmmmmmssssXX','XsssssssssssssssX','.XXXXXXXXXXXXXXX.'],
    ['...b','..bb','.bb.'],['XmmX','XhmX','XaaX','.XX.']),
  // High huntsman: forked ivory tines, stepped metal and one enamel jewel.
  kit(['#453833','#675748','#7e8271','#b8b49a','#b28e52','#e5cdab'],
    ['XX.............XX','XbX...........XbX','XbbXXX.....XXXbbX','.XbbaX.....XabbX.','..XbaX.....XabX..','...XaXXXXXXXaX...','..XhmmmmammmmX..','..XhmmmabaamsX..','..XssssssssssX..','...XXXXXXXXXX...'],
    ['b..b','.bb.','.aa.'],['XaaX','XaXX','XaaX','.XX.'])
];

// The reference jaw occupies x −12..12 and y −36..−27. Armour wraps its
// outside and starts across the waist only below the four white teeth.
const breast=['XXX...............XXX','XhhX.............XmmsX','XhmmX............XsmsX','XhmmX............XsmsX','XhmmmXXXXXXXXXXXmmmssX','XhhmmmmhhhhhhhmmmmsssX','.XXmmmmmmmmmmmmmmmsXX.','...XXsssssssssssXX...','.....XXXXXXXXXXX.....'];
const frontSide=['XXXX...............','XhhhX..............','XhmmX..............','XhmmX..............','XhmmXXXXXXXXXXXX...','XhmmmmmmhhhhhmmsX..','.XXmmmmmmmmmsssX..','...XXsssssssssX...','.....XXXXXXXXX....'];
const backStraps=['XXXX...........XXXX','XaaXX.........XXaaX','.XaaXX.......XXaaX.','..XaaaX.....XaaaX..','...XaaaX...XaaaX...','....XaaXXXXXaaX....','.....XaabbbaaX.....','....XXXaaaaaXXX....','..XXsssssssssssXX..','...XXXXXXXXXXXXX...'];
const rearMantle=['.XXXXhhhhhhhhhXXXX.','XhhmmmmmmmmmmmmmmsX','XhmmmmmmmmmmmmmmmsX','XhmmmmmmmmmmmmmmmsX','XhmmmmmmmmmmmmmmmsX','.XmmmmmmmmmmmmmmsX.','.XmmmmmmmmmmmmmmsX.','..XXsssssssssssXX..','....XXXXXXXXXXX....'];
const helmetBack=['..XhhhhhmX','..XmmmmmmX','..XmmmmssX','..XssmmssX','...XXXXXX.'];
const hinge=['.XXXXX','XhhmmX','XmmmsX','XammsX','.XssX.','..XX..'];
const shoulder=['.XXXXX','XhhmmmX','XhmmmsX','XhmmssX','.XsssX.','..XXX..'];
const guardShoulder=['.XXXX','XhhmmX','XhmmsX','XmmssX','.XXXX.'];
const greave=['.XXXX.','.XhmX.','.XmsX.','.XmsX.','..XX..'];
const port=['.XXXX.','XhmmhX','XmXXsX','.XssX.','..XX..'];

// Compose overlapping fragments into a tiny indexed grid at first use, then
// emit at most one compound path per paint. This is a geometry compiler, not a
// runtime texture or animation atlas: no decoded images, offscreen canvas, or
// per-frame builds. Bounds include all helms and both feet, independent of pose.
const compiled=new Map<string,Plate>();
function geometry(z:number,view:SahurArtProps['view'],part:SahurArtProps['part']):Plate{
  const side=view==='side',away=view==='away',back=view==='back',rear=away||back,quarter=view==='quarter';
  const key=z+'/'+part+'/'+(part==='body'||part==='armFar'?view:'all'), cached=compiled.get(key);if(cached)return cached;
  const w=64,h=102,pix=new Uint8Array(w*h),k=kits[z],boss=z!==0;
  function stamp(art:Pattern,ox:number,oy:number,sx=1){
    for(let i=0;i<art.length;i++)for(let j=0;j<art[i].length;j++){
      const c=chars.indexOf(art[i][j])+1;if(!c)continue;
      const x=Math.max(0,32+ox+Math.round(2*j*sx)),end=Math.min(w,32+ox+Math.round(2*(j+1)*sx));
      if(end<=x)continue;
      const row=(100+oy+2*i)*w;
      pix.fill(c,row+x,row+end);pix.fill(c,row+w+x,row+w+end);
    }
  }
  if(part==='legNear'||part==='legFar')stamp(greave,part==='legNear'?3:-15,-18);
  else if(part==='armFar'||part==='weapon')stamp(boss?shoulder:guardShoulder,part==='weapon'?15:side||away?-22:-26,-52);
  else{
    const profile=side||away;
    const helmWidth=Math.max(...k.helm.map(row=>row.length))*2;
    const narrow=profile ? .86 : 1;
    stamp(k.helm,-Math.round(helmWidth*narrow/2),-65-2*k.helm.length,narrow);
    if(rear)stamp(helmetBack,back?-10:-15,-76);
    if(side)stamp(hinge,-14,-74);
    const collarPattern=rear?(boss?rearMantle:backStraps):side?frontSide:breast;
    stamp(collarPattern,rear?-19:side?-17:-22,rear?(boss?-44:-45):-35);
    if(rear&&boss)stamp(k.rear,back?-4:-9,-38);
    else if(!rear)stamp(k.badge,side?0:quarter?2:-4,-25);
    if(boss&&z>=2)stamp(port,back?-18:away?-20:side?11:15,-46,side ? .75 : 1);
  }
  // Merge uninterrupted columns of equal-coloured horizontal runs. Adjacent
  // rectangles share edges; there are no antialiased gaps at the native scale.
  const paths=['','','','','',''];
  for(let y=0;y<h;y++)for(let x=0;x<w;){
    const c=pix[y*w+x],a=x++;if(!c)continue;
    while(x<w&&pix[y*w+x]===c)x++;
    let b=y+1;
    outer: for(;b<h;b++){
      for(let xx=a;xx<x;xx++)if(pix[b*w+xx]!==c)break outer;
      pix.fill(0,b*w+a,b*w+x);
    }
    paths[c-1]+='M'+(a-32)+' '+(y-100)+'h'+(x-a)+'v'+(b-y)+'h-'+(x-a)+'Z';
  }
  const made:Cell[]=[];paths.forEach((s,i)=>{if(s)made.push([i,s]);});compiled.set(key,made);return made;
}
export function SahurArmorPart({kind,view,part,zone}:SahurArtProps){
  if(kind!=='armored' && kind!=='boss')return null;
  const z=kind==='armored'?0:Math.min(7,Math.max(1,Math.floor(zone)||1));
  return <g data-sahur-armour={z}>{geometry(z,view,part).map(([i,d])=><path key={i} fill={kits[z].paint[i]} d={d}/>)}</g>;
}

// Mount to the torso, not the wrist: a chief can keep the club held while the
// shoulder port pulses. The active-frame decision belongs to the combat rig.
export function SahurBossPulse({view,zone}:Pick<SahurArtProps,'view'|'zone'>){
  if(zone<2)return null;
  const away=view==='away'||view==='back',sx=away?-1:1;
  const x=view==='back'?-12:view==='away'?-15:view==='side'?16:21;
  const down=view==='front'?4:away?-3:0;
  return <g transform={`translate(${x} ${-40+down}) scale(${sx} 1)`} data-sahur-boss-pulse="">
    <path d="M-3 -3h4v-3h4v3h4v2h6v3H9v2H6v3H3V4H0V2h-3Z" fill="#e79350"/>
    <path d="M-2 -2h4v-2h2v3h5v2H4v3H2V2h-4Z" fill="#ffe2a2"/>
    <path d="M-1 -1h5v2h-5Z" fill="#fff3cd"/>
  </g>;
}
