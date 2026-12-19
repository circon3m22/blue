function Barrel({x=0,y=0}: {x?:number;y?:number}) {
  return <g transform={`translate(${x} ${y})`}><path d="M-16-44h32v4h4v36h-4v4h-32v-4h-4v-36h4Z" fill="#754940"/><path d="M-12-43h24v5h5v33H-12Z" fill="#b67e51"/><path d="M-20-34h40v5h-40Zm0 23h40v5h-40Z" fill="#9aa6a1"/><path d="M-11-39h4v10h-4Zm0 16h4v12h-4Z" fill="#e7ba7c"/><path d="M-12-45h24v4h-24Z" fill="#d3a46b"/></g>;
}
function Pedestrian({variant,frame}: {variant:number;frame:number}) {
  const shirt=["#cf826d","#7f9dba","#8d9d73","#b08ca4"][variant%4];
  return <><path d={`M-9-17h7v${frame?17:13}h-7Zm11 0h7v${frame?13:17}H2Z`} fill="#454b5c"/><path d="M-12-43h24v28h-24Z" fill={shirt}/><path d="M-7-57H7v4h4v13H7v4H-7v-4h-4v-13h4Z" fill="#d7b18b"/><path d="M-10-58h20v6h-20Z" fill="#5e4944"/><path d={`M-17-${frame?35:41}h5v17h-5Zm29 ${frame?0:6}h5v17h-5Z`} fill={shirt}/><path d="M-5-46H5v3H-5Z" fill="#a97869"/></>;
}
export function RunnerCitySprites({prefix}: {prefix:string}) {
  return <>
    <g id={`${prefix}-barrier-3`}><Barrel x={-19}/><Barrel x={19}/></g>
    <g id={`${prefix}-cargo-1`}><Barrel x={-18}/><Barrel x={18}/><Barrel y={-44}/></g>
    <g id={`${prefix}-neon-sign`}>
      <path d="M-4-103h8V0H-4ZM-31-112h62v63h-62Z" fill="#384158"/><path d="M-28-109h56v57h-56Z" fill="#806889"/><path d="M-25-106h50v51h-50Z" fill="#30415a"/>
      <path d="M-19-98h8v5h-3v21h3v5h-8Zm30 0h8v31h-8v-5h3v-21h-3Z" fill="#e9a2b4"/><path d="M-3-94h6v5h6v6h-6v6h-6v-6h-6v-6h6Z" fill="#a1d5cf"/>
      <path d="M-12-4h24v4h-24Z" fill="#4f6277"/>
    </g>
    {Array.from({length:8},(_,variant)=><g key={variant}>
      {[0,1].map(frame=><g key={frame} id={`${prefix}-pedestrian-${variant}-${frame}`}><Pedestrian variant={variant} frame={frame}/></g>)}
    </g>)}
  </>;
}
