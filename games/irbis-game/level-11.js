"use strict";

// Replace only the base edition's Хула Хуп board, keeping the exported intro,
// soundtrack, title animation, retry sound and progression links.
(() => {
  const {slides,graphics,width,height}=window.IRBIS_DATA;
  const board=slides[33];
  const original=id=>board.shapes.find(shape=>shape.id===id);
  const retry=original("5").hover;
  const shapes=[original("17")];
  const effects=board.effects.filter(e=>e.id==="17" || e.id==="3");
  function add(id,x,y,w,h,svg,action={hover:retry,hit:"art"}){
    const art="hoop-"+id;
    graphics[art]={x,y,width:w,height:h,svg};
    shapes.push({id:art,art,geom:{x,y,w,h,cx:x+w/2,cy:y+h/2,rect:[w,h,1,0,0,1,x,y]},...action});
  }

  add("field",0,0,width,height,`
    <defs>
      <radialGradient id="green" r="72%">
        <stop stop-color="#88e84c"/><stop offset=".52" stop-color="#1ccd70"/>
        <stop offset="1" stop-color="#007950"/>
      </radialGradient>
      <pattern id="bands" width="270" height="270" patternUnits="userSpaceOnUse" patternTransform="rotate(39)">
        <path fill="#eaff8e" opacity=".14" d="M0 0h62v270H0zM74 0h9v270h-9z"/>
        <path fill="#006941" opacity=".11" d="M151 0h96v270h-96z"/>
      </pattern>
    </defs>
    <rect width="1280" height="720" fill="url(#green)"/>
    <rect width="1280" height="720" fill="url(#bands)"/>`,{});

  // The actual painted arcs are the hit areas. The hollow centres are safe.
  function hoop(id,x,angle,period){
    add(id,x-110,250,220,220,`
      <g transform="rotate(${angle} 110 110)" fill="none" stroke-linecap="round">
        <path d="M34 52a96 96 0 0 1 152 0M34 168a96 96 0 0 0 152 0"
          stroke="#252932" stroke-width="26"/>
      </g>`);
    effects.push({id:"hoop-"+id,type:"animRot",attr:"r",start:0,duration:Math.abs(period),
      by:Math.sign(period)*360*60000,repeat:-1});
  }
  hoop("east",903,20,5600);
  hoop("west",377,-40,-4900);

  function slide(id,x,y,h,dy,duration){
    add(id,x-18,y,36,h,`<rect width="36" height="${h}" rx="18" fill="#252932"/>`);
    effects.push({id:"hoop-"+id,type:"animMotion",attr:"",start:0,duration,
      path:`M0 0 L0 ${dy/height}`,accel:.3,decel:.3,reverse:true,repeat:-1});
  }
  // Start with single shuttles, then move both halves of each gate together.
  slide("first",351,500,130,84,1450);
  slide("second",718,584,130,-84,1250);
  function gate(id,x,reverse,duration){
    const offset=reverse?54:0,dy=reverse?-54:54;
    slide(id+"-top",x,-39+offset,98,dy,duration);
    slide(id+"-bottom",x,113+offset,98,dy,duration);
  }
  gate("a",288,false,1650);
  gate("b",628,true,1450);
  gate("c",968,false,1300);

  add("walls",0,0,width,height,`
    <g fill="white">
      <path fill-rule="evenodd" d="M0 0H1280V720H0Z M16 16H1264V704H16Z"/>
      <rect x="176" y="210" width="1110" height="56" rx="22"/>
      <rect x="-6" y="454" width="1110" height="56" rx="22"/>
      <rect x="609" y="250" width="62" height="80" rx="18"/>
      <rect x="609" y="390" width="62" height="80" rx="18"/>
      <rect x="166" y="490" width="52" height="142" rx="18"/>
      <rect x="511" y="585" width="52" height="130" rx="18"/>
      <rect x="875" y="490" width="52" height="142" rx="18"/>
      <rect x="430" y="0" width="50" height="112" rx="16"/>
      <rect x="776" y="112" width="50" height="112" rx="16"/>
    </g>`);
  add("exit",1152,64,64,98,'<image href="assets/c3251213630272b5a4f8.png" width="64" height="98"/>',
    {hit:"rect",click:original("2").click,routeCrystal:true,title:"Кристалл — пройти уровень"});
  shapes.push(original("3"));
  board.shapes=shapes;
  board.effects=effects;
})();
