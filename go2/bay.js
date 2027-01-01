// Port coordinates in metres. The fishing strand faces back towards the town.
const ShellBay=(()=>{
  const {sin,cos,abs,min,max,PI,hypot}=Math
  const homes=[
    [67,-18,8,7,1,.08,4,0],[81,-21,8,6,2,-.18,1,1],
    [68,-39,8,7,2,.07,0,3],[82,-41,8,6,1,-.12,2,2],
    [78,-65,8,6,1,-.03,4,1],[72,-87,9,7,1,.17,3,2],
    [48,-94,8,6,1,-.14,1,2],[-48,-93,9,6,1,.15,4,3],
    [-39,-113,8,7,2,.08,0,1],[-22,-113,8,6,1,.09,3,3],
    [-7,-114,7,7,1,-.09,2,2],[9,-113,8,6,2,.12,4,0],
    [27,-113,8,6,1,.12,3,1],[44,-112,7,6,2,-.15,0,2],
    [-84,86,7,6,1,PI-.18,3,3],[-68,87,8,6,1,PI+.09,1,0],[-52,90,7,6,1,PI+.14,4,1],
    [-65,-87,6,5,1,.08,4,1],[-56,-113,6,5,1,-.12,2,2],[60,-113,6,5,1,.17,0,3],
    [64,-96,7,6,1,-.1,3,2],[78,-97,6,5,1,.12,4,0],[-70,-40,6,6,1,.07,0,3],
    [87,-65,7,6,1,.025,1,2]
  ]
  const names=['Маячная мастерская','Дом лоцмана','Мастерская парусов','Дом стеклодува','Морская почта','Дом картографа',
    'Дом садовника','Ткацкая лавка','Северный погреб','Дом резчика','Школа навигации','Дом смотрителя','Садовая лавка','Северная башня',
    'Дом сетевяза','Рыбацкий дом','Дом старого боцмана','Красильня','Северная пекарня','Сушильня трав','Мастерская игрушек','Чайная','Дом переплётчика','Чёрный прилив']
  function strand(x){return 66.8+1.24*sin(x*.21)+.74*cos(x*.43)+max(0,x+59)*.3}
  function smooth(x){x=min(1,max(0,x));return x*x*(3-2*x)}
  function shoreHeight(x,z,base){
    const d=z-strand(x),inlet=smooth((x+115)/24)*smooth((-x-16)/28)
    const blend=inlet*smooth((d+16)/11)*smooth((121-z)/25)
    if(!blend)return base
    // Gently lift the dunes inland. Only level the individual foundations.
    const swell=.24*sin(x*.32+z*.13)+.18*cos(z*.53-x*.14)
    let y=d<0?.195*d:2.33*(1-Math.exp(-d/7.9))+.034*max(0,d-12)+swell*smooth(d/10)
    for(const [cx,cz,w,h] of cottages){
      const edge=Math.hypot(max(0,abs(x-cx)-w/2),max(0,abs(z-cz)-h/2))
      y+=(2.33-y)*(1-smooth((edge-1.6)/5.5))
    }
    return base+(y-base)*blend
  }
  const cottages=homes.filter(([,z])=>z>50)
  function clearView(x,z){
    return cottages.some(([a,b])=>Math.hypot(x-a,z-b)<11.5||Math.hypot(x-a+2,z-b-7)<10)
  }
  const plazaY=9.4
  // Sample the seaward envelope of emergent boulders at 10 cm intervals.
  // Empty samples leave the beach, pier and gaps between rock groups open.
  const profile=new Uint8Array(1920)
  let wall
  function rock(x,y,z,r){
    const h=y+.82*r
    if(h<.08)return
    const width=1.28*r*min(1,Math.sqrt(h/r))
    for(let i=max(0,Math.floor((x-width+96)*10));i<min(profile.length,(x+width+96)*10);i++){
      const u=((i+.5)*.1-96-x)/width
      if(abs(u)>=1)continue
      const front=z+.83*r*Math.sqrt(1-u*u)
      profile[i]=max(profile[i],min(255,Math.round((front+9)*10)))
    }
  }
  function breakwater(T){
    if(!wall){
      wall=new T.DataTexture(profile,profile.length,1,T.RedFormat)
      wall.minFilter=wall.magFilter=T.NearestFilter
      wall.needsUpdate=true
    }
    return wall
  }
  // A working strand rather than another row of identical crates. The four
  // yards sit beside, not across, the landing and the three cottage doors.
  const fishingStations=[
    {name:'Дом сетевяза · починка сетей',x:-92,z:75.4},
    {name:'Рыбацкий дом · вешала для улова',x:-76.2,z:75.3},
    {name:'Рыбацкий берег · верши и буи',x:-59.6,z:76.8},
    {name:'Дом старого боцмана · стапель',x:-42.3,z:87.45}
  ]
  function fishingYard(art,ground,solids){
    const timber=0x875634,light=0xcf975d,tar=0x453e40,hemp=0xc39c67,
      sail=0xe0c797,teal=0x518c89,deep=0x32565e,rust=0xb75c3f,iron=0x545e5d
    const piles=[],surfaces=fishingStations.map(({x,z})=>ground(x,z))
    const style=(layer,A)=>{
      const close=layer==='close';let X=0,Y=0,Z=0
      const station=i=>{X=fishingStations[i].x;Z=fishingStations[i].z;Y=surfaces[i]}
      const v=([u,h,w])=>[X+u,Y+h,Z+w]
      const b=(c,u,h,w,a,t,d,ry=0,rx=0,rz=0)=>A.box(c,X+u,Y+h,Z+w,a,t,d,rx,ry,rz)
      const rod=(c,a,b,r)=>A.rod(c,v(a),v(b),r)
      const pole=(c,u,h,w,r,t,d=r)=>A.pole(c,X+u,Y+h,Z+w,r,t,d)
      const face=(c,a,b,d)=>A.tri(c,v(a),v(b),v(d))
      const q=(c,a,b,d,e)=>{face(c,a,b,d);face(c,a,d,e)}
      // Thin flat strips read as tarred twine without a cylinder per thread.
      const lace=(c,a,b,w)=>q(c,[a[0]-w,a[1],a[2]], [a[0]+w,a[1],a[2]],
        [b[0]+w,b[1],b[2]],[b[0]-w,b[1],b[2]])
      const block=(u,w,r)=>{if(!close)piles.push([X+u,Z+w,r])}
      const upright=(u,w,top,r)=>{
        const bottom=ground(X+u,Z+w)-Y-.24
        pole(timber,u,(bottom+top)/2,w,r,top-bottom)
        pole(light,u,top+.018,w,r*1.05,.043)
        block(u,w,r)
      }
      const coil=(u,h,w,r)=>{
        // Spiral rope lies on the work surface; no hanging rings of geometry.
        let old
        for(let i=0;i<32;i++){
          const a=i/31*PI*4.85,d=r*(.17+.83*i/31),p=[u+cos(a)*d,h+.011*i/31,w+sin(a)*d*.82]
          if(old){
            const dx=p[0]-old[0],dz=p[2]-old[2],len=hypot(dx,dz),nx=-dz/len*.032,nz=dx/len*.032
            q(i%5===0?light:hemp,[old[0]-nx,old[1],old[2]-nz],[old[0]+nx,old[1],old[2]+nz],
              [p[0]+nx,p[1],p[2]+nz],[p[0]-nx,p[1],p[2]-nz])
          };old=p
        }
      }
      const brace=(u,w,h=1.02)=>{
        for(const s of [-1,1])rod(timber,[u,ground(X+u,Z+w+s*.54)-Y-.06,w+s*.54],[u,h,w-s*.14],.087)
        b(light,u,.42,w,.115,.12,.87)
      }
      // Split blue canvas, a netting bench and hung cork line at the net loft.
      station(0)
      if(!close){
        for(const u of [-2.06,2.06]){
          upright(u,-.76,2.32,.095);upright(u,.88,2.79,.11)
          rod(timber,[u,2.31,-.76],[u,2.8,.88],.073)
        }
        rod(tar,[-2.15,2.77,.88],[2.15,2.77,.88],.083)
        for(let i=0;i<5;i++){
          const lo=-2.2+i*.88,hi=lo+.88
          q([teal,teal,deep,teal,teal][i],[lo,2.84,.99],[hi,2.84,.99],[hi,2.45,.02],[lo,2.45,.02])
          q([teal,teal,deep,teal,teal][i],[lo,2.45,.02],[hi,2.45,.02],[hi,2.3,-.88],[lo,2.3,-.88])
          q(i%2?deep:teal,[lo,2.3,-.88],[hi,2.3,-.88],[hi,2.12,-.91],[lo,2.19,-.93])
        }
        for(const u of [-1.23,1.23]){brace(u,0,.79);block(u,0,.25)}
        b(light,0,.84,0,3.38,.13,.93);block(0,0,.43)
        b(timber,0,.59,.22,2.66,.14,.12)
      }else{
        const net=(u,h)=>[u,h-.25*(1-(u/1.94)**2),.78+.12*(1-h/2.5)]
        for(let i=0;i<10;i++)for(let j=0;j<3;j++){
          const u=-1.85+i*.37,h=1.53+j*.28
          lace(deep,net(u,h),net(u+.37,h+.28),.018)
          lace(0x648f85,net(u,h+.28),net(u+.37,h),.019)
        }
        for(let i=0;i<=8;i++){
          const [u,h,w]=net(-1.85+i*.4625,2.41);pole(i%3?hemp:rust,u,h,w,.077,.19)
        }
        coil(-.71,.922,0,.38)
        b(iron,.36,.932,-.12,.66,.046,.09,.41);b(light,.66,.944,-.22,.19,.076,.106,.41)
        pole(tar,1.06,1.08,.14,.105,.27)
        for(const h of [.967,1.19])pole(light,1.06,h,.14,.158,.05)
      }
      // Paired timber A-frames, above a drained catch board. The actual fish
      // hang from one pivoted merged mesh rather than ticking each specimen.
      station(1)
      if(!close){
        for(const u of [-2.26,2.26]){
          for(const s of [-1,1])rod(timber,[u,ground(X+u,Z+s*.65)-Y-.16,s*.65],[u,2.64,-s*.07],.112)
          rod(light,[u,.56,-.56],[u,.56,.56],.061);block(u,0,.43)
        }
        rod(tar,[-2.5,2.55,0],[2.5,2.55,0],.119)
        for(let k=0;k<4;k++)for(let j=0;j<6;j++){
          const u=(k-1.5)*.98,w=-.49+j*.196
          b((k+j)%3?light:timber,u,ground(X+u,Z+w)-Y+.035,w,.95,.082,.163)
        }
        // Flush slats do not obstruct the path below the drying frame.
      }else{
        for(const u of [-2.26,2.26])for(let i=0;i<3;i++)pole(hemp,u,2.35+i*.066,0,.16,.041)
      }
      // Wicker pots in two sizes, funnel entrances, lead line and marker buoys.
      station(2)
      const pot=(u,w,scale,phase)=>{
        const y=ground(X+u,Z+w)-Y,pts=[],n=8,r=.67*scale
        for(let i=0;i<n;i++){const a=i*PI/4+phase;pts.push([cos(a)*r,sin(a)*r])}
        const p=(i,t,s=1)=>[u+pts[i%8][0]*(1-.32*t)*s,y+t*.99*scale,w+pts[i%8][1]*(1-.32*t)*s]
        if(!close){
          for(let i=0;i<n;i++){
            const a=p(i,0),b=p(i+1,0),d=p(i+1,1),e=p(i,1)
            q(i%3?0xb7824f:timber,a,b,d,e)
            q(i%2?light:hemp,e,d,[u+(d[0]-u)*.5,d[1]-.136,w+(d[2]-w)*.5],[u+(e[0]-u)*.5,e[1]-.136,w+(e[2]-w)*.5])
            face(tar,[u,y+.47*scale,w],[u+(e[0]-u)*.5,e[1]-.136,w+(e[2]-w)*.5],[u+(d[0]-u)*.5,d[1]-.136,w+(d[2]-w)*.5])
          }
          block(u,w,r*.96)
        }else for(let i=0;i<n;i++){
          for(let j=0;j<4;j++)q(j%2?timber:hemp,p(i,j*.23+.065,1.016),p(i+1,j*.23+.065,1.016),p(i+1,j*.23+.11,1.016),p(i,j*.23+.11,1.016))
          const a=p(i,0),b=p(i,1);rod(light,a,b,.023)
        }
      }
      pot(-1.64,.21,1.14,.18);pot(-.55,-.29,.87,-.1);pot(-1,1.17,.73,.02)
      if(!close){
        for(const u of [.55,1.78]){b(timber,u,.37,.31,.16,.83,.98);block(u,.31,.28)}
        for(const w of [-.23,.86])for(const h of [.21,.58])b(light,1.17,h,w,1.72,.21,.095)
        for(let j=0;j<4;j++){
          const u=.64+j*.36,h=1.05+.19*(j%3),w=j%2?.24:.42
          pole(timber,u,h-.04,w,.048,h*1.68);pole(j%2?rust:deep,u,h,w,.166,.50)
          pole(sail,u,h+.045,w,.173,.11);A.cone(j%2?rust:teal,X+u,Y+h+.33,Z+w,.16,.18,.16)
        }
      }else{
        for(const u of [.41,1.92])b(iron,u,.43,-.29,.054,.51,.035)
        coil(2.36,ground(X+2.36,Z+.35)-Y+.032,.35,.40)
      }
      // The boatswain's dry repair cradle. Not another launchable boat:
      // a short, overturned clinker dinghy shows its keel and strakes.
      station(3)
      if(!close){
        for(const u of [-1.43,1.43]){brace(u,0,.88);block(u,0,.52)}
        const hull=[[-2.60,.07,1.02],[-1.85,.61,.91],[-.44,.83,.85],[1.21,.72,.90],[2.19,.44,1],[2.43,.30,1.12]]
        for(let i=1;i<hull.length;i++){
          const [u,w,h]=hull[i-1],[k,d,j]=hull[i]
          for(const s of [-1,1]){
            q(i%2?rust:0xab543a,[u,h,s*w],[k,j,s*d],[k,j+.24,s*d*.69],[u,h+.24,s*w*.69])
            q(i%3?timber:light,[u,h+.24,s*w*.69],[k,j+.24,s*d*.69],[k,j+.39,0],[u,h+.39,0])
            rod(sail,[u,h+.07,s*w*.95],[k,j+.07,s*d*.95],.031)
          }
          rod(tar,[u,h+.402,0],[k,j+.402,0],.068)
        }
        q(timber,[2.43,1.12,-.3],[2.43,1.12,.3],[2.43,1.36,.207],[2.43,1.36,-.207])
        face(light,[2.43,1.36,.207],[2.43,1.51,0],[2.43,1.36,-.207])
        for(let s=-1;s<2;s++)block(s*.84,0,.6)
        const w=1.78,y=ground(X+.18,Z+w)-Y
        pole(timber,.18,y+.4,w,.44,.72)
        for(const h of [.12,.64])pole(iron,.18,y+h,w,.461,.09)
        pole(tar,.18,y+.85,w,.30,.34);pole(light,.18,y+1.02,w,.4,.082)
        rod(light,[-.6,y+.94,w],[.96,y+.94,w],.061);block(.18,w,.46)
      }else{
        for(let j=0;j<2;j++){
          const u=.2*j-.3,w=-1.29-j*.28,h=ground(X+u,Z+w)-Y+.07
          rod(light,[u-1.37,h,w],[u+1.12,h,w+.28],.046)
          const shape=[[u+.70,h+.027,w+.15],[u+1.03,h+.027,w+.08],[u+1.59,h+.027,w+.16],[u+1.60,h+.027,w+.40],[u+1.03,h+.027,w+.41]]
          for(let k=1;k<shape.length-1;k++)face(j?teal:rust,shape[0],shape[k],shape[k+1])
        }
        coil(-.82,ground(X-.82,Z+1.9)-Y+.047,1.9,.45)
      }
    }
    const body=art(A=>style('body',A),'Рыбацкий берег · сети, вешала, верши и стапель'),
      detail=art(A=>style('close',A),'Рыбацкий берег · плетение и снасти')
    const line=art(({tri,box,rod})=>{
      for(let j=0;j<7;j++){
        const x=(j-3)*.51,z=.03*(j%3),h=-.23-.13*(j%2),size=.89+.11*((j*5)%4),mirror=j%2?-1:1
        const flank=[0x86a8a0,0x9ca99e,0xc58b66][j%3],belly=[0xd5cfaa,0xe3c598,0xf2bc86][j%3]
        rod(hemp,[x,0,0],[x,h,z],.019)
        const p=(a,b,c)=>[x+a*size*mirror,h+b*size,z+c*size]
        const tail=p(0,-.17,0),top=p(0,-.25,0),chin=p(.04,-.69,0),back=p(-.16,-.45,0),front=p(.18,-.46,0)
        tri(flank,p(-.15,0,-.012),tail,p(.14,-.018,.012));tri(deep,back,p(-.27,-.33,0),top)
        for(const s of [-1,1]){
          const side=p(.022,-.43,s*.094)
          tri(deep,tail,back,side);tri(flank,tail,side,front)
          tri(flank,back,chin,side);tri(belly,chin,front,side)
          tri(teal,side,p(-.082,-.58,s*.132),p(.05,-.51,s*.066))
          box(tar,x+.070*size*mirror,h-.57*size,z+s*.061*size,.047,.05,.024)
        }
      }
    },'Рыбацкий берег · связка улова')
    line.position.set(fishingStations[1].x,surfaces[1]+2.48,fishingStations[1].z)
    solids.push(...piles)
    // 3 merged meshes in total. Cull by distance to the village, not to the
    // town origin across the bay. Only the single fish line gets a wind tick.
    const tick=(eye,t)=>{
      const d=(eye.x+67.5)**2+(eye.z-80)**2+eye.y**2
      body.visible=d<175**2;line.visible=d<115**2;detail.visible=d<82**2
      if(line.visible)line.rotation.x=.075*sin(t*1.53)+.029*sin(t*.71+.8)
    }
    return {body,detail,line,tick}
  }
  function decorate(T,root,art,ground,coast,random,solids,roads){
    const quay=art(({box,rod,pole,bud,tri})=>{
      const stone=[0xd9b486,0xc79972,0xe3c598,0xb68765]
      // Limestone setts. Inset joints and the glazed medallion sit above the bed.
      const y0=plazaY+.018
      box(0x83604f,-.3,plazaY-.081,-50.225,15.6,.18,7.95)
      box(0x83604f,1.5,plazaY-.081,-44.925,12,.18,2.65)
      // Retain the terrace over the workshop and the east stair cutting.
      for(const [x,z,len,angle] of [[-6.3,-46.25,3.6,0],[-4.5,-44.925,2.65,PI/2],[7.5,-47,6.8,PI/2],[5,-43.6,5,0]]){
        const n=Math.ceil(len/.82)
        for(let l=0;l<n;l++)for(let j=0;j<9;j++){
          const offset=(l+.5)*len/n-len/2
          box(stone[(j*3+l)%4],x+cos(angle)*offset,plazaY-.225-j*.45,z-sin(angle)*offset,len/n-.008,.444,.22,0,angle)
        }
      }
      const palette=[0xe7d2ab,0xe5ca9f,0xeed6aa,0xdac398,0xe4cfae]
      for(let row=0;row<20;row++)for(let col=0;col<26;col++){
        const X=-7.8+col*.6,Z=-53.935+row*.53
        if(row>=15&&col<6||hypot(X+3,Z+48)<2.06)continue
        const border=col===0||row===0||col===25||row===19
        const c=border?(col+row)%2?0x33797d:0x5d9b93:palette[(row*37+col*13+row*col)%5]
        const a=[X-.289,y0,Z-.255],b=[X+.289,y0,Z-.255],d=[X-.289,y0,Z+.255],e=[X+.289,y0,Z+.255]
        tri(c,a,e,b);tri(c,a,d,e)
        if(!border&&row%3===0&&col%3===0)box(0xb87544,X,y0+.004,Z,.142,.006,.142,0,PI/4)
      }
      // Curved mosaic and eight compass points around the central basin.
      for(let j=0;j<96;j++){
        const a=j*PI/48,x=sin(a),z=cos(a)
        for(let band=0;band<3;band++){
          const r=2.78+band*.21,X=-3+x*r,Z=-48+z*r
          box(band===1?j%3?0x39878a:0x245365:0xe9cf9a,X,plazaY+.046,Z,.21,.062,.197,0,a)
        }
        if(!(j%12)){
          const point=(r,w)=>{const u=-3+r*x+w*z,v=-48+r*z-w*x;return [u,plazaY+.053,v]}
          tri(0x418888,point(3.28,-.33),point(4.19,0),point(3.28,0))
          tri(0x275666,point(3.28,.33),point(4.19,0),point(3.28,0))
        }
      }
      for(const x of [-10.2,3.54]){
        const y=ground(x,-47)
        for(let j=0;j<4;j++)box(0x985732,x+(j-1.5)*.138,y+.46,-47,.12,.081,2.38)
        for(const z of [-47.82,-46.18])box(0x594638,x,y+.215,z,.42,.49,.156)
        for(let j=0;j<2;j++)box(0xa56643,x+Math.sign(x)*.24,y+.74+j*.19,-47,.09,.16,2.38)
      }
      // The road mask already contains kerbs and their intersection cutouts.
      // Set lamp posts from that very same surveyed centreline.
      const [, ...knots]=roads[0]
      let last
      for(let i=-72;i<=84;i+=12){
        if(!i){last=null;continue}
        const j=knots.findIndex(([x])=>x>=i)
        const [x0,z0]=knots[j-1],[x1,z1]=knots[j]
        const v=z0+(z1-z0)*(i-x0)/(x1-x0)+2.53,y=ground(i,v)
        pole(0x473b38,i,y+1.27,v,.068,2.55,.068)
        pole(0x936743,i,y+.16,v,.167,.37,.167)
        box(0xe4ac61,i,y+2.56,v,.274,.44,.274)
        for(const a of [-1,1])for(const b of [-1,1])box(0x413b39,i+.15*a,y+2.56,v+.15*b,.043,.47,.043)
        box(0x365357,i,y+2.83,v,.46,.106,.46)
        if(last)for(let k=0;k<8;k++){
          const knot=n=>[i-12+1.5*n,last.y+(y-last.y)*n/8+2.36-.61*sin(n*PI/8),last.v+(v-last.v)*n/8]
          rod(0x624533,knot(k),knot(k+1),.019)
          const [u,h,w]=knot(k)
          if(k%2)bud(0xffcc79,u,h-.114,w,.074,.12,.074)
        }
        last={y,v}
      }
      for(let i=0;i<275;i++){
        const village=i<106,x=village?-95+random()*55:random()*171-84
        if(!village&&abs(x)<5)continue
        const z=village?strand(x)+random()*9:coast(x)+random()*3-1.2
        const r=.085+random()**3*(village?.28:.49),y=ground(x,z)
        if(y<-.69)continue
        const theta=random()*PI
        bud(i%2?0x76675b:0x56545a,x,y,z,r,.57*r,.77*r,.16,theta,.15)
        if(r>.23)bud(0xb69c7e,x,y+.194*r,z,r*.97,.117*r,.776*r,.16,theta,.15)
      }
      for(const x of [-90,-76,-60,-46]){
        const z=80+max(0,x+59)*.3,y=ground(x,z)
        for(let i=0;i<2;i++)pole(0x674230,x+2*i,y+.88,z,.079,2.03,.079)
        for(let i=0;i<=10;i++){
          const u=x+i*.2,h=y+1.55-.23*sin(PI*i/10)
          rod(0x725947,[u,h,z],[u,y+.43,z],.013)
          if(i%2===0)bud(0xe07a36,u,h,z,.064,.089,.068)
        }
        for(let i=0;i<7;i++)rod(0x755b49,[x,y+.43+i*.18,z],[x+2,y+.43+i*.18,z],.012)
        for(let k=0;k<2;k++){
          const X=x-.76-k*.72,Y=ground(X,z)
          box(0x875433,X,Y+.31,z,.68,.62,.65)
          for(let n=0;n<3;n++)box(0xca895a,X,Y+.12+n*.18,z-.34,.649,.142,.036)
          solids.push([X,z,.33])
        }
      }
    },'Ракушки · набережная и рыбацкий берег')
    const fishery=fishingYard(art,ground,solids)
    root.add(quay,fishery.body,fishery.detail,fishery.line)
    if(wall)wall.needsUpdate=true
    // The global water mesh follows the actual seabed on both sides.
    return (eye,t)=>{quay.visible=eye.lengthSq()<180*180;fishery.tick(eye,t)}
  }
  // Surveyed fruit terraces in the same quay-local coordinates as the old
  // vineyard. Reproject both marked aerial outlines onto the actual ground.
  // Keep the existing vineyard, houses and access lanes.
  const vineyardPlots=[
    {name:'Северо-западная терраса',polygon:[
      [-96.62,-88.65],[-99.62,-93.66],[-99.73,-98.81],[-98.49,-103.13],[-96.33,-109.6],
      [-94.63,-123.93],[-86.49,-133.49],[-74.98,-143.27],[-63.49,-149.86],[-47.07,-162.46],
      [-39.97,-163.49],[-34.36,-161.42],[-32.52,-155.32],[-39.85,-146.62],[-50.66,-132.86],
      [-57.09,-123.91],[-58.56,-117.71],[-58.93,-111.52],[-59.74,-107.36],[-61.56,-104.99],
      [-64.99,-101.24],[-68.34,-97.28],[-71.3,-93.93],[-73.73,-90.53],[-75.97,-87.11],
      [-78.41,-84.2],[-81.06,-82.15],[-83.9,-80.66],[-86.57,-80.03],[-89.49,-80.22],
      [-91.32,-81.29],[-93.91,-84.26]
    ]},
    {name:'Западная терраса',polygon:[
      [-74.89,-71.25],[-70.07,-75.91],[-62.57,-77.97],[-53.77,-78.20],[-50.12,-75.37],
      [-46.59,-70.44],[-46.43,-64.75],[-49.87,-61.41],[-55.03,-60.42],[-64.00,-59.62],
      [-69.37,-59.27],[-72.09,-59.67],[-73.29,-61.07],[-74.57,-64.73],[-75.09,-68.17]
    ]},
  ]
  function vineyardContains(poly,x,z){
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [a,b]=poly[i],[c,d]=poly[j];
      if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
    }
    return inside;
  }
  const vineyardBounds=vineyardPlots.map(({polygon})=>({
    polygon,x0:Math.min(...polygon.map(p=>p[0])),x1:Math.max(...polygon.map(p=>p[0])),
    z0:Math.min(...polygon.map(p=>p[1])),z1:Math.max(...polygon.map(p=>p[1]))
  }));
  function vineyardArea(x,z){
    return vineyardBounds.some(p=>x>=p.x0&&x<=p.x1&&z>=p.z0&&z<=p.z1&&vineyardContains(p.polygon,x,z));
  }
  // Existing trellis sections are 1.76 m long with 3.46 m aisle spacing.
  // Reserve the entire foliage envelope before asking the native planter to
  // instantiate a section. Trim individual ends around curved lanes/trees.
  // These placements are computed once when the port is built.
  function vineyardRows(ground,clear){
    const sections=[];
    for(const plot of vineyardPlots){
      const poly=plot.polygon,x0=Math.ceil(Math.min(...poly.map(v=>v[0]))),
        x1=Math.max(...poly.map(v=>v[0])),z0=Math.ceil(Math.min(...poly.map(v=>v[1]))),
        z1=Math.max(...poly.map(v=>v[1]));
      for(let z=z0+1.6,row=0;z<z1-1.6;z+=3.46,row++){
        const runs=[];let run=[];
        for(let x=x0+1.4;x<x1-1.4;x+=1.76){
          // Even at maximum native size (1.13), these points cover the whole
          // grape canopy. Extra border distance protects the stone paths.
          const envelope=[[-1.42,-.75],[-1.42,.75],[1.42,-.75],[1.42,.75],[-1.42,0],[1.42,0],[0,-.75],[0,.75],[0,0]];
          const level=ground(x,z);
          const safe=Number.isFinite(level)&&level>.65&&envelope.every(([u,v])=>
            vineyardContains(poly,x+u,z+v)&&clear(x+u,z+v,u===0&&v===0? .6:.38)&&
            Math.abs(ground(x+u,z+v)-level)<.57);
          if(safe)run.push({x,z,row,plot:plot.name});
          else if(run.length){runs.push(run);run=[]}
        }
        if(run.length)runs.push(run);
        // Keep real rows rather than a scattering of individual trellises.
        // Isolated vines at a very narrow corner are intentionally omitted.
        for(const row of runs)if(row.length>=2)sections.push(...row);
      }
    }
    return sections;
  }
  function gardens(parent,art,plant,ground,H,solids,rand){
    // Choose vacant pockets once per island seed. Keep lanes and door fans free.
    const sites=[[-35,-16],[-50,-23],[-53,-48],[-31,-49],[25,-23],[46,-48],
      [69,-49],[35,-87],[-36,-96],[51,-90],[71,-62],[-8,-99],[34,-98],[64,-23]]
    const group=art(({box,rod,pole,bud,cone})=>{
      for(const [j,[cx,cz]] of sites.entries()){
        const x=cx+rand()*1.3-.65,z=cz+rand()*1.2-.6
        if(H.lot(x,z,2.1)||H.paved(x,z,1.66))continue
        const y=ground(x,z),color=[0xcf6657,0x448483,0x617e47,0xd18c43][j%4]
        if(j%3===0){
          // Open-sided striped market canopies, produce trays and hanging lamps.
          for(const d of [-1,1])for(const e of [-1,1]){
            const u=x+d*1.12,v=z+e*.72,h=ground(u,v)
            pole(0x71412f,u,(y+2.35+h)/2,v,.074,y+2.35-h,.074)
          }
          for(let k=-4;k<=4;k++){
            const u=x+k*.31,c=k%2?color:0xfce6b6
            for(const d of [-1,1])box(c,u,y+2.42,z+d*.52,.31,.095,1.18,d*.39)
            bud(c,u,y+2.15,z+1.05,.153,.185,.092)
          }
          box(0x855536,x,y+.48,z,2.37,1,.95)
          for(let k=-3;k<=3;k++)for(let d=-1;d<=1;d++)
            bud([0xe5a02f,0x82ad48,0xb73335][d+1],x+k*.28,y+1.08,z+d*.24,.15,.14,.15)
          solids.push([x,z,.88])
        }else{
          for(let k=-2;k<=2;k++)box(0xaa613c,x,y+.45,z+k*.126,2.13,.086,.108)
          for(const d of [-1,1]){
            const u=x+d*.82,h=ground(u,z)
            box(0x3e4543,u,(y+.45+h)/2,z,.135,max(.11,y+.52-h),.49)
            pole(0x494240,u,y+.68,z-.26,.054,.57,.054)
            solids.push([u,z,.24])
          }
          box(0xbb7144,x,y+.81,z-.265,2.16,.237,.068)
          solids.push([x,z,.37])
        }
        for(let l=0;l<16;l++){
          const a=(l+rand()*.41)*PI/8,r=2.6+rand()*1.46,u=x+sin(a)*r,v=z+cos(a)*r
          if(H.lot(u,v,.87)||H.paved(u,v,.5))continue
          if(l%4===0)plant(u,v,['cypress','orange','oak'][Math.floor(rand()*3)],.78+rand()*.28)
          else{
            const h=ground(u,v)
            bud(0x47754f,u,h+.19,v,.39,.39,.41)
            for(let k=0;k<4;k++)bud(k===0?0xffdda6:color,u+.23*sin(k*2),h+.51,v+.21*cos(k*2),.097,.082,.09)
          }
        }
      }
    },'Скверы Ракушек')
    parent.add(group)
  }
  return {fishingStations,fishingYard,vineyardPlots,vineyardArea,vineyardContains,vineyardRows,gardens,homes,names,shoreHeight,clearView,decorate,plazaY,rock,breakwater}
})()
