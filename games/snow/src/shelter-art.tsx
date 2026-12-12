import {projectAdventureY} from '../go/app/adventure-projection';
import {CABIN_CHIMNEY,CABIN_FURNITURE,CABIN_WALL_HEIGHT,CABIN_WINDOWS,HUT} from './snow-map';

const edge='#382b30',dark='#573b39',red='#85514a',cedar='#a76e52',amber='#cd955f',lip='#ecc089';
const slate='#476074',ice='#a2bbc9',snow='#ebf2ed',frost='#c9dce1';
const metal='#3a4651',steel='#697d82';
const width=HUT.w/2,back=-Math.round(projectAdventureY(HUT.d)),wall=back-CABIN_WALL_HEIGHT;
const door=HUT.doorHalf;
type FurnitureLayer=(typeof CABIN_FURNITURE)[number]['layer'];
export type ShelterLayer='floor'|'exterior'|'front'|FurnitureLayer;

export const shelterSprites:Record<ShelterLayer,readonly [number,number,number,number]>={
  exterior:[-215,-328,463,365],floor:[-168,wall-13,336,-wall+23],front:[-166,-21,332,47],
  bed:[-39,-74,78,120],stove:[-34,-131,68,155],desk:[-61,-106,122,136],
  woodbox:[-32,-37,64,59],cupboard:[-24,-108,48,132],chair:[-20,-64,40,83],'coat-rack':[-29,-105,58,120],
};

function TimberWindow({x,y,inside=false,narrow=false}:{x:number;y:number;inside?:boolean;narrow?:boolean}){
  return <g transform={`translate(${x} ${y}) scale(${narrow?.78:1} 1)`}>
    <path d="M-39-36h79v71H-40v-8h4v-56h-3Z" fill={edge}/>
    <path d="M-33-32h68v62h-68Z" fill={inside?amber:'#a87556'}/>
    <path d="M-28-27h57v52h-57Z" fill={inside?'#59768a':'#d18a53'}/>
    {inside?<g>
      <path d="M-27 4h6v-8h7v-5h7v8H7v5h5v-6h8v6h8v18H-27Z" fill="#9ebac2"/>
      <path d="M-23 23V12h5V3h4v12h5v9H4v-7h4V8h4v8h7V8h4v14h5v4H-23Z" fill="#607e8e"/>
      <path d="M-28-27h13v3h-6v8h-4v8h-3Zm51 0h6v20h-3v-6h-3Z" fill="#c1d5d9"/>
    </g>:<g>
      <path d="M-26-26h53v15h-7v10h-7v9h-10v9h-29Z" fill="#f3c27b"/>
      <path d="M-26-25h20v7h-5v12h-7v17h-8Z" fill="#ffe1a0"/>
      <path d="M8 11h7V8h6v4h5v10H8Z" fill="#a96c55"/>
      <path d="M-26 20h15v4h-15Zm30-46h4v10H4Z" fill="#e9a76b"/>
    </g>}
    <path d="M-3-31h6v58h-6Zm-28 25h63v5h-63Z" fill={dark}/>
    <path d="M-36-32h72v3h-72Zm-6 59h84v6h-84Z" fill={lip}/>
    <path d="M-30-28h3v50h-3Zm59 2h3v49h-3Z" fill="#563f3c"/>
    {!inside&&<path d="M-42-34h18v-3h14v3h22v-2h18v3h11v4h-83Zm0 58h20v-3h15v4h17v-2h24v4h10v4h-86Z" fill={snow}/>}
  </g>;
}

function Exterior(){
  return <>
    <path d="M-194-5h334l59-28 28 11v17l-39 25H-183l-23-8Z" fill={slate} opacity=".53"/>
    <path d="M-167-17h322l59-37v20L166 4H-171Z" fill="#46525c"/>
    <path d="M-163-14h44v8h38v3h31v-9h38v6h35v-8h51v6h45v-8h37v13h-319Z" fill="#73818a"/>
    <path d="M158-133l57-44v146l-57 26Z" fill="#744942"/>
    {Array.from({length:10},(_,i)=><g key={i}>
      <path d={`M157 ${-128+i*12}l57-40v4l-57 40Z`} fill="#49373b"/>
      <path d={`M${171+i%3*3} ${-133+i*12}l${29-i%3*4}-20v2l-${29-i%3*4} 20Z`} fill="#a16450"/>
    </g>)}
    <path d="M188-115l22-16v47l-22 14Z" fill={edge}/>
    <path d="M191-114l16-12v33l-16 12Z" fill="#c6835a"/>
    <path d="M193-113l11-8v13l-11 8Z" fill="#efb976"/>
    <path d="M188-118l22-15v5l-22 15Z" fill={frost}/>
    <path d="M-164-138h327v123h-327Z" fill={red}/>
    <path d="M-159-130h31v114h-31Zm280 0h37v113h-37Z" fill="#704744"/>
    {Array.from({length:10},(_,i)=>{
      const y=-132+i*11;
      return <g key={i}>
        <rect x="-163" y={y} width="325" height="3" fill="#583c3c"/>
        <path d={`M${-151+i%3*5} ${y+5}h${41+i%4*13}v2h-${41+i%4*13}Zm101 2h49v2h-49Zm109-1h${66-i%3*9}v2h-${66-i%3*9}Z`} fill={i%3===0?'#b57b5c':'#9a6552'}/>
        <path d={`M${i%2?-139:135} ${y+3}h9v5h-9Z`} fill="#be875f"/>
      </g>;
    })}
    <path d="M-169-143h15v130h-15Zm318 0h17v129h-17ZM-167-25h332v8h-332Z" fill={dark}/>
    <path d="M-168-137h4v116h-4Zm321 2h4v120h-4Z" fill={amber}/>
    <path d="M-174-135h15v6h-15Zm0 27h15v6h-15Zm0 27h15v6h-15Zm0 27h15v6h-15Zm0 26h15v5h-15Z" fill={lip}/>
    <TimberWindow x={CABIN_WINDOWS.left} y={CABIN_WINDOWS.y}/>
    <TimberWindow x={CABIN_WINDOWS.right} y={CABIN_WINDOWS.y} narrow/>
    <path d="M-43-13v-91h7v-9h73v9h6v91Z" fill={edge}/>
    <path d="M-34-98h68v83h-68Z" fill="#6e4a42"/>
    <path d="M-31-96h58v78h-58Z" fill="#a77458"/>
    <path d="M-26-90h6v64h-6Zm14 0h4v64h-4Zm15 0h4v64H3Zm14 0h4v64h-4Z" fill="#c18a65"/>
    <path d="M-32-82h62v7h-62Zm0 48h62v7h-62Z" fill="#725047"/>
    <path d="M-31-81h60v2h-60Zm0 48h60v2h-60Z" fill={lip}/>
    <path d="M18-64h9v15h-9Zm-6 5h12v4H12Z" fill="#573e3c"/>
    <path d="M13-60h13v3H13Z" fill="#d3ba83"/>
    <path d="M-8-98h16v13H-8Z" fill="#54474b"/>
    <path d="M-6-96H6v9H-6Z" fill="#e6c690"/>
    <path d="M-8-267 30-310 230-176v14l-56 34Z" fill={edge}/>
    <path d="M-7-269 32-316l196 134v17l-51 28Z" fill={slate}/>
    <path d="M20-291l19-16 185 128v7l-40 24Z" fill={ice}/>
    <path d="M32-313h10l180 126v9l-39 24-13-6 9-7-31-15-16-3-14-14-12-2-29-24-15-5-17-19-19-4Z" fill="#dce8e7"/>
    <path d="M58-284l34 19 13 13 9 2 6 8 24 11 7 9 32 19 7 7-14-4-39-26-12-4-14-11-7-1-18-17-30-20Z" fill="#b5ccd5"/>
    <path d="M166-165l19-13h12v8l21-10-19 18-21 12h-11Z" fill={frost}/>
    <path d="M-187-132h20v-16h20v-17h22v-17h20v-17h19v-15h20v-18h22v-17h19v-17H8v14h23v18h22v17h21v17h22v18h24v16h23v17h23v15h19v14h-372Z" fill={edge}/>
    <path d="M-174-135h23v-18h24v-17h21v-17h21v-17h21v-16h19v-18h20v-17h34v11h21v15h21v17h21v17h24v18h23v17h24v16h24v10Z" fill="#754744"/>
    {Array.from({length:6},(_,i)=>{
      const y=-209+i*12,left=-56-i*14;
      return <g key={i}>
        <rect x={left} y={y} width={141+i*25} height="2" fill="#50363a"/>
        <rect x={left+11+i*2} y={y+4} width={62+i*7} height="2" fill="#98604c"/>
      </g>;
    })}
    <path d="M-22-217h44v36h-44Z" fill={edge}/>
    <path d="M-17-213h34v29h-34Z" fill="#a16f55"/>
    <path d="M-11-208h22v20h-22Z" fill="#4a4346"/>
    <path d="M-11-201h22v3h-22Zm9-7h4v20h-4Z" fill="#77544a"/>
    <path d="M-23-219h47v5h-47Z" fill={snow}/>
    <path d="M-190-139h19v-16h20v-16h23v-18h20v-17h21v-17h21v-17h20v-18h22v-19H7v12h26v17h21v18h22v17h22v18h23v16h24v16h24v16h23v13h-28v-6h-20v-16h-25v-17H93v-17H72v-17H49v-17H27v-16H6v-13h-27v16h-22v18h-22v18h-22v15h-18v17h-21v17h-22v16h-21v11h-21Z" fill={ice}/>
    <path d="M-188-145h16v-14h20v-17h23v-18h20v-18h21v-16h19v-17h22v-19h23v-17H7v11h25v18h24v17h21v17h22v18h23v16h24v17h26v16h19v11h-23v-9h-27v-19h-21v-13H95v-20H72v-13H50v-18H28v-16H5v-10h-26v17h-23v17h-22v17h-21v16h-18v20h-23v15h-21v17h-21v14h-18Z" fill={snow}/>
    <path d="M98-160h5v8h-5Zm40 15h4v9h-4Zm39 5h4v10h-4Zm-310-10h5v10h-5Zm-32 6h5v13h-5Z" fill={frost}/>
    <g transform={`translate(${CABIN_CHIMNEY.x} ${CABIN_CHIMNEY.y})`}>
      <path d="M-27 8h45l12 10v53l-16 11-40-10Z" fill="#4d4a52"/>
      <path d="M-21 10h34v64h-34Z" fill="#716660"/>
      <path d="M14 11l14 7v52l-14 8Z" fill="#465565"/>
      <path d="M-20 23h34v3h-34Zm0 14h34v3h-34Zm0 14h34v3h-34Zm0 13h34v3h-34Z" fill="#4a4145"/>
      <path d="M-11 25h4v13h-4Zm12 13h4v13H1Zm-12 15h4v13h-4Z" fill="#555159"/>
      <path d="M-27 3h47l12 7v9l-13 3-46-7Z" fill={slate}/>
      <path d="M-28 2h13V-1H8v3h17l6 7-13 1h-46Z" fill={snow}/>
      <path d="M-25 73h12v3h25v-3h9v-1h10v6l-12 7-47-5Z" fill={frost}/>
    </g>
    <path d="M-61-114h119l18 13v13H-77v-12Z" fill={edge}/>
    <path d="M-61-115h119l16 16H-75Z" fill={ice}/>
    <path d="M-62-117h30v-3h24v2h33v-3h15v3h18l15 13H-73Z" fill={snow}/>
    <path d="M-66-94h132v7h-132Zm1 7h8v69h-8Zm121 0h9v69h-9Z" fill={dark}/>
    <path d="M-65-85h3v65h-3Zm123 0h3v63h-3Z" fill={amber}/>
    <path d="M-66-19H66v16H-66Zm-8 13H74v13H-74Zm-8 11H82v14H-82Z" fill={edge}/>
    <path d="M-65-20H65v6H-65Zm-8 14H73v7H-73Zm-8 11H81v6H-81Z" fill={amber}/>
    <path d="M-81 12h44v5h-44Zm128-1h34v5H47ZM-72-6h26v3h-26Zm117 0h27v4H45Z" fill={frost}/>
    <path d="M-187-2h15v-7h14v-7h23v4h16v5h36v8h-104Zm278-1h24v-7h18v-4h30v-9h21v-10h25v-7h19v6h-4v10h-25v12h-21v9h-26v8H91Z" fill={ice}/>
    <path d="M-187-5h15v-8h14v-5h23v5h15v6h33v5h-100Zm279-1h27v-8h17v-4h27v-9h23v-10h25v-7h17v5h-6v9h-24v13h-22v10h-26v5H92Z" fill={snow}/>
  </>;
}

function Interior(){
  return <>
    <path d={`M${-width-4} ${wall}h${HUT.w+8}V7H${-width-4}Z`} fill={edge}/>
    <path d={`M${-width+7} ${back}h${HUT.w-14}V0H${-width+7}Z`} fill="#76513f"/>
    {Array.from({length:15},(_,i)=>{
      const y=back+i*11,x=i%3*61-105;
      return <g key={i}>
        <rect x={-width+8} y={y} width={HUT.w-16} height="10" fill={['#9b6a51','#ae7958','#ac7958','#925f4d'][i%4]}/>
        <path d={`M${x} ${y}v10h3V${y}Zm${123+i%4*12} 0v10h3V${y}Z`} fill="#6e493d"/>
        <path d={`M-148 ${y+2}h${52+i%4*9}v1h-${52+i%4*9}Zm101 5h49v1h-49Zm90-3h${50+i%3*12}v1h-${50+i%3*12}Z`} fill="#c18c63"/>
        {i%3===1&&<path d={`M${-88+i*9} ${y+4}h12v2h-12Zm2-1h8v4h-8Z`} fill="#805342"/>}
      </g>;
    })}
    <path d={`M${-width+4} ${wall+4}h${HUT.w-8}v${CABIN_WALL_HEIGHT-2}h-${HUT.w-8}Z`} fill="#8a5a47"/>
    {Array.from({length:8},(_,i)=>{
      const y=wall+8+i*12;
      return <g key={i}>
        <path d={`M-159 ${y}h318v3h-318Z`} fill="#573a36"/>
        <path d={`M-152 ${y+7}h${64+i%4*11}v2h-${64+i%4*11}Zm149 1h65v2h-65Zm88-2h32v1h-32Z`} fill="#b27857"/>
        <rect x={i%2===0?-8:47} y={y+3} width="3" height="9" fill="#6c473c"/>
      </g>;
    })}
    <path d={`M-163 ${wall+2}h326v9h-326Zm7 ${CABIN_WALL_HEIGHT-16}h312v8h-312Z`} fill={dark}/>
    <path d={`M-157 ${wall+1}h314v3h-314Zm2 ${CABIN_WALL_HEIGHT-14}h310v2h-310Z`} fill={lip}/>
    <path d={`M-162 ${wall+6}h11v${-wall-16}h-11Zm314 0h10v${-wall-16}h-10Z`} fill="#563f3a"/>
    <path d={`M-159 ${wall+10}h3v${-wall-24}h-3Zm314 0h3v${-wall-24}h-3Z`} fill={amber}/>
    <path d={`M-152 ${back+6}h20v14h-14v108h-6Zm284 0h20v122h-6V${back+20}h-14Z`} fill="#5c433d" opacity=".58"/>
    <path d={`M-151 ${back+4}h302v5h-302Z`} fill="#543c38"/>
    <TimberWindow x={79} y={wall+49} inside/>
    <g transform={`translate(-108 ${wall+58})`}>
      <path d="M-23-27h49v43h-49Z" fill={edge}/>
      <path d="M-20-24h42v35h-42Z" fill="#d3bb90"/>
      <path d="M-17 1h8v-6h7v-8h7v6h6v8h8v4H-17Z" fill="#738679"/>
      <path d="M-17 6h8v-4h6v3h10v-4h8v4h4v2h-36Z" fill="#997a5b"/>
      <path d="M-25 12h52v5h-52Z" fill={amber}/>
    </g>
    <g transform={`translate(8 ${wall+40})`}>
      <path d="M-18 2h32v6h-4v4H6V7h-19v5h-4Z" fill={edge}/>
      <path d="M-17 1h32v4h-32Z" fill={amber}/>
      <path d="M-12-12h11v13h-11Zm17 2h8v11H5Z" fill="#8e9b90"/>
      <path d="M-10-14h7v3h-7Zm16 3h7v3H6Z" fill="#c8c0a3"/>
    </g>
    <path d="M-42-104h70v4h23v7h8v56h-8v9h-99v-6h-14v-62h9v-4h11Z" fill="#735047"/>
    <path d="M-49-95H46v7h6v49h-6v6h-99v-5h-4v-50h8Z" fill="#7e514a"/>
    <path d="M-50-90H46v6h3v41h-3v6h-98v-5h-3v-43h5Z" fill="#b48263"/>
    <path d="M-46-83h89v39h-89Z" fill="#72504c"/>
    {[-36,-18,0,18,36].map(x=><path key={x} transform={`translate(${x} -64)`} d="M-8-2h5v-4h6v4h5v5H3v4h-6V3h-5Zm5 1v3h6v-3Z" fill="#d7a375" fillRule="evenodd"/>)}
    <path d="M-47-84h89v2h-89Zm1 40h88v2h-88ZM-51-36h97v2h-97Z" fill="#dab88a"/>
    <path d="M-39-15h78v17h-78Z" fill="#55453f"/>
    <path d="M-35-14h70v12h-70Zm4 16h62v2h-62Z" fill="#84664e"/>
    <path d="M-33-11h66v2h-66Zm0 5h66v2h-66Z" fill="#ad8861"/>
    <path d="M-29-8h8v2h-8Zm16-1h6v2h-6Zm17 4h8v2H4Zm22-4h5v2h-5Z" fill={frost}/>
  </>;
}

function Desk(){
  return <>
    <path d="M-55-3h112v17h-8v8h-97v-7h-9Z" fill="#634841" opacity=".63"/>
    <path d="M-48-46h9v65h-9Zm85 1h10v64H37Z" fill={edge}/>
    <path d="M-46-46h5v62h-5Zm85 1h5v62h-5Z" fill={amber}/>
    <path d="M-43-21h82v6h-82Z" fill={dark}/>
    <path d="M-47-46H48v27h-95Z" fill={cedar}/>
    <path d="M-42-39h32v16h-32Zm36 0h49v16H-6Z" fill="#7d5140"/>
    <path d="M-41-38h26v2h-26Zm36 0h46v2H-5Z" fill="#ad7652"/>
    <path d="M-31-34h11v5h-11Zm41 0h14v5H10Z" fill={edge}/>
    <path d="M-30-34h9v2h-9Zm41 0h12v2H11Z" fill={lip}/>
    <path d="M-52-68h103l8 24v8H-59v-8Z" fill={edge}/>
    <path d="M-51-66h101l7 21H-57Z" fill="#c78f61"/>
    <path d="M-55-45h111v4H-55Z" fill={lip}/>
    <path d="M-47-64h91v2h-91Zm-3 15h87v2h-87Zm15-7h27v1h-27Z" fill="#9f6b4c"/>
    <path d="M-45-54h23v4h-23Zm6-25h6v25h-6Zm-10-16h24v17h-24Z" fill="#664d43"/>
    <path d="M-48-95h20v12h-20Z" fill="#e6c182"/>
    <path d="M-44-93h9v9h-9Z" fill="#fff1ba"/>
    <path d="M-52-85h28v5h-28Zm4-11h22v3h-22Z" fill="#967057"/>
    <path d="M-21-66H0l9 3 10-3h14l6 19H15l-6 3H4l-8-3h-22Z" fill="#5a4841"/>
    <path d="M-20-67h17l10 4v17l-10-3h-22Zm29 4 9-4h14l5 17H16l-7 4Z" fill="#f0ddae"/>
    <path d="M-19-66h15l9 4v13l-9-3h-20Z" fill="#fff0c8"/>
    <path d="M7-62h3v15H7Z" fill="#a88565"/>
    <path d="M-16-63h12v1h-12Zm-2 4h17v1h-17Zm-1 4h17v1h-17Zm34-6 3-2h12v1H19l-4 2Zm1 4h15v1H16Zm-2 4h16v1H14Z" fill="#9e7d60"/>
    <path d="M32-61h8v2h-8Zm5-1 8-7h5v2l-11 8Z" fill="#e0e1c5"/>
    <path d="M42-57h9v7h-9Zm1-3h7v4h-7Z" fill="#3c444b"/>
    <path d="M43-55h2v4h-2Z" fill="#819095"/>
  </>;
}

function Bed(){
  return <>
    <path d="M-36-38h72v76h-5v9h-62v-6h-5Z" fill="#583d39"/>
    <path d="M-36-63h72v17h-72Zm0 86h72v16h-72Z" fill={edge}/>
    <path d="M-33-67h65v18h-65Z" fill={cedar}/>
    <path d="M-29-64h57v5h-57Zm4 6h3v9h-3Zm40 0h3v9h-3Z" fill={lip}/>
    <path d="M-30-50h60v77h-60Z" fill="#d5c3a6"/>
    <path d="M-27-48h54v63h-54Z" fill="#efe4cb"/>
    <path d="M-26-47h52v17H-26Z" fill="#d4c8af"/>
    <path d="M-23-45h44v5h5v10h-4v5h-45v-4h-4v-10h4Z" fill="#f3e5c7"/>
    <path d="M-22-44h39v3h-39Zm-2 13h46v3h-46Z" fill="#fff0d3"/>
    <path d="M-28-27h54v6h4v43h-60v-43h2Z" fill="#45655b"/>
    <path d="M-25-24h50v6h-50Zm-1 8h54v3h-54Zm-1 31h55v4h-55Z" fill="#89a08b"/>
    {[-17,-1,15].map(x=><path key={x} transform={`translate(${x} 0)`} d="M-7-3h4v-6h6v6h4v5H3v5h-6V2h-4Zm5 0v5h4v-5Z" fill="#d0aa81" fillRule="evenodd"/>)}
    <path d="M-30 20h60v5h-60Zm-4 4h68v9h-68Z" fill={amber}/>
    <path d="M-35-71h6v116h-6Zm63 0h7v116h-7Z" fill={dark}/>
    <path d="M-35-71h3v106h-3Zm65 0h3v106h-3Z" fill={lip}/>
  </>;
}

function Stove(){
  return <>
    <path d="M-31-15h62v30h-62Z" fill="#50484a"/>
    <path d="M-29-14h57v24h-57Z" fill="#8c7b70"/>
    <path d="M-28-6h55v2h-55Zm0 9h55v2h-55Zm13-16h2v9h-2Zm26 5h2v12h-2Z" fill="#514951"/>
    <path d="M-7-127H8v66H-7Z" fill={metal}/>
    <path d="M-6-126h4v63h-4Zm-3 16H9v4H-9Zm0 31H9v4H-9Z" fill={steel}/>
    <path d="M-23-54h46v58h-46Z" fill="#303941"/>
    <path d="M-25-60h50v9h-50Zm1 56h47v8h-47Z" fill={metal}/>
    <path d="M-24-59h48v3h-48Zm3 17h42v4h-42Z" fill={steel}/>
    <path d="M-16-33h33v23h-33Z" fill="#1e282e"/>
    <path d="M-13-30h26v13h-26Z" fill="#885044"/>
    <path d="M-12-23h24v5h-24Z" fill="#c26640"/>
    <path d="M15-28h7v5h-7Zm-32 32h6v9h-6Zm28 0h6v9h-6Z" fill="#9a9790"/>
    <path d="M-20-77h12v-8h11v8h8v3h4v12h-3v4h-32Z" fill="#3a4b52"/>
    <path d="M-17-74h25v13h-25Z" fill="#617a7b"/>
    <path d="M-15-75h17v3h-17Zm8-11h9v3h-9Z" fill="#abb5a7"/>
    <path d="M10-73h8v-4h3v8h-6v4h-5Z" fill="#53686d"/>
    <path d="M-20-76h-6v17h7v-3h-4v-11h3Z" fill={edge}/>
  </>;
}

function WoodBox(){
  return <>
    <path d="M-30-5h59v23h-59Z" fill={edge}/>
    <path d="M-28-30h55v34h-55Z" fill="#5c413a"/>
    <path d="M-25-28h49v25h-49Z" fill="#392f30"/>
    {[-18,-9,4,14].map((x,i)=><g key={x} transform={`translate(${x} ${-11-i%3*4}) rotate(${i%2===0?37:-31})`}>
      <path d="M-4-13h9v23h-10Z" fill={cedar}/>
      <path d="M-4-13h9v7h-9Z" fill="#c49267"/>
      <path d="M-2-12h5v2h-5Z" fill="#ecc88e"/>
      <path d="M2-6h2V8H2Z" fill="#694c41"/>
    </g>)}
    <path d="M-29-10h58v25h-58Z" fill="#aa7756"/>
    <path d="M-28-8h56v3h-56Zm0 11h56v2h-56Zm0 9h56v3h-56Z" fill="#765043"/>
    <path d="M-24-9h4v22h-4Zm43 0h4v22h-4Z" fill="#58494a"/>
    <path d="M-23-6h2v2h-2Zm43 0h2v2h-2Z" fill="#ccac87"/>
  </>;
}

function Cupboard(){
  return <>
    <path d="M-20-93h41V13H-20Z" fill={edge}/>
    <path d="M-18-93h36v98h-36Z" fill="#92644c"/>
    <path d="M-15-84h28v49h-28Z" fill="#533934"/>
    <path d="M-18-64h34v5h-34Zm0 25h35v6h-35Z" fill={amber}/>
    <path d="M-11-74h7v10h-7Zm11 3h9v7H0Zm-9 22H9v10H-9Z" fill="#dad5b3"/>
    <path d="M-12-73h3v7h-3Zm16 2h7v5H4Z" fill="#a2a691"/>
    <path d="M-6-43h12v2H-6Zm-2-3H9v2H-8Z" fill="#979b86"/>
    <path d="M-17-30h34V5h-34Z" fill="#aa7958"/>
    <path d="M-14-27h28V2h-28Z" fill="#835b46"/>
    <path d="M-11-24h22v3h-22Zm0 20h22v2h-22ZM8-16h4v7H8Z" fill={lip}/>
    <path d="M-21-97h42v6h-42Zm1 100h40v5h-40Z" fill={dark}/>
    <path d="M-21-97h40v2h-40Z" fill={lip}/>
  </>;
}

function Chair(){
  return <>
    <path d="M-17-45h5v53h-5Zm29 0h5v53h-5Z" fill={dark}/>
    <path d="M-15-55h30v8h-30Zm2 9h4v20h-4Zm12 0h4v20h-4Zm12 0h4v20h-4Z" fill={cedar}/>
    <path d="M-15-55h29v3h-29Z" fill={lip}/>
    <path d="M-15-26h30l5 10v9h-40v-9Z" fill={edge}/>
    <path d="M-14-24h27l4 9h-34Z" fill="#b98163"/>
    <path d="M-13-23h26l2 5h-30Z" fill="#a06958"/>
    <path d="M-16-9h6v24h-6Zm27 0h6v24h-6Z" fill={cedar}/>
    <path d="M-13-9h26v4h-26Z" fill={lip}/>
    <path d="M-11 3h23v4h-23Z" fill={dark}/>
  </>;
}

function CoatRack(){
  return <>
    <path d="M-23 5h46v8h-46Z" fill="#654b42" opacity=".61"/>
    <path d="M-21-85h6v91h-6Zm36 0h6v91h-6ZM-19-9h38v5h-38Z" fill={dark}/>
    <path d="M-20-85h2v88h-2Zm36 0h2v88h-2Z" fill={amber}/>
    <path d="M-24-88h48v10h-48Z" fill={dark}/>
    <path d="M-22-87h44v4h-44Z" fill={amber}/>
    <path d="M-16-84h4v13h-4Zm12 0h5v12h-5Zm16 0h4v13h-4Z" fill="#bca986"/>
    <path d="M-18-76h13v5h8v17h-6v28h-20v-30h-3v-12Z" fill="#43635d"/>
    <path d="M-17-73h9v8h-5v35h-7v-26h-4v-11h4Z" fill="#729186"/>
    <path d="M-12-62h3v28h-3Zm-4 20h6v2h-6Z" fill="#a4aea0"/>
    <path d="M11-76h9v6h6v15h-4v22H12v-9H8v-29h3Z" fill="#9d584b"/>
    <path d="M13-75h6v17h3v19h-5v-19h-4Z" fill="#c98266"/>
    <path d="M12-47h10v3H12Zm2 8h7v4h-7Z" fill="#e0a57b"/>
  </>;
}

function Threshold(){
  return <>
    <path d={`M${-width-1}-18H${-door}v13H${door}v-13h${width-door+1}V1H${door+10}v9H${-door-10}V1H${-width-1}Z`} fill={edge}/>
    <path d={`M${-width+3}-16h${width-door-3}v5h-${width-door-3}Zm${width+door-3} 0h${width-door-3}v5h-${width-door-3}Z`} fill={cedar}/>
    <path d={`M${-door}-5h${door*2}v12h-${door*2}Z`} fill={amber}/>
    <path d={`M${-door}-5h${door*2}v3h-${door*2}Z`} fill={lip}/>
    <path d="M-141-13h28v2h-28Zm20 5h45v2h-45Zm181-4h34v2H60Zm53 5h31v2h-31Z" fill="#be855d"/>
  </>;
}

export function ShelterArt({layer}:{layer:ShelterLayer}){
  switch(layer){
    case 'exterior':return <Exterior/>;
    case 'floor':return <Interior/>;
    case 'front':return <Threshold/>;
    case 'desk':return <Desk/>;
    case 'bed':return <Bed/>;
    case 'stove':return <Stove/>;
    case 'woodbox':return <WoodBox/>;
    case 'cupboard':return <Cupboard/>;
    case 'chair':return <Chair/>;
    case 'coat-rack':return <CoatRack/>;
  }
}
