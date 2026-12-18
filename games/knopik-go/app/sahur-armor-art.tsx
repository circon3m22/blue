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
  // Bronenosets: sloped field helmet, staggered scales, no full back plate.
  kit(['#27323b','#48585c','#788e91','#bac6b5','#a37843','#ddbc7c'],
    ['......XXXXX','....XXhhhmmXX','...XhhmmmmmmmX','..XhmmmmsmmssmX','.XhmmmmsmmsssssX','.XmmmsmmssmmsssX','XhhhhhhmmmmmmmmXX','XmmssmssssssssssX','.XXsmXXXXXXXXssX','..XasX.......XX','..XXX'],
    ['hhmms','hmmmX','mmmsX','.msX.'],['XX..XX','aa..aa','.aXXa.','.XbbX.','..XX..']),
  // Sluice: patinated bronze, square dam battlements, brass keyhole.
  kit(['#283530','#47594b','#79836a','#bcb58c','#ce9754','#fae0a1'],
    ['..XXX...XXX...XXX','..XbX...XbX...XaX','..XaX..XXaXX..XaX','..XaXXXXaaaXXXXaX','..XahhmmmmmmmmaX','..XhmmssmaamssmX','..XmmssXabbXssmX','.XXhhmmmXaaXmmmXX','..XaaassssssaaaX','...XXXXXXXXXXXX'],
    ['.bbb.','.bXb.','..a..','..aa.'],['.aa.','a..a','a..a','.aa.']),
  // Stoker: a blackened casting with an ember glowing behind the grate.
  kit(['#322c30','#554039','#a26743','#d8a56a','#ea783e','#ffe7a4'],
    ['..XXXXX...XXXX','..XaaaX...XaaX','..XmsmX...XsmX','..XssmXXXXXssX','..XssshhhhmssXX','.XhmmmmmmmmmsssX','.XhmXXmXXXXXmssX','.XhmabmabambmssX','.XmmXXmXXXXXsssX','XXhhmmmhhhhmmssXX','.XXssssssssssssX','..XXX........XX'],
    ['.bbb.','bbbab','aabaa','aXaXa'],['.XaaX.','.XmXX.','.XsaX.','.XmmX.']),
  // Arsenal captain: burgundy forage cap, pale piping and brass cockade.
  kit(['#312831','#59434a','#a05e59','#e2a38a','#bc9358','#f4e3a8'],
    ['...XXXXXXXXX','..XhhmmmmmmmXXX','.XhmmmmmmmsmmmssX','XhmmmmmmssmmssssX','XhmmmXXmmmmsssssX','.XmmXbbXmmmmssXX','..XaaabaaaaaaaX','..XsssssssssssXXX','...XXXXssssssssssX','.......XXXXXXXXXX'],
    ['aaa..','..aaa','aaa..','..aaa'],['XaaX','.aa.','.aa.','XaaX']),
  // Breakwater: solid bathysphere collar, dark window and bolted side ears.
  kit(['#213744','#3a6071','#6b9396','#b9d1c0','#caac67','#f4dda1'],
    ['......XXXXXX','....XXhhaammXX','...XhhmmaammmmX','..XhmmmammmsmmmX','.XhmmmaammmssmsX','.XhmmmmmmmmssssX','XXhhhhaaaaahhmmXX','XmsaXXhmmmmmXXasX','XmsbX........XbmX','XmsaX........XamX','.XXsX........XsX','..XsX........XsX','..XXX........XXX'],
    ['.XbX.','XbmbX','.XaX.','..a..'],['XhhhX','XmsmX','XasaX','XmsmX','XasaX','XXXXX']),
  // Reactor sovereign: asymmetric violet induction prongs with a cyan core.
  kit(['#302639','#504256','#806684','#c6a9bc','#60b6b4','#bdf2da'],
    ['..XXX........XXX','..XbX........XbX','..XaX..XXXX..XaX','..XhX..XbaX..XhX','..XhXXXXaaXXXXhX','..XmXhhhaahhmXmX','..XmmsmmaamsmmmX','..XssmmXbbXmsmsX','.XXmhhhXaammmmXX','..XmmmaaasssssX','...XXXXXXXXXXX'],
    ['..b..','.bab.','babaX','.bab.','..a..'],['.bab.','.mam.','aaXaa','XaaaX']),
  // Preserve keeper: leaf-green felt, wide folded brim, barred ochre feather.
  kit(['#27382f','#475646','#748458','#b6ba80','#c58b4f','#f3d9a1'],
    ['..XX','..XbX','..XXaX....XXX','...XbbX.XXhmmXX','....XaaXhmmmmssX','.....XbXmmmsmssX','....XhammmsssssX','....XaaaaaaaaasX','.XXXhmmmmmmmsssXXX','XhhmmmmsssssssssssXX','.XXXXssssssXXXXXXXX','.....XXXXXX'],
    ['...b.','..ab.','.ab..','ab...'],['XmssX','XhmmX','XaaXX','.XX..']),
  // High huntsman: forked ivory tines, stepped crown and enamel brow jewel.
  kit(['#302b2c','#544a47','#7f8473','#b7b9a2','#c89753','#f5dac0'],
    ['.XX...........XX','.XbX.........XbX','XXbX.XX...XX.XbXX','XbbaXXbX.XbaXabX','..XbbaX...XabbX','...XbaX...XbaX','...XamXXXXXaaX','...XhmmmaammmX','..XhhhmmabammhX','..XaaamXbbXaaaX','..XsmsssaaasssX','...XXXXXXXXXXX'],
    ['b...b','ab.ba','.aaa.','..b..'],['ba.ab','ba.ab','.aaa.','..a..'])
];

// Collar sides and stepped hem follow the curve of the trunk; front has a
// raised poleyn-like breastplate, rear only cross-straps for the ordinary guard.
const breast=['XXhhmmXX.....XXmmmXX','XhmmmmmmXXXXXmmmmmmsX','.XmshhhhmmmmmhhhmsmsX','..XbmmmmhmmmmmmsmbsX','..XhmmmhhmmmmssmmssX','...XmmmhmmmmmmsmsXX','...XXhhhmmmmmmssXX','.....XXmmmssssXX','.......XXXXXXX'];
const frontSide=['XXhhmmXX.....XX','XhmmmmmmXXXXXmmX','.XmsmmmhhmmmmsmX','..XsmssmmmmhmmmsX','...XXmmmmmhmmbssX','.....XmsmmmmmssX','......XXhhhmmmX','........XXsssX','..........XXX'];
const backStraps=['.XX...........XX.','.XaaX.......XaXX.','..XsaaX...XaaX...','....XsaXXaasX....','......XbhbX......','....XaasXXaaX....','..XaassX..XsaaX..','.XXsssXXXXXXassX.','..XaaaaaasssssaX.','...XXXXXXXXXXXX..'];
const rearMantle=['.XXhhmmXXXXhhmmXX.','XhhmmmmmhhmmmmsmmX','XmmhmmmmmmmmmssmsX','.XmmmhmmmmssmmmsX.','.XssmmhhmmssmmssX.','..XmsmmmhmmmsssX..','..XsmssmmmsmmmsX..','...XssssmmmssmX...','.....XsssmmssX....','......XXssXX......','........XX........'];
const helmetBack=['...XhmmmsX','..XhmmsmmsX','..XmmsasssX','..XmsXaXssX','...XXaXXssX','....XaaXXX','.....XX'];
const hinge=['.XXXXX','XhhmmX','XmbasX','XmamsX','.XssX.','..XaX.','..XsX.','..XX..'];
const shoulder=['..XXXX','.XhhmmX','XhmmmmsX','XmmmmssX','.XbhmsX','..XssX','...XX'];
const greave=['.XXXX','.XhmX','XhmsX','XamsX','XsmXX','.XX'];
const port=['.XXXX.','XhmmhX','XmXXmX','XmXXsX','.XssX.','..XX..'];
const trimBack=['XXXXXX','XhmmXX','.XssX.','..XX..'];

// Compose overlapping fragments into a tiny indexed grid at first use, then
// emit at most one compound path per paint. This is a geometry compiler, not a
// runtime texture or animation atlas: no decoded images, offscreen canvas, or
// per-frame builds. Bounds include all helms and both feet, independent of pose.
const compiled=new Map<string,Plate>();
function geometry(z:number,view:SahurArtProps['view'],part:SahurArtProps['part']):Plate{
  const side=view==='side',away=view==='away',back=view==='back',rear=away||back,quarter=view==='quarter';
  const key=z+'/'+part+'/'+(part==='body'?view:'all'), cached=compiled.get(key);if(cached)return cached;
  const w=64,h=100,pix=new Uint8Array(w*h),k=kits[z],boss=z!==0;
  function stamp(art:Pattern,ox:number,oy:number,sx=1){
    for(let i=0;i<art.length;i++)for(let j=0;j<art[i].length;j++){
      const c=chars.indexOf(art[i][j])+1;if(!c)continue;
      const x=32+ox+Math.round(2*j*sx),end=32+ox+Math.round(2*(j+1)*sx);
      const row=(100+oy+2*i)*w;
      pix.fill(c,row+x,row+end);pix.fill(c,row+w+x,row+w+end);
    }
  }
  if(part==='legNear'||part==='legFar')stamp(greave,part==='legNear'?2:-10,-21);
  else if(part==='armFar'||part==='weapon')stamp(shoulder,part==='weapon'?8:-19,-49);
  else{
    const profile=side||away;
    stamp(k.helm,profile?-15:-18,(z===4?-65:-67)-2*k.helm.length,profile ? .88 : 1);
    if(rear)stamp(helmetBack,back?-10:-12,-81);
    if(side)stamp(hinge,-13,-77);
    if(quarter)stamp(['ss','sss','.ss','.s'],-15,-74);
    if(!rear && z===0)stamp(['hh'],side?5:-11,side?-73:-74);
    stamp(rear?(boss?rearMantle:backStraps):side?frontSide:breast,rear?-18:side?-14:-20,rear?-45:-37);
    if(rear&&boss)stamp(k.rear,back?-6:-10,-41);
    else if(!rear)stamp(k.badge,side?6:quarter?3:-4,-32,side ? .66 : 1);
    if(boss&&z>=2)stamp(port,back?-15:away?-12:side?11:13,-46,side ? .75 : 1);
    if(rear&&!boss)stamp(trimBack,back?-5:-8,-36);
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
  const x=view==='back'?-9:view==='away'?-6:view==='side'?16:19;
  const down=view==='front'?4:away?-3:0;
  return <g transform={`translate(${x} ${-40+down}) scale(${sx} 1)`} data-sahur-boss-pulse="">
    <path d="M-3 -3h4v-3h4v3h4v2h6v3H9v2H6v3H3V4H0V2h-3Z" fill="#e79350"/>
    <path d="M-2 -2h4v-2h2v3h5v2H4v3H2V2h-4Z" fill="#ffe2a2"/>
    <path d="M-1 -1h5v2h-5Z" fill="#fff3cd"/>
  </g>;
}
