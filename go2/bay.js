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
    [64,-96,7,6,1,-.1,3,2],[78,-97,6,5,1,.12,4,0],[-70,-40,6,6,1,.07,0,3]
  ]
  const names=['Маячная мастерская','Дом лоцмана','Мастерская парусов','Дом стеклодува','Морская почта','Дом картографа',
    'Дом садовника','Ткацкая лавка','Северный погреб','Дом резчика','Школа навигации','Дом смотрителя','Садовая лавка','Северная башня',
    'Дом сетевяза','Рыбацкий дом','Дом старого боцмана','Красильня','Северная пекарня','Сушильня трав','Мастерская игрушек','Чайная','Дом переплётчика']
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
    root.add(quay)
    if(wall)wall.needsUpdate=true
    // The global water mesh follows the actual seabed on both sides.
    return eye=>{quay.visible=eye.lengthSq()<180*180}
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
  return {vineyardPlots,vineyardArea,vineyardContains,vineyardRows,gardens,homes,names,shoreHeight,clearView,decorate,plazaY,rock,breakwater}
})()
