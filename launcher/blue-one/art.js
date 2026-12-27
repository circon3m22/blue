'use strict';
((root) => {
  const black='#090910', white='#fff', blue='#168aff', mint='#00c889',
    pink='#ff379a', orange='#ff9600', violet='#915bff', gold='#ffdc49';
  const scenes={};
  const path=(d,c=white)=>`<path d="${d}" fill="${c}"/>`;
  const line=(d,c=white,w=6)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const dot=(x,y,r,c=white)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const at=(x,y,s,body,a=0)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${body}</g>`;
  const pair=body=>body+'<g transform="scale(-1 1)">'+body+'</g>';
  const star=(x,y,s=1,c=white)=>at(x,y,s,path('M0-20Q2-2 17 0Q2 2 0 20Q-2 2-17 0Q-2-2 0-20',c));
  const heart=(x,y,s,c=pink)=>at(x,y,s,path('M0 24C-54-9-16-37 0-15C16-37 54-9 0 24',c));
  // Launcher silhouettes, with facial expressions and accessories in local coordinates.
  const leg=color=>path('M-68 5C-109 4 -106 49 -82 51L-86 55Q-91 62 -80 62H-48C-36 60 -34 44 -39 31Z',color);
  function frog(x,y,s,c,a=0,jump=false,prop='',eyes=line('M-37-49v17M37-49v17',white,13)){
    const limbs=jump ? pair(line('M-26 21Q-83 22-64 50L-42 76',c,21)+
      line('M-54 84L-42 76L-41 91M-42 76L-29 85',c,9)+
      line('M-61 8Q-92 9-99-18',c,16)+line('M-114-20L-99-18L-104-33M-99-18L-91-30',c,8))+
      '<ellipse cy="18" rx="45" ry="38" fill="'+c+'"/>' :
      pair(leg(c))+path('M-58 5C-61 70 61 70 58 5Z',c)+
      pair(line('M-40 29Q-35 41-36 52',black,5)+path('M-32 31L-34 51Q-49 61-39 65Q-36 66-32 63Q-27 71-21 64Q-10 69-13 59L-17 33',c));
    return at(x,y,s,limbs+path('M-78-3Q-78-21-65-34C-72-76-25-88-13-50Q0-53 13-50C25-88 72-76 65-34Q78-21 78-3C78 54-78 54-78-3Z',c)+
      line('M-14-7Q0 6 14-7',black)+eyes+prop,a);
  }
  const joy=pair(line('M-49-34Q-37-58-25-34',white,10));
  const wink=line('M-37-49v17M26-40l20-4',white,12);
  const crown=path('M-48-61L-61-105L-24-85L0-118L24-85L61-105L48-61Z',gold)+dot(0,-83,9,pink);
  const paw=path('M-2-9C-14-10-33 10-29 22C-25 34-10 25 0 25S24 35 29 22C34 9 15-10-2-9Z',gold)+
    dot(-31,-10,8,gold)+dot(-12,-27,9,gold)+dot(12,-27,9,gold)+dot(31,-10,8,gold);
  const cloud=(x,y,s)=>at(x,y,s,path('M-85 0A24 24 0 0 1-51-26A41 41 0 0 1 27-32Q59-42 64-20Q90-21 89 0Z'));
  const peak=(x,y,s)=>at(x,y,s,path('M-110 130L0 0L110 130Z','#243887')+path('M-46 55L0 0L46 55L17 43L3 60L-16 41Z'));
  const bolt=(x,y,s)=>at(x,y,s,path('M6-53L-32 8H-5L-14 53L32-10H7L22-53Z',gold));
  function draw(key,body,bg=black){
    scenes[key]=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 190" width="640" height="380"><rect width="320" height="190" fill="${bg}"/>${body}</svg>`;
  }
  draw('irbis-game/base-1',path('M0 160Q160 120 320 157V190H0Z')+frog(124,92,.94,blue,-6)+at(244,81,.96,paw,19)+star(205,32,.6));
  draw('irbis-game/base-10',peak(47,73,1.3)+peak(275,47,1.5)+peak(159,114,1.3)+frog(158,71,.71,blue)+star(70,37,.7)+star(224,49,.46));
  draw('irbis-game/base-20',cloud(15,100,.88)+cloud(290,66,.66)+frog(158,83,.93,blue,-13,true,'',joy)+cloud(48,193,1.17)+cloud(290,178,1)+star(230,24,.6,gold),'#172664');
  draw('irbis-game/base-complete',peak(160,131,1.7)+line('M221 148V21',white,7)+path('M225 21L290 41L225 62Z',pink)+frog(137,91,.76,blue,0,false,crown)+star(48,69,.9,gold)+star(271,102,.6));
  draw('irbis-game/lite-complete',cloud(162,185,1.49)+frog(161,86,.85,mint,8,true,'',wink)+at(160,21,1,'<ellipse rx="47" ry="10" fill="none" stroke="#ffdc49" stroke-width="7"/>')+star(46,111)+star(263,52,.8));
  draw('irbis-game/hard-complete',path('M0 190V52L58 115L42 9L125 91L162 0L205 98L284 7L264 111L320 60V190Z','#b31941')+frog(160,105,1.05,orange,0,false,line('M-68-61Q0-51 68-61L100-76M67-61L101-49',pink,14),line('M-48-46l18 11M48-46L30-35',white,11)));
  draw('blue-game/first-arena',path('M98 153V22H242V153L320 190H0Z',gold)+path('M98 22L39 49V183L98 153Z',violet)+dot(80,103,7)+frog(169,103,.82,blue,7)+star(270,66));
  draw('blue-game/stealth-arenas',dot(243,55,43,gold)+dot(227,40,40,'#19163e')+star(54,41,.65)+frog(144,111,1,mint,-9,false,line('M-66-42H65',black,38)+line('M64-42L103-68M64-42L103-32',black,12)+line('M-44-44l13 6M44-44l-13 6',white,9)),'#19163e');
  draw('blue-game/all-arenas',path('M0 0L136 190H183L320 0H229L160 118L91 0Z','#3b2368')+frog(160,119,.96,pink,0,false,crown,'')+at(160,119,.96,pair(star(-37,-39,1)))+star(49,60,1,gold)+star(268,95,.8,gold));
  draw('knopik-tap/thousand-taps',frog(129,89,.98,orange,-13,true,'',wink)+dot(242,101,47,pink)+dot(242,93,42,gold)+at(242,97,.75,paw.split(gold).join(black))+line('M235 26v-11M270 36l10-13M285 55l15-6'));
  draw('knopik-tap/streak-25',bolt(49,82,.89)+bolt(268,109,.96)+frog(159,84,.87,pink,10,true,'',joy)+star(223,26,.6));
  const up=path('M-34 0L0-33L34 0V22L0-9L-34 22Z',gold);
  draw('knopik-tap/level-10',at(64,85,.82,up)+at(255,66,.82,up)+frog(160,94,.91,violet,0,true)+line('M87 129v39M228 115v34M62 136v12',mint,7));
  draw('knopik-tap/upgrade-3',frog(155,113,1.02,orange,0,false,path('M-37-53L-46-94L-20-82L-5-108L13-84L42-100L36-54Z',pink)+pair(path('M-70-53H0V-42H-5Q-10-12-40-18Q-64-18-65-43H-70Z',black)+line('M-45-32l11-12',white,5)), '')+star(55,49,.86)+star(262,88,1,pink));
  draw('knopik-go/thousand-taps',frog(100,109,.77,mint,8,false,'',joy)+frog(222,108,.78,orange,-8,false,'',wink)+heart(161,35,1.14));
  const water=path('M0 143Q20 122 40 143T80 143T120 143T160 143T200 143T240 143T280 143T320 143V190H0Z',blue);
  draw('knopik-go/first-dungeon',line('M-5 41H62V114','#475079',39)+line('M36 98H88','#8897c4',17)+line('M62 115v48',mint,23)+frog(190,104,.92,orange,0,false,path('M-71-57Q0-157 71-57Z',gold)+line('M-71-57H71',gold,12)+dot(0,-71,20,black)+dot(0,-71,13))+water);
  draw('knopik-go/runner-1000',line('M5 83H92M35 119H105M4 155H55',mint,9)+frog(166,88,.87,orange,24,true,line('M-66-58H66M-62-58L-109-43M-62-58L-109-71',pink,13))+path('M266 0H320V190H266Z')+Array.from({length:7},(_,i)=>path('M'+(266+i%2*27)+' '+i*27+'h27v27h-27Z',black)).join(''));
  draw('knopik-go/abyss-5',dot(160,95,149,'#392575')+dot(160,95,110,'#221654')+dot(160,95,80,black)+frog(159,100,.72,violet,155,true)+at(45,99,-.67,up)+at(275,99,-.67,up));
  const drop=(x,y,s,c)=>at(x,y,s,path('M0-51C-8-30-36-5-36 13A36 36 0 0 0 36 13C36-5 8-30 0-51Z',c));
  draw('ottisk/first-chapter',drop(159,99,1.8,violet)+frog(159,125,.78,pink,0,false,'',wink)+drop(62,59,.51,blue)+drop(253,96,.64,mint)+dot(83,108,8,gold));
  const gear=Array.from({length:10},(_,i)=>at(0,0,1,path('M-9-67H9V-39H-9Z',gold),i*36)).join('')+dot(0,0,52,gold)+dot(0,0,21,black);
  draw('ottisk/first-act',at(52,119,1,gear)+at(272,53,.85,gear)+frog(163,102,.99,violet,0,false,pair(dot(-37,-39,28,black)+dot(-37,-39,19,blue)+line('M-44-35l10-11',white,6)),''));
  draw('ottisk/second-act',line('M-22 60C57 236 84-10 166 107S287 137 348 80',mint,35)+dot(66,56,11,mint)+dot(262,103,7,mint)+frog(160,81,.86,pink,-17,true,'',joy)+heart(252,38,.78));
  draw('ottisk/all-chapters',star(49,56,.86,gold)+star(270,119)+star(222,25,.6)+frog(134,78,.78,violet,-14,true,'',wink)+path('M24 147L294 57L160 184L126 150Z')+path('M126 150L294 57L111 179Z','#8197ff')+path('M111 179L139 163L126 150Z','#4052af'));
  root.BlueOneArt=Object.freeze(scenes);
})(globalThis);
