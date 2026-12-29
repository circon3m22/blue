// The same island is seen through the closing aperture and the menu numeral.
// All distances below are in virtual pixels. No extra WebGL context at boot.
function blueReel(canvas){
  const {PI,sin,cos,min,max,abs,round,floor,sqrt}=Math
  const screen=canvas.getContext('2d',{alpha:false})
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
  let night,wordmark,letterMask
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
      // Lantern room, gallery, tapered tower and keeper's cottage.
      for(let i=0;i<33;i++)box('#081638',67-i*.076,108+i,7+i*.15)
      box('#8acffa',73,109,1,18)
      box('#071638',64,106,13,3);box('#071638',66,99,9,7)
      box('#071638',68,97,5,2);box('#071638',70,93,1,5)
      box('#fffcca',67,101,7,4);box('#ffae60',70,117,1,3)
      box('#071638',50,127,17,11);box('#ffcf89',61,130,2,2)
    })
    // One hand-lettered silhouette. The wave under the baseline runs
    // through the L and finishes on a sharp crest under the E.
    wordmark=buffer(236,102,()=>{
      const letters=new Path2D([
        'M0 0 H29 Q46 0 46 12 Q46 21 37 24 Q47 26 47 36 Q47 51 27 51 H0Z',
        'M15 11 V20 H25 Q31 20 31 15.5 Q31 11 25 11Z',
        'M15 30 V40 H26 Q32 40 32 35 Q32 30 26 30Z',
        'M51 0 H67 V38 H92 L87 51 H51Z',
        'M92 0 H108 V32 Q108 40 116 40 Q124 40 124 32 V0 H140 V32 Q140 53 116 53 Q92 53 92 32Z',
        'M145 0 H190 L185 12 H161 V20 H184 L180 31 H161 V39 H190 L185 51 H145Z',
        'M-1 67 Q50 50 121 56 Q170 60 196 51 Q175 67 114 63 Q48 59 -1 74Z'
      ].join(' '))
      letterMask=letters
      ctx.save()
      ctx.translate(30,18);ctx.transform(1,-.068,-.208,1,0,0)
      ctx.lineJoin='round'
      const edge=(dy,width,color)=>{
        ctx.save();ctx.translate(0,dy)
        ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(letters)
        ctx.fillStyle=color;ctx.fill(letters,'evenodd');ctx.restore()
      }
      edge(4,8,'#051639')
      edge(3,5,'#1064b9')
      edge(0,5,'#092952')
      const enamel=ramp(54,['#fffef1','#fffdf1','#d0f8ff','#65dafa'])
      ctx.fillStyle=enamel;ctx.fill(letters,'evenodd')
      ctx.clip(letters,'evenodd')
      ctx.fillStyle='#ffcf64'
      ctx.fillRect(-6,54,213,22)
      ctx.fillStyle='#fff7be'
      ctx.fill(new Path2D('M-3 68 Q49 49 121 56 Q172 60 201 48 Q175 63 120 58 Q42 55 -3 70'))
      ctx.fillStyle='#ffffff'
      ctx.fill(new Path2D('M-3 0 H193 V3 H-3Z M-2 21 Q81 36 196 13 V-3 H-2Z'))
      ctx.restore()
      const glyph={P:[30,17,17,30,16,16,16],R:[30,17,17,30,20,18,17],E:[31,16,16,30,16,16,31],
        S:[15,16,16,14,1,1,30],N:[17,25,25,21,19,19,17],T:[31,4,4,4,4,4,4]}
      for(const x of [37,184])box('#94dff6',x,96,15)
      Array.from('PRESENTS').forEach((letter,n)=>glyph[letter].forEach((bits,y)=>{
        for(let i=0;i<5;i++)if(bits&(16>>i)){
          box('#16446a',60+n*16+i,94+y)
          box('#f3fcff',60+n*16+i,93+y)
        }
      }))
    })
  }
  function opening(t){
    if(!night)blueHarbour()
    const still=reduce.matches
    const clock=still?1.8:t
    const light=smooth((t-.18)/.95)
    const sweep=still?1:smooth((t-.2)/1.44)
    const y=round(39+8*(1-(still?1:light)))
    draw(night,0,0)
    const beam=ctx.createLinearGradient(71,103,360,104)
    beam.addColorStop(0,'#fffadfa6');beam.addColorStop(1,'#f3ffff00')
    ctx.save();ctx.translate(71,103);ctx.rotate(-.43+sweep*.56)
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(360,-42);ctx.lineTo(360,42);ctx.closePath()
    ctx.translate(-71,-103);ctx.fillStyle=beam;ctx.fill();ctx.restore()
    star(70,103,round(4+2*sin(clock*3)),cream)
    ctx.globalAlpha=light
    draw(wordmark,106,y)
    // A narrow reflection crosses the bevels as the beacon turns.
    if(!still&&clock>.48&&clock<1.78){
      const x=-35+284*(clock-.48)/1.3
      ctx.save()
      ctx.translate(136,y+18);ctx.transform(1,-.068,-.208,1,0,0)
      ctx.clip(letterMask,'evenodd')
      const gleam=ctx.createLinearGradient(x-28,0,x+6,10)
      gleam.addColorStop(0,'#fffada00')
      gleam.addColorStop(.71,'#ffffffaa')
      gleam.addColorStop(.75,'#ffffffef')
      gleam.addColorStop(1,'#fffada00')
      box(gleam,-2,0,201,76)
      ctx.restore()
    }
    const glint=sin(PI*smooth((clock-1.03)/1.21))
    if(glint>.1){
      star(324,y+5,round(8*glint),cream)
      star(315,y-2,round(2*glint),'#92ebff')
    }
    ctx.globalAlpha=1
    // Reflect the sky and type in receding ripples, in the same canvas.
    box(ramp(252,['#67ceff','#247ebb','#143577','#071436','#040820']),0,158,448,94)
    for(let i=0;i<94;i++){
      const depth=i/94
      const delta=sin(i*1.7-clock*4)+.55*sin(i*.36-clock*2)+rand(i)*.56
      ctx.globalAlpha=.63*(1-depth)**1.5
      const shift=round((1+depth*12)*delta)
      ctx.drawImage(canvas,0,156-round(i*1.45+delta*3),448,1,shift,158+i,448,1)
      ctx.globalAlpha=(.28+.17*sin(clock*3+i*8))*(1-depth)
      box('#a2edff',rand(i)*448+shift,158+i,8+14*depth)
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
  function chart(w,h,x,y){
    return buffer(w,h,()=>{
      box(ramp(h,['#14112e','#191439','#100e27']),0,0,w,h)
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const d=Math.hypot((i-x)*.84,j-y)
        const u=d+7*cos(j*.054+i*.018)+6*sin(i*.04+j*.04)+3*cos(.078*i-.055*j)
        if(u%10<.94&&d>84)box('#44356839',i,j)
      }
      const g=ctx.createRadialGradient(x,y,5,x,y,h*.66)
      g.addColorStop(0,'#ff577736');g.addColorStop(.7,'#6e35bd25');g.addColorStop(1,'#6e35bd00')
      box(g,0,0,w,h)
      for(let i=0;i<w*h/1150;i++)box(i%4?'#988be283':'#ffe1b9bd',rand(i)*w,rand(i+5)*h)
    })
  }
  function menu(t,now){
    const w=canvas.width,h=canvas.height
    const x=portrait?w*.5:w*.73,y=portrait?h*.264:h*.49
    const size=portrait?min(w*.83,h*.435):min(w*.402,h*.79)
    atlas??=chart(w,h,x,y)
    draw(atlas,0,0)
    for(let i=0;i<22;i++){
      const u=rand(i)*w,v=rand(i+135)*h
      if(!portrait&&u<w*.51&&u>w*.055&&v<h*.88&&v>h*.17)continue
      star(u,v,round(1+sin(t*1.5+i)),i%2?'#ffcd72':'#a79ae9')
    }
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
    portrait=aspect<1
    canvas.width=reel?448:portrait?260:min(960,round(302*aspect))
    canvas.height=reel?252:portrait?min(660,round(260/aspect)):round(canvas.width/aspect)
    screen.imageSmoothingEnabled=false
    atlas=null
  }
  return {resize,opening,menu,select,pointer,horizon}
}
