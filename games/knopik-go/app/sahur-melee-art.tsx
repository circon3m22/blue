import type { SahurArtProps } from "./sahur-rig-types";

/* Hand-drawn pixel shapes from the frontal IMG_1094 reference. Unit grid is reset
   at the feet; mesh layers share hip ±9,-22 and shoulders ±15,-52. */
const P={"ink":"#492f24","shadow":"#643f2b","bark":"#a56840","ochre":"#b6794b","wheat":"#c38e58","rim":"#d7a776","center":"#c38e58","ring":"#9e623d","light":"#ebe6e4","pupil":"#352525","woodShade":"#9d5e3b","clubLight":"#cc9d67","heart":"#ca8f54","mouth":"#3d2523","red0":"#612f2a","red1":"#9b453f","red2":"#ce6c50","gold":"#d4a669","green0":"#283a31","green1":"#41563b","green2":"#6d7f55","green3":"#a2a979"} as const;
type Pixel=readonly [keyof typeof P,string,string?];
const Art=({pixels}:{pixels:readonly Pixel[]})=><>{pixels.map(([color,d,rule],i)=><path key={i} fill={P[color]} d={d} fillRule={rule==="evenodd"?"evenodd":undefined}/>)}</>;
const front:readonly Pixel[]=[
 ["ink","M-12-79h24v4h7v8h2v41h-6v4h-3v2h-24v-2h-3v-4h-5v-41h2v-8h6Z"],
 ["shadow","M-13-70H17v4h2v39h-5v4H12v2h-24v-2h-2v-4h-4v-41h5Z"],
 ["bark","M-17-67H17v40h-4v4h-25v-3h-5Z"],
 ["ochre","M-15-66h5v39h-4v-2h-1Zm13 0h8v37h-8Zm13 0h4v37h-4Z"],
 ["wheat","M-16-66h4v40h-4Z"],
 ["center","M-2-67h6v27H1v5h-3Zm7 18h4v13H5Z"],
 ["bark","M-12-26h25v3h-25Z"],
 ["shadow","M-11-79h22v4h7v7h-5v2h-26v-2h-5v-7h7Z"],
 ["rim","M-11-78h22v4h7v6h-5v2h-26v-2h-5v-6h7Z"],
 ["ring","M-9-76H9v2h5v1h2v3h-6v2h-20v-2h-6v-3h2v-1h5Z"],
 ["heart","M-7-74H7v1h2v2H7v1H-7v-1h-2v-2h2Z"],
 ["shadow","M-13-59h9v1h1v12h-2v2h-8v-1h-1v-13h1Zm18 0h8v1h2v12h-1v2H5v-1H4v-13h1Z"],
 ["pupil","M-12-57h8v11h-8Zm18 0h7v11H6Z"],
 ["light","M-12-56h6v2h-3v6h3v2h-6Zm19 0h5v9H7Zm1 2v5h3v-5Z","evenodd"],
 ["shadow","M-2-48h5v1h1v7H3v1h-6v-2h1Z"],
 ["wheat","M-2-48h5v6h1v1h-6Z"],
 ["mouth","M-10-36h20v2h2v6h-1v1h-22v-1h-1v-6h2Z"],
 ["shadow","M-10-34h20v6h-20Z"],
 ["light","M-9-33h3v4h-3Zm4 0h4v4h-4Zm5 0h4v4H0Zm5 0h4v4H5Z"]
];
const far:readonly Pixel[]=[
 ["ink","M-26-55h8v1h2v18h-2v2h-8Z"],
 ["shadow","M-25-54h7v18h-7Z"],
 ["ochre","M-24-53h4v17h-4Z"],
 ["wheat","M-24-52h3v15h-3Z"]
];
const leg:readonly Pixel[]=[
 ["ink","M-4-23h8v17h4v1h3v2h1v3H-4Z"],
 ["shadow","M-3-21h6v16h5v1h3v3H-3Z"],
 ["ochre","M-2-20h4v16h6v1h3v2H-2Z"],
 ["wheat","M-1-18h2v15h6v2H-1Z"]
];
const club:readonly Pixel[]=[
 ["ink","M17-55h5v3h1v9h5v9h-5v2h-7v-3h1Z"],
 ["bark","M19-52h2v13h1v3h-3Z"],
 ["ochre","M19-51h1v10h-1Zm1 12h1v3h-1Z"],
 ["ink","M23-92h13v6h4v3h2v17h-4v7h-4v4h-2v4h-1v10h-7v-10h-1v-8h-3v-8h-2v-18h5Z"],
 ["shadow","M24-91h10v6h5v3h1v15h-4v7h-4v6h-2v4h-1v8h-4v-9h-1v-8h-3v-9h-2v-16h5Z"],
 ["bark","M25-90h8v6h4v2h2v14h-4v7h-4v6h-2v4h-3v-8h-3v-9h-2v-15h4Z"],
 ["ochre","M25-87h8v3h2v14h-4v8h-5v-5h-3v-13h2Zm2 34h2v10h-2Z"],
 ["clubLight","M25-86h7v4h1v12h-2v6h-5v-6h-1Z"],
 ["rim","M35-83h3v1h-3Zm-3 15h3v1h-3Z"],
 ["ink","M23-44h9v2h2v8h-1v1H22v-2h-1v-7h2Z"],
 ["shadow","M23-42h9v7h-9Z"],
 ["ochre","M24-41h7v6h-7Z"],
 ["wheat","M24-40h6v4h-6Z"]
];
const common:readonly Pixel[]=[
 ["ink","M-12-79h22v3h7v4h2v5h1v39h-5v4h-3v4h-22v-2h-6v-4h-4v-41h2v-8h6Z"],
 ["shadow","M-15-72h28v4h5v39h-5v4h-25v-2h-5v-42h2Z"],
 ["bark","M-16-67h32v39h-4v4h-23v-3h-5Z"],
 ["ochre","M-15-66h5v39h-5Zm14-1h6v41h-6Zm12 0h3v38h-3Z"],
 ["woodShade","M-10-66h6v38h-6Zm15 0h6v36H5Z"],
 ["wheat","M-15-67h3v40h-3Zm16 1h3v39H1Z"],
 ["shadow","M-11-79h22v4h7v7h-5v2h-26v-2h-5v-7h7Z"],
 ["rim","M-11-78h22v4h7v6h-5v2h-26v-2h-5v-6h7Z"],
 ["ring","M-9-76H9v2h5v1h2v3h-6v2h-20v-2h-6v-3h2v-1h5Z"],
 ["heart","M-7-74H7v1h2v2H7v1H-7v-1h-2v-2h2Z"]
];
const quarter:readonly Pixel[]=[
 ["shadow","M-8-59h8v1h1v12h-2v2h-8v-2h-1v-12h2Zm20 1h5v1h1v11h-1v1h-5Z"],
 ["pupil","M-8-57h7v11h-7Zm21 1h4v9h-4Z"],
 ["light","M-7-56h5v2h-2v6h2v2h-5Zm21 1h2v7h-2Z"],
 ["shadow","M6-50h5v4h3v3h2v4h-4v2H6v-2H5v-8h1Z"],
 ["wheat","M7-50h3v5h3v2h2v2h-3v1H7Z"],
 ["mouth","M-6-36h3v1h8v-1h8v-1h3v2h1v5h-3v2H6v1h-8v-2h-4Z"],
 ["light","M-3-33h3v3h-3Zm4 0h3v3H1Zm4-1h3v3H5Zm4 0h3v3H9Zm4-1h2v3h-2Z"]
];
const side:readonly Pixel[]=[
 ["ink","M-9-79h17v4h7v7h3v13h1v6h2v4h3v5h-4v8h-2v6h-5v4h-24v-2h-4v-5h-2v-39h2v-7h6Z"],
 ["shadow","M-12-72h25v5h3v16h1v4h3v3h2v2h-3v3h-3v9h-4v5h-24v-4h-3v-39h3Z"],
 ["bark","M-14-67H14v20h4v5h-2v12h-4v4h-23v-3h-3Z"],
 ["ochre","M-12-66h6v39h-6Zm12 0h6v37H0Zm10 0h3v32h-3Z"],
 ["wheat","M-10-66h3v37h-3Zm11 0h3v37H1Z"],
 ["rim","M-9-78H8v4h7v6h-4v2h-21v-2h-6v-6h7Z"],
 ["ring","M-7-76H6v3h7v3h-5v2H-9v-2h-4v-3h6Z"],
 ["heart","M-5-74H5v2h4v1H7v1H-7v-1h-2v-1h4Z"],
 ["pupil","M7-58h9v12H7v-1H5v-10h2Z"],
 ["light","M7-56h7v2h-4v6h4v2H7Z"],
 ["wheat","M16-46h4v3h2v2h-6Z"],
 ["mouth","M8-36h3v1h6v-1h2v6h-3v2H9v-2H8Z"],
 ["light","M11-34h3v4h-3Zm4 0h2v3h-2Z"]
];
const rear:readonly Pixel[]=[
 ["shadow","M-12-35h4v1h11v-1h7v2H4v1H-8v-1h-4Z"],
 ["ochre","M-8-26h16v2H-8Z"]
];
const away:readonly Pixel[]=[
 ["shadow","M11-66h4v16h-1v17h-3v-12h-1v-11h1Z"],
 ["wheat","M-10-27h16v2h-16Z"]
];
const band:readonly Pixel[]=[
 ["ink","M-19-65h5v2h26v-2h8v6h-5v2h-28v-2h-6Zm1 3h7v4h-4v5h-3v4h-5v-5h2v-5h3Z"],
 ["red1","M-18-64h4v2h26v-2h7v4h-5v2h-27v-2h-5Zm-2 6h4v3h-3v4h-3v-3h2Z"],
 ["red2","M-15-62h4v1H6v2h-17v-1h-4Z"],
 ["gold","M9-61h3v2H9Z"],
 ["red0","M-16-34h5v5h5v3h14v-2h6v4h-5v2H-8v-2h-4v-3h-4Z"],
 ["gold","M-3-26h5v3h-5Z"]
];
const hood:readonly Pixel[]=[
 ["green0","M-19-65h6v2h25v-2h8v6h-6v2h-26v-2h-7Zm1 5h4v7h-2v6h-4v-5h1v-5h1Z"],
 ["green1","M-18-64h5v2h25v-2h7v4h-5v1h-26v-1h-6Zm-1 6h3v7h-1v3h-2Z"],
 ["green3","M-14-62h5v2h-5Zm22 1h5v2H8Z"]
];
const shirt:readonly Pixel[]=[
 ["green0","M-18-49h4v10h2v8h4v5h17v-2h5v-5h2v-7h3v13h-4v4h-4v3h-8v1h-13v-2h-6v-4h-2Z"],
 ["green1","M-17-45h2v8h2v7h4v5H9v-1h5v-4h2v-5h2v6h-3v5h-4v2H3v1h-12v-2h-5v-3h-3Z"],
 ["green2","M-15-34h2v5h4v4h15v2H-9v-1h-5v-3h-1Z"]
];
const cape:readonly Pixel[]=[
 ["green0","M-18-51h6v2h24v-2h7v19h-2v7h-5v4H6v2H-6v-2h-6v-3h-5v-6h-2Z"],
 ["green1","M-17-49h4v2h25v-2h5v17h-2v6h-5v4H6v1H-6v-2h-5v-3h-4v-6h-2Z"],
 ["green2","M-13-45h7v2H7v-2h6v4H8v3H4v3h-8v-2h-5v-5h-4Z"]
];
const forwardLeg:readonly Pixel[]=[
 ["ink","M-4-23h8v17h6v1h4v2h2v3H-4Z"],
 ["shadow","M-3-21h6v16h7v1h4v3H-3Z"],
 ["ochre","M-2-20h4v16h7v1h5v2H-2Z"],
 ["wheat","M-1-18h2v15h9v2H-1Z"]
];
const arms:readonly Pixel[]=[
 ["ink","M-25-55h8v1h1v16h-2v3h-8v-3h-1v-10h1v-5h1Z"],
 ["shadow","M-25-53h6v16h-6Z"],
 ["ochre","M-24-52h3v14h-3Z"]
];

function Body({kind,view}:SahurArtProps){
 const back=view==="back"||view==="away";
 return <>
  <Art pixels={view==="front"?front:view==="side"?side:common}/>
  {view==="quarter"&&<Art pixels={quarter}/>}{view==="away"&&<Art pixels={away}/>}{view==="back"&&<Art pixels={rear}/>}
  {kind==="charger"&&<Art pixels={band}/>}
  {kind==="stalker"&&<><Art pixels={hood}/><Art pixels={back?cape:shirt}/></>}
 </>;
}
function Leg({kind,view,part}:SahurArtProps){
 const near=part==="legNear", endOn=view==="front"||view==="back";
 return <g transform={`translate(${near?9:-9} 0) scale(${endOn&&!near?-1:1} 1)`}>
  <Art pixels={endOn?leg:forwardLeg}/>
  {kind==="charger"&&<><path d="M-3-12h6v4h-6Z" fill={P.red0}/><path d="M-2-11h4v2h-4Z" fill={P.red2}/></>}
  {kind==="stalker"&&<><path d="M-3-15h6v8h-6Z" fill={P.green0}/><path d="M-2-13h4v2h-4Zm0 4h4v1h-4Z" fill={P.green2}/></>}
 </g>;
}
function Arm({kind,view}:SahurArtProps){
 return <><Art pixels={view==="front"?far:arms}/>
  {kind==="charger"&&<><path d="M-26-55h9v7h-10v-6h1Z" fill={P.ink}/><path d="M-25-54h7v4h-7Z" fill={P.red1}/><path d="M-24-53h3v2h-3Z" fill={P.red2}/></>}
  {kind==="stalker"&&<><path d="M-26-51h8v6h-8Z" fill={P.green0}/><path d="M-25-50h6v2h-6Z" fill={P.green2}/></>}
 </>;
}
function Bat({kind}:SahurArtProps){
 return <>
  <Art pixels={club}/>
  {kind==="charger"&&<><path d="M19-81h22v6H19Z" fill={P.ink}/><path d="M20-80h20v4H20Z" fill={P.red0}/><path d="M22-79h8v2h-8Z" fill={P.gold}/></>}
  {kind==="stalker"&&<><path d="M25-59h8v3h-8Zm1 6h5v3h-5Z" fill={P.green0}/><path d="M26-59h4v1h-4Zm1 6h3v1h-3Z" fill={P.green2}/></>}
  {(kind==="armored"||kind==="boss")&&<><path d="M19-80h22v6H19Zm2 14h17v5H21Z" fill="#45545a"/><path d="M21-79h15v2H21Zm2 14h10v2H23Z" fill="#9ea8a4"/></>}
 </>;
}
export function SahurBasePart(props:SahurArtProps){
 switch(props.part){
  case "body":return <Body {...props}/>;
  case "legFar":case "legNear":return <Leg {...props}/>;
  case "armFar":return <Arm {...props}/>;
  case "weapon":return props.kind==="gunner"||props.kind==="marksman"||props.kind==="demolisher"?null:<Bat {...props}/>;
 }
}
