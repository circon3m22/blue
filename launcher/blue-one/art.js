'use strict';
// A collection of small, self-contained vector prints. No external images or fonts.
((root)=>{
  const ink='#101632',white='#fffae5',sun='#ffda65',orange='#ff953e',ice='#9bfaff';
  const p=(d,f=ink)=>'<path fill="'+f+'" d="'+d+'"/>';
  const stroke=(d,c=white,w=3)=>'<path fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" d="'+d+'"/>';
  const e=(x,y,r,f=white,h=r)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+r+'" ry="'+h+'" fill="'+f+'"/>';
  const g=(transform,s)=>'<g transform="'+transform+'">'+s+'</g>';
  const at=(x,y,scale,s,angle=0)=>g('translate('+x+' '+y+') rotate('+angle+') scale('+scale+')',s);
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const star=(x,y,r,f=white)=>at(x,y,r/10,p('M0-12Q1-1 10 0Q1 1 0 12Q-1 1-10 0Q-1-1 0-12',f));
  const beam=(x,y,r,c=white)=>at(x,y,r/10,stroke('M0-10V10M-10 0H10',c,1.8),45);
  const orbit=(x,y,r,h,angle,c)=>at(x,y,1,stroke('M-'+r+' 0a'+r+' '+h+' 0 1 1 '+(r*2)+' 0a'+r+' '+h+' 0 1 1 -'+(r*2)+' 0',c,1.5),angle);
  const bolts=(x,y,f)=>at(x,y,1,p('M5-54L-30 6H-5L-15 58L32-9H6L28-54Z',f));
  const flash=(x,y)=>at(x,y,1,repeat(16,i=>g('rotate('+i*22.5+')',p('M-3 -56L-16 -230H17L4 -56Z','#fff8c81a'))));
  const cloud=(x,y,s)=>at(x,y,s,p('M-88 0Q-85-10-66-9Q-57-33-36-25C-32-66 16-65 25-32Q52-40 56-13Q83-13 91 0Z','#fff6db'));
  const paw=(x,y,s,c,angle=0)=>at(x,y,s,p('M-2-9C-14-10-33 10-29 22C-25 34-10 25 0 25S24 35 29 22C34 9 15-10-2-9Z',c)+e(-29,-9,7,c,10)+e(-11,-25,8,c,11)+e(10,-25,8,c,11)+e(29,-9,7,c,10),angle);
  const coin=(x,y,s,r=0)=>at(x,y,s,e(0,5,39,'#c05a20')+e(0,0,39,'#fff09a')+e(0,0,34,'#f19522')+e(0,2,31,'#ffb72b')+paw(0,3,.62,'#ce601e')+paw(0,0,.62,'#fff9a7')+star(-23,-26,11),r);
  const dog=p('M-62-8Q-66-79-54-78Q-43-79-17-50Q0-54 19-49Q46-82 56-77Q64-73 62-8Q88 41 36 61Q1 78-36 61Q-85 39-62-8','#c95428')+
    p('M-58-9Q-61-65-53-71L-18-43Q0-49 18-43L53-71Q62-57 56-9Q79 39 34 56L-29 56Q-77 37-58-9','url(#gold)')+
    p('M-52-57L-32-39L-49-25ZM52-57L32-39L49-25Z','#993044')+
    p('M-66 10Q-35 21-19 9Q0-7 19 9Q36 21 66 10C63 59 0 83-47 46Q-64 31-66 10',white)+
    stroke('M-34-21L-27-23M27-23L34-21',white,6)+e(-28,-3,5,ink,7)+e(28,-3,5,ink,7)+e(-27,-5,1.7)+e(29,-5,1.7)+
    p('M-11 10Q0 5 11 10Q8 21 0 21Q-9 20-11 10')+p('M-20 23Q0 33 20 23Q17 50 0 50Q-17 48-20 23')+p('M-13 38Q0 31 13 38Q9 53 0 53T-13 38','#fe6780')+e(-46,16,9,'#ffac72',4)+e(46,16,9,'#ffac72',4);
  const drop=(x,y,s,r=0)=>at(x,y,s,stroke('M24-7Q91-48 103-15T145-35',ink,9)+e(0,0,44,ink,48)+p('M-37-15Q-22-52 15-40Q-15-39-37-15','#6487d9')+e(-20,1,6,white,9)+e(3,1,6,white,9),r);
  const cog=(x,y,s,color,angle=0)=>at(x,y,s,repeat(12,i=>g('rotate('+i*30+')',p('M-6-49H6L8-32H-8Z',color)))+e(0,0,38,color)+e(0,0,30,ink)+repeat(6,i=>g('rotate('+i*60+')',p('M-4-32H4V0H-4Z',color)))+e(0,0,13,color)+e(0,0,7,ink)+e(-2,-2,3,white),angle);
  const hills=(f,b)=>p('M0 113L43 71L79 106L154 40L207 97L257 50L320 117V200H0',b)+p('M0 102L52 133L128 86L220 159L304 91L320 100V200H0',f);
  const city=(color,n=15)=>repeat(n,i=>{
    const x=i*23,h=66+(i*59)%68;
    return at(x,h,1,p('M0 130V0H20V130Z',color)+repeat(3,j=>p('M4 '+(8+12*j)+'h6v4h-6Z',i%3?sun:'#bceaff')));
  });
  const water=(color)=>p('M0 127H320V200H0',color)+repeat(22,i=>stroke('M'+(i*53%320)+' '+(131+i*17%58)+'h'+(9+i%5*6),'#fffdf273',1.8));
  const capy=p('M-79 111Q-70 29-52 12Q-62-70-15-69Q53-79 59-7L85 114Z','#8a3833')+e(-41,-56,15,'#924735')+e(-39,-54,9,'#502343')+e(41,-56,14,'#823a33')+p('M-51-7Q-53-65-8-64Q47-67 52-2L62 99H-72Z','url(#gold)')+
    e(0,18,42,'#ba6038',37)+e(0,11,30,'#562937',24)+e(-10,6,6,ink,4)+e(10,6,6,ink,4)+stroke('M0 25V41M-10 42Q0 38 10 42','#592737',3)+
    stroke('M-64-31Q0-36 64-31',ink,7)+repeat(2,i=>at(i?30:-30,-20,1,e(0,0,26,ink,20)+e(0,-2,22,'#1c265a',16)+p('M-18 6L1-17H9L-11 10Z','#9ae3ff')+p('M-7 12L14-13L17-10L-2 13Z','#57cddd')));
  const palette=['#15185e','#5049cc','#48cee6'];
  const scenes={};
  function print(key,colors,illustration){
    const [a,b,c]=colors;
    const specks=repeat(42,i=>e(i*67%317,i*i*47%168,(i%3)*.52+.48,'#fffde38c'));
    scenes[key]='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 190" width="640" height="380">'+
      '<defs><linearGradient id="sky" x2=".28" y2="1"><stop stop-color="'+a+'"/><stop offset=".57" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></linearGradient>'+
      '<linearGradient id="gold" x2=".28" y2="1"><stop stop-color="#ffe179"/><stop offset=".7" stop-color="#ff923e"/><stop offset="1" stop-color="#e34a39"/></linearGradient></defs>'+
      p('M0 0H320V190H0Z','url(#sky)')+specks+illustration+star(38,44,8)+star(280,108,5)+star(258,30,4)+'</svg>';
  }

  print('knopik-tap/thousand-taps',['#003c9d','#0587dd',ice],flash(161,99)+orbit(159,96,145,54,-15,'#8deaff')+coin(77,131,.72,-26)+coin(255,60,.55,29)+coin(160,93,1.85,-10)+star(212,124,14));
  print('knopik-tap/streak-25',['#46067e','#a7147d','#ff732c'],repeat(8,i=>stroke('M'+(10+i*27)+' 190l'+(80+i*11)+' -133','#ff984a90',5))+
    p('M126 178Q62 142 122 67Q116 108 138 89Q183 41 170 6Q237 45 220 107L246 86Q247 175 176 183Z','#ff5424')+
    p('M131 171Q84 134 148 69L146 115Q194 74 192 44Q240 116 188 171Z',sun)+at(162,100,1.21,bolts(0,0,white),7)+beam(62,117,6));
  print('knopik-tap/level-10',['#3f21aa','#8868f0','#ff9eb9'],e(164,91,77,'#ffe990')+cloud(42,95,.8)+cloud(290,125,.85)+
    p('M75 199V165H114V144H151V123H193V103H236V193Z','#6656cc')+p('M75 165L45 150H86L114 165M114 144L86 129H121L151 144M151 123L121 108H163L193 123M193 103L163 88H206L236 103','#daa7ff')+
    at(166,71,1,p('M-56-20L-25 0L0-39L25 0L56-20L43 28H-43Z','url(#gold)')+e(-56,-20,7,sun)+e(56,-20,7,sun)+e(0,-39,8,sun)+p('M0-10L11 6L0 21L-11 6','#d92770'))+cloud(252,193,1.01));
  print('knopik-tap/upgrade-3',['#042b6e','#087fa3','#3af8bd'],flash(160,111)+at(160,108,1.1,dog,-8)+
    at(157,57,1,p('M-51 8Q-47-40-5-40Q36-40 47-8L45 10Z','#d72153')+e(-6,-40,6,'#ff9b6e')+p('M-23 4Q-24-30-5-40Q23-32 24 6','#fa4e5e')+p('M-54 4Q-27-2 47 5Q-13 33-78 16Q-85 10-54 4','#7b2256')+paw(-7,-16,.34,white),-9)+star(242,71,12));

  print('knopik-go/thousand-taps',['#752e79','#fe7762','#ffd562'],e(158,82,72,'#ffdc8a')+city('#783562')+p('M0 172L320 150V197H0Z',ink)+
    at(156,101,1,dog,9)+p('M99 142Q155 175 218 143L210 168L154 206L102 168','#137aac')+stroke('M105 150Q156 177 215 150','#70e7ee',6)+coin(239,149,.66,16));
  print('knopik-go/first-dungeon',['#151942','#25647f','#53ffc6'],repeat(5,i=>stroke('M'+(18+i*68)+' -5v43q0 17 20 17v129','#0e2448',14))+
    stroke('M-10 143H56V94H268V39H340','#0a354e',33)+stroke('M-10 134H47V85H259V30H340','#69e3cb',5)+
    e(159,98,72,'#142644')+cog(159,96,1.4,'#fb593e',15)+e(159,96,17,'#ffdc78')+e(159,96,10,'#9b3346')+e(66,39,14,'#ff633f')+e(66,32,8,sun));
  print('knopik-go/runner-1000',['#2d246a','#ec5160','#ffbb48'],e(194,76,53,sun)+city('#622b65')+p('M0 124H320V190H0','#170e36')+
    p('M0 190L154 124H169L42 190M236 190L178 124H185L291 190','#7858a1')+p('M143 190L161 157H168L159 190M164 151L170 131H173L170 151',sun)+
    stroke('M78 42V150M250 41V150',white,5)+repeat(4,j=>repeat(12,i=>at(78+i*14.5,50+j*12+Math.sin(i*.32)*7,1,p('M0 0H15V16H0Z',(j+i)%2?ink:white))))+star(99,114,11));
  print('knopik-go/abyss-5',['#0d0e35','#6c22cb','#2dfff9'],repeat(6,i=>at(160,111,1-i*.13,stroke('M-176-136L-136 1L0 81L144 0L197-144',i%2?'#b9faf7':'#aa7eff',6),i*6-18))+
    p('M0 0L62 0L88 37L74 96L112 190H0M320 0H279L255 37L268 110L229 190H320Z',ink)+
    p('M160 33L191 98L160 139L129 98Z','#a7fff5')+p('M160 33L164 101L129 98Z','#56aefc')+p('M164 101L191 98L160 139','#6652e6')+star(160,35,15));

  print('irbis-game/base-1',['#032c75','#2396d4','#ffdad2'],e(248,66,35,'#ffd891')+hills('#395d9e','#90dbfa')+
    p('M0 108Q65 82 167 133Q239 118 320 107V190H0Z','#e7fbff')+p('M0 128Q206 200 320 115V190H0Z','#93deff')+
    at(158,112,1.05,capy,8)+p('M89 137Q150 156 224 126L216 147Q151 183 84 158Z','#f94d45')+stroke('M92 150Q175 169 220 139',sun,4));
  print('irbis-game/base-10',['#281678','#774bda','#ffb96f'],e(118,77,52,'#ffc980')+hills('#48387f','#9674d6')+
    p('M0 152L102 112L150 131L215 118L320 163V190H0','#242454')+
    stroke('M-25 129L355 14',ink,4)+at(154,67,1,stroke('M0-3V27M-15 27H15',ink,8)+
    p('M-51 26H51L61 73L47 100H-47L-61 73Z','#ec4851')+p('M-43 33H43L51 69H-51Z',ink)+
    p('M-42 33H-16L-40 69H-49ZM-8 33H8L-11 69H-26Z','#83e7fe')+stroke('M0 32V72M-55 73H55','#ffdf77',5)+e(-35,87,5)+e(35,87,5)));
  print('irbis-game/base-20',['#12318f','#49badc','#fcd19b'],e(227,74,45,'#ffd989')+cloud(69,109,.72)+
    at(159,72,1,p('M-56-6A56 56 0 0 1 56-6Q54 22 15 56H-15Q-55 22-56-6Z','#ff6647')+
    p('M-29-8Q-28-56 0-62Q32-50 29-8Q27 18 10 54H-9Q-29 17-29-8',sun)+
    stroke('M-20 53H20M-15 55L-10 77H11L15 55',ink,4)+p('M-14 72H14L11 87H-11Z','#883953')+paw(0,-8,.55,'#ce3841'))+cloud(265,172,.94)+cloud(36,193,1.42));
  print('irbis-game/base-complete',['#061253','#1b77bc','#ffc87b'],e(162,92,72,sun)+hills('#385a95','#59b8d7')+
    p('M-6 202L160 65L326 202Z','#daeefb')+p('M160 65L237 199H315Z','#4981b8')+p('M0 190L115 130L141 150L160 110L184 154L199 142L229 190Z','#2e5690')+
    stroke('M160 78V13',ink,5)+p('M160 15Q186 1 223 18L207 33L223 51Q191 40 160 49Z','#ef334c')+star(183,30,10)+cloud(0,193,1)+cloud(295,198,.73));
  print('irbis-game/lite-complete',['#006e95','#28c79f','#ffec7a'],e(139,80,56,'#e1ffbe')+hills('#03877e','#56d89d')+
    p('M-5 138Q126 109 320 151V191H-5','#043e61')+
    at(155,96,1,p('M-73 58Q-60-26 13-54L81-67L62-15L37-9L51-4Q32 26 3 24L-16 21L-10 32L-68 56Z',white)+
    p('M-72 57L81-67L61-15L35-9L51-4Q32 26 3 24L-16 21L-10 32Z','#6cddd2')+stroke('M-91 74L55-46','#275887',4))+star(242,42,12));
  print('irbis-game/hard-complete',['#3b0f48','#fb393a','#ffaf3e'],flash(150,90)+p('M-20 90L94 158L18 31L143 150L256 16L213 152L337 62L303 190H0',ink)+at(163,102,1.14,capy,-10)+
    p('M90 73Q158 35 220 54L216 33Q147 16 89 56Z','#ec3840')+p('M96 62Q37 44 14 69L78 79L48 109Q93 100 105 70','#ff494e')+star(184,84,12));

  const mesh=repeat(15,i=>orbit(163,109,66+i*10,33+i*7,13,'#fff6ab3f'));
  print('ottisk/first-chapter',['#076477','#4dc4b0','#fff39b'],mesh+e(159,95,65,'#feecb6')+e(97,48,8,ink)+e(86,68,4,ink)+drop(154,89,1,14)+orbit(152,148,65,11,0,white)+orbit(152,148,98,19,0,white));
  print('ottisk/first-act',['#641739','#dc5d37','#ffe586'],mesh+stroke('M-5 40L153 91L327 42M-10 118L146 157L340 93',ink,5)+cog(59,73,.74,ice,19)+cog(164,96,1.66,sun,2)+cog(259,136,.64,white,18)+drop(165,97,.58,14));
  print('ottisk/second-act',['#30277d','#7165e4','#95eceb'],mesh+
    stroke('M-22 136Q42 36 107 111T235 97T344 78','#c8efef',46)+
    repeat(14,i=>e(i*24,104+Math.sin(i*.65+3.1)*34,3,ink))+drop(143,97,1.05,-24)+drop(233,135,.45,10)+drop(280,151,.21,1));
  print('ottisk/all-chapters',['#2d2258','#bb508f','#ffd480'],e(225,82,60,'#ffb071')+mesh+
    p('M0 175L152 37L193 71L320 31L198 134L107 194Z',white)+p('M105 193L191 71L156 174Z','#9097da')+p('M156 174L320 31L227 182Z','#ffeeb9')+
    drop(135,89,.72,16)+e(76,82,8,ink)+e(52,104,4,ink)+star(241,36,13));

  print('blue-game/first-arena',['#16395f','#019e97','#fee088'],city('#075862')+
    p('M35 190L105 126H215L285 190Z','#172844')+repeat(4,i=>p('M'+(114-16*i)+' '+(134+15*i)+'h'+(92+32*i)+'v5h-'+(92+32*i)+'Z',ice))+
    p('M96 126V28H224V126Z',ink)+p('M109 126V42H211V126Z',sun)+p('M109 42L177 55V127L109 157Z','#d45746')+e(162,96,5,white)+paw(146,77,.36,white)+star(211,55,13));
  print('blue-game/stealth-arenas',['#100f3f','#4841b2','#13ccdb'],e(222,69,55,'#bdfade')+e(200,58,50,'#3b3891')+city('#14235a')+
    p('M0 156L320 135V190H0Z',ink)+at(141,112,.79,dog,-14)+p('M79 104Q122 77 191 80L196 100Q135 126 86 122Z',ink)+
    stroke('M109 106L119 105M153 98L162 93',ice,6)+stroke('M58 148L201 128M21 164L95 156','#60e9ff',3));
  print('blue-game/all-arenas',['#630d53','#dd3764','#ffba41'],e(161,96,77,'#ffdc67')+flash(160,93)+city('#682650')+
    at(160,110,.97,dog)+p('M114 57L101 12L138 36L161 5L184 36L220 12L206 58Z','url(#gold)')+p('M160 26L169 41L160 52L151 41Z','#f34467')+
    p('M-3 197L121 148L160 169L200 148L332 199','#222350')+star(207,34,11));
  root.BlueOneArt=Object.freeze(scenes);
})(globalThis);
