import { RunnerNaturalSprites } from "./runner-natural-art";

export function RunnerBiomeSprites({ prefix }: { prefix: string }) { return <>
  <RunnerNaturalSprites prefix={prefix}/>
  {(["park","cherry"] as const).flatMap(kind=>[0,1,2].map(variant=><g key={`${kind}-grove-${variant}`} id={`${prefix}-${kind}-grove-${variant}`}>
    {[-178,-22,157].map((x,i)=><use key={x} href={`#${prefix}-${kind}-tree-${(i+variant)%3}`} transform={`translate(${x+(variant-1)*(i%2?34:-18)} ${[4,-14,0][(i+variant)%3]}) scale(${[.73,1.12,.91][(i+variant)%3]})`} />)}
  </g>))}
  <g id={`${prefix}-office-light`}>
    <path d="M-5-184H5V0H-5Zm-28-188h56v8h-56Z" fill="#344c60" /><path d="M-2-179h3V-4h-3ZM-25-185h20v3h-20Zm30 0h20v3H5Z" fill="#b7dee2" />
    <path d="M-17-174h9v4h-9Zm25 0h9v4H8Z" fill="#85d6da" /><path d="M-12-5h24v5h-24Z" fill="#6d929b" />
  </g>
  <g id={`${prefix}-office-totem`}>
    <path d="M-17-181h34V0h-34Z" fill="#263f58" /><path d="M-13-177h26v141h-26Z" fill="#709fae" /><path d="M-10-169h20v109h-20Z" fill="#183c53" />
    <path d="M-7-162H7v5H-7Zm0 17H7v5H-7Zm0 17H7v5H-7Zm0 17H7v5H-7Zm0 17H7v5H-7ZM-12-34h24v5h-24Z" fill="#8bdfde" />
    <path d="M-27-7h54v7h-54Z" fill="#b5c8cc" /><text y="-41" textAnchor="middle" fontSize="9" fontFamily="Knopik Pixel, monospace" fill="#e3f3d8">ГОУ ТЕХ</text>
  </g>
  <g id={`${prefix}-office-plaza`}>
    <path d="M-99-6h198v10H-99Z" fill="#b6c9c8" /><path d="M-91-6h182v3H-91Z" fill="#eff0d7" />
    <path d="M-47-20h94v14h-94Z" fill="#527d90" /><path d="M-43-19h86v6h-86Z" fill="#94d7da" /><path d="M-34-17h68v2h-68Z" fill="#dcf3e5" />
    <path d="M-29-20v-38h15v-72h11v-34h15v34h15v72h15v38Z" fill="#2c617d" /><path d="M-12-58v-69h9v-32h9v33h7v68Z" fill="#85bdc9" /><path d="M-8-118h3v37h-3Zm13-28h3v69H5Z" fill="#e1f2df" />
    <path d="M-91-30h35v19h-35Zm147 0h35v19H56Z" fill="#47696f" /><path d="M-95-34h43v5h-43Zm147 0h43v5H52Z" fill="#c1d2c3" />
    <path d="M-86-46h23v13h-23Zm147 0h23v13H61Z" fill="#5e987f" /><path d="M-81-45h14v4h-14Zm146 0h14v4H65Z" fill="#b0c99b" />
  </g>
  <g id={`${prefix}-office-link`}>
    <path d="M-230-297h460v53h-460Z" fill="#304d62" /><path d="M-224-291h448v40h-448Z" fill="#7fadb7" />
    <path d="M-215-285h430v27h-430Z" fill="#b5d5d4" /><path d="M-220-297h440v6h-440Zm0 49h440v6h-440Z" fill="#e0e2cf" />
    {[-188,-141,-94,-47,0,47,94,141,188].map(x=><path key={x} d={`M${x}-291h4v40h-4Z`} fill="#4f7186" />)}
    <path d="M-22-281h44v6h-44Zm5 12h34v5h-34Z" fill="#376b7e" />
  </g>
  {[0,1,2].map(variant=><g key={`cherry-${variant}`} id={`${prefix}-cherry-tree-${variant}`}>
    <path d="M-50-2h101v5H-50Z" fill="#5b776659" />
    <path d="M-13 0v-48h2v-37h-4v-41h-10v-16h-11v-23h12v14h17v24h8v-45h9v16h16v-24h13v30h-9v12H12v53H6v45h8V0Z" fill="#6d514f" />
    <path d="M-9-5v-55h4v-48h6v61h-4v42Zm-9-130h8v24h-5v-16h-3Zm37-17h11v5H19Z" fill="#ae7f73" />
    <path d={[
      'M-87-183v-31h12v-19h24v-15h20v-19H7v9h24v-12h29v11h21v19h19v36h-12v20H66v21H39v9H12v-10h-23v14h-36v-11h-25v-22Z',
      'M-94-190v-29h19v-19h25v-21h27v8h22v-25h42v8h21v19h24v17h14v43H83v17H56v16H18v-14H-9v11h-42v-11h-25v-20Z',
      'M-94-190v-38h13v-17h29v-8h30v-10h42v9h26v-14h28v12h17v18h12v30H89v20H72v16H53v17H20v-9H-9v14h-32v-14h-26v-13h-14v-13Z',
    ][variant]} fill={['#be7c92','#b67999','#ca8f9b'][variant]} />
    <path d="M-80-211h20v-17h33v-16H6v7h18v-16h34v10h24v22H61v19H29v-9H10v22h-23v16h-37v-10h-27v-13h-15Z" fill={variant===1?'#e1a8b8':'#eab3b4'} />
    <path d="M-66-212h15v-7h23v-13h21v8h20v-9h18v-12h28v6h18v12H59v9H33v-7H18v15H-2v11h-37v-6h-27Zm74 16h31v-9h23v-8h14v16H63v14H42v-8H8Zm-57 14h22v8h-22Z" fill="#f2c8bc" />
    <path d="M-52-219h11v4h-11Zm26-14h15v5h-15Zm24 13H9v4H-2Zm34-18h12v5H32Zm25 10h12v5H57Zm9 27h10v4H66Zm-32 19h8v5h-8Zm-57-10h13v5h-13Zm-51 8h9v4h-9Z" fill="#ffe3c8" />
    <path d="M-65-139h3v7h-3Zm107 12h4v6h-4Zm18 20h4v4h-4Zm-92-9h3v6h-3Zm83 92h5v3h-5Zm-80 17h8v3h-8Z" fill="#e6aab0" />
  </g>)}
  <g id={`${prefix}-pond-reeds`}>
    <path d="M-33-2h65v4h-65Z" fill="#3e6e7466" />
    <path d="M-4 0v-71h3V0Zm13 0v-51h3V0ZM-18 0v-52h3V0ZM23 0v-37h2V0ZM-27 0v-25h3V0Z" fill="#657e60" />
    <path d="M-21-59h8v17h-8Zm14-18h9v20h-9Zm13 20h9v16H6Zm15 16h7v11h-7Z" fill="#98765e" />
    <path d="M-19-58h3v10h-3Zm14-17h3v14h-3Zm13 20h3v11H8Z" fill="#c79b75" />
    <path d="M-12 0v-15h-9v-12h-8v-9h7v8h6v11h4v-23h4V0Zm17 0v-13h7v-15h6v-8h5v13h-5v15h-7v8Zm15 0v-9h7v-14h5v23Z" fill="#91a06a" />
    <path d="M-37 3h23v2h-23Zm44 1h32v2H7Z" fill="#bfceae" />
  </g>
  {[0,1,2].map(variant=><g key={`office-arch-${variant}`} id={`${prefix}-office-arch-${variant}`}>
    <path d="M-36-103h8V0h-8Zm64 0h8V0h-8ZM-43-103h86v12h-86Zm5 22h76v19h-76Z" fill={variant===1?'#657a8c':'#798c92'} />
    <path d="M-31-97h3V-4h-3Zm62 0h3V-4h-3ZM-39-98h78v3h-78Zm4 22h70v3h-70Z" fill="#c6d8d0" />
    <path d="M-30-70h14v4h-14Zm20 0H5v4h-15Zm21 0h18v4H11Z" fill={variant===2?'#d2a96c':'#8fcaca'} />
  </g>)}
  {[0,1,2].map(variant=><g key={`office-low-${variant}`} id={`${prefix}-office-low-${variant}`}>
    <path d="M-42-2h84v5h-84Z" fill="#26364a66" />
    {variant===0?<><path d="M-34-50h12V0h-12Zm56 0h12V0H22ZM-24-34h48v9h-48Z" fill="#647e8c" /><path d="M-31-47h4V-3h-4Zm56 0h4V-3h-4ZM-22-31h44v3h-44Z" fill="#c7d9d0" /></>:variant===1?<><path d="M-40-27h80v27h-80Z" fill="#697f87" /><path d="M-42-31h84v5h-84Z" fill="#c5d1bf" /><path d="M-31-46h18v14h-18Zm23-7h21v21H-8Zm27 9h16v12H19Z" fill="#709479" /><path d="M-25-44h10v4h-10Zm22-7H8v5H-3Z" fill="#b4c59a" /></>:<><path d="M-37-47h74v34h-74Zm7 34h7V0h-7Zm53 0h7V0h-7Z" fill="#758996" /><path d="M-33-43h66v7h-66Zm0 17h66v7h-66Z" fill="#d6d8bd" /><path d="M-31-42h10v5h-10Zm22 0h10v5H-9Zm22 0h10v5H13Z" fill="#b18c71" /></>}
  </g>)}
  <g id={`${prefix}-office-cargo`}><path d="M-31-102h62v102h-62Z" fill="#45647b" /><path d="M-27-98h54v58h-54Z" fill="#92bdc3" /><path d="M-21-91h42v31h-42Z" fill="#2f5968" /><path d="M-11-84h22v6h-22Zm0 12h14v5h-14Z" fill="#b5ddc8" /><path d="M-27-33h36v23h-36Z" fill="#8caeac" /><path d="M15-38h9v27h-9Zm0 22h-9v7h18Z" fill="#d9cfad" /><path d="M-24-103h48v5h-48Z" fill="#c6d8cb" /></g>
  {[0,1,2,3].map(frame=><g id={`${prefix}-china-sahur-${frame}`} key={`china-sahur-${frame}`}><use href={`#${prefix}-sahur-${frame}`} /><path d="M-14-95h6v-5H8v5h6v8h-28Z" fill="#a84943" /><path d="M-11-89h22v3h-22Zm9-8h4v4h-4Z" fill="#eec887" /></g>)}
  {[0,1,2].map(variant => <g key={`china-low-${variant}`} id={`${prefix}-china-low-${variant}`}>
    <path d="M-43-4h86v5h-86Z" fill="#2c313855" />
    <path d="M-35-52h8V0h-8Zm62 0h8V0h-8ZM-43-44h86v13h-86Zm6 21h74v9h-74Z" fill={variant === 2 ? '#638360' : '#9d484b'} />
    <path d="M-32-51h3v48h-3Zm62 0h3v48h-3ZM-41-42h82v3h-82Zm6 22h70v3h-70Z" fill="#edc17c" />
    {variant === 0 ? <path d="M-14-39h28v5h-28Zm5 5h18v14h-18Zm-4 14h26v4h-26Z" fill="#d67157" /> : variant === 1 ? <path d="M-28-42h10v11h-10Zm23 0H5v11H-5Zm23 0h10v11H18Z" fill="#edc17c" /> : <path d="M-22-43h4v29h-4Zm13 0h4v29h-4Zm14 0h4v29H5Zm13 0h4v29h-4Z" fill="#a3b87a" />}
  </g>)}
  {[0,1,2].map(variant => <g key={`china-arch-${variant}`} id={`${prefix}-china-arch-${variant}`}>
    <path d="M-36-103h10V0h-10Zm62 0h10V0H26Z" fill="#9e444b" /><path d="M-32-100h3v97h-3Zm61 0h3v97h-3Z" fill="#e9986c" />
    <path d="M-48-109h10v-8h8v8h60v-8h8v8h10v9h-96Z" fill="#395c59" /><path d="M-41-99h82v11h-82Z" fill="#e2b76d" />
    <path d="M-40-85h80v22h-80Z" fill={variant === 1 ? '#bc7451' : '#a34c50'} /><path d="M-36-81h72v3h-72Zm0 15h72v3h-72Z" fill="#edbd71" />
    {[-22,22].map(x => <g key={x}><path d={`M${x-2}-91h4v11h-4Zm-8 11h20v17h-20Zm4 17h12v4h-12Zm4 4h4v7h-4Z`} fill="#cb5b4b" /><path d={`M${x-3}-77h6v10h-6Z`} fill="#ffcc80" /></g>)}
  </g>)}
  <g id={`${prefix}-china-cart`}>
    <path d="M-39-5h78v6h-78Z" fill="#29303c66" /><path d="M-31-100h62v94h-62Z" fill="#a25c47" /><path d="M-28-96h56v88h-56Z" fill="#d5975b" />
    <path d="M-35-99h70v8h-70Zm4 24h62v6h-62Zm0 24h62v6h-62Zm0 24h62v6h-62Z" fill="#efd093" /><path d="M-24-88h5v15h-5Zm38 0h5v15h-5Zm-22 23h5v15h-5Zm-8 24h5v14h-5Z" fill="#875742" />
    <path d="M-16-92h32v24h-32Z" fill="#9d4349" /><path d="M-7-88H7v4H-7Zm-3 7h20v4h-20Zm7-7h6v18h-6Z" fill="#efc477" />
  </g>
  {[0,1].map(variant => <g key={`china-stall-${variant}`} id={`${prefix}-china-stall-${variant}`}>
    <path d="M-43-99h10v-7h8v7h50v-7h8v7h10v10h-86Z" fill="#456d64" /><path d="M-37-88h74v7h-74Zm7 7h6V0h-6Zm48 0h6V0h-6Z" fill="#af5649" /><path d="M-34-34h68v30h-68Z" fill="#b87c4d" /><path d="M-38-38h76v8h-76Z" fill="#eac78b" />
    {[-20,0,20].map(x => <g key={x}><path d={`M${x-6}-52h12v12h-12Z`} fill={variant ? '#e3d0ab' : '#718d5b'} /><path d={`M${x-4}-73h8v21h-8Z`} fill="#d1694e" /><path d={`M${x-2}-70h4v10h-4Z`} fill="#f3c776" /></g>)}
  </g>)}
  {[0,1,2].map(variant => <g key={`park-tree-${variant}`} id={`${prefix}-park-tree-${variant}`}>
    <path d="M-56-2H53v5H-56Z" fill="#4d684459" />
    <path d="M-13 1v-83h-4v-40h-10v-18h-14v-21h12v16h13v17h9v-45H7v52h6v-21h13v-18h11v27H26v20H14v60H8v54Z" fill="#705847" />
    <path d="M-9-5v-70h6v-41h5v54h-4v57Zm-13-129h5v7h-5Zm43-16h8v5h-8Z" fill="#aa895c" />
    <path d={[
      'M-92-181v-42h14v-20h20v-14h23v-12h41v10h28v-10h23v13h20v19h16v22h9v39H86v22H62v17H37v9H1v-10h-32v10h-26v-14h-18v-20Z',
      'M-83-169v-23h15v-20h12v-20h15v-20h19v-20h33v12h22v22h15v16h18v18h14v19h14v26H78v20H55v21H26v-9H1v10h-38v-11h-22v-16h-15v-25Z',
      'M-95-181v-33h17v-18h20v-16h32v-13h31v12h26v-11h27v12h25v17h20v32H90v25H74v19H53v17H22v-8H-4v10h-31v-10h-32v-16h-17v-19Z',
    ][variant]} fill={['#467250','#395f53','#537957'][variant]} />
    <path d="M-78-214h17v-17h31v-17h28v10h27v-12h32v13h19v21H59v22H36v14h-31v-9h-29v18h-33v-13h-21Z" fill={['#6f9662','#5a855e','#799a65'][variant]} />
    <path d="M-61-216h14v-10h25v-13h17v8h24v-10h24v12h18v17H35v14H11v-8h-30v9h-28v-10h-14Zm31 21h25v7h-25Z" fill="#99b274" />
    <path d="M-58-243h14v5h-14Zm26 50h14v5h-14Zm35-39h16v5H3Zm33 21h11v5H36Zm-82 40h20v6h-20Zm15 19h16v4h-16Zm53-12h22v5H22Zm31-22h13v5H53Zm12 39h9v4h-9Z" fill="#aac17e" />
    {variant===2&&<path d="M-29-211h7v8h-7Zm45 16h8v7h-8Zm-2 42h7v7h-7Zm46-74h5v6h-5Z" fill="#d5a26f" />}
  </g>)}
  {[0,1,2].map(variant => <g key={`park-arch-${variant}`} id={`${prefix}-park-arch-${variant}`}>
    <path d="M-36-104h8V0h-8Zm64 0h8V0h-8Z" fill="#786448" /><path d="M-43-105h86v13h-86Zm5 20h76v22h-76Z" fill="#57754a" />
    <path d="M-31-101h3v97h-3Zm62 0h3v97h-3Z" fill="#c6ac74" /><path d="M-38-110h14v-7h15v8h22v-7h16v8h11v18h-14v8H9v-6h-21v7h-19v-7h-7Z" fill="#73915b" />
    <path d="M-30-103h14v4h-14Zm24-4H8v4H-6Zm25 7h14v4H19Zm-52 26h20v4h-20Zm35-2h22v4H2Z" fill="#a9bc75" />
    {variant===1&&<path d="M-26-97h6v7h-6Zm19-9h7v7h-7Zm29 7h6v7h-6Z" fill="#e2ab9a" />}
    {variant===2&&<path d="M-31-73h62v5h-62Z" fill="#bb995f" />}
  </g>)}
</>; }
