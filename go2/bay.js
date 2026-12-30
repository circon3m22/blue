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
    [-84,86,7,6,1,PI-.18,3,3],[-68,87,8,6,1,PI+.09,1,0],[-52,90,7,6,1,PI+.14,4,1]
  ]
  const names=['Маячная мастерская','Дом лоцмана','Мастерская парусов','Дом стеклодува','Морская почта','Дом картографа',
    'Дом садовника','Ткацкая лавка','Северный погреб','Дом резчика','Школа навигации','Дом смотрителя','Садовая лавка','Северная башня',
    'Дом сетевяза','Рыбацкий дом','Дом старого боцмана']
  function strand(x){return 66.8+1.24*sin(x*.21)+.74*cos(x*.43)+max(0,x+59)*.3}
  function smooth(x){x=min(1,max(0,x));return x*x*(3-2*x)}
  function shoreHeight(x,z,base){
    const d=z-strand(x),m=smooth((x+99)/9)*smooth((-x-32)/12)*smooth((d+9)/5)*smooth((102-z)/10)
    const y=d<0?.21*d:2.33*min(1,d/12)+.073*sin(x*.82)*sin(d*.67)*smooth((12-d)/3)
    return base+(y-base)*m
  }
  function decorate(T,root,art,ground,coast,random,solids){
    const quay=art(({box,rod,pole,bud,tri})=>{
      const stone=[0xd9b486,0xc79972,0xe3c598,0xb68765]
      // Curved mosaic and eight compass points around the central basin.
      for(let j=0;j<96;j++){
        const a=j*PI/48,x=sin(a),z=cos(a)
        for(let band=0;band<3;band++){
          const r=2.78+band*.21,X=-3+x*r,Z=-48+z*r
          box(band===1?j%3?0x39878a:0x245365:0xe9cf9a,X,ground(X,Z)+.047,Z,.21,.062,.197,0,a)
        }
        if(!(j%12)){
          const point=(r,w)=>{const u=-3+r*x+w*z,v=-48+r*z-w*x;return [u,ground(u,v)+.085,v]}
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
      // Brick kerbs with inset glazed bands, bollards, lanterns and mooring lines.
      for(let i=-85;i<=87;i++){
        const z=-9.56-.55*Math.sin(i*.14)
        for(const s of [-1,1]){
          const v=z+s*1.94,y=ground(i,v)
          box(stone[(i+88)%4],i,y+.018,v,.976,.128,.39)
          box(i%2?0x397477:0xc49156,i,y+.082,v,.94,.045,.106)
        }
        if(abs(i)<5||abs(i)%12)continue
        const v=z+2.41,y=ground(i,v)
        pole(0x473b38,i,y+1.27,v,.068,2.55,.068)
        pole(0x936743,i,y+.16,v,.167,.37,.167)
        box(0xe4ac61,i,y+2.56,v,.274,.44,.274)
        for(const a of [-1,1])for(const b of [-1,1])box(0x413b39,i+.15*a,y+2.56,v+.15*b,.043,.47,.043)
        box(0x365357,i,y+2.83,v,.46,.106,.46)
        if(i!==-84&&i!==12)for(let k=0;k<8;k++){
          const knot=n=>[i-12+1.5*n,y+2.36-.61*sin(n*PI/8),v]
          rod(0x624533,knot(k),knot(k+1),.019)
          const [u,h,w]=knot(k)
          if(k%2)bud(0xffcc79,u,h-.114,w,.074,.12,.074)
        }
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
    // A rolling crest over the surveyed seabed. A thin foam fringe breaks up
    // and drains on the return stroke, leaving a translucent film on the sand.
    const clock={value:0},waves=[]
    for(const village of [false,true]){
      const geo=new T.PlaneGeometry(1,1,village?108:304,32),pos=geo.attributes.position
      for(let i=0;i<pos.count;i++){
        const x=(village?-67:0)+pos.getX(i)*(village?53:172),d=pos.getY(i)*13+4
        const z=village?strand(x)-d:coast(x)+d
        pos.setXYZ(i,x,ground(x,z),z)
      }
      const mat=new T.ShaderMaterial({uniforms:{clock},side:T.DoubleSide,transparent:true,depthWrite:false,
        vertexShader:`
          uniform float clock; varying vec4 sea;varying vec2 coastUV;
          void main(){
            coastUV=vec2(position.x,position.z);float d=uv.y*13.-2.5;
            float a=position.x;
            float phase=clock*1.03+d*.76+.33*sin(a*.17)+.14*sin(a*.37-clock*.24);
            float rise=.5+.5*cos(phase);
            float crest=pow(rise,6.);
            float surface=.036+.12*rise+.29*crest;
            sea=vec4(surface-position.y,crest,d,phase);
            vec3 p=position;p.y=max(p.y+.027,surface);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
          }`,
        fragmentShader:`
          varying vec4 sea;varying vec2 coastUV;uniform float clock;
          float hash(vec2 p){return fract(sin(dot(p,vec2(31.7,79.1)))*4375.13);}
          void main(){
            float grain=hash(floor(coastUV*13.+vec2(.0,clock*1.1)));
            float v=sin(sea.w*7.+sea.z*2.)*.13;
            float foam=smoothstep(.48,.91,sea.y+v+.34*(grain-.5))*(1.-smoothstep(.7,5.7,sea.z))
              +1.-smoothstep(.02,.31,abs(sea.x));
            float alpha=smoothstep(-.05,.08,sea.x)*(1.-smoothstep(4.,10.,sea.z));
            gl_FragColor=vec4(mix(vec3(.045,.399,.44),vec3(.88,1.,.945),clamp(foam,0.,1.)),alpha*(.23+(.37+.39*grain)*clamp(foam,0.,1.)));
          }`})
      const mesh=new T.Mesh(geo,mat)
      mesh.renderOrder=3;root.add(mesh);waves.push(mesh)
    }
    return (eye,time)=>{
      clock.value=time
      quay.visible=eye.lengthSq()<180*180
      waves.forEach((m,i)=>m.visible=abs(eye.z-(i?73:0))<92&&abs(eye.x+(i?66:0))<140)
    }
  }
  return {homes,names,shoreHeight,decorate}
})()
