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
  // Native launcher/frog-orb.html silhouette, quantized and lit like a foil stamp.
  const outline="M25.1033 15.895C27.5365 15.2292 29.6402 13.4583 29.6402 12.286 29.6402 10.625 25.4115 9.29688 25.4115 9.29688L25.1458 9.23667C25.0573 7.08333 21.8698 6.02083 20.0175 8.33708L19.3092 8.5 19.3092 8.5C12.0806 9.76437 5.45771 15.2292 4.49792 22.479 4.35398 23.583 4.96379 24.6477 5.98896 25.0821L8.00062 25.9321 7.72437 26.2862C7.41561 26.6854 7.48885 27.2593 7.88804 27.5681 7.96188 27.6252 8.04405 27.6707 8.13167 27.7029L8.13167 27.7029C9.72807 28.1228 11.372 28.3347 13.0227 28.3333L18.3352 28.3333 16.5644 26.9167 18.3352 25.5 14.0994 25.5C15.9576 24.066 16.3015 21.3971 14.8675 19.5389 14.0667 18.5012 12.8318 17.891 11.521 17.8854 11.1501 17.8779 10.78 17.9256 10.4231 18.0271 10.1395 18.0955 9.85408 17.9211 9.78562 17.6375 9.71716 17.3539 9.89159 17.0685 10.1752 17 10.6274 16.8889 11.0908 16.8295 11.5565 16.8229 14.4905 16.8229 16.869 19.2014 16.869 22.1354 16.8631 22.7668 16.7432 23.392 16.5148 23.9806 17.7353 23.053 18.8169 21.9558 19.7271 20.7223L19.7271 21.9583C19.7272 22.1393 19.7735 22.3173 19.8617 22.4754L21.6325 25.6629C21.8231 26.0051 22.1865 26.2147 22.5781 26.2083L27.5365 26.2083 26.474 25.1458 27.5365 24.0833 23.205 24.0833 21.8698 21.6821 21.8698 18.4167C22.5232 17.1405 23.7065 16.2178 25.1033 15.895Z";
  const frog=buffer(64,54,c=>{
    c.setTransform(2.42,0,0,2.42,-9.6,-16.3)
    c.fill(new Path2D(outline))
    c.resetTransform()
    const mask=c.getImageData(0,0,64,54).data
    const solid=(x,y)=>x>=0&&x<64&&mask[4*(64*y+x)+3]>127
    const palette=['#591369','#ab27c6','#fb4a88','#ff8253','#ffba62','#ffdf8a','#fff8c4']
    c.clearRect(0,0,64,54)
    for(let y=0;y<54;y++)for(let x=0;x<64;x++){
      if(!solid(x,y))continue
      let nx=0,ny=0
      for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++)if(solid(x+i,y+j)){nx+=i;ny+=j}
      const light=.56+.0014*(ny-nx*.34)+.18*sin(.26*x+.31*y+sin(x*.3))+.11*cos(.32*y-.2*x)
      box(palette[round(clamp(light)*6)],x,y)
    }
  })
  const stamp=buffer(150,27,()=>{
    const letters={B:[30,17,17,30,17,17,30],L:[16,16,16,16,16,16,31],U:[17,17,17,17,17,17,14],E:[31,16,16,30,16,16,31],P:[30,17,17,30,16,16,16],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],N:[17,25,25,21,19,19,17],T:[31,4,4,4,4,4,4]}
    function print(word,left,y,scale,pitch){
      Array.from(word).forEach((ch,n)=>letters[ch].forEach((row,j)=>{
        for(let i=0;i<5;i++)if(row&(16>>i))box(cream,left+n*pitch+i*scale,y+j*scale,scale,scale)
      }))
    }
    print('BLUE',9,3,3,18);print('PRESENTS',87,10,1,7)
  })
  function ident(t,waiting){
    box(ink,0,0,448,252)
    const s=waiting?2:t
    const y=round(58-14*sin(PI*clamp(s/.68)))
    for(let i=0;i<65;i++)box('#4b3b73',rand(i)*448,rand(i+112)*252)
    for(let i=0;i<3;i++){
      const f=clamp((s-.58-i*.17)/1.54)
      if(!f||f===1)continue
      ctx.globalAlpha=.6*sin(f*PI)
      for(let j=0;j<90;j++)box('#ff9468',224+sin(j*.07)*f*105,116+cos(j*.07)*f*11,2)
    }
    ctx.globalAlpha=1
    draw(frog,192,y)
    star(246,66,round(3*abs(sin(t*4))),cream)
    const reveal=smooth((s-.32)/.72)
    if(reveal)ctx.drawImage(stamp,0,0,round(reveal*150),27,149,130,round(reveal*150),27)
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
  const face=sprite(58,68, [
    '',
    '                cffd',
    '                giiid',
    '               cgjijhc                     dffc',
    '               chnjijf                    ejiif',
    '               eknliiie                  dijiig',
    '               fmnnjhihc                chjnjhhc',
    '               gnnnmhhif               cgjnnjhhc',
    '              cknnnnkhiid              fimnnkhhc',
    '              clnnnmmhhig             eimnnnkghd',
    '              clmmmmljhhieccccccccc  chmnnnmlghd',
    '              ckllllljhhijkkkkkkjhrrdgkmmmmmkghe',
    '              chkkkkkjjkkkkkkkkllllkghlllllljghe',
    '              cgggijkkjjjjjjkkkkkkkkkjllllkkhghd',
    '              cffijjjjjjjjjjjjjjjjjjjjkjjjihfggc',
    '               cgjjjjjjjjjjjjjjjjjjjjjjjiggfffgc',
    '              cfjjjjjjjjjjjjjjjjjjjjjjjjjhffffd',
    '              chjjjjjjjjjjjjjjjjjiiiiiijjjiiihe',
    '              cjjijjjjjiiiiiiiiiiiiiiiiiiiijjjgc',
    '              cecriijiiiiiiiiiiiiiiiiiiiiiiijjhc',
    '              clnnnnljiiiiiiiiiiiiiihggiiiiijjic',
    '             cckmmmmmkiiiiiiiiiiilmmmlrehiiiijjc',
    '             cheerrjjiiiiiiiiiiijmnnnnmrgiiiijjd',
    '             eifrdceiiiiiiiiiiiiihrkkkhdhiiiijjf',
    '             fhrneccghiiiiiiiiiihedccdfhhhiiiiigc',
    '            cfherdcbfhhhhhhhhhhhfemrccehghhhhhhgc',
    '            cghceecbghhhhhhhhhhhfdlrbbegggghhhhgc',
    '            cgggccbeghhhhhhhhhhhfceecbfggggghhhgc',
    '            cckmmlmmkhhhhhhhhhhhgecccdfggggghhhgc',
    '            cemnnnnnleeeeefffgghklkrklkhggggghhfc',
    '           cemnnnnnnrdeeedceeekmnnnnnnnnjfgggghc',
    '           crmmnnnnmdccdeecccrnnnnnnnnllnhffgggc',
    '           ccllmmmmmlkdbbbaarmnnnnnnnnnlllfhgdec',
    '            cjkrklmnnmnkerrmnnnnnmmmmmlkklgggec',
    '            ceklrjlmkrkkelmllmmmllllllkjljfffc',
    '             cdrkkllreedceeeelllkkrkllllkdccc',
    '             crrcerrkrrrderrrkllkrkllllrdccc',
    '             clnnlldehjjkjjkkkkkkjrrrrdcc',
    '             dnmnnlggeceefrrrrrredfffgfehfd',
    '            crlllmrjiiemlkrrrrrrkmmjijijjjic',
    '            ejkkkhgihhennnnnnnnnnnniiiiiiiif',
    '            djjjjfhhhfrnnnnnnnnnnmlhhhiihhhhc',
    '            cjiiifhhgdlnnnnnnnnnnmjgghhhhhghe',
    '            chiihfhggclmnnnnnnnnmmrggghhhhghf',
    '            cgiigghggfdknnnnnnnmlkeggghhhgggg',
    '             chhfhggfhhfnnnnnnmmkfggggghgggggc',
    '             cehfhggfhhglnnnnmmlhgggggghggggge',
    '              celhggfhhghmmmmmljgggggggggggggf',
    '              dmnnlkghhhglmmmmkhggggggggggghjjd',
    '              rnnnmmmlhhghmmmlhggggggfggklnnnnlc',
    '              emmmmlllgggfgllhggggfffffgnnnmmmme',
    '              crlllllrfgggefgffffffffffgmmmmllld',
    '               cgjjjhccffffffffffffffffdllllllr',
    '                 cccc  cgfffffffffffffccekkjhec',
    '                      ehhggffffffffgghgd cdcc',
    '                      chhhgggfccfhhhhhhf',
    '                       ghhgghc  chhhhghc',
    '                       ehhgggc   ghhggf',
    '                       fhggggc   fhgggf',
    '                       fgggfgc   fgggff',
    '                       fgggffc   fgggff',
    '                      cgggfffe  cfggfffc',
    '                      rlkkkkkj  rihhhhif',
    '                     emmnnmmnmedmmmmmmmk',
    '                    cnnnnnnnmmrmmnnmnmmmr',
    '                    ckkllllkkkrmmmmmmlllr',
    '                     ceeeeeeecdrrrrrrrrfd',
    ''
  ])
  const skebob=sprite(112,76, [
    '',
    '                                                                                                        rr',
    '                                                                                                       rrr',
    '                                                                                                rr   rrrre',
    '                                                                                               rrr hrreeeed',
    '                                                                                        rr   rrreerreeeeddd',
    '                                                                                       rrr  reeeerreeeeddd',
    '                                                                                 r    rrrrrreeeerreeeedddd',
    '                                                                                rrr rrreerreeeerreeeedddd',
    '                                                      ccc                     rrrrerrreeereeeeereeeeddddd',
    '                                                     ccccc               rr  rreeeeeeeeereeeeereeeeddddd',
    '                                                bbb ccccccc            rrrrrrreeeeccceereeeeereeeedddddd',
    '                                               bbbbbccccccc   ccc rr  rrrrrrreeeeccccdeeeeeereeeedddddd',
    '                                               cbbbbbccccccc ccccrrrrrrrreeeeeeeccccccedcddeeeeeddddddc',
    '                                               cbbbbbbcbcccdeerrrrrrrrrrrrrdccecccccccddccereeeedddddc',
    '                                              cccbbbbbcbacegrrrrrrrrrrrrrrecccdccccccccdcceeeeedddddcc',
    '                                              cccbbbbbcccrrrrrreeeeeeeeeeeccccccccbbcccdccdeeedddddcc',
    '           rr                                 ccccabbbcrrrreeeeeeeeeeeeeecccccccccaaccccccdeeddddddc',
    '         redeerrr                             ccccbaacrrfeeeeeeeeeeeeeeedccccccccbaaacbaccceddddddcc',
    '       recdccccdder                            ccbbbbabceeeeeeddddddddddcccccccccaaaabbabccddddddcc',
    '      reecbbccccccdee                          cbbbbbaaaabdddddddddddddddcccbcccbaaaabbaaccdddddccc',
    '     eedcccbbccbbbccdeer                       bbbbbaaaaaaccccccccccbcccccccaabccaaaacdbabdddddccc',
    '    recccccbbbccbbbbccdeer                     abbbbbaaababbbbcccccbbbcccccbaaabcbaadhjifcddddccc',
    '   rddccbcccbbbccbbbbbccdeer                  cbabcbbbabbabbaabbcccbbbbccccbaaaaccadjjjjjgdddccc',
    '  rddccccbcccbbbccbbbbbbccderr                bbbabcbbbbbbbaaaaacccbbbbbehjifaaaccejjiirrrfdcccc',
    '  edcccccbbccccbbccbbbbbbbccderr             aabbbabbbbcbbbbaaaabcbcbbbejjjjjgaaccfjiirqqqrcccc',
    '  ddccccccbbccccbbbcbbbbbbbbccder            aabbbbabbbccbbbbaaabcbbbbdjjiirrreaccguihqprmqdcc',
    '   dcccbcccbbbcccbbbccbbbbbbbbccder        heaacbbbaabbcccbbbaaaaccccbgjiirqqqebccfiigqprmddc',
    '    ccccbccccbbbcbbbbbcbbbbbbbbbcdder     hgcbbccbbbaabcccbbbaaaabcccajuiiqpqmqcbcchirppqrdpc',
    '      cccbbcccbbbccbbbbcbbbbbbbbbccder   ggrcbcccccbaabcccbaaaabbbbcbdjiigqprmqcbbbehepppppd',
    '       cccbbbccbbbbcbbbbbcbbbbbbbbbccder rrrebccccccbbbbcccaaaabccccbdiiigppqrdpbbbehfppppp',
    '        cccbbbccbbbbccbbbbcbbbbbbbbbbcdderrfcccccbbbbbbbbccbaaaacbbbbdiihgppppppbbbchgppppd',
    '          cccbbbccbbbbcbbbbbcbbbbbbbbbccdeeedccccbabbbbbbbbbaaaabaaaacihhgpppppbdfgghhfppd',
    '           cccbbbbccbbbbcbbbbcbbbbbbbbbbccdeecccccbcbbbbbbbbaaaaabaaaaghhhppppehiiiiiiihge',
    '             cccbbbbcbbbbbbbbbbcbbbbbbbbbbcddedcccccbbbbbbaaaaaaaaaaaaehhgfppdhtiiiiiiiihf',
    '               cccbbbbcbbbbcbbbbbcbbbbbbbbbccdeeccccbbbbbaaaaaaaaaaaaaafggggghttiiiiiiiiiii',
    '                 ccbbbbbcbbbbbbbbbbbbbbbbbbbbcddecccbbbbbaaaaaaaaaaaaaaafhhhthhiiiiiiiiiiiii',
    '                   ccbbbbbbbbbbbbbbbbbbbbbbbbbbcdedbbbbbbaaaaaaaaaaaaaacttthhttitttthhtiiiiiii',
    '                      cbbbbbbbbbbbbbbbbbbbbbbbbbcdecbbbbbaaaaaaaaaaaaafttthhtitttthhhiiiiiiiiii',
    '                        cbbbbbbbbbbbbbbbbbbbbbbbbbcdcbbbbaaaaaaaaaaaaftttthhttttthhhhittiiiiiiii',
    '                           bbbbbbbbbbbbbbbbbbbbbbbbcdcbbaaaaaaaaaaaaatttthhhtttthhhttttttthhhhiii',
    '                              bbbbbbbbbbbbbbbbbbbbbbbcbbaaaaaaaaaaaactttthhttttthhtttttthhhhtiiiii',
    '                                  baeddcccccbbbbbbbbbbcccccaaaaaaaaafttthhhtttthhhttttthhhhtiiiiiii',
    '                                    feeeeedddcccbbbbbbcccccccaaaaaaafhhhhgghtthhhhtttthhhhttttthgggh',
    '                                    feeeeeddddddcccccccccccccccbbcccdhhhggghhhhhhttttthhhtttttfeeeeef',
    '                                    eeeeeeddddddcccccccccccccccccccccfhggggghhhgghttthhhhttthedddddeee',
    '                                    eeeeeddddddcccccccccccccccccccccccfgggggggggghhhhhhhtttteccccdeeeee',
    '                                    eeeeedddddcccccccccccccccccccccccccfgggfgggggghhhhghttthdcccdddddeee',
    '                                    eeeeedddddcccccccccccccccccccccccccccfggfgggfgggggghttgccccdccccceee',
    '                                    eeeeeddddcccccccccccccccccccccccccccccceffffgfggggghhhfcccccccccdeeee',
    '                                     eeeeddddccccccccccccccccccccccccccccbbbbbbccdefgggghhfccccccccdccddee',
    '                                      eeedddccccccccccccccccccccccccccbbbbbbbbbbcccc gggggeccccccccccccdee',
    '                                      eeedddccccccccccccccccccccccccbbbbbbbbbbbbccc     ggfcccccccccccdddee',
    '                                       eedddccccccccccccccccccccccbbbbbbbbbbbbbbccc       fccccccccccccccdde',
    '                                       eedddccccccccccccccccccccbbbbbbbbbbbbbbbbcc          ccccccccccccccee',
    '                                        ddddccccccccccccccccccbbbbbbbbbbbbbccccde            ccccccccccccddee',
    '                                        dddccccccccccccccccdedddcccccbbbccddddccd              cccccccccccccde',
    '                                         ddccccccccccccccccdedddddccbbbbccccccbb                ccccccccccccce',
    '                                           cccccccccccccccbcdddcccbbbbbbbbbbbbbb                  cdcccccccccc',
    '                                            ccccccccccccccbcdccbbbbbbbbbbbbbbcc                    dccccccccbc',
    '                                              ccccccccccccbccccbbbbbbbbccccccc                      ccdccccbbc',
    '                                               ccccdddddccccdddddcccccccccccc                        cdcccbbbc',
    '                                                 cccddddddddddddccccccccccc                           dccbbbb',
    '                                                  ccccdddddddddcccccccccc                               cbbb',
    '                                                     cegfcccddcccccccddc',
    '                                                       ihh  dccccccghh',
    '                                                       ihh         iih',
    '                                                       ihh         iih',
    '                                                       ihh         iihvvvv',
    '                                                      uihh        vvvvvvvvvv',
    '                                                      uihivv     vvvvvvvvvvvv',
    '                                                     vvvvvvvvvv   jjkvvkjjjj',
    '                                                    vvvvvvvvvvvv   jjjiiii',
    '                                                     jkvvvvvjjjj',
    '                                                      jjjjiiii',
    ''
  ])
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
  // Banked flight through stacked island cutouts. Each layer has its own depth.
  const ship=buffer(124,107,()=>{
    for(let i=0;i<22;i++){
      const r=floor(i*.76)
      box('#271638',5+r,76+i,115-r*2)
      if(i<14&&i%4)box(i<8?'#d4653b':'#8c3341',8+r,i+76,109-r*2)
    }
    box(gold,6,75,114,2)
    for(let i=0;i<10;i++)box(ink,19+i*9,80,5,4)
    for(const [x,y,w] of [[27,29,25],[62,5,33],[95,24,24]]){
      box('#361833',x,y,3,72-y);box('#ffb75a',x,y,1,72-y)
      line('#341637',x,y+4,3,75);line('#351638',x,y+4,120,75)
      box('#ff3345',x-11,y,12,6);box('#ff7644',x-17,y+2,8,4)
      for(let j=0;j<2;j++){
        const Y=y+11+j*(65-y)/2,H=(61-y)/2
        for(let i=0;i<H;i++){
          const a=sin(i*PI/H)*5
          box('#b24e55',x-w/2-a,Y+i,w+2)
          box('#ffb34e',x-w/2-a,Y+i,w)
          if(i<H-3)box('#ffebad',x-w/2-a+1,Y+i,w*.72)
        }
        box('#42183c',x-w/2-3,Y-1,w+5,2)
      }
    }
    for(let i=0;i<22;i++)oval(i%3?'#7ce4ea':cream,rand(i)*123,95+rand(i+14)*10,7,3)
  })
  const fort=buffer(167,139,()=>{
    for(let i=0;i<6;i++)pine(14+i*27,124,39+rand(i)*40,'#1a2357','#686bc6')
    for(let i=0;i<3;i++){
      const x=23+i*49,y=i===1?10:36+i*4
      box('#342049',x-12,y+25,31,94)
      box('#ac517b',x-11,y+25,21,94)
      box('#ff9564',x-11,y+25,7,94)
      for(let j=0;j<3;j++)box('#4c2146',x-15+j*13,y+20,10,8)
      for(let j=0;j<5;j++)box(gold,x-4,y+33+j*13,4,8)
      box(ink,x,y-6,2,27);box('#ff5155',x,y-6,18,9)
      if(i===1)for(let j=0;j<24;j++)box('#481e4a',x-j*.8,y+j,2+j*1.6)
    }
    for(let i=0;i<160;i++)box(i%8<3?'#331b47':'#191738',i,112+sin(i*.1)*5+rand(i)*9,1,33)
  })
  function headland(snow,side){
    return buffer(150,205,()=>{
      if(side<0){ctx.translate(150,0);ctx.scale(-1,1)}
      for(let x=0;x<150;x++){
        const h=12+1.18*x+sin(x*.09)*14+rand(x)*7
        box(snow?'#3348ab':'#163064',x,h,1,205-h)
        box(snow?'#8aaafd':'#297a87',x,h,1,17+sin(x*.26)*12)
        box(snow?'#ffe9eb':'#60ecc1',x,h,1,6+rand(x)*6)
        if(x%13===0)pine(x,h+12,14+rand(x)*30,'#221b54',snow?'#a1beff':'#55b69f')
      }
      for(let i=0;i<13;i++)pine(rand(i)*76,205,40+rand(i+25)*97,ink,snow?'#7252aa':'#422266')
    })
  }
  function palm(side){
    return buffer(142,222,()=>{
      if(side<0){ctx.translate(142,0);ctx.scale(-1,1)}
      for(let i=0;i<205;i++){
        const x=46-i*.39+sin(i*.018)*15
        box(ink,x,30+i,9+i*.04)
        if(i%7)box('#772655',x+6,30+i,2+i*.02)
      }
      for(let j=0;j<12;j++)for(let i=0;i<86;i++){
        const a=j*PI/6,x=48+cos(a)*i,y=34+sin(a)*i*.66+i*i*.005
        const l=(1-i/86)*18
        line(ink,x,y,x-l*.48,y+l,2)
        if(i%4<2)line('#382063',x,y,x-l*.42,y+l*.87)
        if(i%9<3)box('#f45075',x,y,2,1)
      }
    })
  }
  // Planes are perpendicular to the dolly axis. Project their centres and
  // extents with the same focal length, then roll the camera about that axis.
  const planes=[
    [palm(1),-163,4,126,1.21,-.06],
    [palm(-1),177,-14,150,1.22,.12],
    [ship,74,27,230,1.48,-.17],
    [headland(false,1),-205,19,279,1.82,.13],
    [skebob,-91,-20,363,1.59,.21],
    [face,98,1,477,3.05,-.22],
    [headland(true,1),-145,26,582,1.29,-.09],
    [headland(true,-1),173,29,643,1.53,.1],
    [fort,-87,9,740,1.42,.09],
    [skebob,168,-26,812,1.57,-.3],
    [palm(1),-228,14,879,1.76,.04]
  ]
  function flight(t){
    const u=t-3,z=115*u,dx=sin(u*2.7)*20,dy=11*cos(u*2.2)
    const roll=.078*sin(u*2.2)-.046*cos(u*1.1)
    ctx.save()
    ctx.translate(224,126);ctx.rotate(roll)
    const skies=[[0,1],[1,smooth((u-.74)*2.1)],[2,smooth((u-2.7)*2)],[3,smooth((u-4.1)*2)],[0,smooth((u-5.7)*2)]]
    let base=skies.length-1
    while(skies[base][1]<1)base--
    for(let i=base;i<skies.length;i++){
      const [index,alpha]=skies[i]
      if(!alpha)break
      ctx.save();ctx.globalAlpha=alpha
      ctx.scale(1.34,1.34);ctx.translate(-224-dx*.27,-126-dy*.27)
      sea(index,t);ctx.restore()
    }
    for(let i=planes.length-1;i>=0;i--){
      const [art,x,y,Z,s,a]=planes[i],distance=Z-z
      if(distance<18||distance>400)continue
      const k=152/distance,scale=k*s
      ctx.save();ctx.globalAlpha=smooth((400-distance)/185)
      ctx.translate((x-dx)*k,(y-dy+sin(t*3+i)*5)*k)
      ctx.rotate(a+.067*sin(1.6*t+i))
      ctx.scale(scale,scale)
      draw(art,-art.width/2,-art.height/2)
      ctx.restore()
    }
    // A field of bright airborne flecks, with perspective motion trails.
    for(let i=1;i<188;i++){
      const depth=(rand(i)*340+1190-z)%340+5
      const k=152/depth,x=(rand(i+769)*520-260-dx)*k,y=(rand(i+278)*300-150-dy)*k
      if(abs(x)>245||abs(y)>165||abs(x)+abs(y)<65)continue
      ctx.globalAlpha=clamp(k*.5)*.8
      const color=i%3?cream:gold
      if(i%5===1)star(x,y,min(3,round(k)),color)
      else line(color,x,y,x+x*.021*k,y+y*.021*k)
    }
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
  // The lens closes on the horizon, then pulls back into the cut-out 2.
  function opening(t,waiting=false){
    ctx.save()
    ctx.scale(canvas.width/448,canvas.height/252)
    if(t<3.19||waiting)ident(t,waiting)
    if(t>2.65&&!waiting){
      ctx.save()
      if(t<3.19){
        ctx.beginPath();ctx.arc(224,94,282*smooth((t-2.65)/.54),0,2*PI);ctx.clip()
      }
      if(t<9.96){
        if(reduce.matches)sea(0,t)
        else flight(t)
      }
      if(t>9.2){
        ctx.globalAlpha=smooth((t-9.2)/.67)
        box(ink,0,0,448,252)
        const f=smooth((t-9.28)/.77)
        portal(0,t,224,126+(1-f)*63,174+(1-f)*490,0,0)
      }
      ctx.restore()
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
