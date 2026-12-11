import {UltraWindowLight} from './ultra-room-lighting';
import {ultraHomeSources} from './ultra-light-sources';
import {isPremiumApartment,PremiumApartmentWindows,PremiumFloorTile,PremiumWallTile,PremiumRoomDecor} from "./premium-apartment-art";
import {UltraWorldPass,ApartmentThemeDecor} from "./skyline-world-art";
import {useGraphicsQuality} from "./use-graphics-quality";
import {LowApartmentGround,WorldDepthPass} from "./quality-world-art";
import { APARTMENT_PALETTES } from "./apartment-artwork";
import { ApartmentRug } from "./apartment-furniture";
import { HOME_ROOMS,HOME_CORRIDORS,HOME_LIGHTS,HOME_BOUNDS,HOME_SOLIDS } from "./apartment-world";
import { HOME_DOORWAYS,homeDoorRenderPose } from "./home-doors";
import { HOME_MATERIALS,HomeMaterialTheme,MaterialPanel } from "./apartment-materials";
import type { ThemeId } from "./cosmetic-engine";
import {ApartmentLightPass} from "./world-lighting-art";
const INK="#343041";
function BigWindow({x,theme,prefix,second=false}:{x:number;theme:ThemeId;prefix:string;second?:boolean}){
 const p=APARTMENT_PALETTES[theme],m=HOME_MATERIALS[theme],night=(theme==="night"||theme==="observatory");
 return <g transform={`translate(${x} 51)`} data-home-big-window="">
  <defs><clipPath id={`${prefix}-glass`}><rect x="14" y="13" width="142" height="80"/></clipPath></defs>
  <path d="M-4-3h178v7H-4Zm9 10h160v93H5Z" fill={m.shade}/><path d="M8 8h154v90H8Z" fill={m.light}/><path d="M12 11h146v84H12Z" fill={m.body}/>
  <g clipPath={`url(#${prefix}-glass)`}><rect x="14" y="13" width="142" height="80" fill={p.sky}/>
   {night?<>{second&&<path data-home-moon="" d="M116 20h16v5h-7v11h7v5h-16v-5h-5V25h5Z" fill="#f2deb4"/>}<path d="M27 24h3v3h-3Zm25-7h2v2h-2Zm35 14h3v3h-3Zm54-9h2v2h-2Z" fill="#fff0bd"/></>:<><path d="M21 24h24v4h9v8H15v-8h6Zm72 8h27v4h11v8H83v-8h10Z" fill="#f4f2df"/><path d="M21 32h29v3H21Zm69 8h34v3H90Z" fill="#d3e4df"/>{!second&&<><path data-home-sun="" d="M116 18h14v4h4v14h-4v4h-14v-4h-4V22h4Z" fill="#f2d897"/><path d="M118 21h10v2h-10Z" fill="#fff0bf"/></>}</>}
   {second?<g data-home-window-view="park"><path d="M16 66h31V49h24v17h25V55h37v11h25v29H16Z" fill={night?"#405365":"#9eb7aa"}/><path d="M42 48h34v4H42Zm50 6h45v4H92Z" fill={night?"#314456":"#779a92"}/><path d="M47 57h5v5h-5Zm12 0h5v5h-5Zm38 6h6v5h-6Zm13 0h6v5h-6Zm13 0h6v5h-6Z" fill={night?"#d2b97f":"#dfe3c4"}/><path d="M14 80h142v15H14Z" fill={night?"#314c4b":"#7c9d79"}/>{[31,85,137].map((x,i)=><g key={x} transform={`translate(${x} ${76-i%2*8})`}><path d="M-2-5h4v19h-4Z" fill={night?"#5b6060":"#8d8062"}/><path d="M-8-24H8v4h6v6h4v13h-6v5h-24v-5h-6v-13h4v-6h6Z" fill={night?"#49685b":"#719b71"}/><path d="M-7-22H7v4H1v4h-12v-4h4Z" fill={night?"#6b8270":"#a1bd83"}/></g>)}</g>:<g data-home-window-view="courtyard">{[0,1,2,3,4].map(i=><g key={i} transform={`translate(${12+i*32} ${47+((i+(second?1:0))%3)*8})`}><path d="M0 0h27v52H0Z" fill={night?i%2?"#364256":"#475269":i%2?"#a2bcb5":"#c5c8b0"}/><path d="M-2-3h31v5H-2Z" fill={night?"#25364b":"#7d9c98"}/>{[0,1,2].map(k=><path key={k} d={`M4 ${7+k*11}h6v6H4Zm12 0h6v6h-6Z`} fill={night?(i+k)%2?"#e1bf7f":"#586d81":"#678f96"}/>)}<path d="M4 42h18v3H4Z" fill={night?"#697786":"#f2e8cb"}/></g>)}</g>}
   <path d="M14 83h142v10H14Z" fill={night?"#243a43":"#648f75"}/><path d="M18 78h23v6H18Zm78 0h28v6H96Z" fill={night?"#355554":"#86ac83"}/>
   <path d="M20 16h40L21 73h-1Zm78 0h11L59 89H48Z" fill="#eff9ec" opacity={night?".10":".25"}/>
  </g>
  <path d="M82 11h6v84h-6Zm-70 38h146v5H12Z" fill={m.light}/><path d="M84 12h2v81h-2Zm-70 39h67v1H14Z" fill={m.shine}/><path d="M89 59h4v9h-4Z" fill={m.metal}/>
  <path d="M-6 2h13v34H3v31H0v32h-13V64h4V32h3Zm170 0h13v30h4v32h4v35h-13V67h-3V36h-5Z" fill={p.sofa}/><path d="M-4 4h3v31h-3v30h-3v31h-3V64h3V33h3Zm176 0h3v31h3v29h3v32h-3V66h-3V35h-3Z" fill={p.soft}/><path d="M-12 66H1v4h-13Zm184 0h14v4h-14Z" fill={m.metal}/>
  <path d="M1 96h168v9H1Z" fill={m.shade}/><path d="M-2 95h174v5H-2Z" fill={m.light}/><path d="M1 95h168v1H1Z" fill={m.shine}/>
  <path d="M20 109h129v25H20Z" fill={p.trim}/>{[0,1,2,3,4,5,6,7].map(i=><g key={i}><path d={`M${25+i*15} 111h10v21h-10Z`} fill={p.top}/><path d={`M${26+i*15} 112h2v18h-2Z`} fill={m.light}/></g>)}<path d="M15 115h5v5h-5Zm134 0h5v5h-5Z" fill={m.metal}/>
  <path d="M121 78h21v16h-21Z" fill={p.rug}/><path d="M119 77h25v5h-25Z" fill={m.light}/><path d="M129 58h5v20h-5Zm-11 7h11v8h-11Zm16-7h10v9h-10Z" fill="#63896a"/><path d="M127 55h8v8h-8Z" fill={theme==="emerald"?"#e0ca82":"#d88b7a"}/>
  <path d="M32 84h28v9H32Z" fill={p.sofa}/><path d="M35 82h24v3H35Zm4 6h16v1H39Z" fill={m.light}/>
 </g>;
}
function BasementHatch({theme}:{theme:ThemeId}){const m=HOME_MATERIALS[theme];return <g transform="translate(840 696)" data-home-basement-hatch="">
 <path d="M-51-30H51v64H-51Z" fill="#1c3039"/><path d="M-48-27h96v3h-96Zm0 56h96v3h-96Z" fill="#b8bd8d"/>
 <g data-home-hatch-opening="" display="none"><path d="M-46-25h92v54h-92Z" fill="#101f2b"/><path d="M-29-21h6v47h-6Zm52 0h6v47h-6ZM-23-12h46v4h-46Zm0 13h46v4h-46Zm0 13h46v4h-46Z" fill="#b3c5b0"/></g>
 <g data-home-hatch-lid=""><path d="M-46-25h92v54h-92Z" fill={INK}/><path d="M-42-21h84v46h-84Z" fill={m.mid}/><MaterialPanel x={-37} y={-17} w={74} h={36}/><path d="M-26-15h4v30h-4Zm17 0h4v30h-4Zm-13 5h13v3h-13Zm0 9h13v3h-13Zm0 9h13v3h-13ZM14-11h8V2h8L18 15 6 2h8Z" fill="#e3e8c6"/><path d="M-38-20h8v4h-8Zm68 0h8v4h-8Zm-68 39h8v4h-8Zm68 0h8v4h-8Z" fill={m.metal}/></g>
 <path d="M-59-57H59v24H-59Z" fill="#20343d"/><path d="M-56-54H56v1H-56Z" fill="#b9d3bd"/><text y="-40" textAnchor="middle" fontSize="13" fill="#e8edcf">ПОДЗЕМЕЛЬЕ</text><path d="M-55 37H55v17H-55Z" fill="#263e43"/><text y="49" textAnchor="middle" fontSize="11" fill="#e1d3a7">ВЫБРАТЬ ЗОНУ</text>
 </g>;}

function SideDoorLeaf({theme,length}:{theme:ThemeId;length:number}){
 const m=HOME_MATERIALS[theme],panel=(length-28)/2;
 return <g data-home-side-door="">
  <path d={`M-3-5h${length+6}v18H-3Z`} fill={m.shade}/>
  <path d={`M-3-9h${length+6}V9H-3Z`} fill={m.shade}/><path d={`M0-7h${length}V7H0Z`} fill={m.body}/>
  <path d={`M1-7h${length-2}v2H3V5H1Z`} fill={m.light}/><path d={`M2 6h${length-3}v2H2Z`} fill={m.shade}/>
  {[10,length/2+4].map((x,i)=><g key={i} transform={`translate(${x} 0)`}>
   <rect x="-2" y="-5" width={panel+4} height="10" fill={m.shade}/><rect y="-3" width={panel} height="6" fill={theme==="mint"?m.light:theme==="soda"?m.glass:m.mid}/>
   {theme==="bath"?<path d={`M5-3h2v6H5Zm10 0h2v6h-2Z`} fill={m.shade}/>:theme==="soda"?<path d={`M2-3h8L7 3H0Zm14 0h4l-3 6h-4Z`} fill={m.shine} opacity=".6"/>:theme==="emerald"?<path d={`M${panel/2}-3l5 3-5 3-5-3Z`} fill={m.metal}/>:<path d={`M2-2h${panel-4}v1H2Zm5 4h${panel-12}v1H7Z`} fill={theme==="mint"?m.mid:m.light}/>}
  </g>)}
  <path d={`M${length-19}-12h13v4h-13Zm0 20h13v4h-13Z`} fill={m.shade}/><path d={`M${length-18}-12h10v2h-10Zm0 20h10v2h-10Z`} fill={m.metal}/><path d={`M${length-10}-11h3v6h-3Zm0 16h3v6h-3Z`} fill={m.metal}/><path d={`M${length-17}-12h8v1h-8Z`} fill={m.shine}/>
  <path d="M-3-12h8v4h-8Zm0 20h8v4h-8Z" fill={m.metal}/><path d="M-2-12h6v1h-6Zm0 20h6v1h-6Z" fill={m.shine}/>
 </g>;
}
export function HomeDoorsArtwork({theme}:{theme:ThemeId}){const m=HOME_MATERIALS[theme];return <HomeMaterialTheme.Provider value={theme}>{HOME_DOORWAYS.map((d,i)=>{const pose=homeDoorRenderPose(i,0);return <g key={d.id} data-home-door-object={d.id} data-home-prop-y={pose.depth} transform="scale(1 .82)"><g data-home-door-shadow={d.id} transform={pose.shadow}><path d={`M0-8h${d.length}v${d.axis==="x"?22:30}H0Z`} fill="#17273544"/></g><g data-home-door-leaf={d.id} data-home-door-projection={d.axis==="x"?"plan":"elevation"} transform={pose.leaf}>
 {d.axis==="x"?<SideDoorLeaf theme={theme} length={d.length}/>:<><path d={`M0-72h${d.length}V0H0Z`} fill={m.shade} stroke={m.shade} strokeWidth="4" vectorEffect="non-scaling-stroke"/><MaterialPanel x={3} y={-69} w={d.length-6} h={65}/><path d={`M6-69h${d.length-12}v2H6ZM5-3h${d.length-10}v3H5Z`} fill={m.light}/><path d={`M${d.length-15}-36h7v15h-7Z`} fill={m.shade}/><path d={`M${d.length-17}-33h13v4h-13Zm4 2h4v9h-4Z`} fill={m.metal}/><path d={`M${d.length-16}-33h11v1h-11Z`} fill={m.shine}/><path d="M-2-61h6v10h-6Zm0 37h6v10h-6Z" fill={m.metal}/>{d.id==="exit"&&<><path d={`M${d.length/2-13}-59h26v13h-26Z`} fill={m.shade}/><path d={`M${d.length/2-9}-55h18v4h-18Z`} fill={m.metal}/></>}</>}
 </g>{d.axis==="y"&&<><path data-home-door-edge={d.id} d={pose.edge} fill={m.mid} stroke={m.shade} strokeWidth="1"/><path data-home-door-cap={d.id} d={pose.cap} fill={m.light} stroke={m.shade} strokeWidth="1"/></>}</g>;})}</HomeMaterialTheme.Provider>;}
export function ApartmentRoomsArtwork({prefix,theme}:{prefix:string;theme:ThemeId}) {
 const quality=useGraphicsQuality();
 if(quality==="low")return <><LowApartmentGround night={(theme==="night"||theme==="observatory")}/>{isPremiumApartment(theme)&&<PremiumApartmentWindows theme={theme} simple/>}</>;
 const premium=isPremiumApartment(theme),p=APARTMENT_PALETTES[theme],m=HOME_MATERIALS[theme],night=(theme==="night"||theme==="observatory"),tile=theme==="mint"||theme==="emerald";
 return <HomeMaterialTheme.Provider value={theme}><g data-apartment-theme={theme}>
 <defs>
  <pattern id={`${prefix}-home-planks`} width="96" height="40" patternUnits="userSpaceOnUse"><rect width="96" height="40" fill={p.floor}/>{premium?<PremiumFloorTile theme={theme}/>:tile?<><path d="M0 0h96v2H0Zm0 20h96v2H0Zm0 0h2v40H0Zm48 0h2v40h-2Z" fill={p.seam}/><path d="M4 4h40v1H5v11H4Zm48 20h40v1H53v11h-1Z" fill={p.top} opacity=".6"/><path d="M22 7h4v6h-4Zm48 20h4v6h-4Z" fill={p.trim}/></>:<><path d="M0 0h96v2H0Zm0 20h96v2H0Zm32 0h2v20h-2Zm39 20h2v20h-2Z" fill={p.seam}/><path d="M3 3h27v1H3Zm35 0h54v1H38Zm-34 20h63v1H4Zm70 0h18v1H74Z" fill={p.top} opacity=".7"/><path d="M6 8h18v1H6Zm8 4h12v1H14Zm30-4h28v1H44Zm5 4h14v1H49Zm-38 18h30v1H11Zm42 4h12v1H53Z" fill={p.seam} opacity=".6"/><path d="M79 10h7v2h-7Zm-55 20h5v2h-5Z" fill={p.wood} opacity=".15"/></>}</pattern>
  <pattern id={`${prefix}-home-tiles`} width="48" height="48" patternUnits="userSpaceOnUse"><rect width="48" height="48" fill={night?"#536476":p.trim}/><path d="M0 0h48v2H0Zm0 0h2v48H0Z" fill={p.seam}/><path d="M4 4h40v2H6v38H4Z" fill={p.top} opacity=".7"/><path d="M19 15h10v4h4v10h-4v4H19v-4h-4V19h4Z" fill={p.floor}/><path d="M21 19h6v2h-6Z" fill={p.top}/></pattern>
  <pattern id={`${prefix}-home-marble`} width="80" height="64" patternUnits="userSpaceOnUse"><rect width="80" height="64" fill={night?"#536170":p.floor}/><path d="M0 0h80v2H0Zm0 0h2v64H0Z" fill={p.seam}/><path d="M8 12h20v2h-8v5h-7v7h-2v-9h7v-3H8Zm38 15h17v2h-7v8h-4v8h-2V35h4v-6h-8Z" fill={p.top} opacity=".5"/><path d="M4 4h72v1H5v54H4Z" fill={p.top} opacity=".35"/></pattern>
  <pattern id={`${prefix}-home-wall`} width="32" height="40" patternUnits="userSpaceOnUse"><rect width="32" height="40" fill={p.wall}/>{premium?<PremiumWallTile theme={theme}/>:theme==="bath"?<><path d="M0 0h32v2H0Zm0 13h32v2H0Zm0 26h32v2H0Z" fill={p.trim}/><path d="M3 5h17v1H3Zm7 13h20v1H10Zm-6 13h18v1H4Z" fill={p.top}/></>:tile?<><path d="M0 0h32v2H0Zm0 20h32v2H0Zm0 0h2v40H0Zm16 0h2v40h-2Z" fill={p.trim}/><path d="M5 5h6v3H5Zm16 22h7v3h-7Z" fill={p.soft} opacity=".5"/></>:<><path d="M5 0h2v40H5Zm21 0h2v40h-2Z" fill={p.trim}/><path d="M13 12h5v2h-5Zm0 17h5v2h-5Z" fill={p.top} opacity=".5"/></>}</pattern>
 </defs>
 <rect x={HOME_BOUNDS.x-16} y="0" width={HOME_BOUNDS.w+32} height={HOME_BOUNDS.h+80} fill={night?"#182330":"#242b35"}/>
 {HOME_ROOMS.map(r=>{const bottom=r.y+r.h,top=r.y===160?48:r.y-64,surface=r.id==="hall"||r.id==="laboratory"?"tiles":r.id==="vault"?"marble":"planks";return <g key={r.id} data-home-room={r.id}>
  <rect x={r.x-8} y={top-4} width={r.w+16} height={bottom-top+16} fill={INK}/><rect x={r.x} y={r.y} width={r.w} height={r.h} fill={`url(#${prefix}-home-${surface})`}/><rect x={r.x-3} y={top} width={r.w+6} height={r.y-top-3} fill={`url(#${prefix}-home-wall)`}/><path d={`M${r.x-3} ${top}h${r.w+6}v5h-${r.w+6}Zm3 ${r.y-top-13}h${r.w}v7h-${r.w}Z`} fill={p.wood}/><path d={`M${r.x} ${r.y-6}h${r.w}v2h-${r.w}Zm-4 7h4v${r.h}h-4Zm${r.w+4} 0h4v${r.h}h-4Zm-${r.w} ${r.h}h${r.w}v4h-${r.w}Z`} fill={p.top}/><path d={`M${r.x+3} ${r.y+4}h${r.w-6}v6H${r.x+3}Z`} fill="#17263833"/>
  {r.id!=="living"&&r.id!=="bar"&&<><path d={`M${r.x+135} ${top+15}h154v24H${r.x+135}Z`} fill={m.shade}/><path d={`M${r.x+138} ${top+17}h148v2H${r.x+138}Z`} fill={m.metal}/><text x={r.x+r.w/2} y={top+32} textAnchor="middle" fontSize="12" fill={m.shine} letterSpacing="1">{r.name.toLocaleUpperCase("ru-RU")}</text></>}
 </g>;})}
 {HOME_CORRIDORS.map((c,i)=><g key={i}><rect data-home-corridor={i} x={c.x} y={c.y} width={c.w} height={c.h} fill={`url(#${prefix}-home-planks)`}/>{c.w>c.h?<><path d={`M${c.x-6} ${c.y-8}h${c.w+12}v8h-${c.w+12}Z`} fill={m.shade}/><path d={`M${c.x-4} ${c.y-7}h${c.w+8}v2h-${c.w+8}Z`} fill={m.light}/><path d={`M${c.x-6} ${c.y}h6v${c.h}h-6Zm${c.w+6} 0h6v${c.h}h-6Z`} fill={m.body}/><path d={`M${c.x-3} ${c.y}h3v${c.h}h-3Zm${c.w+3} 0h3v${c.h}h-3Z`} fill={m.light}/><path d={`M${c.x} ${c.y+10}h${c.w}v3h-${c.w}Zm0 ${c.h-20}h${c.w}v3h-${c.w}Z`} fill={m.metal}/></>:<g data-home-side-frame=""><rect x={c.x-4} y={c.y} width={c.w+8} height={c.h} fill={m.light} opacity=".18"/>{[c.y-12,c.y+c.h].map(y=><g key={y}><rect x={c.x-7} y={y-2} width={c.w+14} height="16" fill={m.shade}/><rect x={c.x-5} y={y} width={c.w+10} height="12" fill={m.body}/><path d={`M${c.x-4} ${y}h${c.w+8}v2h-${c.w+8}Zm0 9h${c.w+8}v2h-${c.w+8}Z`} fill={m.light}/><path d={`M${c.x+2} ${y+4}h${c.w-4}v3h-${c.w-4}Z`} fill={m.metal}/></g>)}</g>}</g>)}
 {quality==="ultra"&&<UltraWorldPass prefix={prefix} rooms={HOME_ROOMS} casters={HOME_SOLIDS} night={night} surface={theme==="skyline"||theme==="emerald"||theme==="bath"||theme==="observatory"?"polished":"wood"} lights={ultraHomeSources(theme)}/>}
 {premium?<><PremiumApartmentWindows theme={theme}/><PremiumRoomDecor theme={theme} simple={quality==="medium"}/></>:<><ApartmentThemeDecor theme={theme} detail={quality==="medium"?1:quality==="ultra"?4:2}/><BigWindow x={505} theme={theme} prefix={`${prefix}-window-west`}/><BigWindow x={711} theme={theme} prefix={`${prefix}-window-east`} second/></>}
 {quality!=="ultra"&&!night&&<g opacity={theme==="bath"?".06":".12"}><path d="M520 160h142l32 166H493Z" fill="#fff1cf"/><path d="M726 160h142l28 166H699Z" fill="#fff1cf"/><path d="M588 160h5l-1 166h-5Zm206 0h5v166h-5Z" fill={p.sky}/></g>}
 {quality!=="ultra"&&night&&<path d="M525 160h130l25 100H505Zm206 0h130l25 100H710Z" fill="#869abb" opacity=".09"/>}
 <g data-home-bar-rug=""><path d="M112 398h173v160H112Z" fill={m.shade}/><path d="M116 402h165v152H116Z" fill={m.metal}/><path d="M122 408h153v140H122Z" fill={p.rug}/><path d="M129 415h139v126H129Z" fill={m.fabric}/>{[0,1,2,3,4].map(i=><path key={i} d={`M136 ${423+i*26}h125v2H136Z`} fill={m.stitch} opacity=".55"/>)}<path d="M185 454h24v4h5v24h-5v4h-24v-4h-5v-24h5Z" fill={m.stitch}/></g>
 {!premium&&<g transform="translate(452 52)"><ApartmentRug p={p} spa={theme==="mint"}/></g>}
 <g transform="translate(0 -36)"><path d="M160 882h178v113H160Z" fill={m.shade}/><path d="M164 886h170v105H164Z" fill={m.stitch}/><path d="M172 894h154v89H172Z" fill={m.fabric}/>{[0,1,2,3,4,5].map(i=><path key={i} d={`M177 ${901+i*16}h144v2H177Z`} fill={m.stitch} opacity=".6"/>)}<path d="M239 928h23v4h5v23h-5v5h-23v-5h-5v-23h5Z" fill={m.stitch}/></g>
 <g transform="translate(-40 504)"><path d="M636 394h189v146H636Z" fill={m.shade}/><path d="M641 399h179v136H641Z" fill={m.stitch}/><path d="M649 407h163v120H649Z" fill={m.fabric}/>{[0,1,2,3].map(i=><path key={i} d={`M657 ${416+i*32}h147v2H657Z`} fill={m.stitch} opacity=".55"/>)}</g>
 <g transform="translate(-80 504)"><path d="M1088 400h250v128h-250Z" fill={m.shade}/><path d="M1094 406h238v116h-238Z" fill={m.metal}/><path d="M1100 412h226v104h-226Z" fill={p.rug}/><path d="M1107 419h212v90h-212Z" fill={p.floor}/><path d="M1199 435h30v61h-30Zm-15 15h60v30h-60Z" fill={m.metal}/>{[0,1,2,3,4,5,6,7].map(i=><path key={i} d={`M${1115+i*28} 423h5v3h-5Zm0 78h5v3h-5Z`} fill={m.metal}/>)}</g>
 {quality==="ultra"&&<UltraWindowLight prefix={prefix} theme={theme} night={night} casters={HOME_SOLIDS}/> }
 <BasementHatch theme={theme}/>
 <g transform="translate(692 1104)"><path d="M-54-10h108v23h-108Z" fill={m.shade}/><path d="M-48-7h96v17h-96Z" fill={m.metal}/><path d="M-45-5h90v3h-90Zm0 7h90v2h-90Z" fill={m.light}/><path d="M-54-76h6v77h-6Zm102 0h6v77h-6Z" fill={m.body}/><path d="M-51-75h2v72h-2Zm100 0h2v72h-2Z" fill={m.light}/><path d="M-43-52h86v30h-86Z" fill="#7e7765"/><path d="M-39-48h78v22h-78Z" fill="#b7ab87"/>{[0,1,2,3].map(i=><path key={i} d={`M-34 ${-44+i*5}h68v1h-68Z`} fill={m.shade} opacity=".5"/>)}</g>
 {quality!=="medium"&&quality!=="ultra"&&<ApartmentLightPass prefix={prefix} theme={theme}/>}{quality==="very-high"&&<WorldDepthPass prefix={prefix} rooms={HOME_ROOMS} casters={HOME_SOLIDS} lights={HOME_LIGHTS} night={night}/>}
 {quality!=="ultra"&&HOME_LIGHTS.map((l,i)=><g key={i}><g fill={i===6?"#7ce0d3":"#ffe4a3"}><ellipse cx={l.x} cy={l.y} rx="102" ry="72" opacity={night?".025":".008"}/><ellipse cx={l.x} cy={l.y} rx="84" ry="58" opacity={night?".04":".012"}/><ellipse cx={l.x} cy={l.y} rx="64" ry="42" opacity={night?".055":".018"}/></g></g>)}
 </g></HomeMaterialTheme.Provider>;
}
