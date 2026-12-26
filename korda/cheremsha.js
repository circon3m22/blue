// Черемша. One vertex-coloured mesh shared by the voyage and the quay.
// Cross sections run from the paws up, with +Z towards the muzzle.
globalThis.createCheremsha = function createCheremsha(T){
  const vertices=[],colors=[],tint=new T.Color(),{sin,cos,PI}=Math
  const ink=0x291e28,umber=0x534038,soot=0x382a2a,taupe=0x947769
  const oat=0xc6aa91,cream=0xf5dfc2,silk=0xfff1de
  function triangle(c,a,b,d){
    tint.setHex(c)
    for(const v of [a,b,d]){
      vertices.push(...v)
      colors.push(tint.r,tint.g,tint.b)
    }
  }
  // Loft elliptical sections (x, y, z, half width, half depth).
  function loft(color,rings,n=10){
    let prev
    for(const [i,[x,y,z,w,d]] of rings.entries()){
      const row=Array.from({length:n},(_,j)=>{
        const a=2*PI*j/n
        return [x+w*sin(a),y,z+d*cos(a)]
      })
      if(i)for(let j=0;j<n;j++){
        const k=(j+1)%n,c=Array.isArray(color)?color[i-1]:color
        if(rings[i-1][3])triangle(c,prev[j],prev[k],row[j])
        if(w)triangle(c,row[j],prev[k],row[k])
      }
      prev=row
    }
  }
  function oval(c,x,y,z,w,h,d,tilt=0,n=10){
    const rings=[]
    for(let i=0;i<=6;i++){
      const a=i*PI/6,r=i===6?0:sin(a)
      rings.push([x,y-h*cos(a),z,w*r,d*r])
    }
    const start=vertices.length
    loft(c,rings,n)
    if(tilt)for(let j=start;j<vertices.length;j+=3){
      const u=vertices[j]-x,v=vertices[j+1]-y
      vertices[j]=x+cos(tilt)*u-sin(tilt)*v
      vertices[j+1]=y+sin(tilt)*u+cos(tilt)*v
    }
  }
  function lock(c,x,y,z,dx,dy,dz,w){
    loft(c,[[x+dx,y+dy,z+dz,0,0],[x+dx*.38,y+dy*.39,z+dz*.59,w*.85,w*.73],
      [x,y,z,w,w*.75],[x-dx*.29,y-dy*.48,z-dz*.36,0,0]],6)
  }
  // Compact haunches, dark feet and a full layered ruff.
  oval(0x877069,0,.49,-.13,.53,.49,.53,0,16)
  oval(cream,0,.42,-.61,.18,.18,.17)
  for(const s of [-1,1]){
    oval(taupe,s*.378,.385,-.17,.23,.337,.35,-s*.2)
    oval(umber,s*.207,.17,.19,.139,.17,.15)
    oval(0xa18674,s*.209,.091,.29,.145,.091,.17)
    for(let j=-1;j<2;j++)oval(oat,s*.209+j*.071,.081,.423,.047,.052,.054)
  }
  oval(oat,0,.744,0,.59,.56,.451,0,16)
  const strands=[0xd3beaa,0xa18b7e,0xc9afa1,0xeddccb,0xc2aa99,0xd5c4af]
  for(let tier=0;tier<3;tier++){
    const n=20+tier*2
    for(let j=0;j<n;j++){
      const a=(j+tier*.47)*2*PI/n,x=sin(a),z=cos(a)
      const radius=.45+.069*tier, y=1.037-.205*tier+.072*z+.038*sin(j*13.9)
      const shade=strands[(j*5+tier*2)%6]
      lock(shade,radius*x,y,(.33+.033*tier)*z,(.29-.063*tier)*x,
        -.18-.072*tier-.035*sin(a*7),.132*z,.143-.016*tier)
    }
  }
  for(const s of [-1,1]){
    // One long tapered ear per side. The inner shell is recessed into
    // the dark rim, and the lighter tufts overlap the root.
    const outer=[[.167,1.31,-.069,0,0],[.215,1.445,-.085,.134,.098],
      [.286,1.627,-.106,.182,.098],[.372,1.837,-.114,.137,.077],
      [.451,2.006,-.104,.065,.044],[.502,2.079,-.09,0,0]]
    loft([taupe,umber,0x604739,0x473129,soot],outer.map(([x,...r])=>[s*x,...r]),12)
    loft([oat,0xd18f74,0xc28672,0x955d4c,0x734835],
      [[s*.184,1.411,.012,0,0],[s*.238,1.526,.005,.089,.043],
       [s*.303,1.674,-.021,.12,.038],[s*.382,1.838,-.054,.08,.037],
       [s*.441,1.956,-.072,.034,.027],[s*.469,2.007,-.072,0,0]],10)
    for(let i=0;i<4;i++){
      lock(i%2?oat:taupe,s*(.236+i*.04),1.438-i*.044,.04,s*(.16+.04*i),-.078-i*.034,.023,.081)
    }
  }
  // Long feline face, forehead stripes, amber irises and tear lines.
  loft([taupe,0xa78a73,0x987862,0x887160,0x745a49,0x655045],
    [[0,.743,.282,0,0],[0,.856,.303,.228,.195],[0,1.034,.254,.318,.268],
    [0,1.214,.216,.386,.283],[0,1.371,.17,.332,.223],
    [0,1.479,.122,.179,.129],[0,1.542,.112,0,0]],16)
  for(const s of [-1,1]){
    lock(umber,s*.057,1.416,.342,-s*.028,-.176,.161,.037)
    lock(0x634d40,s*.151,1.387,.345,-s*.057,-.102,.113,.034)
    for(let j=0;j<4;j++)lock(j%2?oat:0xad8d76,s*.29,1.153-j*.088,.268,
      s*(.265-.031*j),-.178,.105,.094)
    oval(0x654b3f,s*.182,1.191,.446,.14,.088,.05,s*.24)
    oval(ink,s*.181,1.193,.483,.097,.063,.029,s*.23,12)
    oval(cream,s*.181,1.185,.501,.082,.046,.017,s*.23)
    oval(0xc57b2f,s*.175,1.199,.515,.053,.054,.016)
    oval(ink,s*.171,1.205,.527,.032,.045,.013)
    oval(silk,s*.16,1.225,.541,.013,.013,.007,0,6)
    oval(soot,s*.186,1.253,.486,.126,.024,.026,s*.124)
    oval(0xb3947a,s*.184,1.28,.448,.135,.039,.037,s*.155)
    oval(umber,s*.123,1.104,.512,.019,.092,.017,s*.42,7)
    oval(oat,s*.158,1.122,.497,.022,.064,.021,s*.53,7)
  }
  oval(0xa37e61,0,1.069,.49,.124,.193,.112)
  oval(soot,0,.819,.477,.168,.088,.109)
  oval(silk,0,.767,.488,.151,.093,.103)
  for(const s of [-1,1]){
    oval(cream,s*.102,.912,.525,.136,.112,.119,s*.159,12)
    for(let j=0;j<6;j++){
      const a=j%3,b=j%2
      oval(0x775142,s*(.085+.044*a),.907+b*.036-.012*a,.647-a*.009,.008,.008,.008,0,5)
    }
    for(let j=0;j<3;j++){
      const y=.876+j*.046
      triangle(oat,[s*.165,y,.644],[s*(.395+.032*j),y+.061*(j-1),.719],[s*.165,y+.014,.645])
    }
  }
  loft([ink,0x392c32,0x574145,0x81645d],[[0,.864,.637,0,0],[0,.952,.638,.019,.019],
    [0,1.029,.601,.107,.067],[0,1.057,.592,.113,.058],[0,1.068,.593,0,0]],10)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true}))
  mesh.castShadow=mesh.receiveShadow=true
  mesh.name='Черемша'
  return mesh
}
