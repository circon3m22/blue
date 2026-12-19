/** Solid-color, integer-coordinate sprites cached by both the Canvas and GPU runners. */
function Container({x=0,y=0,tone=0}:{x?:number;y?:number;tone?:number}) {
  const [rim,face,side,light,ribs]=[
    ['#503b42','#ac5e4d','#673f45','#d18b65','#8a4c46'],
    ['#294e55','#528e87','#346365','#8fb6a0','#3f726f'],
    ['#4c4652','#8a846e','#656755','#bdb189','#77735d'],
  ][tone];
  return <g transform={`translate(${x} ${y})`}>
    <path d="M-65-57h110l21 8v49H-65Z" fill={rim}/>
    <path d="M-61-54H44v51H-61Z" fill={face}/><path d="M44-54l19 8v43H44Z" fill={side}/>
    <path d="M-61-54H44l16 7H-60Z" fill={light}/>
    <path d="M-56-45h3v35h-3Zm11 0h3v35h-3Zm11 0h3v35h-3Zm11 0h3v35h-3Zm11 0h3v35h-3Zm11 0h3v35h-3Zm11 0h3v35h-3Zm11 0h3v35h-3Zm11 0h3v35h-3Zm15 3h3v33h-3Zm8 3h2v30h-2Z" fill={ribs}/>
    <path d="M-63-53h6v5h-6Zm102 0h7v5h-7ZM-63-6h6v4h-6Zm102 0h7v4h-7Z" fill={light}/>
    <path d="M-42-37h25v12h-25Z" fill={rim}/><path d="M-39-34h7v3h-7Zm11 0h8v3h-8Zm-11 5h14v2h-14Z" fill={light}/>
  </g>;
}
function Ship({variant}:{variant:number}) {
  return <>
    <path d="M-125 2h84v3h-84Zm126 5h96v3H1Zm-109 8h49v2h-49Zm131-4h98v2H23Z" fill="#8fb9b4" opacity=".77"/>
    {variant===0?<><path d="M-94-35H105v5H94v7H81v7H-76v-5h-13v-7h-5Z" fill="#314e5b"/>
      <path d="M-88-32h177v5H-88Zm16 11H74v4H-72Z" fill="#a26150"/>
      <Container x={5} y={-36} tone={0}/><Container x={30} y={-88} tone={1}/>
      <path d="M-78-76h43v42h-43Zm8-11h29v11h-29Z" fill="#d1c2a5"/><path d="M-73-69h33v13h-33Z" fill="#517b85"/>
      <path d="M-68-99h4v13h-4Zm-5 4h16v3h-16Z" fill="#4e626a"/>
      <path d="M-71-66h8v4h-8Zm12 0h11v4h-11Z" fill="#b9d1c5"/>
    </>:variant===1?<><path d="M-55-20h108v5h-8v7h-11v8h-66v-6h-13v-7h-10Z" fill="#3c6269"/>
      <path d="M-51-20H51v5H-51Z" fill="#d1beb0"/><path d="M-24-50h42v29h-42Zm-5-4h51v6h-51Z" fill="#dabba1"/>
      <path d="M-19-46h32v9h-32Z" fill="#517d83"/><path d="M-13-64h4v10h-4Zm-10 2h23v3h-23Z" fill="#3e5b65"/>
      <path d="M-49-10h94v4h-94Zm77-13h12v3H28Z" fill="#b96752"/>
    </>:<><path d="M-51-25h103v5h-7v8H34v8H-38v-6h-8v-8h-5Z" fill="#455667"/>
      <path d="M-49-25H50v4H-49Z" fill="#d8ba87"/><path d="M-36-38h26v12h-26Zm51 2h22v12H15Z" fill="#a57f55"/>
      <path d="M-7-68h4v43h-4Zm-24 0H14v4h-45Zm9 4h3v24h-3Zm25 0h3v24H3Z" fill="#6a6659"/>
      <path d="M-34-37h22v3h-22Zm54 2h14v3H20Z" fill="#ddba78"/>
    </>}
  </>;
}
function BridgeTower({variant}:{variant:number}) {
  if(variant===1)return <>
    <path d="M-16-9h32v9h-32Zm8-112H7V-7H-8Zm0-36h6v37h-6Zm5-4h45v6H-3Zm31-5h23v13H28Z" fill="#3f5b64"/>
    <path d="M-4-120h4v108h-4Zm2-39h32v2H-2Zm34-6h15v3H32Z" fill="#a2bcba"/>
    <path d="M31-155h17v4H31Z" fill="#f6db9c"/><path d="M-10-12h20v6h-20Z" fill="#b3bfad"/>
  </>;
  if(variant===2)return <>
    <path d="M-29-6h56v6h-56Zm7-58h40v58h-40Zm37 16h16v42H15Z" fill="#3d5964"/>
    <path d="M-18-60h33v50h-33Z" fill="#7b9998"/><path d="M-14-55h25v24h-25Z" fill="#4f6b75"/>
    <path d="M-13-56H8v3h-21Zm1 16h20v3h-20Zm-1 16h16v3h-16Z" fill="#a3b6a7"/>
    <path d="M-4-78h5v16h-5Zm-5-5h15v6H-9Z" fill="#d99c67"/><path d="M-3-82h8v3h-8Z" fill="#f7cf8e"/>
  </>;
  return <>
    <path d="M-29-15h58v15h-58Zm8-298h42v302h-42Zm-3-16h48v19h-48Z" fill="#486069"/>
    <path d="M-18-310h28v296h-28ZM-21-327h39v13h-39Z" fill="#a9b5a6"/>
    <path d="M-17-309h5v284h-5Zm-2-17h34v3h-34Z" fill="#e1dcc0"/>
    <path d="M11-309h7v296h-7Zm-32 31h42v8h-42Zm0 103h42v9h-42Zm0 94h42v8h-42Z" fill="#698488"/>
    <path d="M-7-264h9v84h-9Zm0 103h9v73h-9Z" fill="#849e9a"/>
    <path d="M-25-14h50v6h-50Z" fill="#b5bca6"/>
    <path d="M-13-340h26v12h-26Z" fill="#5a5660"/><path d="M-8-338H8v6H-8Z" fill="#de8a65"/>
  </>;
}
function BridgeSpan() {
  const cable=(s:number)=>`M${s*176}-309l${s*-34} 121v6l${s*34} -119Z M${s*175}-288l${s*-26} 118v5l${s*26} -118Z M${s*174}-265l${s*-18} 121v5l${s*18} -122Z M${s*173}-240l${s*-10} 123v5l${s*10} -123Z`;
  return <>
    <path d="M-178-310h356v17h-356Z" fill="#4c6874"/>
    <path d="M-178-309h356v5h-356Z" fill="#a6b7b0"/>
    <path d="M-156-303l28 9h-13l-21-8Zm46 0 28 9h-13l-21-8Zm46 0 28 9h-13l-21-8Zm46 0 28 9H-3l-21-8Zm46 0 28 9H43l-21-8Zm46 0 28 9H89l-21-8Zm46 0 28 9h-13l-21-8Z" fill="#789598"/>
    <path d={cable(-1)+cable(1)} fill="#a6b8ae"/>
    <path d="M-24-300h48v35h-48Z" fill="#34526a"/><path d="M-21-296h42v26h-42Z" fill="#647f85"/>
    <path d="M-13-281h5v6h-5Zm10-9H3v8h-6Zm11 9h5v6H8Z" fill="#e4d6a5"/>
  </>;
}
function Timber({variant=0}:{variant?:number}) {
  const bark=variant?'#533e34':'#624736',face=variant?'#9c7a4e':'#c0965e',light=variant?'#c6a674':'#e2bd82';
  return <>
    <path d="M-38-4h76v7h-76Z" fill="#3d3f37" opacity=".48"/>
    <path d="M-33-83h58l8-5h10v11l-9 5v67h-68v-72Z" fill={bark}/>
    <path d="M-32-82h56l11-6h7l-8 9h-67Z" fill={light}/>
    <path d="M-30-76h57v19h-57Zm0 23h57v21h-57Zm0 25h57v20h-57Z" fill={face}/>
    <path d="M-28-73h32v2h-32Zm19 12h33v2H-9Zm-17 13h42v3h-42Zm9 9h35v3h-35Zm-8 17h28v2h-28Zm36 6h13v3H11Z" fill={light}/>
    <path d="M-23-80h5v73h-5Zm43-1h5v74h-5Z" fill="#746b50"/><path d="M-22-81h2v72h-2Zm43-1h2v72h-2Z" fill="#c6a45e"/>
    <path d="M-35-10h71v8h-71Zm4-83h62v12h-62Z" fill={bark}/><path d="M-30-92h57v4h-57Z" fill={light}/>
  </>;
}
function Sawmill({variant}:{variant:number}) {
  const [wall,trim,roof,shadow]=variant===1?['#88794f','#c3ae72','#4d5d4c','#514d40']:['#a37b51','#d1ac69','#617065','#5d4c40'];
  return <>
    <path d="M-135-10h276V2h-276Z" fill="#4b5143" opacity=".48"/>
    <path d="M-122-123h165l75 20v102h-240Z" fill={shadow}/>
    <path d="M-121-126h164V-4h-164Z" fill={wall}/><path d="M43-115l72 21v90H43Z" fill={shadow}/>
    <path d="M-146-121l62-63h105l44 53 73 38v11l-96-32h-188Z" fill={roof}/>
    <path d="M-145-125l59-61H20l48 54 68 35v7l-75-34-45-53h-96l-52 54Z" fill={trim}/>
    <path d="M-111-129l43-43h74l31 43Z" fill={shadow}/><path d="M-86-143l20-21h52l21 21Z" fill="#475e60"/>
    <path d="M-57-159h43v5h-43Z" fill="#95a393"/>
    <path d="M-113-106h5V-6h-5Zm15 0h4V-6h-4Zm16 0h4V-6h-4Zm16 0h4V-6h-4Zm16 0h4V-6h-4Zm16 0h4V-6h-4Zm17 0h4V-6h-4Zm17 0h4V-6h-4Zm18 0h4V-6h-4Zm17 0h4V-6h-4Z" fill={shadow}/>
    <path d="M-108-1h60v-69h-60Z" fill="#403f3b"/><path d="M-106-71h58v7h-58Zm0 0h5v67h-5Z" fill={trim}/>
    <path d="M-28-86h49v32h-49Z" fill="#4c5751"/><path d="M-25-83h41v22h-41Z" fill="#788d80"/>
    <path d="M-9-83h5v22h-5Zm-15 9h38v3h-38Z" fill={wall}/>
    <path d="M-9-52h25v5H-9Zm-18 17h45v5h-45Zm77-11 56 13v15L50-31Z" fill={trim}/>
    <path d="M58-45l46 12v4l-46-11Z" fill="#4a4b41"/>
    {variant===1?<path d="M45-157h24v35H45Zm-4-6h32v8H41Z" fill="#61564b"/>:<path d="M76-187h21v70H76Zm-4-4h30v9H72Z" fill="#63564b"/>}
    <path d="M-132-13h170v10h-170Z" fill="#707665"/>
    <path d="M-131-13H33v4h-164Z" fill="#a99b73"/>
  </>;
}
function SawmillYard({variant}:{variant:number}) {
  return variant===0?<><g transform="translate(-28) scale(.8)"><Timber/></g><g transform="translate(40) scale(.66)"><Timber variant={1}/></g>
    <path d="M-67-11h145v6H-67Z" fill="#655640"/><path d="M-65-10h140v2H-65Z" fill="#c2a373"/>
  </>:<>
    <path d="M-64-4H71v4H-64Z" fill="#383b3c" opacity=".5"/>
    <path d="M-57-14h92v14h-92Zm15-31h44v30h-44Zm52-40h41v70H10Z" fill="#4d5044"/>
    <path d="M-53-16h85v8h-85Zm15-25h37v20h-37Zm51-39h33v61H13Z" fill="#8e8d59"/>
    <path d="M17-79h25v25H17Z" fill="#496158"/><path d="M20-76h18v6H20Z" fill="#b1ae83"/>
    <path d="M44-58h18v28H44Zm-3 24h21v6H41Z" fill="#66664e"/>
    <path d="M-45-53h22v9h-22Z" fill="#c1a06e"/><path d="M-48-13h20v12h-20Zm65 0h20v12H17Z" fill="#333d3e"/>
    <path d="M-18-28h14v4h-14Zm38 8h15v4H20Z" fill="#d6b376"/>
  </>;
}

export function RunnerInfrastructureSprites({prefix}:{prefix:string}) {
  return <>
    {[0,1,2].map(variant=><g key={variant} id={`${prefix}-bridge-pylon-${variant}`}><BridgeTower variant={variant}/></g>)}
    {[0,1,2].map(variant=><g key={variant} id={`${prefix}-boat-${variant}`}><Ship variant={variant}/></g>)}
    <g id={`${prefix}-bridge-pylon-west`}><g transform="translate(176 0)"><BridgeSpan/></g><BridgeTower variant={0}/></g>
    {[0,1].map(variant=><g key={variant} id={`${prefix}-sawmill-${variant}`}><Sawmill variant={variant}/></g>)}
    {[0,1].map(variant=><g key={variant} id={`${prefix}-sawmill-yard-${variant}`}><SawmillYard variant={variant}/></g>)}
    <g id={`${prefix}-timber-stack`}><Timber/></g>
    <g id={`${prefix}-saw-beam`}>
      <path d="M-46-103h93v10h-93Zm8 92h15v11h-15Zm61 0h15v11H23Zm-59-93h10V-9h-10Zm62 0h10V-9H26Z" fill="#574639"/>
      <path d="M-34-99h4V-9h-4Zm62 0h5V-9h-5ZM-44-101h90v4h-90Z" fill="#b28b5a"/>
      <path d="M-37-82h74v20h-74Z" fill="#62564a"/>
      <path d="M-35-80h71v4h-71Zm4 15h64v2h-64Z" fill="#d1ab66"/>
      <path d="M-32-76h12l-9 11h-7Zm23 0H3l-9 11h-13Zm24 0h13l-9 11H6Z" fill="#d8b06d"/>
      <path d="M-34-61h8v5h-8Zm16 0h9v5h-9Zm17 0h9v5h-9Zm17 0h9v5h-9Z" fill="#9fa79a"/>
    </g>
  </>;
}
