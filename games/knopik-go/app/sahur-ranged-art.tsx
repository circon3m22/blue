import type { SahurArtProps } from "./sahur-rig-types";

type View = SahurArtProps["view"];
type ItemProps = Pick<SahurArtProps,"kind"|"view">;

// The old atlas gunner has a bare ochre trunk and a single lifted, dark pistol.
// Keep the wood visible: straps only at the waist, and no soldier's helmet.
// The sniper's sea-glass eyepiece and the thrower's vermilion cartridges echo
// the colours players already use to distinguish the two specialists.
const ink="#30252a", iron="#38414b", steel="#73858a", glint="#c0cfbd";
const bark="#a55a28", honey="#db903d", sap="#f2bc64";
const strap="#72513d", darkCloth="#334c58", cloth="#557a80", seam="#8ba99c";
const red="#b9533e", coral="#df8260", binding="#d3bc8d";
const rear=(v:View)=>v==="back"||v==="away";
const endOn=(v:View)=>v==="front"||v==="back";
const draw=(d:string,fill:string)=><path d={d} fill={fill}/>;

function SidearmBelt({view}:{view:View}){
  const front=!rear(view)&&view!=="side";
  return <>
    {draw("M-12-36h6v1H7v-1h6v5H7v1H-7v-1h-5Z",ink)}
    {draw("M-11-35h6v1H7v-1h5v2H5v1H-6v-1h-5Z",strap)}
    {draw(front?"M-6-35h6v4h-6Z":"M-10-35h3v3h-3Z",binding)}
    {draw("M-13-36h8v8h-2v3h-5v-2h-1Z",ink)}
    {draw("M-12-35h6v3h-6Zm1 5h4v3h-4Z","#94704a")}
    {draw("M-10-34h2v2h-2Z",binding)}
  </>;
}

function MarksmanKit({view}:{view:View}){
  const back=rear(view), side=view==="side";
  // A steel-blue half cape, slit down the back, and a wire-banded monocle.
  return <>
    {draw(back?"M-12-47h6v3H6v-3h7v4h3v14h-3v4H8v2H3v-4h-5v4h-5v-2h-6v-5h-3v-12h4Z":"M-15-47h5v9h2v4h3v2H6v-2h3v-6h5v-5h3v15h-2v4h-4v3H7v-2H2v3h-5v-3h-5v2h-3v-3h-4v-5h-2v-9h2Z",darkCloth)}
    {draw(back?"M-11-44h5v3H7v-2h5v8H8v3H2v5h-4v-6h-5v-4h-6v-4h2Z":"M-13-43h2v8h2v3h4v2H6v-2h5v-4h4v5h-2v3H7v2H3v-2h-5v2h-5v-3h-4v-3h-2Z",cloth)}
    {draw(back?"M-9-44h4v2H8v2H-6v-2h-3Z":"M-14-42h3v6h-2v-3h-1Zm5 10h4v2h9v1h-10v-1h-3Z",seam)}
    {draw(back?"M-11-37h2v5h-2Zm7 7h2v3h-2Z":"M4-32h4v3H4Zm-16-2h3v2h-3Z",binding)}
    <g transform="translate(0 17)">
    {draw("M-13-75h4v1H8v-1h5v5H8v1H-8v-1h-5Z",darkCloth)}
    {draw("M-11-74h3v1H8v-1h4v2H6v1H-7v-1h-4Z",steel)}
    {back ? <>
      {draw("M-4-74H3v5h-7Zm-3 5h5v4h-1v6h-4v-3h-2v-4h2Z",darkCloth)}
      {draw("M-3-73h4v2h-4Zm-3 7h2v4h-2Z",seam)}
    </> : <g transform={side?"translate(7 0)":view==="quarter"?"translate(8 0)":"translate(4 0)"}>
      {draw("M0-74h7v2h2v7H7v2H0v-2h-2v-7h2Z",ink)}
      {draw("M1-72h5v2h1v4H0v-5h1Z","#bb795b")}
      {draw("M2-71h4v4H1v-3h1Z","#e3aa75")}
      {draw("M2-71h3v2H2Z","#fff2c4")}
    </g>}
    </g>
  </>;
}

function DemolitionKit({view}:{view:View}){
  const back=rear(view);
  return <>
    {!back&&view!=="side"?<>
      {draw("M-17-66h4v3h1v9h-5v-2h-2v-8h2Zm30 1h3v3h2v7h-5Z",ink)}
      {draw("M-17-63h3v6h-3Zm31 1h2v5h-2Z",red)}
    </>:<>
      {draw("M-17-66h4v1H9v-1h7v4h2v8h-6v-6h1v-1H-9v2h-4v5h-5v-2h-2v-6h3Z",ink)}
      {draw("M-17-63h3v7h-3Zm31 1h2v6h-2Z",red)}
      {draw("M-11-64H8v1h-19Z",steel)}
    </>}
    {draw("M-14-44h5v13h-2v4h-8v-2h-3v-12h3v-2h4Z",ink)}
    {draw("M-18-40h7v6h-2v5h-5v-2h-2v-8h2Z",strap)}
    {draw("M-18-40h6v3h-7v-2h1Z",binding)}
    {draw("M-17-38h2v4h-2Z",coral)}
    {draw(back?"M6-51h6v6H9v5H6v5H3v5h-8v-6h4v-5h3v-5h4Z":"M-15-51h5v6h2v6h2v4h5v6h-7v-4h-3v-5h-2v-5h-2Z",ink)}
    {draw(back?"M7-50h3v4H8v6H4v5H1v4h-3v-5h3v-5h4v-5h2Z":"M-14-50h2v6h2v6h2v4h5v3h-4v-3h-3v-4h-2v-6h-2Z",strap)}
    <g transform="translate(0 5)">
    {draw("M-13-37h5v1H8v-1h5v8H8v1H-7v-1h-6Z",ink)}
    {draw("M-12-35H0v2h12v2H0v-1h-12Z",strap)}
    <g transform={back?"translate(-2 0)":view==="side"?"translate(-3 0)":undefined}>
      {draw("M-9-40h5v2h1v10h-2v2h-4v-2h-1v-10h1Zm9 1h5v2h1v10H4v2H0v-2h-1v-10h1Z",ink)}
      {draw("M-8-38h4v9h-4Zm9 1h4v9H1Z",red)}
      {draw("M-8-38h2v8h-2Zm9 1h2v8H1Z",coral)}
      {draw("M-9-34h5v2h-5Zm9 1h5v2H0Z",binding)}
    </g></g>
  </>;
}

// Coordinates are anchored at the shoulder and grip used by the shared skeleton.
// All linework is hand-stepped. Even the barrel points towards/away from the
// viewer in the end-on views, rather than squashing a profile into a thin line.
function Reach({view}:{view:View}){
  return <>
    {draw("M8-52h7v3h2v6h2v5h5v6h-3v2h-8v-3h-2v-6H9v-6H7v-5h1Z",ink)}
    {draw("M9-50h5v3h2v6h2v6h4v2h-7v-2h-2v-6h-2v-5H9Z",bark)}
    {draw("M9-49h3v3h2v6h3v4h-3v-3h-2v-5H9Z",honey)}
    {rear(view)?null:draw("M9-48h2v4H9Z",sap)}
  </>;
}

function Palm({view}:{view:View}){
  return <g transform={view==="side"?"translate(1 0)":undefined}>
    {draw("M15-38h4v-2h4v2h2v5h-2v2h-7v-2h-2v-4h1Z",ink)}
    {draw("M16-37h4v-2h2v3h2v2h-2v1h-5v-2h-1Z",honey)}
    {draw("M17-37h2v2h-2Zm4-1h2v2h-2Z",sap)}
    {draw("M18-34h4v1h-4Z",bark)}
  </g>;
}

// All local coordinates below are relative to the grip (+18,-32).
function Sidearm({view}:{view:View}){
  if(view==="front")return <>
    {draw("M-4-15h8v2h2v10H4v2H2v3h-4v-4h-3v-9h1Z",ink)}
    {draw("M-3-13h6v4h2v5h-8Z",steel)}
    {draw("M-3-9h7v6h-7Z",iron)}
    {draw("M-2-8h4v3h-4Z",ink)}
    {draw("M-2-13h3v2h-3Z",glint)}
  </>;
  if(view==="back")return <>
    {draw("M-2-21h5v2h2v13H3v6h-5v-7h-2v-11h2Z",ink)}
    {draw("M-1-19h3v9h-3Zm-2 10h6v4h-6Z",steel)}
    {draw("M-1-17h1v7h-1Z",glint)}
    {draw("M0-8h3v5H0Z",iron)}
  </>;
  const up=view==="away",flat=view==="side";
  return <>
    {draw(flat?"M-6-15h6v2h15v-1h2v2h2v7H5v5H2v4h-6v-9h-2Z":up?"M-6-14h7v-3h6v-2h6v-2h4v7h-3v2H8v3H4v6H1v5h-5v-9h-2Z":"M-5-16h7v2h6v2h6v1h3v8h-4v-1H7v-2H4v6H0v3h-5Z",ink)}
    {draw(flat?"M-4-12h20v6H2v3h-5Z":up?"M-4-12H2v-3h6v-2h7v3h-4v2H7v3H2v4h-5Z":"M-3-14h5v2h6v2h7v5h-4v-1H5v-2h-8Z",iron)}
    {draw(flat?"M-3-12h17v2H0v2h-3Z":up?"M-3-12h6v-3h6v-2h5v2H9v2H4v3h-7Z":"M-3-14h4v2h6v2h7v2H7v-1H1v-2h-4Z",steel)}
    {draw(flat?"M0-12h8v1H0Z":up?"M4-15h4v1H4Z":"M2-12h4v1H2Z",glint)}
  </>;
}

function Scout({view}:{view:View}){
  if(endOn(view)){
    const back=view==="back";
    return <>
      {draw(back?"M-2-28h6v8h2v13H4v5H2v5h-6V-9h-2v-7h3v-9h1Z":"M-5-16h9v3h3v9H5v6H3v5h-5V3h-3v-6h-2v-9h2Z",ink)}
      {draw(back?"M-1-26h3v10h2v6h-6v-9h1Z":"M-4-13h7v4h2v5h-9Z",iron)}
      {draw(back?"M-1-26h2v9h-2Z":"M-3-12h5v3h-5Z",steel)}
      {draw(back?"M-3-16h6v7h-6Z":"M-3-13h6v5h-6Z",ink)}
      {draw(back?"M-2-15h3v3h-3Z":"M-2-12h4v3h-4Z","#94b9b2")}
      {draw(back?"M-2-7h3v6h-3Z":"M-4-7h8v5H2v3h-4v-3h-2Z",steel)}
      {!back&&draw("M-2-6h4v4h-4Z",ink)}
    </>;
  }
  const up=view==="away",flat=view==="side";
  return <>
    {draw(flat?"M-12-8h6v-4h18v1h13v-2h5v7h-5v-1H10v5H5v6H1V0h-4v-4h-3v4h-6Z":up?"M-12-7h7v-6h9v-3h9v-2h6v-2h6v6h-5v2h-7v3H8v5H4v6H0v-6h-3v4h-9Z":"M-12-14h7v-2h9v3h8v3h7v1h7v6h-7v-2h-8v-2H6v7H0v-7h-5v2h-7Z",ink)}
    {draw(flat?"M-11-7h7v-2H7v4H-4v2h-7Z":up?"M-10-6h6v-4h7v5h-7v4h-6Z":"M-10-13h6v1h7v5h-7v-2h-6Z","#936346")}
    {draw(flat?"M-3-11h14v2h15v2H9v2H-3Z":up?"M-3-12h7v-2h9v-2h7v-1h4v2h-6v2h-7v2H6v4h-9Z":"M-3-14h6v2h9v3h7v2h6v2h-7v-1h-7v-3H4v2h-7Z",steel)}
    {draw(flat?"M0-17h3v-1h8v1h3v6h-4v2H3v-2H0Z":up?"M0-16h5v-3h8v5H9v2H4v2H0Z":"M-1-19h7v2h6v6H7v-2H1v-1h-2Z",ink)}
    {draw(flat?"M2-16h8v3H2Z":up?"M1-15h5v-2h5v2H8v2H1Z":"M0-18h4v2h6v2H4v-1H0Z",cloth)}
    {draw(flat?"M11-16h2v4h-2Z":up?"M11-18h1v3h-1Z":"M9-15h2v3H9Z","#d8ddac")}
  </>;
}

export function SahurRangedPart({kind,view,part}:SahurArtProps){
  if(kind!=="gunner"&&kind!=="marksman"&&kind!=="demolisher")return null;
  if(part==="body"){
    if(kind==="gunner")return <g transform="translate(0 4)"><SidearmBelt view={view}/></g>;
    return kind==="marksman"?<MarksmanKit view={view}/>:<DemolitionKit view={view}/>;
  }
  if(part!=="weapon")return null;
  return <><Reach view={view}/>{kind!=="demolisher"&&
    <g transform="translate(18 -32)">{kind==="marksman"?<Scout view={view}/>:<Sidearm view={view}/>}</g>}
    <Palm view={view}/>
  </>;
}

export function SahurPayload({kind}:ItemProps){
  if(kind!=="demolisher")return null;
  // A red bundle like those on the old belt, visible until the actual release.
  return <g transform="translate(21 -42)">
    {draw("M-5-4h3v-2h1v-3h3v4h3v2h2v9H5v2h-9V6h-3v-9h2Z",ink)}
    {draw("M-5-2h4v8h-4Zm5-1h5v9H0Z",red)}
    {draw("M-4-2h2v7h-2Zm5 0h2v7H1Z",coral)}
    {draw("M-6 1H5v2H-6Z",binding)}
    {draw("M0-8h2v3H0Z",honey)}
  </g>;
}

// Compensate for foreshortening. End-on flash expands around a compact bright
// bore, while the other views keep a clearly directional tongue of light.
export function SahurMuzzle({kind,view}:ItemProps){
  if(kind!=="gunner"&&kind!=="marksman")return null;
  const long=kind==="marksman",front=view==="front",back=view==="back",up=view==="away";
  const x=18+(front?0:back?1:view==="side"?(long?31:20):(long?26:18));
  const y=-32+(front?(long?0:-6):back?(long?-28:-21):up?(long?-17:-18):view==="side"?-9:(long?-6:-7));
  return <g transform={`translate(${x} ${y})`}>
    {endOn(view)?<>
      {draw("M-2-8h4v4h3v-2h3v6H6v3h3v3H3v4h-5V6h-5V3h-3v-4h5v-4h3Z","#e98a45")}
      {draw("M-2-4h3v2h4v4H2v4h-4V3h-3v-4h3Z","#ffda77")}
      {draw("M-1-2h3v4h-3Z","#fff5cb")}
    </> : <g transform={up?"rotate(-23)":view==="quarter"?"rotate(16)":undefined}>
      {draw("M0-3h4v-3h4v2h3v3h5v2h-5v2H8v3H5V4H2V2H0Z","#e98744")}
      {draw("M0-1h4v-2h2v1h3v2h4v1H8v2H5V2H0Z","#ffd477")}
      {draw("M0-1h5v1h2v1H4v1H0Z","#fff5cc")}
    </g>}
  </g>;
}
