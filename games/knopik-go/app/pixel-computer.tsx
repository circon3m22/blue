"use client";

import { createContext, memo } from "react";

export const PixelComputerContext = createContext(false);

// Screen and native dialogs have their own top layer. The same cut-out frame
// is laid over both, so opening a program never moves the edge of the glass.
export const ComputerBezel = memo(function ComputerBezel() {
  return <div className="go-computer-bezel" aria-hidden="true">
    <div className="crt-glass"/>
    <div className="crt-panel">
      <div className="crt-badge"><i/>KNOPIK <b>86</b></div>
      <div className="crt-speaker"/>
      <svg viewBox="0 0 174 20" shapeRendering="crispEdges">
        <path fill="#f3dfb6" d="M0 4h94v14H0zM105 1h44v18h-44zM154 1h20v19h-20z"/>
        <path fill="#655250" d="M0 3h94v14H0zM105 0h44v18h-44zM154 0h20v19h-20z"/>
        <path fill="#342e38" d="M2 5h90v10H2zM107 2h40v14h-40zM155 2h18v16h-18z"/>
        <path fill="#171822" d="M6 7h82v3H6zM70 12h16v2H70z"/>
        <path fill="#a89880" d="M72 11h13v2H72zM110 3h12v10h-12zM126 3h12v10h-12zM157 3h14v12h-14z"/>
        <path fill="#eddbb5" d="M110 3h11v7h-11zM126 3h11v7h-11zM157 3h13v9h-13z"/>
        <path fill="#786153" d="M113 6h5v1h-5zM129 6h5v1h-5zM131 4h1v5h-1zM163 5h2v5h-2z"/>
        <path fill="#64fa9f" d="M141 6h4v5h-4z"/>
        <path fill="#ecffc7" d="M141 6h3v2h-3z"/>
        <path fill="#ef9347" d="M7 12h4v2H7z"/>
      </svg>
    </div>
  </div>;
});

const stars=Array.from({length:88},(_,i)=>{
 const x=(i*173)%396,y=(i*i*31+71*i)%144;
 return "M"+x+" "+y+(i%9?"h1v1h-1Z":"h1v2h2v1h-2v2h-1v-2h-2v-1h2Z");
}).join("");

export const DesktopSky=memo(function DesktopSky(){
 return <svg className="crt-sky" viewBox="0 0 400 220" preserveAspectRatio="none" shapeRendering="crispEdges" aria-hidden="true">
   <path fill="#1a213f" d="M0 0h400v220H0Z"/>
   <path fill="#263259" d="M0 62h400v132H0Z"/>
   <path fill="#394372" d="M0 97h400v84H0Z"/>
   <path fill="#685181" d="M0 117h400v62H0Z"/>
   <path fill="#b46583" d="M0 138h400v40H0Z"/>
   <path fill="#f29a76" d="M0 148h400v30H0Z"/>
   <path fill="#ffd7a3" d={stars}/>
   <path fill="#915681" d="M0 125h28v-4h39v4h17v4H0ZM283 114h46v-3h24v4h47v6H283ZM70 140h69v3H70Z"/>
   <path fill="#fab08b" d="M0 129h72v1H0ZM303 121h97v1h-97ZM244 137h62v1h-62ZM80 108h22v1H80Z"/>
   {[0,1].map(side=><g key={side} transform={side?"translate(400) scale(-1 1)":undefined}>
     {Array.from({length:24},(_,i)=>{
       const x=i*9,y=135+(i*19+side*35)%28;
       return <g key={i}><path fill="#37335b" d={`M${x} ${y}h9v39h-9z`}/>
         <path fill="#e69a81" d={`M${x+2} ${y+2}h1v2h-1zm3 0h1v2h-1zm0 5h1v2h-1z`}/></g>;
     })}
     <path fill="#191f3d" d="M0 144h11v12h11v-8h14v13h9v-6h9v12h24v-7h4v-12h2v-16h1v16h3v12h7v8h21v-9h9v5h24v-5h7v8h44v53H0Z"/>
     <path fill="#ed9b7a" d="M83 131h3v2h-3ZM8 148h1v3H8ZM26 153h2v1h-2ZM49 157h2v1h-2ZM111 171h3v1h-3Z"/>
   </g>)}
   <path fill="#303259" d="M0 179h400v1H0ZM0 184h400v1H0ZM0 193h400v1H0ZM0 208h400v1H0Z"/>
   {Array.from({length:17},(_,i)=><path key={i} stroke="#303259" d={`M${80+i*15} 179L${-120+i*40} 220`}/>)}
 </svg>;
});
