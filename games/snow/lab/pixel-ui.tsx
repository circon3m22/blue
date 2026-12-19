// Grid drawings for the HUD. All icons have the same weight at 24px.
const icons={
  map:'M0 2h2V1h2v1h2v1h2V2h2V1h2v9h-2v1H8v-1H6V9H4v1H2v1H0zM1 3v6h1V8h1V3zM5 4v4h2V4zM9 4v5h1V8h1V3h-1v1z',
  pause:'M2 1h3v10H2zM7 1h3v10H7z',
  play:'M2 1h2v1h2v1h2v1h2v1h1v2h-1v1H8v1H6v1H4v1H2z',
  close:'M2 1h1v1h1v1h1v1h2V3h1V2h1V1h1v1h1v1h-1v1H9v1H8v2h1v1h1v1h1v1h-1v1H9v-1H8V9H7V8H5v1H4v1H3v1H2v-1H1V9h1V8h1V7h1V5H3V4H2V3H1V2h1z',
  settings:'M5 0h2v2h2V1h1v1h1v1h-1v2h2v2h-2v2h1v1h-1v1H9v-1H7v2H5v-2H3v1H2v-1H1V9h1V7H0V5h2V3H1V2h1V1h1v1h2zM5 4v1H4v2h1v1h2V7h1V5H7V4z',
  sound:'M0 4h2V3h1V2h1V1h1v10H4v-1H3V9H2V8H0zM6 4h1v1h1v2H7v1H6zM8 1h1v1h1v1h1v2h1v2h-1v2h-1v1H9v1H8V9h1V7h1V5H9V3H8z',
  mute:'M0 4h2V3h1V2h1V1h1v10H4v-1H3V9H2V8H0zM7 4h1v1h2V4h1v1h1v1h-1v1h1v1h-2V7H8v1H6V7h1V6H6V5h1z',
  reset:'M1 1h1v2h1V2h2V1h4v1h2v2h1v5h-2v2H5V9h4V8h1V5H9V3H5v1H4v1h2v1H1z',
  climb:'M1 8h3V6h2V4h2V2h4v2H9v2H7v2H5v2H1zM1 1h5v2H4v2H2V3H1zM6 10h6v2H6z',
  jump:'M5 0h2v1h1v1h1v1h1v1h1v2H9V5H8V4H7v5H5V4H4v1H3v1H1V4h1V3h1V2h1V1h1zM1 10h10v2H1z',
  roll:'M3 1h5v1h1V1h2v5H6V4h2V3H4v1H3v1H2v3h1v1h1v1h4V9h1V8h2v2h-1v1H8v1H3v-1H2v-1H1V9H0V4h1V3h1V2h1zM4 5h1v1h2v1h1v1H4z',
  fire:'M5 0h2v2h2v1h1v2h2v2h-2v2H9v1H7v2H5v-2H3V9H2V7H0V5h2V3h1V2h2zM4 3v1H3v4h1v1h4V8h1V4H8V3zM5 5h2v2H5z',
  melee:'M0 3h2v3h1V1h2v4h1V0h2v5h1V2h2v6h-1v2H9v2H3v-2H2V9H1V7H0zM3 6v1h4v2h1V6z',
  toss:'M4 0h5v1h1v1h1v2h-1V3H9V2H7v1h1v1h2v2h1v4h-1v1H9v1H3v-1H2v-1H1V6h1V4h2zM3 6v1h2V5H4v1zM6 5v2h2V5zM3 8v2h2V8zM6 8v2h2V8z',
  pad:'M1 3h10v1h1v6H9V8H3v2H0V4h1zM2 5v1H1v1h1v1h1V7h1V6H3V5zM8 6v1h1V6zM10 5v1h1V5z',
  book:'M0 2h2V1h3v1h2V1h3v1h2v8H8v1H4v-1H0zM1 3v5h3v1h1V4H4V3zM7 4v5h1V8h3V3H8v1z',
  goal:'M5 0h2v2h2v2h2v1h1v2h-1v1H9v2H7v2H5v-2H3V8H1V7H0V5h1V4h2V2h2zM5 4v1H4v2h1v1h2V7h1V5H7V4z',
};
export function Icon({name}:{name:keyof typeof icons}){
  return <svg className={'glyph '+name} viewBox="0 0 12 12" fill="currentColor" fillRule="evenodd" shapeRendering="crispEdges" aria-hidden="true"><path d={icons[name]}/></svg>;
}

const fur:Record<string,string>={k:'#211c2b',d:'#673d35',b:'#ae633b',o:'#e29750',a:'#ffbf77',w:'#ffefc7',p:'#d29b84',s:'#bc3444',r:'#f45841'};
const portrait=[
 '...kk..........kk...',
 '..kaok........koak..',
 '..kwbokkkkkkkkbowk..',
 '.kawbboaaaaaaobbwak.',
 '.koobboooooooobbbok.',
 '.kdbdoooooooaoobddk.',
 '.kdbboowaooawooobdk.',
 '.kdbowwwoooowwwobdk.',
 '.kdbokwkboobkwkobdk.',
 '.kbbokkkbaabkkkobok.',
 '.kbbbdbaawwaabdbbbk.',
 '..kbowwwkkkkwwwobk..',
 '..kbowwwwkkwwwwobk..',
 '...kdbwwwwwwwwbdk...',
 '....kdboowwoobdk....',
 '...ksrrddbbddrrsk...',
 '...kssrrrrrrrrssk...',
 '....kksssssssskk....',
 '......kkkkkkkk......',
];
const portraitPaths=Object.keys(fur).map(key=>({
  fill:fur[key],
  d:portrait.flatMap((row,y)=>[...row].map((cell,x)=>cell===key?'M'+x+' '+y+'h1v1h-1z':'')).join('')
}));
export function Vitality({hp=3}:{hp?:number}){
  return <div id="health" role="meter" aria-label="Здоровье" aria-valuemin={0} aria-valuemax={3} aria-valuenow={hp}>
    <svg className="portrait" viewBox="0 0 20 19" shapeRendering="crispEdges" aria-hidden="true">
      {portraitPaths.map(p=><path key={p.fill} {...p}/>)}
    </svg>
    {[1,2,3].map(n=><svg key={n} className="heart" viewBox="0 0 13 12" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M2 0h3v1h3V0h3v1h1v1h1v4h-1v1h-1v1h-1v1H9v1H8v1H7v1H6v-1H5v-1H4V9H3V8H2V7H1V6H0V2h1V1h1z" fill="#211c2b"/>
      <path fill="currentColor" d="M2 1h3v1h1v1h1V2h1V1h3v1h1v4h-1v1h-1v1H9v1H8v1H7v1H6v-1H5V9H4V8H3V7H2V6H1V2h1z"/>
      <path className="glint" fill="#fc5849" d="M2 1h3v1h1v1h1V2h1V1h2v5H9v1H8v1H6v1H5V8H4V7H3V6H1V2h1z"/>
      <path className="glint" fill="#ffb17c" d="M2 1h3v1H2v3H1V2h1zM8 1h2v1H8z"/>
      <path className="glint" d="M2 2h2v1H3v1H2z" fill="#fff5c3"/>
    </svg>)}
  </div>
}
