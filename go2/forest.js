// Coordinates in metres relative to Wilds.sites[0]. The south cart track,
// east footpath and the doors of the three cabins all meet in the yard.
const ForestPost=(()=>{
  const {sin,cos,PI}=Math
  const cage=[-3.6,-2.8],radio=[3.5,-2.6]
  const patrol=[[-2,9],[3.3,6.6],[-4,3.8],[3.4,.4],[-1,-1.7]]
  function grade([x,z],sample){
    let floor=0
    for(let i=0;i<16;i++){
      const angle=i*PI/8
      floor+=sample(x+cos(angle)*19,z+sin(angle)*19)/16
    }
    return (dx,dz,y)=>{
      const r=Math.hypot(dx,dz)
      const t=Math.max(0,Math.min(1,(r-19)/35))
      return floor+(y-floor)*t*t*(3-2*t)
    }
  }
  function approach(x,z,size){
    // Full gate width plus the overhang of the nearest tree crowns.
    return z>8&&z<48&&Math.abs(x)<4.4+3.1*size
  }
  function build(g,art,block,home){
    const dark=0x392c2e,pine=0x784634,cut=0xd49b5c,rope=0xdfb66f,iron=0x343243,
      green=0x28594e,brass=0xe6a24a,canvas=0xe8c799
    home(g,0,-10.8,11,7,'Управление лесничества',0)
    home(g,-11,-1.3,7,8,'Барак сплавщиков',1)
    home(g,11,-2.7,8,7,'Пильная мастерская',2)
    function lamp({pole,box},x,y,z){
      pole(iron,x,y,z,.17,.62,.17)
      box(0xffcf61,x,y,z,.31,.4,.31)
      for(const s of [-1,1])pole(dark,x,y+s*.21,z,.24,.079,.24)
    }
    const build=(name,x,z,fn)=>art(g,name,x,0,z,fn)
    build('Стан · проезд и ворота',0,0,api=>{
      const {pole,box,rod,bud}=api
      for(const s of [-1,1]){
        for(let i=0;i<16;i++){
          const x=s*(3.25+.64*i),h=1.36+.19*sin(67*i)
          pole(pine,x,h/2,13,.31,h,.31)
          pole(cut,x,h,13,.28,.05,.28)
          if(i%4===0)bud(green,x,.28,13.43,.67,.5,.5)
        }
        block(g,s*8,13,10,.5,1.52)
        const x=s*2.83
        pole(pine,x,2.1,13,.32,4.2,.32);block(g,x,13,.6,.6,4)
        for(const y of [.36,.6,3.45,3.71])pole(iron,x,y,13,.345,.115,.345)
        rod(dark,[x,2.72,13],[s*1.52,4,13],.13)
        lamp(api,x,2.38,13.44)
        for(let j=0;j<21;j++){
          const z=13-j,x=s*(.87+.05*sin(j))
          box(j%4?0x996c42:0x916844,x,.025,z,.21,.036,.99)
          if(j%3===0)bud(0x887058,x+s*.38,.05,z,.23,.09,.16)
        }
      }
      box(dark,0,4,13,7.44,.44,.74)
      for(let j=-10;j<=10;j++)box(j%3?green:0x35685d,j*.35,4.31,13,.34,.15,1.45,.19)
      box(green,0,3.71,13.48,2.18,.79,.14)
      for(const s of [-1,1]){
        rod(cut,[-.54*s,3.42,13.61],[.51*s,3.98,13.61],.055)
        box(brass,s*.47,3.95,13.61,.26,.23,.11,0,0,s*.49)
      }
    })
    build('Стан · дозорная вышка',10,8,api=>{
      const {box,rod,pole,tri}=api
      for(const x of [-1.52,1.52])for(const z of [-1.52,1.52]){
        pole(pine,x,3.6,z,.14,7.2,.14)
        rod(cut,[x,1.23,z],[-x,4.4,z],.085)
        rod(pine,[x,.4,z],[x,4.65,-z],.09)
        for(const y of [4.1,4.45,5.51])pole(iron,x,y,z,.18,.104,.18)
        for(let j=0;j<4;j++)pole(rope,x,5.85+j*.066,z,.15,.057,.15)
        tri(x*z>0?green:0x397666,[x*1.42,6.8,z*1.42],[(x*z>0?-x:x)*1.42,6.8,(x*z>0?z:-z)*1.42],[0,8.35,0])
      }
      for(let i=-5;i<=5;i++)box(i%2?pine:cut,i*.36,4.51,0,.353,.16,3.9)
      for(const s of [-1,1]){
        box(pine,s*1.63,5.46,0,.13,.16,3.55)
        box(pine,0,5.46,s*1.63,3.55,.16,.13)
        rod(cut,[s*.46,0,2.4],[s*.46,5.34,1.71],.072)
      }
      for(let i=0;i<14;i++)box(pine,0,.28+.36*i,2.36-i*.046,.97,.095,.134)
      lamp(api,0,6.12,1.44)
    })
    block(g,10,8,3.42,3.45,5)
    build('Стан · лесопилка и штабеля',-10,8,({box,rod,pole})=>{
      for(let j=0;j<3;j++)for(let i=0;i<6-j;i++){
        const x=(i+j*.5-2.5)*.57,y=.29+.5*j,z=1.91+.25*sin(i*7+j)
        rod(i%2?dark:pine,[x,y,-2],[x,y,z],.28)
        for(const [d,c,r] of [[.03,cut,.245],[.045,pine,.16],[.056,cut,.13]])rod(c,[x,y,z],[x,y,z+d],r)
      }
      for(const s of [-1,1]){
        for(const k of [-1,1])pole(dark,2*s,1.51,k*1.83,.116,3.04,.116)
        box(green,1.23*s,3.18,0,2.73,.14,5.52,0,0,-s*.3)
      }
      for(let j=-6;j<=6;j++)box(cut,0,3.64,j*.39,.25,.18,.38)
    })
    block(g,-10,8,4,4,3)
    build('Стан · мачта связи',5,-5,({rod,pole,box})=>{
      for(let i=0;i<3;i++){
        const point=(k,y)=>[sin(k*PI*2/3)*.51,y,cos(k*PI*2/3)*.51]
        rod(iron,point(i,0),point(i,9),.056)
        for(let j=0;j<9;j++)rod(j%2?pine:cut,point(i,j),point(i+1,j+1),.033)
      }
      pole(dark,0,9.43,0,.075,2.8,.075)
      for(let i=0;i<5;i++)box(iron,0,9+i*.35,0,3.14-i*.48,.063,.078)
      pole(0xff6233,0,10.94,0,.139,.29,.139)
    })
    block(g,5,-5,1,1,6)
    build('Стан · караульная клетка',...cage,api=>{
      const {box,pole}=api
      for(const s of [-1,1]){
        for(const k of [-1,1])pole(pine,s*1.22,1.21,k,.136,2.42,.136)
        for(let j=-3;j<=3;j++)pole(iron,s*1.22,1.12,j*.3,.05,2.24,.05)
        for(const y of [.16,2.18])box(dark,s*1.22,y,0,.14,.21,2.26)
      }
      for(let i=-4;i<=4;i++)pole(iron,i*.28,1.15,-1,.05,2.3,.05)
      for(let j=-3;j<=3;j++)box(j%2?pine:cut,j*.39,2.42,-.8,.38,.14,.76)
      lamp(api,1.27,1.76,1.13)
    })
    block(g,...cage,2.4,1.95,2.45)
    const door=build('Стан · решётка',...cage,({pole,box})=>{
      for(let i=-3;i<=3;i++)pole(iron,i*.31,1.11,1,.05,2.22,.05)
      for(const y of [.18,1.04,2.16])box(pine,0,y,1,2.38,.14,.14)
      box(brass,.77,1.03,1.15,.29,.33,.13)
    })
    const banner=color=>build('Стан · вымпел',10,8,({box,pole,tri})=>{
      pole(dark,0,8.59,0,.065,2.57,.065)
      for(let i=0;i<7;i++)box(color,.175+i*.35,9.3,.13*sin(i),.36,1.04,.09)
      tri(canvas,[.6,9,.24],[.6,9.6,.24],[1.46,9.3,.24])
    })
    const red=banner(0x932d31),safe=banner(0x287764)
    return (t,freed)=>{
      safe.visible=freed;red.visible=!freed
      door.position.y=freed?2.36:0
      red.rotation.y=safe.rotation.y=.28+.13*sin(t*2.4)
    }
  }
  return {cage,radio,patrol,build,grade,approach}
})()
