import type {KnopikBodyArtwork,KnopikRigDirection} from '../go/app/knopik-adventure-art';

type Direction={direction:KnopikRigDirection};
type Paw=Direction & {side:'near'|'far'};

const ink='#683f2a',umber='#a55c34',russet='#be733e',gold='#d89050',sun='#e9a563';
const oat='#dcba8c',cream='#f2dcb2',ivory='#fff0ce',nose='#332923',noseLight='#9d7354';

function Frost({crust,powder}:{crust:string;powder:string}){
  return <g className="snow-on-fur" opacity="0" style={{opacity:'var(--snow-coat,0)'}}>
    <path d={crust} fill="#a3bfce"/><path d={powder} fill="#f3f6eb"/>
  </g>;
}

function Ear({direction,side}:Paw){
  const profile=direction==='side',back=direction.startsWith('back'),turned=direction.endsWith('diagonal');
  const far=side==='far';
  const x=far?(profile?6:direction==='back-diagonal'?17:turned?28:-29)
    :(profile?-13:direction==='back-diagonal'?-24:turned?-26:24);
  const y=far?(profile?-4:turned?-4:0):(profile?-1:turned?2:0);
  const mirror=turned||profile?(far?-1:1):1;
  return <g transform={`translate(${x} ${y}) scale(${mirror} 1)`}>
    <g data-snow-knopik-part={far?'far-ear':'near-ear'} data-knopik-ear-pivot="0 -125">
      {far?<>
        <path d="M-12-114V-143H-10V-150H-6V-155H-1V-151H4V-147H8V-142H13V-136H17V-114Z" fill={ink}/>
        <path d="M-9-116V-144H-7V-152H-2V-148H3V-143H7V-138H12V-116Z" fill={russet}/>
        <path d="M-7-135V-146H-4V-150H-1V-146H2V-142H6V-138H9V-132H-6V-135Z" fill={back?gold:cream}/>
        <path d="M-7-145H-4V-141H-7ZM-4-151H-1V-148H-4Z" fill={sun}/>
      </>:<>
        <path d={profile||turned?'M-15-124V-132H-11V-140H-7V-147H-2V-154H4V-156H9V-151H12V-144H15V-120H12V-115H7V-111H-6V-115H-11V-119H-15Z'
          :'M-15-124V-132H-11V-140H-7V-147H-2V-154H4V-156H9V-151H12V-144H15V-124H11V-120H-10V-124Z'} fill={ink}/>
        <path d={profile||turned?'M-11-125V-132H-8V-139H-4V-146H1V-152H7V-148H10V-142H12V-120H9V-116H5V-114H-4V-117H-8V-121H-11Z'
          :'M-11-125V-132H-8V-139H-4V-146H1V-152H7V-148H10V-142H12V-124H8V-122H-7V-125Z'} fill={russet}/>
        <path d="M-5-130V-138H-1V-145H3V-150H7V-145H9V-132H6V-126H-4V-130Z" fill={back?gold:cream}/>
        <path d="M1-145H4V-148H6V-142H4V-137H1Z" fill={back?sun:ivory}/>
        <path d="M-7-133H-3V-128H2V-125H-7ZM10-139H12V-127H10Z" fill={back?russet:oat}/>
      </>}
    </g>
  </g>;
}

type HeadPlanes={outline:string;middle:string;light:string;shade:string};
const skull:Record<KnopikRigDirection,HeadPlanes>={
  front:{
    outline:'M-36-129H-27V-134H24V-129H35V-121H40V-109H43V-91H40V-83H43V-77H36V-73H27V-69H17V-64H-17V-68H-29V-72H-39V-77H-44V-84H-41V-91H-44V-110H-41V-122H-36Z',
    middle:'M-36-126H-26V-131H23V-126H33V-119H38V-108H40V-92H37V-83H40V-79H34V-75H26V-71H16V-67H-16V-71H-28V-74H-37V-79H-41V-83H-38V-92H-41V-109H-38V-121H-36Z',
    light:'M-35-124H-26V-129H22V-125H32V-118H36V-109H31V-105H20V-102H8V-106H-8V-102H-24V-105H-34V-109H-37V-119H-35Z',
    shade:'M-39-104H-34V-95H-30V-87H-25V-80H-30V-76H-37V-80H-40V-85H-37V-92H-39ZM34-104H39V-92H36V-85H39V-80H35V-76H27V-82H31V-92H34Z',
  },
  side:{
    outline:'M-26-130H12V-126H24V-120H31V-111H35V-98H40V-93H47V-88H50V-81H45V-74H37V-70H23V-67H4V-70H-10V-74H-22V-80H-30V-86H-36V-94H-39V-105H-35V-116H-31V-123H-26Z',
    middle:'M-25-127H11V-123H23V-117H29V-109H33V-97H38V-91H45V-86H47V-82H42V-76H36V-72H22V-69H4V-72H-9V-76H-20V-82H-28V-88H-34V-96H-36V-104H-33V-115H-29V-122H-25Z',
    light:'M-25-125H11V-122H22V-116H27V-109H31V-102H22V-98H12V-102H0V-105H-10V-109H-23V-112H-30V-118H-25Z',
    shade:'M-35-103H-30V-98H-23V-92H-12V-88H-7V-81H4V-76H-9V-78H-21V-83H-28V-89H-34V-96H-35Z',
  },
  'front-diagonal':{
    outline:'M-27-130H17V-126H28V-120H34V-110H37V-98H41V-91H45V-84H41V-77H34V-72H23V-67H10V-64H-9V-67H-24V-72H-33V-77H-40V-84H-44V-94H-40V-108H-37V-120H-33V-126H-27Z',
    middle:'M-26-127H16V-124H26V-118H32V-109H35V-97H39V-89H42V-84H38V-78H32V-74H22V-69H9V-66H-8V-69H-23V-74H-31V-79H-38V-86H-41V-94H-38V-108H-35V-119H-31V-124H-26Z',
    light:'M-27-125H15V-122H25V-117H30V-110H33V-103H27V-100H16V-104H7V-101H-8V-104H-20V-107H-31V-112H-34V-119H-30V-123H-27Z',
    shade:'M-38-105H-33V-96H-28V-90H-21V-84H-17V-78H-23V-74H-30V-79H-37V-86H-40V-94H-38ZM35-104H37V-98H39V-91H36V-94H33V-101H35Z',
  },
  back:{
    outline:'M-35-128H-26V-134H24V-129H35V-121H40V-111H43V-94H40V-84H44V-79H37V-74H28V-70H17V-66H-16V-69H-27V-73H-37V-78H-43V-83H-40V-92H-44V-105H-41V-117H-36V-124H-35Z',
    middle:'M-34-126H-25V-131H23V-126H33V-119H38V-109H40V-95H37V-84H40V-80H35V-76H27V-72H16V-69H-15V-72H-26V-76H-35V-80H-40V-83H-37V-93H-41V-105H-38V-116H-34Z',
    light:'M-33-123H-24V-128H22V-124H31V-117H36V-109H38V-104H32V-101H23V-97H12V-95H-11V-97H-21V-100H-30V-103H-36V-110H-35V-117H-33Z',
    shade:'M-40-99H-34V-92H-29V-88H-19V-85H-8V-82H7V-85H19V-88H29V-92H36V-99H40V-92H37V-84H40V-81H34V-76H25V-72H15V-69H-15V-72H-27V-76H-35V-80H-39V-84H-37V-92H-40Z',
  },
  'back-diagonal':{
    outline:'M-30-130H14V-127H24V-121H31V-111H37V-101H40V-91H37V-82H31V-76H24V-71H14V-66H-4V-64H-17V-67H-29V-73H-37V-79H-43V-87H-46V-95H-43V-105H-39V-117H-35V-126H-30Z',
    middle:'M-29-127H13V-124H23V-118H29V-109H34V-100H37V-92H34V-83H29V-78H23V-73H13V-68H-4V-66H-16V-69H-28V-75H-35V-81H-41V-88H-43V-95H-40V-105H-37V-116H-33V-124H-29Z',
    light:'M-27-125H11V-122H21V-116H27V-109H32V-103H27V-99H18V-95H8V-93H-11V-95H-20V-98H-28V-102H-36V-111H-34V-118H-30V-123H-27Z',
    shade:'M-42-97H-36V-92H-31V-85H-23V-81H-13V-78H2V-80H13V-84H23V-88H31V-96H37V-91H34V-83H29V-78H23V-73H13V-68H-4V-66H-15V-69H-27V-75H-34V-81H-40V-88H-43Z',
  },
};

function Eye({x,y,far=false}:{x:number;y:number;far?:boolean}){
  return <g data-snow-knopik-part="eye" transform={`translate(${x} ${y})`}>
    <g data-knopik-lid="open">
      <path d={far?'M-4-5H3V-3H5V5H2V7H-3V4H-4Z'
        :'M-8-4H-5V-7H4V-5H7V-2H8V5H5V7H-5V5H-8Z'} fill={ink}/>
      <path d={far?'M-3-4H2V-2H4V4H1V6H-2V4H-3Z'
        :'M-6-4H-3V-6H3V-4H6V-1H7V4H4V6H-4V4H-6Z'} fill={nose}/>
      <path d={far?'M1 1H4V4H1Z':'M3 0H7V4H3V6H0V4H3Z'} fill="#93623d" data-skin-eye="iris"/>
      <path d={far?'M-3-3H0V0H-3Z':'M-5-4H-1V0H-5ZM2 3H4V4H2Z'} fill={ivory}/>
    </g>
    <g data-knopik-lid="narrow" display="none">
      <path d={far?'M-4-2H-2V-4H3V-2H5V3H3V5H-3V3H-4Z'
        :'M-8-2H-5V-5H3V-4H6V-2H8V3H5V5H-5V3H-8Z'} fill={ink}/>
      <path d={far?'M-2-2H3V3H-2Z':'M-6-2H5V0H6V3H-5V1H-6Z'} fill={nose}/>
      <path d={far?'M-2-2H0V0H-2Z':'M-5-3H-1V0H-5Z'} fill={ivory}/>
    </g>
    <path data-knopik-lid="closed" display="none" fill={ink}
      d={far?'M-4-1H-2V0H2V-1H4V1H2V3H-2V1H-4Z'
        :'M-8-2H-5V0H5V-2H8V1H5V3H-5V1H-8Z'}/>
  </g>;
}

function FrontFace(){
  return <>
    <path data-snow-knopik-part="brows" d="M-32-109H-27V-112H-16V-110H-13V-107H-30V-108H-32ZM16-110H22V-112H29V-110H33V-107H16Z" fill={ivory}/>
    <Eye x={-23} y={-100}/><Eye x={22} y={-100}/>
    <g data-snow-knopik-part="muzzle">
      <path d="M-38-81H-34V-88H-30V-93H-19V-91H-13V-86H-7V-90H7V-86H12V-91H19V-94H29V-91H34V-87H38V-81H35V-77H29V-74H20V-70H11V-67H-13V-70H-23V-74H-32V-77H-38Z" fill={oat}/>
      <path d="M-37-81H-32V-88H-27V-91H-20V-89H-15V-85H-8V-88H8V-85H14V-90H20V-92H28V-89H32V-85H36V-81H33V-77H27V-74H18V-71H9V-69H-12V-72H-22V-74H-29V-78H-37Z" fill={cream}/>
      <path d="M-29-85H-23V-88H-18V-84H-13V-80H-19V-76H-25V-79H-29ZM17-85H22V-89H27V-86H31V-80H25V-77H19V-80H16V-83H17ZM-7-78H8V-75H12V-73H6V-71H-7V-73H-12V-75H-7Z" fill={ivory}/>
      <path d="M-8-91H8V-89H12V-85H8V-82H4V-80H-4V-82H-8V-85H-12V-89H-8Z" fill={nose}/>
      <path d="M-8-89H6V-87H-8Z" fill={noseLight}/>
      <path d="M-2-81H2V-77H7V-79H10V-76H7V-74H2V-73H-3V-74H-8V-76H-10V-79H-7V-77H-2Z" fill={ink}/>
      <path d="M-23-82H-20V-80H-23ZM22-82H25V-80H22Z" fill={oat}/>
    </g>
  </>;
}
function SideFace(){
  return <>
    <path data-snow-knopik-part="brows" d="M14-108H18V-112H27V-110H30V-107H14Z" fill={ivory}/>
    <Eye x={24} y={-100}/>
    <g data-snow-knopik-part="muzzle">
      <path d="M-7-83H-2V-89H4V-92H15V-94H24V-91H30V-94H35V-91H42V-88H47V-82H43V-77H36V-73H24V-70H8V-73H1V-77H-5V-81H-7Z" fill={oat}/>
      <path d="M-3-83H2V-88H7V-90H16V-92H24V-89H31V-92H35V-89H41V-86H45V-82H41V-77H34V-74H23V-72H8V-75H2V-79H-3Z" fill={cream}/>
      <path d="M6-87H14V-90H21V-87H28V-84H37V-86H42V-82H36V-79H31V-76H21V-75H11V-78H6Z" fill={ivory}/>
      <path d="M40-95H47V-93H51V-90H52V-87H48V-85H43V-88H39V-92H40Z" fill={nose}/>
      <path d="M41-94H47V-92H41Z" fill={noseLight}/>
      <path d="M43-85H46V-81H43V-78H38V-76H32V-78H29V-81H32V-79H37V-80H41V-83H43Z" fill={ink}/>
    </g>
  </>;
}
function QuarterFace(){
  return <>
    <path data-snow-knopik-part="brows" d="M-16-109H-13V-113H-4V-111H-1V-108H-16ZM22-111H24V-114H31V-112H34V-109H22Z" fill={ivory}/>
    <Eye x={-8} y={-101}/><Eye x={27} y={-103} far/>
    <g data-snow-knopik-part="muzzle">
      <path d="M-32-85H-28V-90H-21V-94H-13V-92H-6V-88H3V-84H9V-89H16V-92H23V-94H31V-91H37V-88H43V-82H39V-77H32V-73H24V-70H17V-67H5V-66H-8V-69H-20V-73H-27V-78H-32Z" fill={oat}/>
      <path d="M-29-85H-25V-89H-19V-92H-14V-90H-7V-86H3V-83H10V-87H16V-90H23V-92H30V-89H37V-86H41V-82H37V-78H30V-74H23V-71H16V-69H5V-68H-8V-71H-19V-74H-25V-79H-29Z" fill={cream}/>
      <path d="M-24-85H-18V-89H-13V-87H-7V-84H2V-80H-3V-77H-10V-74H-16V-77H-21V-81H-24ZM14-86H20V-89H28V-86H34V-83H37V-81H31V-77H23V-74H16V-76H12V-80H14Z" fill={ivory}/>
      <path d="M22-94H32V-92H37V-89H40V-85H35V-82H26V-84H21V-86H19V-91H22Z" fill={nose}/>
      <path d="M23-92H32V-90H23Z" fill={noseLight}/>
      <path d="M27-83H30V-79H27V-76H22V-74H15V-76H12V-79H15V-77H22V-79H25V-81H27Z" fill={ink}/>
      <path d="M-14-81H-11V-79H-14ZM-8-79H-6V-77H-8Z" fill={oat}/>
    </g>
  </>;
}

function Head({direction}:Direction){
  const p=skull[direction],visibleRoot=direction==='side'||direction.endsWith('diagonal');
  // The reference's rear quarter with the cream cheek on the left faces
  // up-left. The rig's native quarter views face right before mirroring.
  return <g data-snow-knopik-part="head" transform={direction==='back-diagonal'?'scale(-1 1)':undefined}>
    <Ear direction={direction} side="far"/>
    {!visibleRoot&&<Ear direction={direction} side="near"/>}
    <path d={p.outline} fill={ink}/>
    <path d={p.middle} fill={russet}/>
    <path d={p.shade} fill={umber}/>
    <path d={p.light} fill={gold}/>
    <path d="M-19-127H6V-125H16V-123H1V-121H-11V-123H-21V-125H-19Z" fill={sun}/>
    {direction==='side'&&<path d="M-17-104H-8V-102H0V-99H-12V-101H-20V-103H-17Z" fill={gold}/>}
    {direction==='back-diagonal'&&<g data-snow-knopik-part="nape">
      <path d="M-41-91H-38V-85H-34V-80H-28V-76H-23V-73H-28V-75H-35V-81H-40V-85H-42Z" fill={oat}/>
      <path d="M-40-89H-38V-84H-34V-80H-30V-77H-27V-75H-31V-78H-35V-82H-39Z" fill={cream}/>
    </g>}
    {visibleRoot&&<Ear direction={direction} side="near"/>}
    {direction==='front'?<FrontFace/>:direction==='side'?<SideFace/>:direction==='front-diagonal'?<QuarterFace/>:null}
    <Frost crust="M-31-121H-23V-126H-10V-129H8V-126H23V-122H30V-118H23V-120H11V-123H-2V-120H-13V-122H-24V-117H-31Z"
      powder="M-27-122H-21V-127H-10V-129H7V-126H19V-123H26V-120H18V-122H7V-125H-3V-122H-14V-125H-21V-121H-27Z"/>
  </g>;
}

function Torso({direction}:Direction){
  const back=direction.startsWith('back'),profile=direction==='side',angled=direction.endsWith('diagonal');
  return <g data-knopik-torso="" data-snow-knopik-part="torso">
    <g transform={direction==='back-diagonal'?'scale(-1 1)':undefined}>
    <path d={profile?'M-14-73H13V-69H21V-61H26V-51H27V-38H23V-30H16V-24H8V-21H-8V-24H-17V-30H-23V-40H-25V-53H-22V-64H-18V-70H-14Z'
      :angled?'M-14-74H12V-70H22V-63H27V-54H30V-42H25V-33H19V-26H11V-22H-9V-25H-17V-29H-24V-37H-29V-49H-27V-60H-22V-68H-14Z'
      :'M-20-74H20V-69H26V-62H30V-52H32V-41H29V-33H22V-26H13V-22H-13V-26H-22V-33H-29V-42H-32V-54H-28V-64H-23V-70H-20Z'} fill={ink}/>
    <path d={profile?'M-13-70H11V-66H18V-60H23V-50H24V-39H20V-32H14V-27H7V-24H-8V-27H-15V-32H-20V-40H-22V-51H-19V-62H-15V-68H-13Z'
      :angled?'M-13-71H11V-67H20V-61H24V-53H27V-43H22V-34H17V-28H10V-25H-8V-28H-16V-32H-22V-40H-26V-48H-24V-59H-19V-66H-13Z'
      :'M-19-71H18V-66H24V-60H27V-51H29V-42H25V-34H20V-29H12V-25H-12V-29H-20V-34H-26V-42H-29V-53H-25V-63H-21V-69H-19Z'} fill={russet}/>
    <path d={profile?'M-21-46H-15V-36H-9V-30H8V-33H16V-37H21V-32H14V-27H7V-24H-8V-27H-15V-32H-20Z'
      :angled?'M-25-49H-18V-40H-12V-34H-4V-30H10V-33H17V-39H23V-36H17V-28H10V-25H-8V-28H-16V-32H-22V-40H-25Z'
      :'M-27-48H-21V-39H-14V-33H-6V-30H6V-33H14V-39H21V-47H27V-40H24V-34H19V-29H12V-25H-12V-29H-19V-34H-24V-41H-27Z'} fill={umber}/>
    <path d={profile?'M-13-65H-5V-68H10V-64H16V-56H21V-46H16V-40H6V-43H-5V-47H-13V-54H-17V-61H-13Z'
      :angled?'M-17-63H-10V-68H10V-64H17V-59H21V-52H16V-46H7V-43H-6V-46H-14V-51H-19V-59H-17Z'
      :'M-20-63H-12V-68H11V-65H19V-60H24V-52H19V-45H10V-42H-10V-45H-18V-51H-23V-59H-20Z'} fill={gold}/>
    {back?<g data-snow-knopik-part="back">
      <path d="M-15-64H-8V-67H7V-64H14V-60H11V-56H-1V-54H-10V-56H-17V-61H-15Z" fill={sun}/>
      <path d="M-16-50H-11V-45H-4V-41H-12V-44H-16Z" fill={gold}/>
    </g>:<g data-snow-knopik-part="chest">
      <path d={profile?'M9-69H16V-65H21V-59H25V-48H21V-41H17V-35H11V-39H7V-47H6V-58H9Z'
        :angled?'M-4-70H9V-67H17V-64H22V-55H19V-47H14V-40H9V-34H4V-38H-2V-46H-8V-55H-7V-64H-4Z'
        :'M-20-68H-12V-72H12V-68H20V-61H17V-52H13V-46H8V-38H4V-34H-4V-38H-8V-46H-13V-52H-17V-61H-20Z'} fill={oat}/>
      <path d={profile?'M11-67H16V-63H20V-57H23V-50H19V-43H15V-38H11V-43H9V-49H8V-57H11Z'
        :angled?'M-2-68H8V-65H16V-62H20V-55H17V-48H12V-41H8V-37H5V-40H0V-47H-5V-54H-4V-62H-2Z'
        :'M-17-66H-10V-69H10V-66H17V-60H15V-53H11V-46H6V-40H2V-37H-2V-40H-6V-46H-11V-53H-15V-60H-17Z'} fill={cream}/>
      <path d={profile?'M12-65H15V-62H18V-55H16V-50H13V-46H11V-54H12Z'
        :angled?'M1-65H7V-62H13V-57H12V-51H8V-46H5V-49H1V-55H-1V-61H1Z'
        :'M-12-63H-7V-66H7V-63H12V-57H9V-52H5V-46H2V-43H-2V-46H-5V-52H-9V-57H-12Z'} fill={ivory}/>
    </g>}
    <Frost crust="M-19-63H-10V-59H-2V-55H5V-59H12V-63H20V-58H18V-54H9V-50H0V-47H-8V-51H-15V-54H-19Z"
      powder="M-17-64H-9V-60H-1V-56H5V-60H13V-64H18V-60H16V-56H8V-52H1V-49H-7V-53H-13V-56H-17Z"/>
    </g>
  </g>;
}

function Hand({direction,side}:Paw){
  const dim=side==='far'&&direction!=='front';
  return <g data-snow-knopik-part="forepaw">
    <path d="M-8-8H6V-6H9V-2H12V4H9V8H5V11H-4V9H-8V6H-11V-2H-8Z" fill={ink}/>
    <path d="M-7-6H5V-3H8V1H6V6H-5V3H-8V-2H-7Z" fill={dim?umber:gold}/>
    <path d="M-8 0H-5V-3H4V-1H8V1H10V4H7V8H3V9H-4V7H-7V4H-9V1H-8Z" fill={dim?oat:cream}/>
    <path d="M-6 0H-3V-1H4V1H7V3H5V6H1V7H-4V5H-6Z" fill={dim?cream:ivory}/>
    <path d="M-4 5H-2V7H-4ZM1 5H3V7H1Z" fill={oat}/>
    <Frost crust="M-6-4H-2V-6H4V-3H7V0H3V-1H-3V1H-7V-2H-6Z"
      powder="M-6-4H-2V-6H3V-3H6V-1H2V-2H-2V0H-6Z"/>
  </g>;
}
function Foot({direction,side}:Paw){
  const profile=direction==='side',heel=direction.startsWith('back'),dim=side==='far'&&direction!=='front';
  return <g data-snow-knopik-part="hindpaw">
    <path d={profile?'M-10-10H4V-6H8V-3H13V0H15V5H-12V2H-14V-4H-10Z'
      :'M-9-10H8V-6H10V-3H13V0H15V4H11V5H-10V4H-14V0H-11V-4H-9Z'} fill={ink}/>
    <path d="M-8-8H5V-5H8V-3H4V0H-6V-2H-10V-4H-8Z" fill={dim?umber:russet}/>
    <path d={heel?'M-10-3H-6V-5H6V-3H10V0H12V3H-11V1H-12V0H-10Z'
      :profile?'M-10-3H3V-2H8V-1H11V1H13V3H-11V1H-12V-1H-10Z'
      :'M-9-3H-5V-5H5V-3H9V-1H12V2H10V3H-10V2H-12V0H-9Z'} fill={dim?oat:cream}/>
    <path d="M-7-3H4V-2H8V0H10V1H-9V0H-7Z" fill={dim?cream:ivory}/>
    {!heel&&<path d="M-5 0H-3V2H-5ZM1 0H3V2H1ZM7 0H9V2H7Z" fill={oat}/>}
    <Frost crust="M-9-3H-4V-6H4V-4H8V-2H6V0H-4V-1H-9Z" powder="M-8-4H-4V-6H3V-4H7V-2H4V-3H-3V-1H-8Z"/>
  </g>;
}

export const snowTailAnchors:Record<KnopikRigDirection,readonly [number,number]>={
  front:[-23,-39],side:[-22,-39],'front-diagonal':[-22,-39],back:[18,-41],'back-diagonal':[-19,-40],
};
function Tail({direction}:Direction){
  const straightBack=direction==='back',[x,y]=snowTailAnchors[direction];
  return <g data-knopik-tail="" data-snow-knopik-part="tail" transform={`translate(${x} ${y})`}>
    <g transform={straightBack?'scale(-1 1)':undefined}>
      <path d="M7 16H-8V14H-18V10H-25V5H-31V-2H-35V-10H-37V-21H-34V-29H-29V-36H-22V-41H-14V-38H-8V-32H-4V-25H1V-16H5V-8H8V3H9V11H7Z" fill={ink}/>
      <path d="M6 13H-8V11H-17V7H-24V2H-29V-4H-33V-11H-34V-20H-31V-28H-27V-34H-21V-38H-15V-35H-10V-30H-6V-23H-2V-15H2V-7H5V3H6Z" fill={russet}/>
      <path d="M-32-14H-27V-9H-22V-3H-15V1H-7V4H3V1H6V10H-7V8H-16V5H-23V0H-28V-6H-31Z" fill={umber}/>
      <path d="M-33-19H-31V-28H-26V-34H-21V-38H-15V-35H-11V-30H-7V-23H-4V-16H-9V-13H-13V-9H-18V-12H-22V-9H-25V-13H-29V-16H-33Z" fill={oat}/>
      <path d="M-31-20H-29V-28H-24V-34H-20V-36H-16V-33H-12V-29H-8V-23H-6V-17H-10V-14H-14V-11H-17V-14H-22V-12H-24V-16H-29V-18H-31Z" fill={cream}/>
      <path d="M-28-21H-26V-28H-22V-32H-18V-33H-15V-29H-11V-24H-9V-20H-12V-17H-16V-15H-18V-17H-22V-15H-24V-19H-28Z" fill={ivory}/>
      <path d="M-18-8H-13V-11H-8V-8H-5V-4H-9V-2H-15V-5H-19V-7H-18Z" fill={gold}/>
      <Frost crust="M-28-32H-22V-37H-15V-34H-11V-29H-6V-25H-12V-27H-17V-30H-22V-28H-28Z"
        powder="M-25-33H-21V-37H-16V-34H-12V-30H-9V-28H-14V-30H-19V-32H-23V-30H-25Z"/>
    </g>
  </g>;
}

function Roll(){
  return <g data-knopik-roll="" display="none">
    <g data-roll-dust="" fill="#c4b591">
      <path d="M-48-7h7v3h-7Zm-11 5h6v3h-6Zm17 2h6v3h-6Zm-15-10h5v3h-5Z"/>
    </g>
    <g data-roll-spin="" data-snow-knopik-part="curl">
      <path d="M-9-25H8V-22H17V-17H23V-10H27V1H24V10H18V17H11V21H-6V19H-15V15H-22V9H-27V0H-29V-9H-24V-16H-17V-21H-9Z" fill={ink}/>
      <path d="M-9-22H8V-19H16V-14H21V-8H24V0H21V9H16V15H10V18H-6V16H-14V12H-20V7H-24V-1H-26V-8H-22V-14H-16V-18H-9Z" fill={russet}/>
      <path d="M-20-14H-14V-18H-6V-21H6V-18H13V-14H17V-11H10V-13H2V-10H-8V-7H-18V-9H-20Z" fill={gold}/>
      <g data-snow-knopik-part="tucked-head">
        <path d="M-17-8H-12V-13H-5V-11H1V-7H6V0H3V5H-3V8H-13V5H-19V0H-21V-5H-17Z" fill={gold}/>
        <path d="M-18-2H-12V-4H-5V-1H1V1H4V4H-2V7H-11V5H-16V2H-18Z" fill={cream}/>
        <path d="M-15-1H-8V1H-3V4H-9V5H-14V3H-15Z" fill={ivory}/>
        <path d="M-13-7H-8V-5H-13ZM0-2H5V1H0Z" fill={nose}/>
      </g>
      <g data-snow-knopik-part="tucked-paws">
        <path d="M-9 10H-2V7H5V10H10V9H15V12H18V15H12V18H5V16H-3V14H-9Z" fill={oat}/>
        <path d="M-6 10H-2V9H4V11H8V13H3V15H-2V13H-6ZM9 11H14V13H16V15H10V16H8V13H9Z" fill={cream}/>
      </g>
      <path data-snow-knopik-part="tucked-tail" d="M14-15H18V-12H21V-8H24V-1H21V4H17V7H10V4H13V-1H17V-5H16V-9H12V-13H14Z" fill={cream}/>
      <Frost crust="M-14-19h10v-3h10v4h8v4H7v-2H-4v3h-10Z" powder="M-12-20h9v-3h8v4h7v3H5v-2h-8v3h-9Z"/>
    </g>
  </g>;
}

export const snowKnopikArtwork:KnopikBodyArtwork={
  Head,Torso,Tail,Hand,Foot,Roll,
  limbPaint:{edge:ink,far:umber,near:russet,farLight:gold,nearLight:sun},
};
