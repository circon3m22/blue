// Shared exterior footprint: local metres relative to the actual keep origin.
function keepExteriorPlan(){
  return {roof:[0,-6,56,40],towers:[[-24,-23,4.6,27],[-24,21,4.6,18],[-13,-11,3.48,30],[-6,21,3.08,14],
    [24,-23,4.6,27],[24,21,4.6,18],[13,-11,3.48,30],[6,21,3.08,14]],entrance:[0,31]};
}
function keepArt(T,art){
  const {sin,cos,PI}=Math,tau=PI*2,ink=0x272235,iron=0x485064,gold=0xf5b548,red=0xaa2e43,fire=0xffdb77,
    slate=0x3e4563,oak=0x743f32,wood=0xb46a3b,cream=0xffdda1,leaf=0x438760
  const stone=[0x756579,0x867687,0x958794,0x70677b,0x82788d],tile=[0x57495b,0x605165,0x67586d,0x53495d]
  const themes=[0x226469,0x983044,0x3b5289,0x5f3681,0x9c183b]
  function banner({box,tri},x,y,z,c,s=1){
    box(c,x,y,z,1.66*s,3.8*s,.07)
    box(gold,x,y+1.93*s,z,2.1*s,.12,.15)
    for(const a of [-1,1]){
      box(gold,x+.75*s*a,y,z+.05,.043,3.74*s,.06)
      tri(c,[x,y-1.85*s,z],[x+.83*a*s,y-1.85*s,z],[x+.83*a*s,y-2.7*s,z])
    }
    for(const [d,b] of [[.89,gold],[.61,c],[.29,cream]])box(b,x,y,z+.15-d*.09,d*s,d*s,.046,0,0,.785)
  }
  function windowAt({box,rod},x,y,z,s,c){
    for(const [k,col] of [[1,ink],[.78,c]]){
      box(col,x,y,z,1.5*k*s,2.15*s,.14*k+.14)
      box(col,x,y+s,z,1.04*k*s,1.04*k*s,.29,0,0,.785)
      z+=.06
    }
    box(gold,x,y+.24*s,z+.12,.083,2.6*s,.08)
    box(gold,x,y+.15*s,z+.12,1.27*s,.08,.08)
    box(cream,x,y-.98*s,z+.11,1.86*s,.19,.54)
    for(let i=0;i<3;i++)box(i%2?fire:0x9be2e4,x,y+(i*.65-.42)*s,z+.13,.34*s,.34*s,.065,0,0,.785)
  }
  function outside(){
    return art(api=>{
      const {box,rod,pole,cone,bud,tri}=api
      function tower(x,z,r,h){
        pole(ink,x,h*.5-2,z,r,h+4,r)
        for(let i=0;i<Math.floor(h);i++){
          const a=tau/12
          for(let j=0;j<12;j++){
            const t=a*(j+(i%2)*.5)
            box(stone[(i*13+j*3)%5],x+r*sin(t),i+.46,z+r*cos(t),r*.527,.945,.26,0,t)
          }
          if(i%6===0)pole(iron,x,i,z,r+.33,.31,r+.33)
        }
        for(let j=0;j<12;j++){
          const t=j*tau/12
          box(cream,x+sin(t)*r,h+.53,z+cos(t)*r,1,1.3,1,0,t)
          if(j%2===0)for(let y=4;y<h-2;y+=6){
            box(ink,x+sin(t)*(r+.32),y,z+cos(t)*(r+.32),.58,2,.22,0,t)
            box(fire,x+sin(t)*(r+.45),y,z+cos(t)*(r+.45),.23,1.72,.1,0,t)
          }
        }
        pole(iron,x,h-.21,z,r+.8,.91,r+.8)
        for(let i=0;i<5;i++){
          const width=(r+.46)*(1-i*.187)
          cone(i%2?0x41315b:slate,x,h+5+i*1.1,z,width,10-i*1.85,width)
        }
        bud(gold,x,h+10,z,.42,.55,.42);pole(gold,x,h+11.5,z,.08,4,.08)
        tri(red,[x,h+13.5,z],[x,h+11.4,z],[x+5,h+12.6,z+.43])
      }
      // The centre block has three galleries and a double-height audience chamber.
      box(iron,0,10,-7,54,24,39)
      for(let j=0;j<4;j++){
        const y=j*5.5
        box(stone[2],0,y+2.55,-6,53,5.25,38)
        box(slate,0,y,0,55,.52,27)
        for(let i=-5;i<=5;i++){
          windowAt(api,i*4.4,y+2.66,13.07,1.22,i%2?0x61acc4:0xd67455)
          box(iron,i*4.4+2.2,y+2.5,13.22,.55,5.32,.74)
        }
      }
      const plan=keepExteriorPlan(),[roofX,roofZ,roofW,roofD]=plan.roof;
      for(let i=0;i<13;i++)box(i%2?slate:0x4d5275,roofX,22+i*.68,roofZ,roofW-i*.7,.78,roofD-i*2.88)
      for(const s of [-1,1]){
        box(iron,s*27,6,-1,2.6,16,52)
        for(let i=-12;i<=12;i++)box(stone[(i+15)%5],s*27,15,i*2,2,2.2,1.1)
        for(const row of plan.towers)if(Math.sign(row[0])===s)tower(...row)
        box(ink,s*15,4,22,18,12,2)
        for(let i=0;i<12;i++){
          for(let j=0;j<9;j++)box(stone[(i+j*3)%5],s*(6.8+2*j+(i%2)*.8),i*.91+.45,23,1.95,.87,.61)
          box(cream,s*(6.5+i*1.5),11.41,23,1,1.44,.95)
        }
        for(const a of [12,18])banner(api,s*a,7.3,23.4,red,1.48)
        for(let j=0;j<4;j++)box(iron,8*s,j*3+1.5,19,1,3,7)
      }
      box(ink,0,4,22,7,9,2)
      for(let i=-6;i<=6;i++)box(wood,i*.46,3,23.03,.4,6,.22)
      for(let i=0;i<=14;i++){
        const a=i/14*PI
        box(stone[i%5],3.05*cos(a),4.3+3.05*sin(a),23.31,1.12,.68,1.12,0,0,a)
      }
      for(let j=-1;j<=1;j++)box(iron,0,2.8+j*1.7,23.23,5.87,.18,.18)
      banner(api,0,9.1,23.5,red,.86)
      // Drain grille, guard fires and a broken cart along the original approach.
      // Recessed mouth of the sewer. The moving grille belongs to keep.js.
      box(0x101327,-15,1.19,23.39,3.54,2.44,.13)
      for(let i=0;i<=12;i++){
        const a=i*PI/12
        box(stone[i%5],-15+1.79*cos(a),1.27+1.65*sin(a),23.62,.49,.59,.63,0,0,a)
      }
      for(const s of [-1,1]){
        for(let j=0;j<3;j++)box(stone[j],-15+s*1.78,.24+j*.46,23.61,.57,.44,.74)
        box(iron,-15+s*2.16,1.6,23.61,.43,.84,.59)
        box(fire,-15+s*2.16,1.64,23.94,.26,.56,.11)
      }
      for(let j=0;j<10;j++){
        box(j%2?0x236972:0x25516a,-15,.038,23.65+j*.32,2.7,.08,.33)
        box(0x94d8c3,-15+.74*sin(j),.085,23.65+j*.32,.56,.018,.062)
      }
      for(const x of [-21,9,21]){
        pole(iron,x,.62,27,.21,1.24,.21)
        pole(ink,x,1.32,27,.67,.41,.67)
        for(let j=0;j<6;j++)cone(j%2?fire:0xff7134,x+.31*sin(j),1.9,27+.3*cos(j),.25,1.53+.36*sin(j),.25)
      }
      for(let i=0;i<3;i++)box(wood,15+i,1,27,1.18,1.72,1.3,0,i)
    },'Корона прилива')
  }
  // A working place (not a collectible) anchors each chamber. Rooms on the same
  // floor share materials, not interchangeable furniture. Every model below is
  // baked into its room mesh; there is no per-prop material, light, or tick.
  const stations={
    b:['spring','wheel','records','windlass','chart','roster','forks','sluice','salt','scale','ore','net'],
    c:['cobbler','pikes','powder','roster','bellows','pennants','saddle','mending','crest','pikes','shields','sheaves'],
    l:['orrery','atlas','seals','clock','proofs','supper','bread','fish','organ','scribe','mending','candles'],
    g:['windlass','falcon','tea','beacon','cot','portraits','lion','wheel','crest','oath','chart','armour'],
    r:['beacon','','','tide','harp','crown','','letters','moondial','citrus','mirrors','armour']
  }
  function workingBay(api,R,c,solid,x,z){
    const type=stations[R.id[0]]?.[Number(R.id.slice(1))]
    if(!type)return false
    const N=Number(R.id.slice(1)),p=[0x67969c,0x697f6d,0xc17c52,0x73999d,0x9e767d][R.level+1],
      paper=0xe3cd9d,copper=0xb87850,brass=0xc39c61,teal=0x5d9292,
      sand=0xbfaa84,flax=0xceaf71,bark=0x59423d,skin=0x926b4b,steel=0x80939a
    const b=(cl,X,Y,Z,w,h,d,ry=0,rx=0,rz=0)=>api.box(cl,x+X,Y,z+Z,w,h,d,rx,ry,rz),
      o=(cl,X,Y,Z,rx,ry,rz)=>api.bud(cl,x+X,Y,z+Z,rx,ry,rz),
      k=(cl,X,Y,Z,rx,h,rz=rx)=>api.pole(cl,x+X,Y,z+Z,rx,h,rz),
      r=(cl,a,A,u,v,V,t,w)=>api.rod(cl,[x+a,A,z+u],[x+v,V,z+t],w),
      tip=(cl,X,Y,Z,rx,h,rz=rx)=>api.cone(cl,x+X,Y,z+Z,rx,h,rz),
      face=(cl,a,b,c)=>api.tri(cl,[x+a[0],a[1],z+a[2]],[x+b[0],b[1],z+b[2]],[x+c[0],c[1],z+c[2]])
    const table=(cl=bark,h=.83)=>{
      for(const i of [-1,1])for(const j of [-1,1])b(oak,i*.67,h/2,j*1.04,.16,h,.16)
      b(cl,0,h,0,1.66,.19,2.38)
      for(const i of [-1,1])b(wood,i*.7,h-.16,0,.11,.14,2.22)
    }
    const rack=(h=2.1)=>{
      for(const i of [-1,1]){b(oak,.42,h/2,i*1.15,.22,h,.22);b(bark,.09,.13,i*1.15,1.13,.22,.38)}
      b(wood,.42,h,0,.28,.22,2.59)
    }
    // Facing the camera in three dimensions, rather than a painted wall decal.
    const pulley=(X,Y,Z,rad,cl=brass)=>{
      for(let j=0;j<12;j++){const a=j*tau/12,t=(j+1)*tau/12
        r(cl,X,Y+rad*sin(a),Z+rad*cos(a),X,Y+rad*sin(t),Z+rad*cos(t),rad*.105)
        if(!(j%3))r(cl,X,Y,Z,X,Y+rad*sin(a),Z+rad*cos(a),rad*.067)}
      o(iron,X,Y,Z,.15,.15,.15)
    }
    const vessel=(X,Y,Z,cl,h=.45)=>{
      o(cl,X,Y+h*.44,Z,h*.38,h*.46,h*.36)
      k(cl,X,Y+h*.88,Z,h*.19,h*.22);k(ink,X,Y+h,Z,h*.122,.027)
    }
    const leafAt=(X,Y,Z,t,i)=>{const a=i*2.39;r(leaf,X,Y,Z,X+.4*t*sin(a),Y+.37*t,Z+.42*t*cos(a),.04*t)
      o(i%2?0x759657:0x52855a,X+.43*t*sin(a),Y+.43*t,Z+.47*t*cos(a),.28*t,.15*t,.26*t)}
    solid(x,z,1.64,2.46)
    if(['spring','sluice','tide','salt','ore'].includes(type)){
      const water=type==='salt'?0xbdd2bd:type==='ore'?0x586572:type==='tide'?0x56949c:0x52848a
      b(stone[0],0,.27,0,1.85,.54,2.76)
      for(const i of [-1,1]){b(stone[2],i*.84,.58,0,.22,.22,2.74);b(stone[1],0,.58,i*1.29,1.57,.22,.17)}
      b(water,0,.56,0,1.55,.09,2.41)
      if(type==='spring'||type==='tide'){
        if(type==='spring'){b(stone[1],0,1.04,-.99,1.62,1.43,.54);b(iron,0,1.48,-.64,.58,.22,.54)
          b(0xa6ced0,0,1.05,-.4,.28,.8,.1);for(let i=0;i<5;i++)leafAt(-.57,.72,-1,.76,i)}
        else{b(teal,0,1.82,-.97,.41,2.95,.27)
          for(let i=0;i<6;i++)b(paper,0,.75+i*.4,-.79,i%2?.2:.38,.085,.08)}
        for(let i=0;i<3;i++)b(0x9abdb8,.2*sin(i),.624,.13+i*.33,.56+i*.13,.025,.048)
      }else if(type==='sluice'){
        for(let i=-2;i<=2;i++)b(iron,i*.3,.79,-.67,.11,.43,1.15)
        pulley(0,1.39,.67,.59);b(bark,.18,.77,.67,.19,1.52,.23)
      }else{
        for(let i=0;i<9;i++){const X=.45*sin(i*2.65),Z=.88*cos(i*2.17),h=.39+(i%3)*.17
          if(type==='salt')tip(i%2?0xd9ddd1:0x93b7b6,X,.63+h/2,Z,.24,h,.21)
          else{o(i%2?slate:iron,X,.71,Z,.32,.28,.28);b(copper,X+.06,.93,Z,.14,.08,.23,.7)}}
      }
    }else if(['windlass','wheel','clock','moondial','orrery'].includes(type)){
      b(stone[1],0,.19,0,1.61,.38,2.39)
      if(type==='wheel'||type==='windlass'){
        for(const i of [-1,1]){b(bark,i*.51,1.03,0,.18,1.69,.32);b(oak,i*.51,.51,0,.26,.23,1.78)}
        r(iron,-.77,1.64,0,.77,1.64,0,.12)
        pulley(.66,1.64,0,type==='wheel'?1.03:.78,R.level<0?copper:steel)
        if(type==='wheel'){for(let i=0;i<8;i++){const a=i*PI/4;b(teal,.47,1.64+sin(a)*.89,cos(a)*.89,.59,.22,.48,0,-a)}}
        else{for(let i=0;i<7;i++)o(i%2?flax:skin,-.45+i*.138,1.64,0,.12,.43,.43)
          r(flax,-.32,1.63,.37,-.32,.42,.98,.054)}
      }else if(type==='clock'){
        b(bark,0,1.61,0,1.03,2.66,.81);pulley(-.5,2.48,0,.6)
        r(brass,-.54,2,0,-.54,.8,.3,.045);o(brass,-.54,.75,.32,.12,.23,.23)
      }else{
        k(iron,0,.72,0,.27,1);k(brass,0,1.24,0,.69,.14)
        if(type==='moondial'){k(0x70858f,0,1.38,0,.84,.12);face(paper,[0,1.45,-.5],[0,2.26,0],[0,1.45,.5])
          for(let j=0;j<10;j++){const a=j*tau/10;b(paper,.66*sin(a),1.457,.66*cos(a),.052,.036,.17,a)}}
        else{pulley(-.03,1.96,0,.86);o(teal,0,1.98,0,.38,.38,.38)
          for(let j=0;j<3;j++){const a=j*2.09;r(brass,0,2,0,.72*sin(a),2.21,.88*cos(a),.035);o(j===0?copper:paper,.72*sin(a),2.21,.88*cos(a),.13,.13,.13)}}
      }
    }else if(['pikes','shields','armour','saddle','forks','organ','harp','pennants','mending','net','fish','proofs','portraits','mirrors','letters'].includes(type)){
      if(type==='organ'||type==='forks'||type==='harp'){
        b(bark,0,.39,0,1.39,.77,2.49)
        if(type==='harp'){
          r(brass,-.28,.75,-.98,-.28,2.98,-.98,.12);r(wood,-.28,.84,.92,-.28,2.98,-.98,.15)
          for(let j=0;j<7;j++)r(paper,-.28,.81,-.74+.23*j,-.28,2.62-.26*j,-.74+.23*j,.025)
          o(brass,-.28,2.97,-.98,.16,.18,.16)
        }else for(let j=0;j<(type==='organ'?7:3);j++){
          const Z=type==='organ'?-1+j*.33:-.73+j*.68,h=type==='organ'?.81+j*.21:1.04+j*.36
          if(type==='organ'){k(j%3?brass:copper,0,.77+h/2,Z,.16,h);k(ink,0,.785+h,Z,.115,.027);b(ink,-.145,1.11,Z,.045,.15,.11)}
          else{r(copper,0,.77,Z,0,1.13,Z,.078);for(const q of [-1,1]){r(copper,0,1.12,Z,q*.18,1.31,Z,.072);r(brass,q*.18,1.3,Z,q*.18,h+.87,Z,.068)}}}
      }else{
        rack(type==='mirrors'||type==='portraits'?2.55:2.22)
        if(type==='armour'||type==='saddle'){
          o(type==='armour'?iron:skin,0,1.57,0,.6,.63,.44)
          if(type==='armour'){o(steel,0,2.32,0,.36,.4,.36);b(ink,0,2.33,.34,.47,.09,.048)
            for(const q of [-1,1])o(steel,q*.51,1.82,0,.26,.23,.34);b(c,0,1.12,0,.8,.22,.72)}
          else{for(const q of [-1,1]){b(c,q*.48,1.16,0,.13,.78,1.01);r(flax,q*.56,1.4,-.21,q*.67,.74,.1,.047);r(iron,q*.67,.73,-.11,q*.67,.73,.31,.06)}}
        }else if(type==='mirrors'||type==='portraits'){
          for(let i=-1;i<=1;i++){const Z=i*.82
            b(brass,.35,1.57,Z,.15,1.75,.73);b(type==='mirrors'?0x8db5b8:slate,.24,1.57,Z,.1,1.51,.59)
            if(type==='portraits'){o(i===0?cream:skin,.16,1.8,Z,.05,.22,.15);o(i%2?c:p,.16,1.38,Z,.052,.23,.24)}
            else r(paper,.17,1.32,Z-.18,.17,1.95,Z+.18,.034)}
        }else if(type==='pikes'||type==='shields'){
          const n=type==='pikes'?6:3
          for(let j=0;j<n;j++){const Z=-.97+j*1.94/(n-1),h=2.42+.26*(j%2)
            if(type==='pikes'){r(wood,-.18,.16,Z,.29,h,Z,.063);tip(R.id==='c9'?brass:steel,.29,h+.24,Z,.16,.55,.13)}
            else{b(oak,-.04,1.54,Z,.18,.84,.55);o(j%2?c:p,-.15,1.55,Z,.08,.48,.32);o(brass,-.23,1.56,Z,.09,.15,.13)}}
        }else if(type==='net'){
          for(let j=0;j<7;j++){const Z=-1.05+j*.35
            r(flax,.37,2.13,Z,-.18,.64,Z*.66,.031)
            if(j<5)r(flax,.35,1.88,Z,-.16,.65,Z*.66+.5,.03)}
          for(let j=0;j<4;j++)o(copper,.32,2.13,-.94+j*.62,.08,.1,.1)
        }else if(type==='fish'){
          for(let j=0;j<5;j++){const Z=-.9+.44*j,h=1.36+(j%2)*.22
            r(flax,.34,2.19,Z,.18,h+.23,Z,.024);o(j%2?sand:steel,.15,h,Z,.14,.35,.13)
            face(skin,[.14,h-.26,Z],[.14,h-.57,Z-.17],[.14,h-.55,Z+.15])}
        }else{
          for(let j=0;j<3;j++){const Z=(j-1)*.68,h=.83+.17*((j+N)%3),cl=type==='proofs'||type==='letters'?paper:j%2?c:p
            b(cl,.24,2.15-h/2,Z,.07,h,.57);b(flax,.18,2.13,Z,.07,.09,.61)
            if(type==='proofs'||type==='letters'){for(let i=0;i<3;i++)b(i===0?red:oak,.191,1.95-i*.15,Z,.045,.055,i===2?.29:.4)}
            else if(type==='pennants')face(cl,[.23,2.15-h,Z-.28],[.23,2.15-h,Z+.28],[.23,1.65-h,Z])
            else{b(flax,.18,1.75,Z,.05,.09,.56);b(cream,.18,1.47,Z,.048,.29,.26)}}
        }
      }
    }else if(['falcon','lion','crown','crest','beacon','candles','citrus','sheaves'].includes(type)){
      k(stone[0],0,.19,0,.77,.36,1.04);k(stone[2],0,.49,0,.62,.27,.87)
      if(type==='falcon'){
        r(wood,0,.6,0,0,1.86,0,.14);r(oak,0,1.89,-.79,0,1.89,.82,.1)
        o(sand,0,2.36,.1,.26,.47,.27);o(cream,.02,2.75,.29,.23,.22,.23)
        b(skin,.02,2.69,.51,.19,.15,.24);for(const q of [-1,1])o(slate,.18*q,2.29,-.06,.12,.39,.2)
      }else if(type==='crown'||type==='crest'||type==='lion'){
        k(iron,0,1.06,0,.47,.95);k(brass,0,1.55,0,.65,.16)
        if(type==='lion'){o(sand,0,1.91,-.06,.39,.45,.67);o(skin,0,2.26,.45,.44,.47,.42);o(sand,0,2.27,.64,.28,.26,.27)
          for(const q of [-1,1])b(sand,q*.28,1.82,.47,.24,.55,.32)}
        else if(type==='crown'){k(copper,0,1.85,0,.59,.47)
          for(let i=0;i<7;i++){const a=i*tau/7;tip(brass,.49*sin(a),2.25,.49*cos(a),.17,.84);o(paper,.49*sin(a),2.57,.49*cos(a),.075,.075,.075)}}
        else{b(c,.05,2.09,0,1.08,.96,.46);face(c,[-.5,1.66,.22],[.54,1.66,.22],[0,1.23,.22])
          b(brass,0,2.11,.25,.6,.59,.08,0,0,PI/4);b(c,0,2.11,.307,.36,.33,.06,0,0,PI/4)}
      }else if(type==='beacon'||type==='candles'){
        k(iron,0,1.12,0,.17,.98)
        if(type==='beacon'){k(copper,0,1.65,0,.68,.22);for(let j=0;j<5;j++){const a=j*tau/5;k(iron,.46*sin(a),2.04,.46*cos(a),.05,.72)}
          o(0xf0af6c,0,2.09,0,.38,.51,.36);tip(teal,0,2.68,0,.73,.49,.73)}
        else for(let j=-2;j<=2;j++){const Y=1.69-Math.abs(j)*.14,Z=j*.4
          r(brass,0,1.28,0,0,Y,Z,.057);k(paper,0,Y+.24,Z,.095,.51);tip(fire,0,Y+.59,Z,.075,.18)}
      }else if(type==='sheaves'){
        for(let j=-1;j<=1;j++){const Z=j*.63
          for(let i=0;i<6;i++){const a=i*tau/6;r(flax,.12*sin(a),.62,Z+.13*cos(a),.27*sin(a),1.79,Z+.28*cos(a),.064)}
          k(skin,0,1.13,Z,.19,.12)}
      }else{
        k(copper,0,.84,0,.5,.5);r(bark,0,1,0,0,1.99,0,.1)
        for(let i=0;i<8;i++){const a=i*2.4,Y=1.76+.35*cos(i*1.18),X=.43*sin(a),Z=.59*cos(a)
          r(bark,0,1.42,0,X,Y,Z,.055);o(i%2?leaf:0x789354,X,Y+.16,Z,.43,.35,.43)
          if(i%2===0)o(0xde9a49,X+.2,Y,Z+.21,.13,.15,.13)}
      }
    }else{
      table(type==='cot'?0xc2b59b:bark)
      if(type==='chart'||type==='atlas'||type==='scribe'||type==='records'||type==='roster'||type==='seals'||type==='oath'){
        b(type==='oath'?c:paper,0,.952,0,1.31,.04,1.67,.09)
        if(type==='chart'||type==='atlas'){for(let j=0;j<5;j++)b(j%2?teal:0x789278,.31*sin(j*1.1),.978,-.62+j*.29,.44,.018,.27,-j*.49)
          r(brass,-.48,1,-.68,.46,1,.6,.026)}
        else{for(let i=0;i<6;i++)b(type==='oath'?brass:skin,-.03,.984,-.52+i*.21,i%3?.86:.61,.025,.043)
          if(type==='seals'||type==='oath')k(red,.43,1.04,.66,.17,.1)
          else{vessel(.47,.95,-.83,ink,.31);r(paper,.48,1.12,-.8,.74,1.75,-.95,.055)}}
        if(type==='atlas'||type==='records'||type==='roster')b(c,0,1.07,-.9,1.07,.22,.44)
      }else if(type==='cot'){
        b(p,0,1.03,.3,1.47,.15,1.56);o(paper,0,1.09,-.86,.52,.19,.27)
        for(const j of [-1,1])b(sand,j*.57,1.14,.28,.06,.035,1.5)
      }else if(type==='scale'){
        k(brass,0,1.51,0,.082,1.13);b(copper,0,2.13,0,.12,.13,1.96)
        for(const q of [-1,1]){for(const a of [-1,1])r(brass,0,2.13,q*.78,a*.26,1.62,q*.78,.024);k(brass,0,1.59,q*.78,.35,.1)}
      }else if(type==='bellows'){
        for(let i=0;i<6;i++){const Z=-.78+i*.27,w=.33+sin(i*PI/5)*.51;b(i%2?skin:bark,0,1.17,Z,w,.45,.24)}
        tip(steel,0,1.37,.93,.16,.43);r(wood,0,1.35,-.73,.27,1.61,-1.23,.073)
      }else if(type==='tea'||type==='supper'||type==='bread'){
        b(c,0,.95,0,.94,.037,2.27)
        if(type==='tea'){vessel(0,.98,-.49,teal,.91);for(const q of [-1,1]){k(paper,q*.39,1,.56,.27,.07);vessel(q*.39,1.05,.56,p,.33)}}
        else for(let i=0;i<4;i++){const X=i%2?.36:-.36,Z=i<2?-.55:.53
          if(type==='supper'){k(paper,X,.99,Z,.29,.075);o(i%2?sand:leaf,X,1.1,Z,.15,.1,.16)}
          else{o(flax,X,1.13,Z,.25,.2,.39);for(let j=-1;j<=1;j++)b(skin,X,1.31,Z+j*.14,.25,.036,.035,.28)}}
      }else if(type==='powder'){
        for(const q of [-1,1]){k(iron,0,1.04,q*.54,.5,.18);for(let i=0;i<3;i++)o(ink,.27*sin(i*2.09),1.31,q*.54+.24*cos(i*2.09),.24,.24,.24)}
      }else if(type==='cobbler'){
        for(const q of [-1,1]){o(skin,q*.36,1.13,.17,.27,.19,.46);k(oak,q*.36,1.28,-.06,.21,.49);k(ink,q*.36,1.54,-.06,.14,.04)}
        r(iron,-.1,1,-.95,.53,1,-.59,.055)
      }
    }
    return true
  }
  // Distinct work in the expanded side bays is visible as you enter, not only
  // against the outer wall. Place a group as one solid only if it fits between
  // the existing furniture, the open door lanes and all the combat spawns.
  const secondWork={
    b1:['cistern',-5.56,-3.42], c4:['quench',5.56,-3.42], c5:['drums',-4.4,-6.52],
    l0:['charts',5.56,-3.42], l1:['booksteps',-7.88,-3.42], l4:['ink',5.56,-2.8],
    l5:['dining',-6.14,-4.04], l6:['kitchen',4.4,-6.52], l8:['choir',-6.14,-3.42],
    g1:['mews',5.56,-3.42], g4:['surgery',5.56,-3.42], g5:['bench',-4.4,-7.05],
    g9:['banners',-6.14,-3.42], r5:['canopy',6.14,11.4], r9:['citrus',5.56,-3.42]
  }
  function sideWork(A,R,spec,old,solid,doors){
    const [kind,x,z]=spec,sz={dining:[2.78,3.56],choir:[2.32,2.95],canopy:[2.25,4.52],quench:[1.42,2.45]},
      [w,d]=sz[kind]||[1.79,2.47]
    // Authored locations, at least 0.7m clear of existing fixtures. Even if
    // this floor plan changes, never cover a door, objective or enemy spawn.
    const avoid=[...old,[2.6,-2.36,1.4,1.4],[-4,2,1.1,1.1],[0,6,1.6,1.6],[0,-4,1.5,1.5],
      [-3,-3,1.55,2],[3,-3,1.55,2],[-4,4,1.55,1.55],[4,4,1.55,1.55]]
    if(R.id==='r5')for(const s of [-1,1])for(const t of [-1,1])avoid.push([s*7,t*6.4,1.68,1.68])
    if(Math.abs(x)+w/2+.5>R.w/2||Math.abs(z)+d/2+.5>R.d/2||
       doors.some(q=>!q.stairs&&(q.dx?Math.abs(z-q.z)<d/2+1.79:Math.abs(x-q.x)<w/2+1.79))||
       avoid.some(([X,Z,ww,dd])=>Math.abs(X-x)<(ww+w)*.5+.7&&Math.abs(Z-z)<(dd+d)*.5+.7))return
    const b=(cl,X,Y,Z,W,H,D,r=0,tilt=0)=>A.box(cl,x+X,Y,z+Z,W,H,D,tilt,r),
      k=(cl,X,Y,Z,r,h,D=r)=>A.pole(cl,x+X,Y,z+Z,r,h,D),
      o=(cl,X,Y,Z,W,H,D)=>A.bud(cl,x+X,Y,z+Z,W,H,D),
      rod=(cl,X,Y,Z,xx,yy,zz,r)=>A.rod(cl,[x+X,Y,z+Z],[x+xx,yy,z+zz],r),
      paper=0xe6cf9e,sand=0xc4a279,marine=0x5c8b8b,copper=0xac7551,brass=0xc6a06b,fabric=themes[R.level+1],bark=0x65463a
    const legs=(X,Z,ww,dd,h,cl=bark)=>{for(const s of [-1,1])for(const t of [-1,1])b(cl,X+s*(ww/2-.105),h/2,Z+t*(dd/2-.105),.15,h,.15)}
    const bench=(X,Z,ww,dd,h,cl=wood)=>{legs(X,Z,ww,dd,h);b(cl,X,h,Z,ww,.14,dd)}
    solid(x,z,w,d)
    if(kind==='dining'){
      bench(0,0,1.34,3.21,.86,bark);b(0x9b563e,0,.948,0,.59,.041,3.27)
      for(const s of [-1,1]){bench(s*1.04,0,.43,2.77,.45)
        for(const t of [-1,1]){const X=s*.4,Z=t*.82;k(paper,X,.973,Z,.21,.057);k(copper,X+.13,1.054,Z+.34,.083,.167)}}
      k(brass,0,.989,0,.29,.098);o(0xbe8f51,0,1.12,0,.19,.13,.23)
    }else if(kind==='choir'||kind==='bench'){
      for(const s of (kind==='choir'?[-1,1]:[0])){const X=s*.57
        bench(X,0,.57,2.28,.49);for(const q of [-1,1])b(bark,X+.23,.92,q*.93,.12,.87,.15)
        b(kind==='choir'?0x615171:marine,X+.23,.99,0,.13,.44,2.13)
        for(const q of [-1,0,1])b(brass,X+.153,1,q*.82,.028,.24,.051)}
      if(kind==='choir'){b(bark,0,.72,-1.23,.14,1.45,.14);b(wood,0,1.42,-1.19,.7,.1,.4,0,-.35);b(paper,0,1.5,-1.17,.54,.035,.28,0,-.35)}
    }else if(kind==='quench'||kind==='cistern'){
      b(stone[0],0,.27,0,1.22,.54,2.16);b(marine,0,.56,0,.92,.07,1.83)
      for(const s of [-1,1]){b(iron,s*.57,.66,0,.15,.25,2.27);b(iron,0,.66,s*1.045,1.08,.25,.17)}
      for(let j=0;j<3;j++)b(0xaeccbf,.08,.605,-.4+j*.44,.65-j*.12,.028,.045,-.2)
      if(kind==='quench'){rod(iron,-.52,.83,-.53,.39,.83,.18,.043);rod(iron,-.52,.83,.18,.39,.83,-.48,.043)
        o(0x855e46,-.46,.86,-.49,.1,.08,.11)}
      else{b(copper,0,1.57,-1.02,.16,1.76,.18);for(let j=0;j<4;j++)b(paper,0,.91+j*.29,-.89,j%2?.17:.31,.055,.06)}
    }else if(kind==='booksteps'){
      for(let j=0;j<4;j++){const h=.32+j*.32,Z=.8-j*.46;b(bark,0,h/2,Z,1.19,h,.46);b(wood,0,h+.03,Z,1.29,.09,.48)}
      for(const s of [-1,1]){rod(brass,s*.61,.75,1,s*.61,1.83,-.62,.055);k(brass,s*.61,1.44,-.62,.06,.88)}
      for(const s of [-1,1])o(ink,s*.46,.16,-.87,.15,.15,.13)
    }else if(kind==='drums'){
      for(const t of [-1,1]){const Z=t*.57,rr=t<0?.44:.37;k(copper,0,.63,Z,rr,.93);k(paper,0,1.13,Z,rr+.018,.062)
        for(let i=0;i<5;i++){const a=i*tau/5;k(brass,.94*rr*sin(a),.66,Z+.94*rr*cos(a),.025,.83)}}
      rod(wood,-.51,1.18,-.34,.42,1.18,-.82,.045);o(paper,.42,1.18,-.82,.1,.091,.09)
    }else if(kind==='banners'||kind==='canopy'){
      const L=kind==='canopy'?1.87:.96,H=kind==='canopy'?2.92:2.05
      for(const s of [-1,1]){k(stone[1],0,.19,s*L,.36,.38);k(brass,0,H/2,s*L,.068,H);o(brass,0,H+.05,s*L,.13,.17,.13)}
      b(wood,0,H,0,.12,.14,L*2+.16)
      for(const s of [-1,1]){b(fabric,0,H-.49,s*L*.64,.09,1,.59*L)
        b(brass,-.052,H-.73,s*L*.64,.035,.1,.61*L)
        if(kind==='canopy'){A.tri(red,[x,H-.9,z+s*L*.32],[x,H-.9,z+s*L*.95],[x,H-1.47,z+s*L*.68]);rod(brass,0,.37,s*L,.58,.37,s*L*.81,.05)}}
    }else if(kind==='mews'){
      for(const s of [-1,1]){b(oak,0,.62,s*.83,.2,1.21,.19);b(wood,0,.15,s*.83,.98,.14,.27)}
      rod(wood,0,1.17,-.95,0,1.17,.96,.095)
      for(let i=0;i<3;i++){k(0x916841,0,1.19,-.49+i*.4,.147,.13);rod(0xc8a474,0,1.15,-.49+i*.4,-.14,.73,-.36+i*.4,.035)}
      k(stone[1],-.36,.16,.13,.33,.2);k(marine,-.36,.275,.13,.26,.033)
    }else if(kind==='citrus'){
      b(stone[1],0,.33,0,1.41,.63,2.14);b(0x5e493e,0,.67,0,1.21,.06,1.94)
      for(let j=0;j<7;j++){const X=.29*sin(j*2.39),Z=.7*cos(j*2.17),h=1.09+(j%3)*.22
        rod(oak,X*.48,.68,Z*.52,X,h,Z,.04);o(j%2?leaf:0x708e51,X,h,Z,.32,.26,.32)
        if(!(j%2))o(0xd69142,X+.16,h-.03,Z+.11,.11,.13,.11)}
    }else{
      bench(0,0,1.37,2.15,.85)
      if(kind==='charts'||kind==='ink'){b(kind==='ink'?0x5f786e:paper,0,.948,0,1.07,.041,1.65)
        if(kind==='charts'){for(let i=0;i<5;i++){const X=.32*sin(i*1.42),Z=-.58+i*.26;o(brass,X,1.004,Z,.067,.043,.067)
          if(i)rod(copper,.32*sin((i-1)*1.42),1.008,Z-.26,X,1.008,Z,.018)}}
        else {for(const s of [-1,1]){k(ink,s*.33,1.17,-.49,.16,.44);o(0x897064,s*.33,1.4,-.49,.13,.057,.12)}
          b(iron,0,1.04,.47,.86,.16,.33);rod(wood,0,1.1,.48,0,1.1,.93,.062)}}
      else if(kind==='surgery'){b(paper,0,.948,0,1.11,.04,1.59);for(const t of [-1,0,1])A.pole(0xe4d3b1,x+.12,.958+.14,z+t*.42,.14,.57,.14,0,0,PI/2)}
      else{b(sand,0,.948,0,1.04,.05,1.51);for(let i=-1;i<=1;i++)o(paper,.12,1.06,i*.36,.22,.11,.18)
        rod(wood,-.48,1.09,-.6,-.48,1.09,.73,.11)}
    }
  }
  function room(R,registerSolid,doors){
    const more=secondWork[R.id],occupied=more?[]:null
    const solid=more?((x,z,w,d)=>{occupied.push([x,z,w,d]);return registerSolid(x,z,w,d)}):registerSolid
    const cloth={l0:0x303065,l1:0x304881,l2:0x87293e,l4:0x276057,l5:0xaa5535,l9:0x584779,
      g2:0x842d49,g5:0x512968,g10:0x285069,r4:0x83214f,r7:0x582652,c0:0x3c5965,c7:0x975036}
    const W=R.w/2,D=R.d/2,f=R.level+1,c=cloth[R.id]||themes[f],roof=['roof','yard'].includes(R.style)
    let seed=R.id.charCodeAt(0)*123+Number(R.id.slice(1))*69
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const north=[]
    const mesh=art(api=>{
      const {box,pole,bud,cone,rod}=api
      // Only architectural features attached to this wall are part of the
      // cutaway. Floor, working bays, pickups, free-standing decor and door
      // posts never change scale.
      const northMark=()=>api.vertexCount?.()
      const northEnd=start=>{
        const end=northMark()
        if(Number.isFinite(start)&&Number.isFinite(end)&&end>start)north.push([start,end])
      }
      const block=(color,x,z,w,d,h)=>{solid(x,z,w,d);box(color,x,h/2,z,w,h,d)}
      const paving=[ [0x364355,0x425569,0x465269,0x41445b],tile,
        [0x786052,0x856850,0x876b56,0x795b4b],[0x60627b,0x616480,0x696886,0x595970],
        [0x946978,0x996c72,0x926173,0x875c71] ][f]
      for(let i=-W;i<W;i++)for(let j=-D;j<D;j++){
        if(R.doors.some(d=>d.stairs<0)&&Math.abs(i+.5)<1.9&&j>=-4&&j<5)continue
        box(paving[Math.floor(rand()*4)],i+.5,-.116,j+.5,.98,.226,.98)
      }
      for(const side of [-1,1])for(const axis of [0,1]){
        const end=axis?W:D,span=axis?D:W
        const height=roof||side>0&&axis===0?.73:axis?1.54:4.7
        const cut=!roof&&side<0&&axis===0? northMark():null
        for(let j=-span;j<span;j++){
          if(doors.some(d=>!d.stairs&&(axis?d.dx:d.dz)===side&&Math.abs((axis?d.z:d.x)-j-.5)<1.4))continue
          const x=axis?end*side:j+.5,z=axis?j+.5:end*side
          for(let k=0;k<height;k+=.8)box(stone[Math.floor(rand()*5)],x,k+.38,z,axis?.42:.988,.76,axis?.988:.42)
          box(f>=3?gold:iron,x,height+.13,z,axis?.58:1,.17,axis?1:.58)
        }
        if(cut!==null)northEnd(cut)
      }
      if(!roof){
        const cut=northMark()
        for(let i=-1;i<=1;i++)if(i||!doors.some(d=>d.dz===-1))
          windowAt(api,i*(W-2.55),2.52,-D+.24,1.33,f%2?0xf08a59:0x52bad9)
        for(const s of [-1,1])banner(api,s*(W-1),2.84,-D+.36,c,.75)
        northEnd(cut)
      }
      if(!roof&&f>0&&R.style!=='stairs'){
        const service=['oven','store','forge'].includes(R.style)||R.id==='l4'
        const cross=['table','beds','office','glass'].includes(R.style)&&R.id!=='r4'
        if(service){
          for(let side of [-1,1])for(let i=1;i<D-1;i++)
            box(i%3?wood:oak,side*1.41,.016,side*(i-.52),2.6,.035,.94)
          for(let j=0;j<20;j++){
            const x=1.84+rand()*1.92,z=2.1+rand()*4
            box(R.id==='l4'?cream:iron,(j%2?1:-1)*x,.05,z,.46,.017,.32,0,j)
            if(R.id==='l4')for(let k=-1;k<=1;k++)box(oak,(j%2?1:-1)*x+k*.059*sin(j),.067,z+k*.059*cos(j),.29,.014,.017,0,j)
          }
        }else if(cross){
          box(c,0,.026,0,R.w-1,.042,4.2)
          for(let side of [-1,1])box(gold,0,.059,side*1.87,R.w-1,.02,.1)
          for(let x=-W+2;x<W-1;x+=2)spoked(x,.088,0,.71)
        }else{
          box(c,0,.018,0,f===4?4.8:3.26,.03,R.d-1)
          for(const s of [-1,1])box(gold,s*(f===4?2.16:1.47),.043,0,.075,.025,R.d-1)
          for(let j=-D+2;j<D;j+=3)for(const d of [1,.77])box(d===1?gold:c,0,.068-d*.013,j,d,.014,d,0,.785)
        }
      }
      function column(x,z){
        solid(x,z,1,1)
        pole(stone[1],x,1.67,z,.44,3.34,.44)
        for(const y of [.16,.5,2.91,3.28])pole(y===.5||y===2.91?gold:ink,x,y,z,.61,.21,.61)
        bud(fire,x,3.72,z,.25,.49,.25)
      }
      // A low, rooted bed rather than a floating cluster that swallows Knopik.
      function floweringBed(x,z,w,d){
        const edge=.14
        solid(x,z,w,d)
        box(stone[0],x,.18,z,w,.36,d)
        box(0x5d493d,x,.385,z,w-edge*2,.05,d-edge*2)
        for(const sign of [-1,1]){
          box(stone[2],x+sign*(w-edge)*.5,.4,z,edge,.24,d)
          box(stone[2],x,.4,z+sign*(d-edge)*.5,w-edge*2,.24,edge)
        }
        const sc=Math.min(w/2.58,d/2.54)
        for(let i=0;i<15;i++){
          const a=i*2.39,X=x+.62*sc*sin(a),Z=z+.62*sc*cos(a),h=.44+sc*(.29+.17*sin(i*3.1))
          rod(0x654b39,[x,.42,z],[X,h+.15*sc,Z],.035*sc)
          bud(i%3?0x41865c:0x659746,X,h+.22*sc,Z,.48*sc,.37*sc,.48*sc)
        }
        for(let i=0;i<23;i++){
          const a=i*2.39,X=x+.79*sc*sin(a),Z=z+.73*sc*cos(a),h=.92+sc*.19*(1+sin(i*1.7))
          rod(leaf,[x,.42,z],[X,h-.1*sc,Z],.021*sc)
          bud(i%3?0xffbc53:red,X,h,Z,.1*sc,.11*sc,.1*sc)
        }
      }
      for(const s of [-1,1]){
        for(const j of [-1,1]){
          const x=s*(W-1.57),z=j*(D-2.61)
          // Reuse a single existing corner footprint: no obstruction on the
          // door axes, stairs, objective pedestals, or the boss arena.
          if(j===1&&s===(Number(R.id.slice(1))%3===0?-1:1)&&workingBay(api,R,c,solid,x,z))continue
          if(R.style==='throne'){column(x,z);continue}
          if(R.id==='l4'&&j===1){
            block(wood,x,z,1.66,3,.94)
            for(let k=0;k<6;k++){
              const v=z-1.11+k*.46
              pole(cream,x,1.11,v,.14,1.38,.14,0,0,1.57)
              box(k%2?red:oak,x,1.24,v,.13,.057,.23)
            }
            continue
          }
          if(roof){
            if(R.style==='yard')floweringBed(x,z,1.8,1.6)
            else column(x,z)
            continue
          }
          switch(R.style){
            case 'cell':case 'pipes':case 'mine':
              for(let i=-3;i<=3;i++)pole(R.style==='mine'?wood:iron,x,1.13,z+i*.43,.08,2.26,.08)
              box(oak,x,1.87,z,.28,.21,3);solid(x,z,.4,3);break
            case 'beds':
              block(oak,x,z,1.77,3.1,.56);box(cream,x,.62,z,1.67,.17,2.94)
              box(c,x,.76,z+.41,1.71,.19,2);bud(0xffefd4,x,.81,z-1,.69,.19,.37);break
            case 'books':case 'office':case 'stars':
              block(oak,x,z,1.31,3,2.5)
              for(let k=0;k<4;k++)for(let i=0;i<10;i++){
                const h=.29+rand()*.21
                box([red,leaf,slate,gold,cream][Math.floor(rand()*5)],x-.66*s,.13+h/2+k*.58,z-1.27+i*.28,.27,h,.23)
              }break
            case 'table':case 'oven':
              block(wood,x,z,1.74,3.5,.9)
              for(let i=-1;i<=1;i++){pole(cream,x,.96,z+i,.41,.07,.41);bud(i?0xdf7541:leaf,x,1.1,z+i,.22,.21,.19)}
              break
            case 'arms':case 'glass':case 'hall':
              block(iron,x,z,1,1,.43);bud(slate,x,1.33,z,.57,.97,.45)
              bud(iron,x,2.35,z,.45,.45,.45);box(gold,x,2.33,z+.41,.48,.06,.12)
              rod(gold,[x+.62,0,z],[x+.62,2.87,z],.05);cone(cream,x+.62,3,z,.16,.51,.16)
              break
            default:
              block(R.style==='forge'?iron:oak,x,z,1.74,2,.89)
              for(let i=0;i<7;i++)bud(R.style==='gold'?gold:R.style==='well'?0x4dadc4:wood,x+.4*sin(i),1+i*.047,z+.51*cos(i),.38,.22,.38)
          }
        }
        for(let j=-1;j<=1;j+=2){
          const x=s*(W-.67),z=j*3.35
          pole(stone[1],x,.34,z,.34,.68,.34)
          for(const y of [.09,.64,1.38,1.64])pole(ink,x,y,z,.39,.11,.39)
          pole(iron,x,1,z,.16,.72,.16);pole(gold,x,1.48,z,.31,.14,.31)
          for(let j=0;j<7;j++){
            const a=j*6.283/7
            rod(iron,[x+.28*sin(a),1.49,z+.28*cos(a)],[x+.4*sin(a),1.91,z+.4*cos(a)],.036)
            cone(j%2?0xff9638:0xff5322,x+.17*sin(a),1.94,z+.17*cos(a),.143,.45+.25*cos(a*3),.15,.18*sin(a),0,.23*cos(a))
          }
          bud(0xffed94,x,2.01,z,.176,.46,.176)
        }
      }
      // The service rooms use the side bays, leaving the axes between exits open.
      const id=R.id,kind=R.style,index=Number(id.slice(1)),mirror=index%2?1:-1
      function candle(x,y,z){
        pole(cream,x,y+.16,z,.076,.32,.076)
        cone(fire,x,y+.41,z,.082,.23,.082)
      }
      function spoked(x,y,z,r){
        for(let i=0;i<16;i++){
          const a=i*PI/8
          box(i%2?gold:cream,x+r*sin(a),y,z+r*cos(a),r*.37,.05,.083,0,a)
          if(i%4===0)box(gold,x+r*sin(a),y+.041,z+r*cos(a),.28,.074,.28,0,.785)
        }
      }
      function fixture(x,z,type){
        if(type==='desk'){
          block(oak,x,z,2.1,1.15,.85)
          for(let i=0;i<5;i++)box(i%2?cream:slate,x-.36,.91+i*.087,z,.91,.08,.54,0,i*.24)
          candle(x+.68,.85,z)
        }else if(type==='statue'){
          solid(x,z,1.3,1.3)
          for(let j=0;j<3;j++)pole(j===1?gold:iron,x,.18+j*.27,z,1-j*.14,.25,1-j*.14)
          cone(stone[2],x,1.62,z,.71,2.29,.56)
          bud(cream,x,2.64,z,.53,.58,.47);pole(gold,x,2.92,z,.5,.21,.45)
          rod(gold,[x+.63,.74,z],[x+.63,3.8,z],.05)
          bud(fire,x+.63,3.8,z,.18,.33,.18)
          for(let i of [-1,1])bud(iron,x+i*.32,2.18,z,.34,.29,.49)
        }else if(type==='well'){
          solid(x,z,2.5,2.5)
          for(let i=0;i<14;i++){
            const a=i*PI/7
            box(stone[i%5],x+sin(a)*1.12,.34,z+cos(a)*1.12,.48,.69,.32,0,a)
          }
          pole(0x3497af,x,.51,z,1.1,.11,1.1)
          for(let s of [-1,1])pole(oak,x+s*1.1,1.21,z,.092,2.42,.09)
          box(wood,x,2.35,z,2.7,.16,.22);pole(cream,x,1.55,z,.03,1.55,.03)
        }else if(type==='bell'){
          solid(x,z,2.4,1.3)
          for(let s of [-1,1])box(oak,x+1.1*s,1.71,z,.28,3.42,.34)
          box(wood,x,3.41,z,2.81,.32,.43)
          for(let j=0;j<6;j++)pole(j%2?gold:0xdd8631,x,2.98-.26*j,z,.37+.021*j*j,.29,.37+.021*j*j)
          bud(iron,x,1.37,z,.23,.28,.23)
        }else if(type==='stack'){
          block(wood,x,z,1.6,1.63,1.52)
          for(let k of [-.61,.61]){
            box(iron,x+k,.76,z,.15,1.59,1.68);box(oak,x,.76+k,z,1.67,.17,1.7)
          }
          box(oak,x,.73,z+.87,2,.15,.08,0,0,.78)
        }else if(type==='banner'){
          pole(iron,x,2.1,z,.088,4.2,.09);banner(api,x,2.33,z+.2,c,.76);solid(x,z,.44,.47)
        }
      }
      if(kind==='hall'||kind==='glass'||kind==='arms'){
        for(let s of [-1,1])for(let t of [-1,1]){
          const x=s*(id==='c1'?2.9:3.74),z=t*4.38
          column(x,z)
          if(kind==='glass'){
            // Freestanding stone-framed stained glass is a real screen with a
            // pedestal and adjoining pillar; its walkable footprint matches
            // the entire base, instead of letting the dog enter the glass.
            const px=s*5.42,far=s*6.52
            solid(s*5.08,z,3.08,.94)
            box(iron,px,.19,z,2.07,.38,.84)
            box(stone[2],px,.41,z,1.92,.17,.73)
            for(const q of [-1,1]){
              const edgeX=px+q*.76
              box(stone[1],edgeX,.88,z,.16,.82,.42)
              box(gold,edgeX,1.31,z,.21,.12,.49)
            }
            // The high window remains on the north wall. Here a low
            // stained-glass partition preserves the motif without concealing
            // the player when viewing or fighting from behind the screen.
            box(ink,px,.85,z,1.49,.72,.24)
            box(0x397ba0,px,.85,z+.135,1.33,.58,.07)
            box(0x69b7ce,px,.85,z-.135,1.33,.58,.07)
            for(const face of [-1,1]){
              const zz=z+face*.184
              box(gold,px,.85,zz,.049,.65,.035)
              box(gold,px,.85,zz,1.36,.055,.035)
              for(let i=-1;i<=1;i++)box(i===0?cream:0x9be2e4,px+i*.39,.85,zz+face*.023,.25,.25,.04,0,0,.785)
              box(cream,px,1.21,zz,1.49,.11,.14)
            }
            rod(gold,[x,1.29,z],[far,1.29,z],.065)
            box(gold,px,1.29,z,1.94,.09,.19)
          }else{
            // The enlarged bay moves its masonry support outward. Both ends
            // of the decorative diagonal meet solid pillars/masonry.
            rod(gold,[x,2.89,z],[s*(W-.19),1.52,z],.098)
          }
        }
        for(let z of [-3,0,3])spoked(0,.088,z,1.16)
      }else if(kind==='books'||kind==='office'||kind==='stars'){
        fixture(-3.13,-3.22,'desk')
        if(kind==='stars'){
          for(let i=0;i<3;i++)spoked(.51,.083,i*.1,1+i*.7)
          for(let i=0;i<33;i++)box(cream,sin(i*12)*3,.09,cos(i*13)*4,.13,.025,.13,0,.785)
          rod(gold,[-4,.9,4],[-3.13,2.84,4.8],.27)
        }else{
          fixture(3.41,3.54,'desk')
          if(id==='l1')for(const side of [-1,1]){
            const x=side*5.62
            for(const z of [-5.64,5.64]){
              block(oak,x,z,1.32,3.54,1.91)
              for(let j=0;j<3;j++){
                for(let k=0;k<13;k++){
                  const h=.29+rand()*.21
                  box([red,leaf,slate,gold,cream][Math.floor(rand()*5)],x+.71,.14+h/2+j*.59,z-1.51+k*.25,.27,h,.21)
                }
                box(wood,x,j*.59+.08,z,1.82,.094,3.66)
              }
              box(wood,x,1.95,z,1.81,.16,3.72)
              candle(x,2.04,z+.83)
              for(let i=0;i<4;i++)box(i%2?c:oak,x,2.08+i*.124,z-.75,.66,.117,.89,0,i*.16)
            }
          }
        }
      }else if(kind==='well'||kind==='pipes'||kind==='cell'||kind==='mine'){
        if(kind==='well')fixture(-2.94,-3.5,'well')
        if(kind==='cell')for(let s of [-1,1]){
          solid(s*4,-5,2.8,.26)
          for(let j=0;j<9;j++)pole(iron,s*(2.68+.35*j),1.35,-5,.059,2.7,.059)
          for(let y of [.29,2.53])box(iron,4*s,y,-5,3.18,.13,.18)
        }
        for(let side of [-1,1]){
          if(kind==='pipes'){
            const q=-D+1.07,edge=side*(W-.25)
            const a=side*3.1
            rod(0x9d6943,[a,.27,q],[a,1.09,q],.34)
            rod(0x9d6943,[a,1.09,q],[edge,1.09,q],.34)
            pole(iron,a,.25,q,.43,.18,.43)
            box(iron,edge,1.09,q,.25,.88,.88)
            // Surface foot and pipe stay at the perimeter and connect all
            // the way into masonry in every width of room.
            solid((a+edge)/2,q,Math.abs(a-edge)+.68,.7)
          }
          for(let i=0;i<15;i++){
            const x=side*(1.9+rand()*2.9),z=5*(rand()-.5)
            box(i%2?0x33617b:0x374e68,x,.009,z,.26+rand(),.014,.18+rand()*.36,0,i)
          }
          for(let i=0;i<16;i++)bud(i%2?0x675877:iron,side*(5.6+rand()),.09,(i%2?1:-1)*(2.5+rand()),.18,.16,.25)
        }
      }else if(kind==='table'||kind==='oven'||kind==='forge'){
        for(let s of [-1,1]){
          const x=3.03*s
          if(s<0&&kind!=='table'){
            block(iron,x,-4,2.7,2.55,.77)
            for(let j=-2;j<=2;j++){
              box(stone[1],x+j*.48,1.7,-5,.46,2,.38)
              cone(j%2?fire:0xff603a,x+.32*j,1.15,-3.8,.28,1.2+rand(),.28)
            }
            if(kind==='oven')pole(ink,x,1.81,-3.8,.69,.57,.69)
          }else{
            block(oak,x,4,1.64,3,.84)
            for(let j of [-1,1]){
              candle(x+.4,.86,4+j)
              pole(cream,x-.24,.91,4+.69*j,.41,.068,.41)
              bud(wood,x-.24,1.05,4+.69*j,.27,.15,.17)
            }
          }
        }
      }else if(kind==='yard'){
        fixture(-3.41,-3.6,id==='c5'?'banner':'well')
        fixture(3.61,4,id==='c6'?'stack':'banner')
        // Authored clearances for the larger courtyards. Their corner beds
        // supply the fourth flower cluster on the narrow parade ground,
        // keeping room for its drums. No bush sits on a path or a doorway.
        const garden={
          c5:[[-5,6.95],[5,-6.45],[5,6.95]],
          c6:[[-5.5,-6.95],[-5.5,6.95],[5.5,-6.45],[5.5,6.95]],
          r9:[[-4.5,-6.95],[-7,4.95],[4.5,-6.7],[7,5.45]]
        }
        for(const [x,z] of garden[id]||[])floweringBed(x,z,2.58,2.54)
        if(id==='r9')spoked(0,.059,0,2.1)
      }else if(kind==='roof'){
        fixture(-3.96,-3.26,f===4?'bell':'banner')
        for(const s of [-1,1])for(let z=-D+2;z<D-1.6;z+=2.2){
          if(doors.some(q=>!q.stairs&&q.dx===s&&Math.abs(q.z-z)<2.06))continue
          // Crenellations sit ON the parapet of the widened room. The old
          // fixed x=6.91 abandoned rows of teeth in the middle of corridors.
          box(stone[2],s*W,1.16,z,.42,.67,1.06)
          box(iron,s*W,1.51,z,.53,.12,1.17)
        }
        if(id==='g6')for(let i=-13;i<=13;i++)box(i%2?wood:oak,0,.05,.64*i,4.4,.08,.6)
      }else if(kind==='beds'){
        fixture(3.39,3.98,id==='r4'?'desk':'stack')
        for(let s of [-1,1]){
          if(f>=3){
            for(let j of [-1,1])pole(gold,5.41*s+j*.86,1.6,-5.01,.057,3.16,.057)
            box(c,s*5.41,3.1,-6.47,1.95,.22,3.2)
          }
          candle(s*5,1.02,-4.29);block(wood,s*5,-4.29,.74,.71,1)
        }
      }else if(kind==='store'||kind==='gold'){
        for(let s of [-1,1]){
          fixture(s*3.48,4.41,kind==='gold'?'statue':'stack')
          if(kind==='gold')for(let j=0;j<40;j++)pole(j%2?gold:cream,s*3.68+rand()*1.76,.11+rand()*.16,-4+rand()*2,.145,.16,.145)
        }
      }
      if(kind==='throne'){
        for(let s of [-1,1]){
          fixture(6.7*s,-10,'statue');fixture(9.8*s,10,'bell')
          for(let j=-2;j<=2;j++){
            const x=s*10.66,z=j*3.24
            block(slate,x,z,2,1.33,.55)
            for(let t=-2;t<=2;t++)candle(x+.34*t,.62,z+.27*sin(t))
          }
          for(let i=0;i<6;i++)box(i%2?gold:cream,s*(3.25+.32*i),.08,-1,.064,.057,24)
        }
        for(let r of [2.4,3.3,5.3])spoked(0,.105,0,r)
        for(let j=0;j<8;j++){
          const a=j*PI/4
          box(gold,4.2*sin(a),.116,4.2*cos(a),.82,.036,.82,0,a+.785)
          box(red,4.2*sin(a),.14,4.2*cos(a),.58,.036,.58,0,a+.785)
        }
      }
      if(kind==='stairs'){
        for(let s of [-1,1]){fixture(s*4,-3.4,'banner');spoked(s*3.5,.1,3.7,1.06)}
      }
      // Work bays tell the story of each floor. Keep the centre line and
      // transverse gallery clear for fights, ladders and the supply pedestal.
      function bottles(x,y,z,n){
        for(let i=0;i<n;i++){
          const a=x+(i-(n-1)/2)*.34,h=.23+rand()*.28
          const tint=[0x449a89,0x437fb0,0x903d57,0xd3873e][(index+i)%4]
          pole(tint,a,y+h/2,z,.135,h,.135)
          pole(tint,a,y+h+.09,z,.056,.2,.056)
          pole(cream,a,y+h+.18,z,.071,.053,.071)
          box(cream,a,y+.14,z+.13,.14,.12,.028)
        }
      }
      // Only gameplay barrels wear iron hoops. Corner stores use knotted
      // canvas sacks whose soft, folded silhouette cannot be mistaken for loot.
      function sack(x,z,h,i){
        const fabric=[0xa9956b,0x948362,0xa6a389,0x997d6b][i%4],y=h*.44
        solid(x,z,1.15,1.15)
        bud(fabric,x,y,z,.56,y,.52)
        bud(fabric,x+.07,h*.73,z-.04,.39,h*.25,.37)
        pole(0x72583e,x+.08,h*.9,z-.04,.18,.09,.16)
        cone(fabric,x+.08,h*.99,z-.04,.24,h*.23,.21,0,0,PI)
        rod(0xe4c99b,[x+.21,h*.9,z+.08],[x+.34,h*.67,z+.13],.033)
        rod(0xc0ad83,[x-.31,h*.6,z+.32],[x-.2,h*.75,z+.19],.026)
      }
      function ship(x,y,z,s){
        for(let i=-2;i<=2;i++)
          box(i%2?oak:wood,x+i*.38*s,y+(.23+.07*i*i)*s,z,.41*s,.38*s,(.61-.04*i*i)*s)
        pole(gold,x,y+1.24*s,z,.045*s,2.38*s,.045*s)
        for(let side of [-1,1])api.tri(side<0?cream:red,[x,y+2.32*s,z],[x+.92*s*side,y+.94*s,z],[x,y+.87*s,z])
        box(red,x+.24*s,y+2.39*s,z,.55*s,.24*s,.05*s)
      }
      function gears(x,y,z,r){
        for(let i=0;i<12;i++){
          const a=i*PI/6
          box(i%2?wood:gold,x+r*sin(a),y+r*cos(a),z,r*.6,r*.34,.16,0,0,-a)
          if(!(i%3))rod(iron,[x,y,z],[x+r*sin(a),y+r*cos(a),z],.073)
        }
        bud(gold,x,y,z,.22,.22,.19)
      }
      if(f===0){
        const x=-W+2.3,z=-D+.59
        if(kind==='pipes'||id==='b3'){
          for(let j=0;j<3;j++){
            const a=x+j*1.36
            pole(0x995038,a,2,z,.185,4,.185)
            for(let h of [.4,1.3,2.72,3.8])pole(iron,a,h,z,.23,.16,.23)
            gears(a,1.9,z+.23,.49)
          }
        }else if(kind==='cell'||id==='b8'){
          for(let j=0;j<28;j++)box(j%3?wood:cream,x+rand()*1.8,.042,4+rand()*1.6,.089,.056,.73,0,rand()*3)
          for(let i=0;i<(id==='b8'?3:7);i++)box(cream,x+i*.16,1.58,z,.056,.48,.06,0,0,i===4?-1.28:.19)
          pole(iron,x+1,.18,4.6,.37,.31,.37);pole(ink,x+1,.34,4.6,.28,.03,.28)
        }else if(id==='b10'){
          for(let s of [-1,1])box(iron,3.44+s*.58,.07,4,.14,.12,7)
          for(let j=0;j<10;j++)box(oak,3.44,.04,1+j*.68,1.86,.064,.24)
          block(iron,3.44,5,1.7,2.18,.92)
          for(let i=0;i<18;i++)bud(i%5?ink:gold,2.8+rand()*1.26,.94+rand()*.3,4.26+rand()*1.52,.23,.25,.23)
        }
      }
      if(kind==='store'||id==='c6'||id==='g7'){
        for(let i=0;i<(W>7?4:2);i++)sack(-W+2.95+1.21*(i%2),-D+2.1+1.33*(i>>1),1.2+rand()*.62,i)
        if(id==='c2')for(let i=0;i<12;i++)bud(ink,4+i%4*.53,.29,-5.7+(i>>2)*.58,.27,.28,.27)
      }
      if(kind==='arms'||id==='c1'||id==='c0'||id==='r11'){
        const x=-W+3.26,z=-D+1.08
        block(oak,x,z,3.1,.69,.38)
        for(let i=-3;i<=3;i++){
          const a=x+i*.41,h=2.1+(i%2)*.38
          pole(oak,a,h/2,z,.059,h,.059);cone(cream,a,h+.22,z,.147,.62,.147)
          box(gold,a,h-.12,z,.36,.065,.09)
          if(id==='c10'||id==='g9')for(let j of [1,.75,.32])box(j===1?gold:j<.5?cream:c,a,1.15,z+.39-j*.2,.51*j,.51*j,.065,0,0,.785)
        }
      }
      if(kind==='books'||kind==='office'||id==='l0'){
        const x=W-3.52,z=-D+1.36
        block(oak,x,z,2.49,1.54,.87)
        if(id==='l0'||id==='l1'){
          pole(gold,x,1.47,z,.087,1.18,.087)
          gears(x,2.13,z,1.07);bud(0x3886a6,x,2.13,z,.88,.88,.88)
          for(let j=0;j<15;j++)bud(j%3?leaf:gold,x+.81*sin(j),2.13+.23*cos(j*2.7),z+.81*cos(j),.13,.14,.16)
          rod(gold,[x-.97,1,z],[x+.97,3.32,z],.05)
        }else if(id==='l4'){
          for(let s of [-1,1])box(wood,x+s,.99+1,z,.23,2.2,.23)
          box(oak,x,2.86,z,2.53,.29,.45);pole(iron,x,2.38,z,.18,1.72,.18)
          box(iron,x,1.57,z,1.66,.25,1.11);rod(gold,[x-.85,2.3,z],[x+.85,2.3,z],.066)
        }else bottles(x,.88,z,6)
        for(let i=0;i<6;i++)box(i%2?cream:0xe6b574,x+.3*sin(i),.89+i*.018,z+.29,.91,.016,.58,0,.51*cos(i))
        candle(x-1,.88,z+.41)
      }
      if(kind==='table'||kind==='oven'||id==='g4'||id==='r4'||id==='g2'){
        const x=-3.3,z=D-1.62
        block(oak,x,z,2.64,1.3,.82)
        box(wood,x,.86,z,2.86,.12,1.52)
        if(id==='r4')ship(x,.92,z,.89)
        else{
          for(let i=0;i<2;i++)bottles(x,.92,z-.33+i*.63,i?4:7)
          if(id==='g4')for(let i=0;i<2;i++)box(cream,x,1.85,D-.53,i?1.09:.29,i?.29:1.09,.12)
        }
      }
      if(id==='r9'||id==='g2'||id==='l11'||id==='r5'){
        for(const s of [-1,1]){
          const x=s*(W-3.36),z=D-1.57
          solid(x,z,1.04,1.04);pole(oak,x,.52,z,.58,1,.58);pole(gold,x,1,z,.64,.14,.64)
          for(let i=0;i<13;i++){
            const a=x+.79*sin(i),b=z+.68*cos(i),h=1.5+rand()*1.3
            rod(leaf,[x,1,z],[a,h,b],.054)
            bud(i%3?leaf:0x79ac54,a,h-.16,b,.38,.27,.36)
            bud(i%2?red:cream,a,h+.12,b,.19,.24,.21)
          }
        }
      }
      if(kind==='roof'&&id!=='g6'){
        const x=3.8,z=4.5
        solid(x,z,1.63,1.35)
        for(let i=0;i<3;i++)rod(oak,[x+.83*sin(i*2.09),0,z+.75*cos(i*2.09)],[x,1.66,z],.087)
        rod(gold,[x,1.25,z+.95],[x,2.31,z-1.1],.21)
        rod(iron,[x,1.79,z-.1],[x,2.35,z-1.2],.32)
        bud(0x65b6c8,x,2.38,z-1.22,.25,.25,.18)
      }
      // Portrait medallions, hanging lights, and local damage in the masonry.
      if(f>0&&!roof){
        for(let s of [-1,1]){
          const x=2.49*s,cut=northMark()
          box(gold,x,2.14,-D+.38,1.23,1.94,.11)
          box(slate,x,2.14,-D+.47,1.08,1.75,.11)
          bud(wood,x,2.36,-D+.53,.34,.36,.076)
          bud(c,x,1.71,-D+.52,.48,.38,.09)
          for(let j=-1;j<=1;j++)cone(gold,x+j*.21,2.72,-D+.55,.099,.31,.076)
          northEnd(cut)
          if(f>=2){
            const x=s*(W-2.6),z=-D+3.1
            pole(iron,x,4.53,z,.042,2,.042);pole(gold,x,3.72,z,.78,.093,.78)
            for(let j=0;j<7;j++)candle(x+.62*sin(j*.898),3.76,z+.62*cos(j*.898))
          }
        }
      }
      for(let j=0;j<60;j++){
        const s=j%2?1:-1
        box(j%4?0x847481:0x483e53,s*(W-.67-rand()*1.77),.022,rand()*(R.d-1)-D+.5,.12+rand()*.25,.023,.074,0,j)
      }
      if(R.style==='throne'){
        for(let j=0;j<4;j++)box(gold,0,j*.22,-14,10-j, .28,6-j*.72)
        solid(0,-14,10,6)
        box(red,0,2.84,-15,3.9,5,.9);box(red,0,1.21,-14,4,1,2.46)
        for(const s of [-1,1]){
          box(gold,2*s,2,-14,.42,3,2.43);cone(gold,s*2,4.5,-15,.52,3,.52)
          // Hang royal standards from the actual rear wall after enlargement.
          // Keep the playable audience platform a freestanding dais.
          const cut=northMark()
          banner(api,s*6,2.84,-D+.38,red,1.05)
          northEnd(cut)
        }
        for(let j=-3;j<=3;j++)cone(gold,j*.63,5.48,-15,.34,1.82-.24*Math.abs(j),.34)
      }
      for(const door of doors){
        if(door.stairs){
          const sign=door.stairs
          for(const s of [-1,1]){
            solid(s*1.43,-sign*1.12,.21,6.52)
            if(sign<0)box(ink,s*1.72,-2.61,.5,.64,5.19,9)
          }
          solid(0,-sign*4.94,2.95,.28)
          if(sign<0)box(ink,0,-2.73,5.07,3.51,5.38,.17)
          for(let i=0;i<=15;i++){
            // Keep the rendered tread surface and the walkable rise in
            // lockstep: the next storey is 5.5m above/below this one.
            const z=sign*(3.5-i*.55),top=sign*Math.min(5.5,i*.55*.6875)
            box(stone[2],0,top-.2,z,2.73,.4,.58)
            for(const s of [-1,1])pole(gold,1.27*s,top+.405,z,.056,.81,.056)
          }
        }else{
          const {x,z,dx,dz}=door
          for(const s of [-1,1]){
            const a=x+s*dz*1.38,b=z+s*dx*1.38
            box(iron,a,1.18,b,.44,2.36,.44);bud(door.lock?gold:0x77f4cf,a,2.44,b,.23,.26,.23)
          }
          if(dz<0&&!roof){
            const cut=northMark()
            for(let j=-6;j<=6;j++){
              const a=j*PI/13
              box(j===0?gold:stone[(j+8)%5],x+1.39*sin(a),2.33+1.39*cos(a),z,.322,j===0?.71:.5,.69,0,0,-a)
            }
            northEnd(cut)
          }
          for(const s of [-1,1])for(const y of [.16,.46,2.14])
            box(y===.46?stone[1]:ink,x+s*dz*1.38,y,z+s*dx*1.38,.58,.18,.58)
          box(gold,x,.05,z,dx?.48:2.68,.09,dx?2.68:.48)
        }
      }
      if(more)sideWork(api,R,more,occupied,solid,doors)
    },R.name)
    if(mesh?.userData)mesh.userData.northWall=north
    return mesh
  }
  function gear(role,grip){
    const king=role==='K',boss='JCWG'.includes(role),color=({s:0x3299aa,g:0x4b72ae,b:leaf,w:0x9733c7,a:ink,h:0xbf633b,e:0xab1537})[role]||red
    return art(({box,rod,cone,bud,pole})=>{
      if(grip){
        if(role==='b'){
          for(let s of [-1,1]){rod(wood,[0,0,0],[0,.54,s*.61],.068);rod(cream,[0,.54,s*.61],[0,.14,0],.014)}
        }else{
          const l=role==='s'?1.84:role==='a'?.48:1.14
          rod(oak,[0,-.19,0],[0,l,0],.073)
          if('hJKC'.includes(role)){box(iron,0,l,0,.9,.51,.48);box(gold,0,l,0,.22,.54,.52)}
          else if('wW'.includes(role))bud(0x87faff,0,l,0,.25,.32,.25)
          else cone(role==='m'?wood:cream,0,l,0,.19,.74,.16)
        }
        return
      }
      pole(color,0,1.54,0,.434,.19,.434)
      if('geG'.includes(role)){
        box(iron,.37,.83,.44,.65,.92,.19)
        box(gold,.37,.85,.55,.36,.36,.047,0,0,.785)
      }
      if(king){
        for(let j=0;j<6;j++){
          box(j%2?red:0x7d1c48,0,.17+j*.16,-.52+j*.037,1.52-j*.12,.25,.19)
          box(gold,0,.44+j*.087,.425,.56-j*.054,.038,.03)
        }
        for(const s of [-1,1]){
          cone(gold,s*.44,1.38,0,.14,.55,.16)
          bud(0x89e2fa,s*.44,1.06,.22,.11,.14,.09)
          for(let j=0;j<3;j++)bud(cream,s*(.056+j*.079),.87+j*.036,.41,.13,.21-j*.034,.074)
        }
      }
      if(king||boss||role==='e'){
        box(color,0,.94,-.44,1,.96,.16,.16)
        for(let s of [-1,1])bud(gold,s*.43,1.07,0,.24,.21,.28)
        pole(gold,0,1.7,0,.45,.17,.45)
        for(let j=0;j<(king?9:4);j++)cone(gold,.38*sin(j*(king?.698:1.571)),1.91,.38*cos(j*(king?.698:1.571)),.115,king?.52:.29,.12)
        bud(0x4bdcea,0,1.79,.45,.104,.123,.07)
      }
      if('wW'.includes(role))cone(color,0,1.94,0,.52,.86,.52)
      if(role==='a')box(ink,0,.96,.4,.7,.27,.11)
      if(role==='b')for(let i=0;i<3;i++)rod(wood,[-.3,.6,-.4],[.16+i*.1,1.87,-.4],.042)
    },role)
  }
  return {room,outside,gear}
}
