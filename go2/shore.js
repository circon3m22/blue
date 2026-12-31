// The same island is seen through the closing aperture and the menu numeral.
// All distances below are in virtual pixels. No extra WebGL context at boot.
function blueReel(canvas,transparent=false){
  const {PI,sin,cos,min,max,abs,round,floor,sqrt}=Math
  const screen=canvas.getContext('2d',{alpha:transparent})
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const ink='#100e26',cream='#fff0cc',gold='#ffd146'
  const clamp=x=>max(0,min(1,x))
  const smooth=x=>clamp(x)**2*(3-2*clamp(x))
  const tween=(a,b,t)=>a+(b-a)*t
  const rand=i=>{const f=sin(i*734.27+7.13)*43758.54;return f-floor(f)}
  let ctx=screen
  function buffer(w,h,paint){
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    const old=ctx
    ctx=c.getContext('2d')
    ctx.imageSmoothingEnabled=false
    paint?.(ctx)
    ctx=old
    return c
  }
  function box(color,x,y,w=1,h=1){
    ctx.fillStyle=color;ctx.fillRect(round(x),round(y),round(w),round(h))
  }
  function line(color,x,y,X,Y,r=1){
    const n=max(1,abs(round(X-x)),abs(round(Y-y)))
    for(let i=0;i<=n;i++)box(color,tween(x,X,i/n),tween(y,Y,i/n),r,r)
  }
  function oval(color,x,y,w,h=w){
    h=max(1,round(h))
    for(let j=-h;j<=h;j++){
      const r=round(w*sqrt(1-j*j/(h*h)))
      box(color,x-r,y+j,2*r+1)
    }
  }
  function star(x,y,r,color=cream){
    box(color,x-r,y,2*r+1);box(color,x,y-r,1,2*r+1)
    if(r>2)box(color,x-1,y-1,3,3)
  }
  function ramp(h,colors){
    const g=ctx.createLinearGradient(0,0,0,h)
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
    return g
  }
  function draw(img,x,y,w=img.width,h=img.height){
    ctx.drawImage(img,round(x),round(y),round(w),round(h))
  }
  function glyphs(palette,rows,x,y){
    rows.split('/').forEach((row,j)=>[...row].forEach((c,i)=>{
      if(palette[c])box(palette[c],i+x,j+y)
    }))
  }
  // Painted coast and lettering are baked once. The glints, beacon
  // and reflected scan lines all run on the audio clock.
  let night,badge
  function blueHarbour(){
    night=buffer(448,158,()=>{
      box(ramp(158,['#040822','#101c50','#184480','#278cc1','#76e4ec']),0,0,448,158)
      const glow=ctx.createRadialGradient(224,175,12,224,175,180)
      glow.addColorStop(0,'#acfaffaa');glow.addColorStop(.52,'#3186d548');glow.addColorStop(1,'#12276200')
      box(glow,0,0,448,158)
      for(let i=0;i<350;i++){
        const x=rand(i)*448,y=rand(i+190)*128
        if(abs(x-224)>103||y<59)box(i%7?'#81d6ff71':'#dbfaff',x,y)
      }
      for(let i=0;i<54;i++){
        const x=rand(i+50)*448,y=110+rand(i)*44
        if(abs(x-224)>78)box('#acf2ff35',x,y,5+rand(i+9)*44)
      }
      for(let side of [-1,1])for(let i=0;i<3;i++){
        const width=[186,131,87][i]
        for(let x=0;x<width;x++){
          const u=x+side*7+i*32
          const height=(1-x/width)*(28+i*10+12*sin(u*.064)+7*cos(u*.16)+3*sin(u*.43)+rand(u)*3)
          box(['#3283b6','#16487a','#071638'][i],side<0?x:447-x,158-height,1,height+1)
        }
      }
      for(let i=0;i<33;i++){
        const x=rand(i)*101,y=149+rand(i+16)*6
        box(i%3?'#ffc980':'#82edff',i%2?x:447-x,y,i%4?1:2)
      }
      // Moonlit headland. Draw each ledge and pine once on the native grid.
      const halo=ctx.createRadialGradient(361,54,9,361,54,58)
      halo.addColorStop(0,'#acfaff66');halo.addColorStop(1,'#73cdff00')
      box(halo,301,0,120,115)
      oval('#d7ffff',361,54,12)
      oval('#28588e',357,50,11)
      for(let j=0;j<20;j++){
        const x=320+rand(j)*105,y=69+rand(j+40)*13
        box('#86c9ee38',x,y,9+rand(j+7)*28)
      }
      for(let j=0;j<52;j++){
        const x=rand(j)*94,w=2+rand(j+77)*5,y=139+sin(x*.07)*3
        box('#081737',x,y,w,158-y)
        box('#295589',x,y,w)
      }
      for(let j=0;j<18;j++){
        const x=36*rand(j+12),y=131+rand(j+40)*13,h=10+rand(j)*21
        for(let r=0;r<h;r++)box('#071532',x-r*.17,y-h+r,1+r*.34)
      }
      // Copper roof, lit masonry, stripe, gallery and the keeper's windows.
      for(let y=93;y<=139;y++){
        const w=5+floor((y-93)/10),x=70-w
        box('#081535',x-1,y,2*w+3)
        const red=y>=108&&y<117
        box(red?'#983d49':'#455d89',x,y,2*w+1)
        box(red?'#ec7655':'#94bdd6',x+floor(w*.77),y,w)
        box(red?'#ffad7b':'#def9ef',70+w-2,y,2)
      }
      for(let y of [100,121,131]){
        box('#0e2647',69,y,3,5);box('#ffbc6e',70,y+1,1,3)
      }
      box('#091936',60,91,21,3);box('#72adbf',60,90,21)
      box('#0a2045',64,79,13,11);box('#ffd68b',65,81,11,8)
      for(let x=61;x<=79;x+=3)box('#102449',x,87,1,4)
      box('#102449',60,86,21);box('#112047',70,65,1,10)
      for(let j=0;j<7;j++){
        box('#102449',70-j,72+j,2*j+1)
        box('#e18767',70,72+j,j)
      }
      box('#8bcee9',62,79,17);box('#ff9c6a',70,66,2,2)
      box('#0b1c3c',39,128,23,11);box('#315279',51,128,10,10)
      box('#0a1935',45,116,3,9)
      for(let j=0;j<8;j++){
        box('#172449',46-j,120+j,14+2*j)
        box('#be6450',47-j,120+j,11+j)
      }
      for(let x of [42,47,54,57])box('#ffc67a',x,131,2,3)
      for(let j=0;j<14;j++){
        const x=rand(j+3)*87,y=142+rand(j)*13
        box('#132d55',x,y,3+rand(j+21)*8,2)
      }
    })
    // Sample the supplied badge on the same pixel grid as the coastline.
    // Test pixel centres once, retaining the cut-out behind the hind leg.
    badge=buffer(76,76,()=>{
      const frog=new Path2D('M700 373 C742 318 832 325 843 397 Q1002 451 958 507 Q919 564 833 586 Q775 600 752 655 V746 L789 813 H910 L879 842 L910 872 H775 Q751 872 743 854 L692 762 V718 Q656 772 602 810 C647 686 537 586 426 614 C404 620 416 650 435 644 C555 615 635 767 535 852 H653 L603 892 L653 932 H500 Q430 932 369 913 Q338 901 365 865 L304 837 Q258 817 268 756 C299 540 513 400 700 373Z')
      for(let y=0;y<76;y++)for(let x=0;x<76;x++){
        const u=x-37.5,v=y-37.5
        const white=ctx.isPointInPath(frog,618+u*11,635+v*11)
        if(white)box('#fff',x,y)
      }
    })
  }
  const studioType={
    B:[30,17,17,30,17,17,30],L:[16,16,16,16,16,16,31],U:[17,17,17,17,17,17,14],
    E:[31,16,16,30,16,16,31],G:[14,17,16,23,17,17,14],A:[14,17,17,31,17,17,17],
    M:[17,27,21,21,17,17,17],S:[15,16,16,14,1,1,30],P:[30,17,17,30,16,16,16],
    R:[30,17,17,30,20,18,17],N:[17,25,25,21,19,19,17],T:[31,4,4,4,4,4,4]
  }
  function credit(word,y,scale,pitch,t){
    const left=224-((word.length-1)*pitch+5*scale)/2
    Array.from(word).forEach((ch,n)=>{
      const a=smooth((t-.028*n)/.38)
      if(!a||!studioType[ch])return
      ctx.globalAlpha=a
      studioType[ch].forEach((bits,j)=>{
        for(let i=0;i<5;i++)if(bits&(16>>i)){
          const x=left+n*pitch+i*scale,v=y+j*scale+4*(1-a)
          box('#0c2e55',x,v+scale,scale,scale)
          box('#fff',x,v,scale,scale)
        }
      })
    })
    ctx.globalAlpha=1
  }
  function opening(t){
    if(!night)blueHarbour()
    const still=reduce.matches
    const clock=still?2:t
    const sweep=smooth((clock-.12)/1.52)
    draw(night,0,0)
    // Light spreads from the lantern along the bay before the mark settles.
    const radius=70+440*smooth(clock/1.26)
    const dusk=ctx.createRadialGradient(70,84,0,70,84,radius)
    dusk.addColorStop(0,'#02071700');dusk.addColorStop(1,'#020717')
    box(dusk,0,0,448,158)
    for(let i=0;i<18;i++){
      ctx.globalAlpha=.5+.46*sin(i*1.7+clock*4)
      star(i%2?282+rand(i)*152:12+rand(i)*147,10+rand(i+16)*50,1,'#a5eaff')
    }
    ctx.globalAlpha=1
    // Feather the two edges of the rotating cone, with a bright axial ray.
    ctx.save();ctx.translate(70,84);ctx.rotate(-.64+.91*sweep)
    const beam=ctx.createLinearGradient(0,0,351,0)
    beam.addColorStop(0,'#ffecaf49');beam.addColorStop(.52,'#bdfaff1d');beam.addColorStop(1,'#92dfff00')
    ctx.fillStyle=beam
    for(const width of [56,48,41,34,26,17,5]){
      ctx.beginPath();ctx.moveTo(0,-2);ctx.lineTo(351,-width);ctx.lineTo(351,width);ctx.lineTo(0,2);ctx.fill()
    }
    ctx.restore()
    const pulse=.5+.5*cos((clock-.83)*3.1)
    const lamp=ctx.createRadialGradient(70,84,1,70,84,18+16*pulse)
    lamp.addColorStop(0,'#fffada');lamp.addColorStop(.2,'#ffcc6d8a');lamp.addColorStop(1,'#ff9b4200')
    box(lamp,34,48,72,72);star(70,84,round(3+5*pulse),cream)
    // Small timber landing on the far shore, picked up by the reflection pass.
    box('#0b1936',367,151,53,3)
    line('#28456b',367,150,416,150)
    for(let i=0;i<6;i++)box('#071633',368+i*9,148,2,10)
    for(const x of [371,398]){
      box('#091934',x,139,1,13)
      box('#0b1936',x-2,138,5,1)
      box('#ffd287',x-1,139,3,3)
      const glow=ctx.createRadialGradient(x,140,0,x,140,8)
      glow.addColorStop(0,'#ffb251a8');glow.addColorStop(1,'#ff9b4200')
      box(glow,x-8,132,16,16)
    }
    // Low fishing boat in silhouette, mirrored by the water pass below.
    const bx=round(300+clock*5),by=round(154+sin(clock*4))
    for(let i=0;i<12;i++){
      const age=(clock*.64+rand(i+8))%1
      ctx.globalAlpha=(1-age)*.7
      box('#a2edff',bx+4-age*32,156+sin(i+clock*3),2+rand(i)*5)
    }
    ctx.globalAlpha=1
    box('#112248',bx,by,24,2);box('#112248',bx+3,by+2,18)
    box('#173058',bx+7,by-5,10,5);box('#091d40',bx+12,by-15,1,12)
    line('#264675',bx+12,by-13,bx+21,by)
    box('#ffd887',bx+8,by-4,3,2);box('#ffa96a',bx+12,by-15)
    for(let j=0;j<4;j++){
      const x=322+j*13-clock*14,y=93+5*sin(j*3.9+clock*.7),lift=sin(clock*7+j)*2
      for(let d of [-1,1])line('#0f2e56',x,y,x+4*d,y-1-lift)
    }
    const reveal=smooth((clock-.24)/.62)
    ctx.globalAlpha=reveal
    draw(badge,186,29+10*(1-reveal))
    credit('BLUE GAMES',110,2,14,clock-.63)
    credit('PRESENTS',135,1,10,clock-1.08)
    for(const d of [-1,1]){
      const w=round(18*smooth((clock-1.32)/.5))
      if(w)line('#9deaff',224+d*45,138,224+d*(45+w),138)
      if(w===18)star(224+d*65,138,1,cream)
    }
    // Reflect the sky and type in receding ripples, in the same canvas.
    box(ramp(252,['#67ceff','#247ebb','#143577','#071436','#040820']),0,158,448,94)
    ctx.globalAlpha=1-smooth(clock/1.25)
    box('#020717',0,158,448,94)
    for(let i=0;i<94;i++){
      const depth=i/94
      const delta=sin(i*1.7-clock*4)+.55*sin(i*.36-clock*2)+rand(i)*.56
      ctx.globalAlpha=.63*smooth(clock/.85)*(1-depth)**1.5
      const shift=round((1+depth*12)*delta)
      ctx.drawImage(canvas,0,156-round(i*1.45+delta*3),448,1,shift,158+i,448,1)
      ctx.globalAlpha=smooth(clock/.85)*(.28+.17*sin(clock*3+i*8))*(1-depth)
      box('#a2edff',rand(i)*448+shift,158+i,8+14*depth)
      if(i%4===0)box('#ffca77',371+shift,158+i,2+rand(i)*3)
      if(i%3)box('#ffd793',70+shift*1.4,158+i,rand(i)*6)
    }
    ctx.globalAlpha=1-smooth(t/.46)+smooth((t-2.42)/.58)
    box('#020412',0,0,448,252)
    ctx.globalAlpha=1
  }
  // Dusk, lagoon, snow and moonlight. Clouds cross the border of the cutout.
  const skies=[
    ['#42227d','#b347a1','#ff7567','#ffcf69','#ffbd5b','#fc8a80','#883d7e','#613373','#332856','#6e417f','#f97b70','#fff6ae'],
    ['#1a3577','#1266a4','#18bec9','#a4f6df','#c8ffe8','#70dcda','#4486ac','#166585','#103b5b','#125083','#45e8d0','#faffe2'],
    ['#31357a','#677ace','#b096ee','#fee0dc','#ffdfef','#c6bdff','#9f90dd','#655dbe','#384878','#54549d','#adccec','#fffbe1'],
    ['#110f35','#302071','#6d3691','#fc7f9e','#cb8ed3','#85509b','#633b86','#3a2a65','#171d47','#2a2865','#aa51a8','#fff3ce']
  ]
  function cloud(x,y,r,light,dark,seed){
    for(let j=0;j<8;j++){
      const a=rand(seed+j)*.58+.28
      oval(light,x+(j-3.5)*r*.58,y-r*a*.36,r*a*1.65,r*a)
      oval(dark,x+(j-3.5)*r*.58,y+1-r*a*.2,r*a*1.67,r*a*.77)
    }
    for(let i=0;i<6;i++)box(i%2?light:dark,x-r*3+rand(seed+i)*r*3,y+r*(.26+rand(seed+i*6)),r*(1+rand(i)*1.6))
  }
  function pine(x,y,h,col,light){
    box(col,x-1,y-h,2,h)
    for(let i=1;i<13;i++){
      const w=h*.022*i*(.8+.28*rand(i+x)),Y=y-h+i*h*.069
      for(const d of [-1,1]){
        line(col,x,Y-w*.6,x+d*w,Y+w*.2,2)
        line(col,x,Y,x+d*w*.66,Y+w*.32,2)
        if(light)line(light,x,Y-w*.72,x+d*w*.76,Y-w*.13)
      }
    }
  }
  function beacon(x,y,s){
    ctx.save();ctx.translate(x,y);ctx.scale(s,s)
    for(let i=0;i<34;i++){
      const k=4+round(i*.091),red=i>=8&&i<16||i>=25
      box(red?'#a03256':'#bb9acd',-k,i,k*2+1)
      box(red?'#f84d42':'#fff1c1',-k,i,k+2)
      if(i%11<3&&i>=2)box(ink,-2,i,2)
    }
    box('#481c4a',-7,-3,15,4);box('#261c46',-5,-12,11,9)
    box('#ff974b',-4,-10,9,6);box('#fffeb1',-3,-10,5,6)
    for(let i=0;i<6;i++)box('#372148',-7+i,-12-i,15-2*i)
    box('#fff29b',-2,-17,3);box('#372148',0,-23,1,6)
    box('#ff4a4b',1,-23,6,3);box('#ffae60',7,-23,2)
    ctx.restore()
  }
  function ridge(y,j,col,snow){
    for(let i=0;i<448;i++){
      const u=i+j*73
      const h=13*sin(u*.042)+5*sin(u*.12)+2*cos(u*.31)+rand(i)*1.7
      box(col,i,y+h,1,86-h)
      if(snow&&h< -3)box('#dad9ff',i,y+h,1,(-h-3)*.65+rand(i+1)*3)
    }
  }
  function island(index){
    const c=skies[index]
    return buffer(448,252,()=>{
      box(ramp(135,c.slice(0,4)),0,0,448,137)
      for(let i=0;i<170;i++){
        const x=rand(i)*448,y=rand(i+181)*88
        box(i%5?'#ffffff66':cream,x,y)
      }
      for(let i=0;i<13;i++)cloud(rand(i+66)*478,23+rand(i+41)*86,3+rand(i+83)*6,c[4],c[5],i*99)
      const glow=ctx.createRadialGradient(220,91,9,220,91,73)
      glow.addColorStop(0,c[11]);glow.addColorStop(1,c[4]+'00')
      box(glow,139,8,163,165)
      oval(c[11],220,91,32)
      for(let i=0;i<7;i++)box(c[4],185,98+i*4,70,1+i*.25)
      for(let j=0;j<3;j++)ridge(115+12*j,j,c[6+j],index===2)
      box(rampSea(c),0,146,448,106)
      for(let i=0;i<560;i++){
        const x=rand(i+43)*448,y=rand(i*2)*103
        box(i%2?'#ffffff2e':'#10144043',x,146+y,1+rand(i)*14)
      }
      for(let i=0;i<90;i++)box(i%3?c[4]:cream,216+(rand(i)-.5)*(8+i*.56),146+i*.8,1+rand(i+14)*10)
      for(let x=263;x<448;x++){
        const h=min(57,(x-263)*1.23)+sin(x*.16)*4+rand(x)*3
        box(c[8],x,149-h,1,h+1)
        if(x%6<3)box(c[7],x,147-h,1,h*rand(x)*.66)
        box(c[6],x,146-h,1,4)
        if(x>312&&x%7===0)pine(x,150-h,10+rand(x)*25,c[8])
      }
      beacon(299,76,.99)
      for(let i=0;i<14;i++)box(c[8],246+rand(i)*64,150+rand(i+10)*4,2+rand(i+19)*10)
    })
  }
  function rampSea(c){
    const g=ctx.createLinearGradient(0,146,0,247)
    g.addColorStop(0,c[10]);g.addColorStop(.47,c[9]);g.addColorStop(1,'#111936')
    return g
  }
  const views=[]
  function sea(index,t){
    draw(views[index]??=island(index),0,0)
    for(let i=0;i<62;i++){
      const y=rand(123+i)*86
      box('#fff5b4ac',218+sin(t*1.2+i*9)*(6+y*.55),147+y,2+sin(t*3+i)*2)
    }
    for(let i=0;i<5;i++){
      const x=135+(92+16*i-t*5)%144,y=60+sin(i*2.7)*11+sin(t+i)*4
      const flap=sin(i+t*4)*2
      line(ink,x,y,x+3,y-1+flap);line(ink,x,y,x-3,y-1+flap)
    }
    for(let i=0;i<2;i++)cloud(122+124*i+sin(t*.19)*11,69+i*32,5-i,skies[index][4],skies[index][5],6+i)
  }
  // Pixel poses from the island's dog and winged Skebob meshes.
  // Bake the outline once, so the reel needs neither Three nor the world.
  function sprite(w,h,rows){
    return buffer(w+2,h+2,()=>{
      const pixels=rows.join('/')
      for(const [x,y] of [[0,1],[1,0],[1,2],[2,1]])glyphs(castColors,pixels,x,y)
      ctx.globalCompositeOperation='source-in'
      box('#190f2c',0,0,w+2,h+2)
      ctx.globalCompositeOperation='source-over'
      glyphs(castColors,pixels,1,1)
    })
  }
  const castColors=Object.fromEntries([..."abcdefghijklmnopqrstuv"].map((k,i)=>[k,"#"+["180f21","261729","3c2332","513045","734046","984734","b45b34","dd7138","f68c41","ffa558","ffc070","ffdb9d","ffe8bf","fff9df","ffffff","33253d","514260","846362","ff5127","ff7126","ff9e35","ffda55"][i]]))
  const back=sprite(37,44, [
    '                         d',
    '       hhe             chif',
    '      eiiie            giig',
    '      fiiih           fiihh',
    '      fhhhig         ehhhhhd',
    '      fhhhhif        ghhhghf',
    '      ghhhhhhdccdccceihhhghf',
    '      fhhhhijkklllkkihhhgggf',
    '      fggijjjjjjjjjjjjhggfff',
    '      efjjjjjjjjjjjjjjjiggfc',
    '      cijjjjjjjjjjjiiijjjjje',
    '      ejjjjjjjjiiiiiiiiiijjf',
    '      fjjjjjiiiiiiiiiiiiiijh',
    '      gjjjjjiiiiiiiiiiiiiijic',
    '      hjjjjiiiiiiiiiiiiiiiiie',
    '     ciiiiiiiiiiiihhhhhhhhhhf',
    '     cihhhhhhhhhhhhhhgggghhhf',
    '     dhhhhhhhhhhhhhhgggggghhfc',
    '     chhhhhhhhhgggggggggggghfe',
    '     cggggggggggggggggffffgghe',
    '      eggggggggggggffffffffffd',
    '      cfffffffffffffffffffecc',
    '       ceffffffffffffeededcc',
    '         cdeffffffffrmnnkc',
    '         ghfhjjjjjjrnnnnnlc',
    '        eiiijjjiiigmnnnnnnr',
    '        ghhiiiiiiifnnnnnnnmc',
    '        ghgihhhhhhrnnnnmmmmr',
    '       chggihhhhhgrlllllllljc',
    '       fgghhhhhhhejjiiihhhhid',
    '       ggfhhhhhhggihhhggggghc',
    '      rnlhhhhhhgeihhgggggggfc',
    '      rmmmjggggehhggfffffffc',
    '      ekllrfggegggffffffffee',
    '        eedcfffgfffffffeerr',
    '           ghfffeeeeddc c',
    '           fhhgf dhggg',
    '           chggf  ghgf',
    '           dggff  gggf',
    '           eggfe  ggff',
    '           rkjjkrehhghe',
    '          emnmmmlknmmmmr',
    '          ejjkjjrklllllr',
    '                 ceeeed'
  ])
  const edge=buffer(224,224,()=>{
    // Hand-cut stepped edge, with grass and warm grass seeds.
    for(let x=0;x<165;x++){
      const y=round(165+max(0,x-82)*.74+sin(x*.15)*1.5+rand(x)*2)
      box('#211433',x,y,1,224-y)
      box('#44204a',x,y,1,2+rand(x+2)*7)
      if(x%2)line('#271134',x,y+2,x+2,y-rand(x+5)*9)
      if(x%5===0)box('#ffb858',x+2,y-rand(x+5)*9)
      if(x%17===0)box('#f16848',x+4,y-8,2,2)
    }
    for(let i=0;i<4;i++)pine(18+i*9,173,42-rand(i)*17,'#271538','#88305d')
  })
  const numeral=buffer(224,224,()=>{
    box(cream,33,6,152,55);box(cream,20,18,177,44)
    box(cream,8,31,56,48);box(cream,153,31,56,97)
    box(cream,31,92,167,47);box(cream,19,104,75,51)
    box(cream,8,117,85,102);box(cream,8,165,201,54)
  })
  const foil=buffer(248,250,()=>{
    for(const [color,d] of [['#281754',13],['#812776',9],['#ff6a66',5],['#ffd575',2]]){
      const shape=buffer(248,250,()=>{
        for(const [x,y] of [[-2,0],[0,-2],[2,0],[0,2],[0,0]])draw(numeral,12+x,6+y+d)
        ctx.globalCompositeOperation='source-in';box(color,0,0,248,250)
      })
      draw(shape,0,0)
    }
  })
  const windowView=buffer(224,224)
  function portal(index,t,x,y,size,px,py){
    const out=ctx
    ctx=windowView.getContext('2d')
    box("#111936",0,0,224,224)
    ctx.save();ctx.translate(-112+round(px*3),-46+round(py*2));sea(index,t);ctx.restore()
    const c=skies[index]
    for(let i=0;i<26;i++){
      const u=rand(i)*224
      box(c[10],u,173+rand(i+11)*40+sin(t+i)*1.5,rand(i+8)*14+1)
    }
    draw(edge,0,0)
    ctx.globalCompositeOperation='destination-in';draw(numeral,0,0);ctx.globalCompositeOperation='source-over'
    ctx=out
    ctx.save();ctx.translate(round(x),round(y));ctx.scale(size/224,size/224)
    ctx.translate(-112,-112)
    draw(foil,-12,-6)
    draw(windowView,0,0)
    draw(back,41,113+sin(t*2.7)*.6,47,56)
    cloud(183+sin(t*.32)*6,77,8,c[4],c[5],99)
    cloud(30+cos(t*.26)*5,57,6,c[4],c[5],11)
    for(let i=0;i<21;i++){
      const u=rand(i*3)*95,v=sin(t+i)*15
      box('#ffcb5c',u,137+v,1,2)
    }
    star(203,167,round(3+2*sin(t*2)),cream)
    star(24,16,round(2+sin(t*2.5)),gold)
    ctx.restore()
  }
  // A single illustrated shoreline for the touch prompt and rotate screen.
  // Only the middle 224 pixels are visible on the narrow screen.
  function horizon(time,narrow=false){
    const t=reduce.matches?0:time
    ctx.save()
    if(narrow)ctx.translate(-112,0)
    sea(0,t)
    const x=narrow?112:0
    draw(edge,x,32)
    box('#211433',x,251,165,1)
    draw(back,x+51,143+sin(t*2.7)*.8,47,56)
    for(let i=0;i<18;i++){
      const a=x+rand(i+65)*108,b=162+rand(i)*42+sin(t+i)*6
      box(i%2?gold:cream,a,b,1,1+sin(i+2*t))
    }
    ctx.restore()
  }
  let px=0,py=0,scene=0,oldScene=0,changed=0
  function select(index){
    if(index!==scene){
      oldScene=scene;scene=index;changed=performance.now()
    }
  }
  function pointer(x,y){px=x;py=y}
  let atlas,portrait
  function chart(w,h,x,y,flat=false){
    return buffer(w,h,()=>{
      if(!flat)box(ramp(h,['#14112e','#191439','#100e27']),0,0,w,h)
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const d=Math.hypot((i-x)*.84,j-y)
        const u=d+7*cos(j*.054+i*.018)+6*sin(i*.04+j*.04)+3*cos(.078*i-.055*j)
        if(u%10<.94&&d>84)box(flat?'#82b9ff15':'#44356839',i,j)
      }
      if(flat){
        for(let i=0;i<70;i++)box('#b0e6ff65',rand(i)*w,rand(i+5)*h)
        for(const [a,b] of [[.06,.31],[.9,.85],[.47,.66],[.82,.22]])star(w*a,h*b,2,'#b3ddff96')
        return
      }
      const g=ctx.createRadialGradient(x,y,5,x,y,h*.66)
      g.addColorStop(0,'#ff577736');g.addColorStop(.7,'#6e35bd25');g.addColorStop(1,'#6e35bd00')
      box(g,0,0,w,h)
      for(let i=0;i<w*h/1150;i++)box(i%4?'#988be283':'#ffe1b9bd',rand(i)*w,rand(i+5)*h)
    })
  }
  let desktopSpan=0
  function menu(t,now){
    const w=canvas.width,h=canvas.height
    const span=desktopSpan*w
    const x=portrait?w*.5:span?w*.5+span*.23:w*.73,y=portrait?h*.264:h*.49
    const size=portrait?min(w*.83,h*.435):span?span*.402:min(w*.402,h*.79)
    atlas??=chart(w,h,x,y)
    draw(atlas,0,0)
    for(let i=0;i<22;i++){
      const u=rand(i)*w,v=rand(i+135)*h
      if(!portrait&&u<w*.51&&u>w*.055&&v<h*.88&&v>h*.17)continue
      star(u,v,round(1+sin(t*1.5+i)),i%2?'#ffcd72':'#a79ae9')
    }
    if(document.getElementById('goSettings'))return
    const blend=reduce.matches?1:smooth((now-changed)/410)
    const render=index=>portal(index,t,x+px*2,y+sin(t*1.3)*1.6+py*2,size,px,py)
    if(blend<1){
      render(oldScene)
      ctx.save();ctx.beginPath()
      ctx.arc(x,y,size*blend,0,PI*2);ctx.clip();render(scene);ctx.restore()
    }else render(scene)
  }
  function resize(reel){
    const aspect=innerWidth/innerHeight
    // Measure the actual CSS column once per resize, including the desktop cap.
    const column=canvas.parentElement?.querySelector('.titleLockup')
    desktopSpan=!reel&&column&&getComputedStyle(column).getPropertyValue('--menu-unit')
      ?column.getBoundingClientRect().width/(.395*innerWidth):0
    portrait=aspect<1
    canvas.width=reel?448:portrait?260:min(960,round(302*aspect))
    canvas.height=reel?252:portrait?min(660,round(260/aspect)):round(canvas.width/aspect)
    screen.imageSmoothingEnabled=false
    atlas=null
  }
  function emblem(t){
    ctx.clearRect(0,0,256,256)
    portal(0,t,128,121+sin(t*1.3)*1.6,224,0,0)
  }
  return {resize,opening,menu,select,pointer,horizon,emblem,contours:()=>chart(600,340,432,185,true)}
}
