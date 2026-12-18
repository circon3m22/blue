import type { SahurArtProps } from "./sahur-rig-types";

/* Hand-drawn cut-stump puppet. Coordinates use the same local ground plane for every
   part; the rig (not this artwork) owns gait, squash and the shoulder swing. */
const ink="#3b241d", deep="#71391f", mid="#aa5a2c", amber="#d78a42",
      honey="#edaa5b", rim="#ffd18a", core="#995028", bark="#b86b32";
const green="#354937", leaf="#63734d", sage="#9aab70";
const red="#953f3e", coral="#df7560", brass="#f2bc70";

function CutEnd({rear}:{rear:boolean}) {
  return <>
    <path fill={deep} d="M-12-75h3v-2H8v1h4v2h3v5h-3v2H-9v-1h-4v-2h-2v-3h3Z"/>
    <path fill={honey} d="M-10-75h3v-1H7v1h4v2h3v3h-4v2H-8v-1h-4v-2h-2v-2h4Z"/>
    <path fill={core} d="M-8-73h4v-1H6v1h4v3H6v1H-5v-1h-4v-2h1Z"/>
    <path fill={amber} d="M-5-72h5v-1h5v2H-5Z"/>
    <path fill={rim} d={rear?"M-12-72h2v2h6v1h-5v-1h-3Zm16 3h7v-1h2v2H4Z":"M-12-73h3v2h6v1h-6v-1h-3Zm14 5h7v-1h3v2H2Z"}/>
    <path fill={deep} d="M6-75h2v2H6Z"/>
  </>;
}

function Features({view}:{view:SahurArtProps["view"]}) {
  if(view==="away"||view==="back")return <>
    <path fill={core} d="M-7-65h2v19h-1v6h-2v-14h1ZM4-59h2v7h2v6h-2v-5H4ZM2-32h2v5H2Z"/>
    <path fill={amber} d="M-7-43h2v9h-1v4h-3v-5h1v-5h1ZM6-65h3v5H6Z"/>
    <path fill={deep} d="M-2-49h2v-2h3v2h2v7H3v2H0v-2h-2Zm2 1v5h3v-5Z" fillRule="evenodd"/>
    <path fill={honey} d="M0-48h2v4H0Z"/>
  </>;
  if(view==="side")return <>
    <path fill={deep} d="M5-62h5v-1h4v2h3v3h-4v-1H7v1H4v-2h1ZM0-49h2v12H0Z"/>
    <path fill={ink} d="M7-57h9v2h1v10H8v-1H6v-9h1Z"/>
    <path fill="#fff1d2" d="M8-55h6v9H8Z"/><path fill={ink} d="M12-54h4v6h-4Z"/>
    <path fill={deep} d="M13-48h4v2h3v4h-3v1h-5Z"/><path fill={honey} d="M14-47h3v2h2v2h-5Z"/>
    <path fill={deep} d="M6-39h3v2h8v3h-6v1H8v-3H6Z"/>
    <path fill="#f3d9a7" d="M12-37h4v2h-4Z"/>
  </>;
  if(view==="quarter")return <>
    <path fill={deep} d="M-5-61h3v-2h5v2h3v2H1v-1h-4v2h-3v-2h1ZM11-61h4v2h2v2h-2v-1h-4Z"/>
    <path fill={ink} d="M-4-57h8v1h1v11h-8v-1h-2v-9h1ZM11-56h5v2h1v8h-6Z"/>
    <path fill="#ffeacd" d="M-2-55h5v8h-5ZM12-54h4v6h-4Z"/>
    <path fill={ink} d="M1-53h3v5H1Zm13 1h2v3h-2Z"/>
    <path fill={deep} d="M6-53h3v5h3v2h2v3h-2v1H5v-2H4v-3h2Z"/>
    <path fill={honey} d="M7-51h2v5h2v2H6v-3h1Z"/><path fill={rim} d="M9-46h2v2H9Z"/>
    <path fill={deep} d="M-7-42h3v2h4v1h8v-1h6v-1h2v4h-2v2H9v2H2v-1h-3v-3h-3v-1h-3Z"/>
    <path fill={ink} d="M-1-38h9v-1h7v2h-2v2H1v-1h-2Z"/>
    <path fill="#f5e1bd" d="M0-38h3v2H0Zm4 0h3v2H4Zm4-1h3v2H8Zm4 0h2v2h-2Z"/>
    <path fill={honey} d="M1-32h6v1H1Z"/>
  </>;
  return <>
    <path fill={deep} d="M-12-60h2v-2h7v1h2v2h-6v-1h-3v2h-2ZM2-61h5v-1h4v2h2v2h-3v-1H2Z"/>
    <path fill={ink} d="M-11-57h9v12h-9v-1h-1v-9h1ZM3-57h9v2h1v9h-1v1H3Z"/>
    <path fill="#fff2d6" d="M-10-55h6v8h-6ZM5-55h6v8H5Z"/>
    <path fill={ink} d="M-7-53h3v5h-3ZM7-53h3v5H7Z"/>
    <path fill={deep} d="M-1-53h3v8h2v2H2v1h-5v-2h1v-6h1Z"/>
    <path fill={honey} d="M-1-50h2v5h1v1h-4v-2h1Z"/>
    <path fill={deep} d="M-9-40h3v-1H6v1h3v2h1v4H7v1H-7v-1h-3v-4h1Z"/>
    <path fill={ink} d="M-8-39H8v4H-8Z"/><path fill="#ffe9c9" d="M-7-39h3v3h-3Zm4 0h3v3h-3Zm4 0h3v3H1Zm4 0h2v3H5Z"/>
    <path fill={honey} d="M-6-32h11v1H-6Z"/>
  </>;
}

function Shell({kind,view}:SahurArtProps) {
 const rear=view==="away"||view==="back", flank=view==="side";
 return <>
  <path fill={ink} d="M-9-77h3v-2H7v1h4v2h3v2h2v4h1v33h-1v8h-2v3h-4v2H-9v-1h-4v-3h-2v-7h-1v-37h2v-3h5Z"/>
  <path fill={deep} d="M-10-73h23v4h2v33h-1v6h-2v3H8v1H-8v-1h-4v-4h-2v-38h2v-3h2Z"/>
  <path fill={mid} d="M-10-72h22v4h2v29h-1v7h-2v3H8v1H-7v-2h-5v-34h1v-6h1Z"/>
  <path fill={amber} d="M-7-70H9v3h3v27h-1v6H8v3H-6v-2h-2v-15h-1v-17h2Z"/>
  <path fill={bark} d={rear||flank?"M-7-67h4v9h-1v21h-2v6h-4v-8h1v-19h2Zm15 0h3v10H9v15H7v11H5v-19h1v-10h2Z":"M-7-68h5v4h-3v5h-4v9h-2v-11h2v-5h2ZM4-67h4v3H4ZM10-48h3v8h-2v4H9Z"}/>
  <path fill={honey} d={rear||flank?"M-1-67h3v9H1v15h-2v12h-2v-18h1v-11h1Z":"M-8-68h4v3h-4ZM-10-49h2v5h-2ZM4-64h6v2H4ZM6-43h3v1H6Z"}/>
  <CutEnd rear={rear}/><Features view={view}/>
  {view==="away"&&<><path fill={deep} d="M10-64h3v22h-1v10h-3v-4h1Z"/><path fill={honey} d="M5-67h3v14H6v9H4v-8h1Z"/></>}
  {kind==="charger"&&<>
    <path fill={ink} d="M-16-67h5v1h17v-1h10v6h-4v1H-9v-1h-7Z"/>
    <path fill={red} d="M-15-66h4v1h18v-1h8v4h-6v1H-8v-1h-7Z"/>
    <path fill={coral} d="M-14-65h5v1H6v2H-9v-1h-5Z"/>
    <path fill={brass} d={rear?"M-8-64h2v2h-2Zm13 0h2v2H5Z":"M-11-65h2v3h-2ZM6-64h2v2H6Zm5-1h2v2h-2Z"}/>
    <path fill={ink} d="M-15-67h4v5h-3v5h-3v4h-4v-7h2v-5h4Z"/><path fill={red} d="M-17-63h3v3h-2v5h-3v-5h2Z"/>
    <path fill={coral} d="M-17-63h2v3h-2Z"/>
    {/* A padded lead shoulder, asymmetric chest strap and two loose ties:
        the ram reads by silhouette as well as by its old red forehead band. */}
    <path fill={ink} d="M-16-53h6v3h3v7h-3v3h-5v-2h-4v-8h3Z"/>
    <path fill={red} d="M-16-51h5v2h2v5h-3v2h-3v-2h-2v-5h1Z"/>
    <path fill={coral} d="M-15-50h4v3h-5v-2h1Z"/>
    <path fill={deep} d={rear?"M-12-53h5v5h4v3h4v4h5v3h4v4h4v5h-6v-4H3v-4h-5v-3h-4v-4h-5v-5h-1Z":"M-12-47h4v6h3v4h3v4h9v4H0v-2h-5v-3h-4v-5h-3Z"}/>
    <path fill={brass} d={rear?"M-3-45h3v3h-3Zm6 6h3v3H3Z":"M-7-39h3v3h-3Z"}/>
    <path fill={ink} d="M-15-65h5v4h-4v3h-4v3h-5v-4h2v-3h4v-2h2Z"/>
    <path fill={coral} d="M-15-63h3v1h-3v3h-4v2h-3v-1h2v-3h5Z"/>
    <path fill={deep} d="M-12-33h4v2h15v-1h5v4H7v1H-6v-1h-6Z"/><path fill={brass} d="M-2-31h4v3h-4Z"/>
  </>}
  {kind==="stalker"&&<>
    <path fill="#27382f" d="M-16-68h4v1h18v-1h10v6h-5v1H-9v-1h-7Zm1 4h3v6h-2v7h-3v5h-4v-10h2v-6h4Z"/>
    <path fill={green} d="M-15-67h4v1h17v-1h9v4h-5v1H-8v-1h-7Zm-2 7h3v3h-2v8h-3v-6h2Z"/>
    <path fill={sage} d="M-12-66h6v2h-6Zm8 2h3v2h-3Zm12-2h4v2H8Z"/>
    <path fill="#27382f" d={rear?"M-16-50h5v3H9v-3h6v18h-2v6H8v4H3v-2h-8v2h-5v-3h-5v-6h-2Z":"M-15-49h5v7h2v5h4v3H4v-3h6v-6h5v11h-2v5H7v4H3v-2H-6v2h-4v-4h-5Z"}/>
    <path fill={green} d={rear?"M-14-48h3v3H8v-2h5v14h-2v5H7v3H2v-2H-8v2h-2v-3h-4Z":"M-13-47h2v8h2v4h5v3H5v-3h7v-4h1v7h-3v4H5v2H1v-1H-8v-1h-4Z"}/>
    <path fill={leaf} d={rear?"M-12-44h7v2h12v-2h4v5H7v3H4v2H-6v-4h-6Z":"M-12-37h2v3h6v3h10v-2h5v2H8v3H1v-1h-8v-2h-4Z"}/>
    <path fill="#bba574" d="M-10-31h4v2h9v-2h4v3H3v1h-9v-1h-4Z"/>
  </>}
 </>;
}

function Leg({kind,view,part}:SahurArtProps) {
 const near=part==="legNear",rear=view==="back"||view==="away";
 const sole=near?honey:amber, shade=near?amber:bark;
 // A foot seen end-on stays compact, while profile toes extend in the
 // direction of travel. Both hips stay fixed when the rig swings each shin.
 const front=view==="front"||view==="back";
 const x=near?6:-6;
 const left=front&&!near;
 return <g transform={`translate(${x} 0) scale(${left?-1:1} 1)`}>
   <path fill={ink} d={front?"M-4-30h8v20h1v3h3v2h2v5H-5v-2h-1v-5h1v-12h1Z":"M-4-30h8v11H3v9h1v3h6v1h3v2h1v4H-5v-2h-1v-6h1v-12h1Z"}/>
   <path fill={deep} d={front?"M-3-28h6v19h1v4h4v3H-4v-4h1Z":"M-3-28h5v10H1v9h2v4h6v1h3v2H-4v-5h1Z"}/>
   <path fill={shade} d={front?"M-2-26h4v15H1v6h3v2h-7v-4h1Z":"M-2-26h4v8H0v9h1v4h6v2h-9v-1h-1v-3h1Z"}/>
   <path fill={sole} d={near&&!rear?"M0-22h2v9H0ZM1-6h2v2H1Z":"M-2-13h2v5h-2Z"}/>
   {kind==="stalker"&&<><path fill={green} d="M-4-14h7v7h-7Z"/><path fill={sage} d="M-3-12h5v2h-5Z"/><path fill={leaf} d="M-3-8h4v2h-4Z"/></>}
   {kind==="charger"&&<><path fill={deep} d="M-4-15h7v5h-7Z"/><path fill={coral} d="M-3-14h5v2h-5Z"/></>}
 </g>;
}

function FarArm({kind,view}:SahurArtProps) {
 const profile=view==="side"||view==="away";
 return <>
   <path fill={ink} d={profile?"M-15-53h6v2h2v16h-1v5h-3v2h-5v-2h-3v-6h1v-10h1v-5h2Z":"M-15-53h6v2h2v13h-2v5h-2v4h-3v2h-5v-2h-3v-9h2v-8h2v-5h3Z"}/>
   <path fill={deep} d={profile?"M-15-50h5v15h-2v4h-4v-4h-1v-5h1Z":"M-16-50h6v11h-2v6h-3v3h-5v-6h1v-7h2v-5h1Z"}/>
   <path fill={mid} d={profile?"M-14-49h3v12h-2v5h-2v-9h1Z":"M-16-47h4v8h-2v6h-2v2h-3v-4h1v-7h2Z"}/>
   <path fill={amber} d={profile?"M-14-48h2v6h-2Z":"M-16-47h2v6h-3v-3h1ZM-19-34h2v3h-2Z"}/>
   {kind==="charger"&&<><path fill={red} d="M-19-46h9v5h-10v-3h1Z"/><path fill={brass} d="M-18-45h4v2h-4Z"/></>}
   {kind==="stalker"&&<><path fill={green} d="M-18-50h9v8h-11v-4h2Z"/><path fill={leaf} d="M-17-48h6v3h-6Z"/></>}
 </>;
}

function BatArm({kind}:SahurArtProps) {
 const charger=kind==="charger", tracker=kind==="stalker",boss=kind==="boss", armored=kind==="armored";
 return <>
   <path fill={ink} d="M10-50h6v2h4v11h-7v-2h-2v-5H9v-4h1Z"/><path fill={mid} d="M12-48h3v2h3v6h-4v-3h-2Z"/>
   <g transform="translate(6 0)">
   {/* Bent wooden limb and elbow behind the handle. */}
   <path fill={ink} d="M9-53h6v2h2v10h1v2h2v-5h4v1h2v10h-2v4h-3v2h-7v-2h-3v-3H9v-8H7v-10h2Z"/>
   <path fill={deep} d="M10-51h4v2h2v11h3v2h3v-5h2v8h-2v3h-6v-1h-3v-3h-2v-7H9v-8h1Z"/>
   <path fill={amber} d="M10-49h3v9h2v6h3v2h-4v-1h-2v-6h-2Z"/>
   <path fill={honey} d="M11-49h2v5h-2Zm4 15h4v2h-4Z"/>
   {/* Carved club: dark outer bark, single lit bevel and a sawn end. The
      rounded barrel and narrow handle follow the original bat silhouette. */}
   <path fill={ink} d="M19-88h5v1h3v3h2v6h1v9h-1v6h-1v5h-2v5h-2v4h-1v15h-1v5h-4v-3h-1v-18h-1v-6h-2v-6h-1v-18h1v-5h2v-2h3Z"/>
   <path fill={deep} d="M18-85h7v2h2v8h1v10h-2v7h-2v4h-2v6h-1v15h-2v-18h-1v-6h-2v-9h-1v-13h1v-5h2Z"/>
   <path fill={mid} d="M19-84h5v3h2v10h-1v10h-2v6h-2v6h-2v-9h-2v-11h-1v-10h1v-3h2Z"/>
   <path fill={amber} d="M18-81h7v15h-2v6h-2v3h-2v-5h-2v-9h-1v-6h2Z"/>
   <path fill={honey} d="M19-80h3v-1h2v12h-1v8h-2v-4h-2Z"/>
   <path fill={rim} d="M20-80h4v2h-4Z"/><path fill={core} d="M18-85h6v3h-7v-2h1Zm6 17h2v4h-2Z"/>
   <path fill={deep} d="M18-51h5v8h-5Z"/>
   {charger&&<><path fill={ink} d="M14-73h16v6H14Z"/><path fill="#996b45" d="M15-72h14v4H15Z"/><path fill={brass} d="M16-71h6v2h-6Z"/></>}
   {tracker&&<><path fill={green} d="M17-55h8v3h-8Zm1 5h6v3h-6Z"/><path fill={sage} d="M18-55h4v1h-4Zm1 5h3v1h-3Z"/></>}
   {(boss||armored)&&<><path fill="#485055" d="M13-76h16v5H13Zm2 14h13v4H15Z"/><path fill="#a2a99a" d="M15-75h10v2H15Zm2 14h7v1h-7Z"/></>}
   {/* Riveted hand-over-grip, never a floating weapon. */}
   <path fill={ink} d="M16-42h5v-1h3v2h2v6h-1v3h-8v-2h-2v-6h1Z"/>
   <path fill={mid} d="M17-40h7v5h-2v1h-4v-2h-2v-3h1Z"/>
   <path fill={honey} d="M18-40h5v2h-5Zm0 3h4v1h-4Z"/>
   </g>
 </>;
}

export function SahurBasePart(props:SahurArtProps) {
 switch(props.part){
   case "body":return <Shell {...props}/>;
   case "legFar":case "legNear":return <Leg {...props}/>;
   case "armFar":return <FarArm {...props}/>;
   case "weapon":return props.kind==="gunner"||props.kind==="marksman"||props.kind==="demolisher"?null:<BatArm {...props}/>;
 }
}
