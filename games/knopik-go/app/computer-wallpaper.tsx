import {memo} from "react";
import type {ThemeId} from "./cosmetic-engine";
import {DesktopSky} from "./pixel-computer";
import {useDesktopMode} from "./desktop-experience";

// Landscape companions to the portrait rooms. All motifs are drawn on a
// 400 × 220 grid. The shop and the live machine use the very same plates.
const stars=Array.from({length:160},(_,i)=>
  "M"+(i*173%400)+" "+((i*i*73+i*19)%173)+(i%11?"h1v1h-1Z":"h1v2h2v1h-2v2h-1v-2h-2v-1h2Z")
).join("");
const panes=Array.from({length:42},(_,i)=>{
 const x=i*10,y=97+i*23%64;
 return "M"+x+" "+y+"h9v102h-9Z";
}).join("");
const lights=Array.from({length:42},(_,i)=>Array.from({length:12},(_,j)=>
 "M"+(i*10+(j%2?2:6))+" "+(100+i*23%64+j*6)+"h2v3h-2Z").join("")).join("");
function Cloud({x,y,s=1}:{x:number;y:number;s?:number}){
 return <g transform={`translate(${x} ${y}) scale(${s})`}>
  <path fill="#fffdf0" d="M0 0h6v-5h7v-4h5v-6h5v-3h17v4h5v7h9v3h8v4h5v6H0Z"/>
  <path fill="#c6e5ec" d="M0 1h18v-3h8v3h16v-4h8v5h17v5H0Z"/>
 </g>;
}
function City({night}:{night:boolean}){
 return <>
  <path fill={night?"#121932":"#80c6e6"} d="M0 0h400v220H0Z"/>
  <path fill={night?"#1e2b51":"#a2dbec"} d="M0 59h400v161H0Z"/>
  <path fill={night?"#323866":"#ffe6c1"} d="M0 108h400v112H0Z"/>
  {night?<><path fill="#dbe5e8" d={stars}/><path fill="#ffe8b7" d="M295 18h16v3h6v4h4v6h3v16h-3v6h-4v4h-6v3h-16v-3h-6v-4h-4v-6h-3V31h3v-6h4v-4h6Z"/><path fill="#121932" d="M306 18h15v3h6v4h4v6h3v12h-3v5h-4v3h-15v-3h-6v-4h-4v-5h-3V24h3v-3h4Z"/></>:<><Cloud x={42} y={56}/><Cloud x={265} y={66} s={1.5}/></>}
  <path fill={night?"#19253f":"#5393b8"} d={panes}/>
  <path fill={night?"#facf91":"#c3eeed"} d={lights}/>
  <path fill={night?"#0d162e":"#396989"} d="M0 139h16v22h19v-11h12v17h37v-19h12v-28h3v-11h2V93h1v16h2v11h3v28h12v8h56v17h58v-29h29v16h57v-11h26v20h24v-21h9v-22h17v20h5v74H0Z"/>
  {night?<path fill="#df957e" d="M100 92h3v3h-3ZM4 146h6v3H4ZM90 156h18v2H90ZM92 162h14v2H92ZM322 153h4v7h-4zm8 0h4v7h-4ZM381 133h3v7h-3zm7 0h3v7h-3Z"/>:
    <><path fill="#315670" d="M0 0h400v7H0ZM8 0h5v194H8ZM114 0h6v194h-6ZM280 0h6v194h-6ZM387 0h5v194h-5ZM0 180h400v40H0Z"/>
    <path fill="#deffff" d="M0 7h400v2H0ZM12 9h2v170h-2ZM119 9h2v170h-2ZM285 9h2v170h-2ZM0 182h400v7H0Z"/>
    <path fill="#b1d0d5" d="M0 189h400v31H0ZM0 175h400v4H0Z"/></>}
 </>;
}
function Spa({warm}:{warm:boolean}){
 return <>
  <path fill={warm?"#b57453":"#599788"} d="M0 0h400v220H0Z"/>
  {Array.from({length:5},(_,i)=><g key={i} transform={`translate(${i*80})`}>
   <path fill={warm?"#794c48":"#346767"} d="M4 175V49h5V34h7v-8h8v-6h9v-5h14v5h9v6h8v8h7v15h5v126Z"/>
   <path fill={warm?"#e9b77d":"#a7d6bc"} d="M10 175V52h5V37h7v-7h9v-5h18v5h9v7h7v15h5v123Z"/>
   <path fill={warm?"#ffe09b":"#edf6d9"} d="M16 150V56h5V40h8v-6h22v6h8v16h5v94Z"/>
   <path fill={warm?"#c98958":"#82b5a3"} d="M38 32h4v127h-4ZM15 57h50v4H15ZM15 123h50v4H15Z"/>
   <path fill={warm?"#ebc090":"#cee3c5"} d="M-5 46H5v119H-5ZM-8 43H8v6H-8ZM-8 154H8v9H-8Z"/>
   <path fill="#fff5c9" d="M-4 49h2v105h-2Z"/>
   <path fill="#664445" d="M39 0h2v35h-2Zm-4 32h10v4h3v13h-4v5h-8v-5h-4V36h3Z"/>
   <path fill={warm?"#ffa24c":"#70c6ba"} d="M34 37h12v10H34Z"/><path fill="#fff6bb" d="M38 37h4v10h-4Z"/>
  </g>)}
  <path fill={warm?"#e4ad78":"#d6e8cd"} d="M0 158h400v62H0Z"/>
  <path fill={warm?"#7a4141":"#396668"} d="M0 165h400v10H0ZM0 188h400v32H0Z"/>
  <path fill={warm?"#e99055":"#87c9b0"} d={Array.from({length:40},(_,i)=>`M${10*i} 169h2v-2h4v2h2v2h-2v2h-4v-2h-2z`).join("")}/>
  <path fill={warm?"#609ea0":"#64aeae"} d="M0 192h400v28H0Z"/>
  <path fill="#eaffed" opacity=".65" d="M0 195h40v2H0ZM21 203h46v2H21ZM96 198h41v2H96ZM271 206h44v2h-44ZM335 198h60v2h-60ZM371 211h29v2h-29Z"/>
 </>;
}
function Cave(){
 return <>
  <path fill="#102b30" d="M0 0H400V220H0Z"/>
  <path fill="#1e5049" d="M0 50h60v16h40v18h27v19h140V74h45V58h88v162H0Z"/>
  <path fill="#0c202a" d="M0 0H400V18h-26v19h-21V22h-31v27h-17V31h-15V17h-18V9H125v11h-15v32H95V23H76v15H57V27H22v22H0ZM0 160h65v20h36v-14h28v18h145v-8h43v-20h83v64H0Z"/>
  {[0,1].map(side=><g key={side} transform={side?"translate(400) scale(-1 1)":undefined}>
   {[[0,183,2],[49,210,1],[84,194,1],[105,199,2],[138,214,1],[27,195,1]].map(([x,y,s])=><g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
    <path fill="#279675" d="M0 0v-22h3v-8h3v-6h3v-6h4v6h3v8h3v21h-3v7Z"/>
    <path fill="#80e1a4" d="M2-2v-20h3v-8h3v-6h3v12H9v22Z"/>
    <path fill="#dffcc6" d="M6-22h2v12H6zM9-38h2v6H9Z"/><path fill="#175f56" d="M13-22h5v17h-5Z"/>
   </g>)}
  </g>)}
  <path fill="#baffae" d={stars}/>
 </>;
}
function Observatory(){
 return <>
  <path fill="#16293f" d="M0 0h400v220H0Z"/>
  <path fill="#21506a" d="M0 79h400v110H0Z"/>
  <path fill="#a3e2dd" d={stars}/>
  <path fill="#74cabd" d="M289 24h21v3h7v5h5v6h3v17h-3v6h-5v5h-7v3h-21v-3h-7v-5h-5v-6h-3V38h3v-6h5v-5h7Z"/>
  <path fill="#498b9b" d="M274 44h51v9h-51ZM280 60h39v3h-39ZM290 31h28v3h-28Z"/>
  <path fill="none" stroke="#f3d996" strokeWidth="2" d="M277 48l-19 10v4h12l31-8 36-15 4-6-4-1-16 4"/>
  <path fill="#091b30" d="M0 182h400v38H0ZM0 0h92v8H70v8H49v9H32v12H19v18H0ZM400 0h-92v8h22v8h21v9h17v12h13v18h19Z"/>
  <path fill="none" stroke="#c39758" strokeWidth="4" d="M3 182V57h14V39h13V27h17V18h21v-8h22V0M397 182V57h-14V39h-13V27h-17V18h-21v-8h-22V0M0 183h400"/>
  <path fill="none" stroke="#132238" strokeWidth="4" d="M89 141l-18 59m18-59 16 59m-16-59v59"/>
  <g transform="translate(88 138) rotate(-35)"><path fill="#c69961" d="M-31-5h40v10h-40ZM-8-10h50v20H-8Z"/><path fill="#f3d692" d="M-5-8h43v4H-5Z"/><path fill="#292837" d="M-34-7h8V7h-8ZM-9-11h6v22h-6ZM35-12h6v24h-6Z"/></g>
 </>;
}
export const ComputerWallpaper=memo(function ComputerWallpaper({theme}:{theme:ThemeId}){
 const {desktop}=useDesktopMode();
 if(!desktop)return null;
 if(theme==="classic")return <DesktopSky/>;
 return <svg className="crt-sky" data-wallpaper={theme} viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges" aria-hidden="true">
   {theme==="soda"&&<>
      <path fill="#65add7" d="M0 0h400v220H0Z"/><path fill="#92d1e4" d="M0 67h400v153H0Z"/><path fill="#b3dfe7" d="M0 129h400v91H0Z"/>
      <Cloud x={52} y={57}/><Cloud x={272} y={41} s={.75}/><Cloud x={309} y={85} s={1.6}/>
      <Cloud x={-15} y={180} s={2}/><Cloud x={260} y={184} s={1.6}/><Cloud x={333} y={198} s={1.35}/>
      {Array.from({length:38},(_,i)=><g key={i} transform={`translate(${i*173%400} ${(i*i*47)%220}) scale(${i%3===0?1:.5})`}><path fill="none" stroke="#eafaf2" d="M0 0h6v2h2v6H6v2H0V8h-2V2h2Z"/><path fill="white" d="M0 2h3v2H0Z"/></g>)}
   </>}
   {(theme==="night"||theme==="skyline")&&<City night={theme==="night"}/>}
   {(theme==="bath"||theme==="mint")&&<Spa warm={theme==="bath"}/>}
   {theme==="emerald"&&<Cave/>}
   {theme==="observatory"&&<Observatory/>}
 </svg>;
});

