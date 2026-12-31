// Authored low-poly camps. Pure visual models: placement, collision, fire and
// repair are owned by the native raid state. Never change health or save data here.
;(function (global) {
  'use strict';
  const tau=Math.PI*2, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  function seedFor(id){let n=2166136261;for(const c of String(id))n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return n||1}
  function rng(id){let s=seedFor(id);return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)}
  const palettes={
    jungle:[0x71513d,0x95694a,0x574639,0x7d855b,0x9ba06d,0x647665],
    mangrove:[0x53463e,0x88725a,0x3e4444,0x6a8a78,0xa0aa7d,0x5d7271],
    grass:[0x855840,0xa17b54,0x534132,0x987b56,0xc0ad79,0x637b63],
    dune:[0x936b47,0xae8b61,0x644933,0xa88755,0xd1bb86,0x827768],
    mountain:[0x5c5350,0x827d70,0x3f4350,0x67747a,0x9ea4a0,0x646e81],
    coast:[0x79594b,0x9e805e,0x463d3c,0x718c84,0xb5b39a,0x5f7883]
  };
  const types={house:'lodge',watchtower:'tower','lean-to':'tent',firepit:'firepit',palisade:'palisade',crate:'crate',cage:'cage'};
  const colors={rope:0xb8a179,iron:0x575560,stone:0x766c69,red:0x96534b,brass:0xbd8e55};
  const pick=(a,r)=>a[Math.min(a.length-1,Math.floor(r()*a.length))];
  function deck(A,w,d,y,pal,r){
    const {box,pole}=A,[wood,light,dark]=pal;box(dark,0,y-.12,0,w,.22,d);
    const n=Math.max(4,Math.ceil(d/.33));for(let j=0;j<n;j++){
      const z=(j+.5)*d/n-d/2;box(pick([wood,wood,light],r),0,y,z,w,.16,d/n-.024);
      if(j%2===0)for(const x of [-w*.42,w*.42])box(colors.iron,x,y+.086,z,.035,.015,.04);
    }
    for(const x of [-w*.43,w*.43])for(const z of [-d*.41,d*.41])pole(wood,x,y*.5,z,.12,y+.14,.12);
  }
  function crate(A,x,y,z,s,pal){
    const {box}=A,[wood,light,dark]=pal;box(dark,x,y+s*.42,z,s,.84*s,s*.82);
    for(let i=0;i<4;i++)box(i%2?light:wood,x+(i-1.5)*s*.244,y+s*.85,z,s*.228,.075*s,s*.83);
    for(const k of [-1,1]){box(light,x+k*s*.39,y+s*.46,z,s*.095,.88*s,s*.85);box(colors.iron,x+k*s*.39,y+s*.66,z+s*.43,s*.10,.12*s,.025);}
  }
  function lamp(A,x,y,z){const {box,pole}=A;pole(colors.iron,x,y+.17,z,.024,.30,.024);box(0xd69b53,x,y,z,.16,.24,.16);for(const n of [-1,1]){box(colors.iron,x,y+n*.132,z,.20,.045,.20);box(colors.iron,x+n*.087,y,z,.028,.245,.028)}}
  function cloth(A,pal,r,w,d,h,y){
    const {tri,rod}=A,[wood,light,dark,canvas,pale,edge]=pal;
    const point=(u,v,s)=>[s*u*w*.50,y+h*(1-u)+.06*Math.sin(v*6.28)*(u*(1-u)),v*d-d/2];
    const n=7,m=4;
    for(const s of [-1,1]){
      for(let j=0;j<n;j++)for(let k=0;k<m;k++){
        const a=point(k/m,j/n,s),b=point((k+1)/m,j/n,s),c=point(k/m,(j+1)/n,s),d0=point((k+1)/m,(j+1)/n,s);
        const tone=pick([canvas,canvas,canvas,edge,pale],r);tri(tone,a,b,c);tri(tone,b,d0,c);
      }
      for(const u of [.34,.68,1])for(let j=0;j<n;j++)rod(u===1?dark:colors.rope,point(u,j/n,s),point(u,(j+1)/n,s),u===1?.028:.014);
      for(const v of [0,1]){
        const a=point(0,v,s),b=point(1,v,s),c=[s*w*.49,y,v*d-d/2];
        rod(colors.rope,a,b,.027);tri(v===0?canvas:edge,a,b,c);
      }
    }
    // Rear cloth triangle, front tied-back entrance and two small patch seams.
    tri(edge,point(0,0,1),point(1,0,1),point(1,0,-1));
    for(const s of [-1,1]){
      const z=d/2+.015;tri(canvas,[0,y+h,z],[s*w*.49,y,z],[s*w*.24,y+.19*h,z]);
      tri(edge,[0,y+h,z],[s*w*.24,y+.19*h,z],[s*w*.17,y+h*.54,z]);
      rod(colors.rope,[s*w*.24,y+.19*h,z],[s*w*.41,y+.37,z],.024);
    }
    rod(light,[0,y+h,d/2+.16],[0,y+h,-d/2-.16],.048);
    for(const z of [-d*.49,d*.49])rod(wood,[0,y,z],[0,y+h+.09,z],.062);
  }
  function roof(A,pal,r,w,d,y,raise,damage){
    const {tri,rod,box}=A,[wood,light,dark,canvas,pale,edge]=pal;
    const p=(u,v,s)=>[u*w-w/2,y+raise*(1-v)+.025*Math.sin(u*19+v*2),s*v*d/2];
    const n=Math.max(6,Math.ceil(w/.46)),m=6;
    for(const s of [-1,1])for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      if(damage&&i>n*.44&&j<3&&s===1)continue;
      const a=p(i/n,j/m,s),b=p((i+1)/n,j/m,s),c=p(i/n,(j+1)/m,s),e=p((i+1)/n,(j+1)/m,s);
      const color=damage?pick([0x4c3b35,0x514539,0x6e5140],r):pick([canvas,canvas,edge,light,pale],r);
      tri(color,a,b,c);tri(color,b,e,c);
      if(j%2===0)rod(damage?0x3f3639:edge,c,e,.025);
    }
    for(const s of [-1,1]){
      rod(dark,p(0,0,s),p(0,1,s),.068);rod(dark,p(1,0,s),p(1,1,s),.068);
      rod(light,p(0,1,s),p(1,1,s),.057);
    }
    for(let i=0;i<n;i++)if(!(damage&&i>n*.44))rod(pale,p(i/n,0,1),p((i+1)/n,0,1),.072);
    for(const s of [-1,1])tri(damage?0x493a33:wood,[s*w/2,y+raise,0],[s*w/2,y,d/2],[s*w/2,y,-d/2]);
    if(!damage)box(dark,-w*.27,y+.28,d*.26,.20,.65,.24);
  }
  function wallHouse(A,pal,r,w,d,y,damaged,store){
    const {box,rod,pole}=A,[wood,light,dark,canvas,pale]=pal;
    const h=store?1.7:2.33,post=damaged?0x483a35:dark;
    const planks=Math.ceil(h/.27);
    for(const sx of [-1,1]){
      for(let i=0;i<planks;i++){
        if(damaged&&sx>0&&i>planks*.35)continue;
        const Y=y+(i+.5)*h/planks;
        box(damaged?pick([0x4d3e37,0x645043],r):pick([wood,wood,light],r),sx*w*.45,Y,0,.13,h/planks-.018,d*.9);
        if(sx<0)box(damaged?0x4d3c35:wood,0,Y,-d*.45,w*.88,h/planks-.018,.13);
        if(sx<0&&i>planks*.10&&i<planks*.77){
          for(const s of [-1,1])box(light,s*w*.31,Y,d*.45,w*.25,h/planks-.022,.10);
        }
      }
      for(const z of [-d*.45,d*.45])box(post,sx*w*.45,y+h/2,z,.17,h,.17);
      rod(light,[sx*w*.45,y,d*.44],[sx*w*.45,y+h*.8,-d*.44],.052);
    }
    for(const s of [-1,1]){
      box(dark,s*w*.125,y+h*.45,d*.47,.11,h*.93,.15);
      box(pale,s*w*.36,y+h*.60,d*.49,w*.18,.38,.07);
      box(dark,s*w*.36,y+h*.60,d*.53,w*.15,.30,.04);
      box(colors.rope,s*w*.36,y+h*.74,d*.54,w*.19,.052,.04);
    }
    box(dark,0,y+h*.91,d*.48,w*.35,.17,.19);
    if(!damaged){
      rod(colors.rope,[-w*.28,y+h*.83,d*.52],[w*.28,y+h*.83,d*.52],.022);
      for(let i=0;i<5;i++)box(i%2?0xa5805e:0xb39c70,(i-2)*w*.09,y+h*.73,d*.54,w*.077,.25,.036,0,0,.13*(i%2?1:-1));
      lamp(A,w*.34,y+h*.90,d*.54);
      // Stone flue and iron cap read from above, even at the gameplay zoom.
      if(!store){
        const x=-w*.27,z=-d*.19
        for(let i=0;i<5;i++)box(i%2?0x725952:0x88766a,x,y+h+.42+i*.18,z,.39,.17,.41)
        box(colors.iron,x,y+h+1.24,z,.48,.12,.49)
        box(0x302733,x,y+h+1.31,z,.29,.04,.32)
      }
      for(const side of [-1,1]){
        const x=side*w*.36
        box(0xf4b95d,x,y+h*.60,d*.55,w*.125,.22,.036)
        box(dark,x,y+h*.60,d*.564,.035,.28,.05)
        box(dark,x,y+h*.60,d*.564,w*.16,.033,.05)
      }
      for(let j=0;j<4;j++)rod(j%2?wood:light,[-w*.4,.26+j*.127,-.21],[-w*.4,.26+j*.127,.39],.08)

    }
    roof(A,pal,r,w*1.04,d*1.04,y+h,store?.57:.81,damaged);
  }
  function buildIntact(T,art,kind,pal,id,radius,damaged=false){
    const r=rng(id+'-geometry'),r0=radius;let w=r0*1.38,d=r0*1.12,y=.15;
    const label=damaged?'Дом сахуров · обугленные балки':'Дом сахуров · лагерь';
    const mesh=art(A=>{
      const {box,pole,rod,bud,cone,tri}=A,[wood,light,dark,canvas,pale,edge]=pal;
      // Footings and regional supplies remain inside the existing collision hull.
      if(!damaged&&['house','lodge','barracks','store','tower','tent'].includes(kind)){
        for(let j=0;j<12;j++){
          const a=tau*j/12+.09*r()
          bud(j%3?colors.stone:dark,Math.sin(a)*r0*.71,.045,Math.cos(a)*r0*.68,.075+.10*r(),.05+.09*r(),.14)
        }
        if(pal===palettes.coast||pal===palettes.mangrove){
          for(let j=0;j<4;j++)rod(colors.rope,[-w*.29,.45,-d*.48],[w*.32,.45+.18*j,-d*.5],.024)
          for(let j=0;j<5;j++)bud(j%2?0xc9583c:0xedc886,w*(j-2)*.13,.53+j*.079,-d*.51,.081,.09,.08)
        }else if(pal===palettes.jungle||pal===palettes.grass){
          for(let j=0;j<9;j++){
            const x=w*(j-4)*.073
            rod(0x647249,[x,.04,-d*.49],[x+.12,.23+r()*.37,-d*.53],.038)
          }
        }
      }
      if(kind==='barracks'){w=r0*1.54;d=r0*.98;}
      if(kind==='tent'){
        deck(A,w,d,.18,pal,r);cloth(A,damaged?[0x493c34,0x645448,dark,0x58473b,0x715c45,0x4c4a46]:pal,r,w*.91,d*.88,Math.max(1.45,r0*.87),.24);
        // Bed roll and pack are tucked inside the covered footprint.
        for(const s of [-1,1]){box(dark,s*w*.29,.36,d*.18,w*.24,.24,d*.42);box(edge,s*w*.29,.50,d*.19,w*.24,.10,d*.25);rod(colors.rope,[s*w*.41,.24,d*.44],[s*w*.46,.05,d*.48],.025);}
        if(!damaged)crate(A,-w*.38,.24,-d*.31,.31,pal);
      }else if(kind==='tower'){
        w=r0*1.12;d=r0*1.06;const h=Math.max(2.6,r0*1.73);
        for(const x of [-w*.42,w*.42])for(const z of [-d*.42,d*.42]){
          pole(damaged?0x4a3733:wood,x,h*.49,z,.13,h,.13);rod(dark,[x,.28,z],[x*.16,h,z*.98],.049);
        }
        if(!damaged){deck(A,w,d,h,pal,r);for(const s of [-1,1]){box(light,s*w*.46,h+.43,0,.075,.09,d);box(light,0,h+.43,s*d*.46,w,.09,.075);}
          // Pegged braces and rope lashings carry the weight of the lookout deck.
          for(const side of [-1,1]){
            for(const z of [-d*.42,d*.42]){
              const x=side*w*.42;
              rod(light,[x,h-.82,z],[x*.33,h-.06,z],.063);
              for(const y of [h-.22,h-.14,.39])pole(0xcaa569,x,y,z,.15,.062,.15);
              box(0x5f5045,x,.135,z,.36,.27,.39)
            }
            rod(wood,[side*w*.42,.4,-d*.42],[side*w*.42,h-.26,d*.42],.06)
          }
          const lid=h+1.52;for(const x of [-w*.43,w*.43])for(const z of [-d*.39,d*.39])pole(wood,x,h+.71,z,.083,1.46,.083);
          roof(A,pal,r,w*1.13,d*1.1,lid,.56,false);lamp(A,-w*.40,h+.95,d*.36);
          for(let k=0;k<8;k++)box(light,0,.24+k*h*.115,d*.44,.65,.075,.09);
          for(const s of [-1,1])rod(wood,[s*.34,.02,d*.46],[s*.34,h+.21,d*.46],.055);
        }else for(let k=0;k<4;k++)box(0x513b33,(r()-.5)*w,.15,(r()-.5)*d,w*.95,.13,.20,0,r()*tau,.08);
      }else if(kind==='crate'){
        crate(A,0,.04,0,r0*1.25,damaged?[0x533d33,0x574739,0x382e2c]:pal);
      }else if(kind==='palisade'){
        for(let i=0;i<7;i++){const x=(i/6-.5)*w;pole(damaged?0x482f2b:wood,x,.67+(i%2)*.035,0,.15,1.34,.15,0,0,damaged?.22*Math.sin(i):0);cone(light,x,1.48,0,.16,.28,.16);}
        for(const h of [.46,1.04])box(dark,0,h,.08,w,.13,.10);
      }else if(kind==='cage'){
        deck(A,w,d,.10,pal,r);const h=1.89;
        for(const x of [-w*.43,w*.43])for(const z of [-d*.43,d*.43])pole(dark,x,h/2+.10,z,.10,h,.10);
        for(let i=0;i<7;i++){const x=(i/6-.5)*w*.83,z=(i/6-.5)*d*.83;pole(colors.iron,x,h/2+.1,-d*.42,.046,h,.046);for(const s of [-1,1])pole(colors.iron,s*w*.43,h/2+.10,z,.046,h,.046);}
        for(const z of [-d*.43,d*.43])box(wood,0,h+.10,z,w,.13,.13);
      }else if(kind==='firepit'){
        for(let i=0;i<10;i++){let a=tau*i/10;bud(i%2?0x74675b:0x62544e,Math.cos(a)*r0*.64,.12,Math.sin(a)*r0*.64,r0*.21,.19,r0*.19)}
        for(const s of [-1,1])rod(dark,[-r0*.49,.14,-s*r0*.41],[r0*.49,.14,s*r0*.41],.095);
      }else{
        deck(A,w,d,y,pal,r);wallHouse(A,pal,r,w*.92,d*.88,y+.11,damaged,kind==='store');
        for(const s of [-1,1]){rod(light,[s*w*.37,.02,d*.42],[s*w*.37,.15,d*.55],.045);box(wood,s*w*.35,.12,d*.42,w*.20,.17,d*.17);}
        if(!damaged){
          crate(A,-w*.33,y+.10,-d*.29,.37,pal);box(edge,w*.28,y+.43,d*.46,.21,.65,.13);
          if(kind==='barracks'){
            // Larger lodging reads differently from the single-room hut:
            // a ruled long roof, communal rack and drying battens.
            for(let j=0;j<7;j++){
              const x=(j/6-.5)*w*.77;
              box(dark,x,y+1.94,d*.48,.07,.07,.16);
              box(j%2?edge:canvas,x,y+1.71,d*.52,.24,.31,.05,0,0,(j-3)*.035);
            }
            rod(light,[-w*.38,y+1.99,d*.51],[w*.38,y+1.99,d*.51],.037);
          }else if(kind==='store'){
            for(let j=0;j<4;j++)box(j%2?light:wood,w*.31,y+.66+.12*j,-d*.21,.13,.09,.43);
            rod(dark,[w*.36,y+.48,-d*.45],[w*.36,y+1.35,-d*.45],.045);
          }
        }
      }
    },label);
    mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
  }
  function ruin(T,art,pal,id,radius,kind){
    const r=rng(id+'-ruin'),w=radius*1.36,d=radius*1.13;
    const mesh=art(A=>{
      const {box,pole,bud,rod,tri}=A;
      // Fixed-ground rubble. Charred material does not borrow the intact mesh's
      // shared material, so destruction never darkens unrelated settlements.
      deck(A,w,d,.045,[0x43332f,0x705345,0x392c2b],r);
      for(let i=0;i<11;i++){
        const a=tau*r(),q=radius*.82*Math.sqrt(r()),x=q*Math.cos(a),z=q*Math.sin(a),s=.22+.23*r();
        bud(pick([0x5d4c44,0x3d3636,0x746357,0x4f413b],r),x,.075+s*.25,z,s,.15+s*.27,s*.69);
        box(pick([0x4f3932,0x795641,0x433235],r),x,.14,z,Math.min(radius*.52,.31+r()*.62),.08+.07*r(),.12,0,r()*tau,.17*Math.sin(a));
      }
      if(['lodge','barracks','store','tower'].includes(kind))for(const s of [-1,1]){
        pole(0x3e3030,w*.39*s,.46,-d*.29,.094,.92,.094,0,0,s*.14);
        rod(0x5f4437,[w*.39*s,.67,-d*.29],[-w*.11,.12,d*.31],.064);
      }
      if(kind==='tent')for(const s of [-1,1])tri(0x6c5747,[s*w*.42,.065,-d*.4],[s*w*.31,.085,d*.38],[s*w*.06,.072,d*.22]);
    },'Развалины лагеря');mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
  }
  function particles(T,id,range){
    const group=new T.Group();group.name='Живой огонь лагеря';group.visible=false;
    const rng0=rng(id+'-fx'),clock={value:0},heat={value:0},spread={value:range};
    const geometry=new T.BufferGeometry(),pos=[],seed=[];
    for(let i=0;i<48;i++){const a=rng0()*tau,r=Math.sqrt(rng0())*.70;pos.push(Math.cos(a)*r,0,Math.sin(a)*r);seed.push(rng0(),rng0(),i<20?0:i<36?1:2)}
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setAttribute('seed',new T.Float32BufferAttribute(seed,3));
    const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock,heat,spread},vertexShader:`
      attribute vec3 seed;uniform float clock,heat,spread;varying vec3 state;
      void main(){float age=fract(clock*(.44+seed.x*.63)+seed.y);float hot=seed.z;
      vec3 p=position*spread;float wave=sin(clock*6.+seed.x*34.+age*13.);
      float h=hot<.5?age*2.7:hot<1.5?age*1.9:age*3.9;
      p.y=.12+sqrt(max(.0,heat))*h*spread*.68;
      p.x+=age*age*spread*(hot<.5?1.1:.42)+.085*wave*spread;
      p.z+=age*age*.29*spread+.07*cos(age*17.+seed.y*26.)*spread;
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      float unit=gl_Position.w<1.1?1.:12./max(5.,gl_Position.w);
      gl_PointSize=clamp(unit*spread*(hot<.5?14.+age*23.:hot<1.5?11.-3.*age:2.4),1.5,72.);
      state=vec3(age,hot,heat);}`,
      fragmentShader:`varying vec3 state;void main(){vec2 v=gl_PointCoord-.5;
      float d=length(v*vec2(1.12,.96)),a=state.x,kind=state.y,str=state.z;
      float q=sin(v.x*18.+a*7.)*sin(v.y*14.-a*5.);d+=q*.055;
      float edge=(1.-smoothstep(.20,.52,d)),fade=smoothstep(.02,.16,a)*(1.-smoothstep(.63,1.,a));
      vec3 c=vec3(.11,.09,.10);float alpha=.40*edge*fade*str;
      if(kind>.5&&kind<1.5){c=mix(vec3(.84,.16,.055),vec3(1.,.72,.24),(1.-smoothstep(.02,.46,d))*(1.-a));alpha=edge*fade*sqrt(str)*.94;}
      else if(kind>1.5){c=vec3(1.,.58,.16);alpha=edge*fade*str;}
      gl_FragColor=vec4(c,alpha);
      #include <colorspace_fragment>
      }`});
    const points=new T.Points(geometry,mat);points.frustumCulled=false;points.renderOrder=10;group.add(points);
    const planeGeometry=new T.PlaneGeometry(2,2),glow=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock,heat},vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 q;uniform float clock,heat;void main(){float glow=exp(-4.3*dot(q,q))*(1.-smoothstep(.59,1.,length(q)));float pulse=.88+.12*sin(clock*7.4)+.065*sin(clock*13.);gl_FragColor=vec4(vec3(.86,.29,.085),glow*.23*pulse*heat);}`});
    const patch=new T.Mesh(planeGeometry,glow);patch.rotation.x=-Math.PI/2;patch.position.y=.045;patch.scale.setScalar(range*1.28);patch.renderOrder=9;group.add(patch);
    return {group,tick(dt,power){group.visible=power>.003;clock.value+=Math.min(.1,Math.max(0,dt||0));heat.value=clamp(power)},dispose(){group.removeFromParent();geometry.dispose();mat.dispose();planeGeometry.dispose();glow.dispose()}};
  }
  function fragments(T,id,radius,pal){
    // A one-shot, purely rendered cloud of splitting slats and shingles.
    // Settles inside the object footprint; no colliders, damage or game rules.
    const r=rng(id+'-fall'),count=22,geo=new T.BoxGeometry(1,1,1),
      mat=new T.MeshLambertMaterial(),mesh=new T.InstancedMesh(geo,mat,count),obj=new T.Object3D(),rows=[];
    mesh.name='Обваливающиеся обломки';mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    for(let i=0;i<count;i++){
      const a=r()*tau,scale=.3+.7*r(),dist=radius*(.29+.58*r());
      rows.push({a,dist,offset:radius*.26*r(),height:.8+radius*(.14+.27*r()),spin:(.7+r()*1.7)*(i%2?1:-1),phase:r(),scale});
      mesh.setColorAt(i,new T.Color(pick([pal[0],pal[1],0x423431,0x6a4e40],r)));
    }
    let elapsed=0;
    function tick(dt){
      elapsed+=Math.max(0,dt||0);
      for(let i=0;i<count;i++){
        const s=rows[i],u=clamp(elapsed/(.59+.35*s.phase));
        const R=s.offset+(s.dist-s.offset)*u*(2-u);
        obj.position.set(Math.sin(s.a)*R,.10+s.height*(1-u)**1.37+.24*Math.sin(Math.PI*u),Math.cos(s.a)*R);
        obj.rotation.set(s.spin*u*4.4,s.a+s.spin*u*2.7,s.spin*u*5.2);
        // Fragments merge visually with existing grounded ruin at the end.
        const k=1-clamp((u-.83)/.17);obj.scale.set(s.scale*.33*k,s.scale*.085*k,s.scale*.16*k);
        obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
      return elapsed<.95;
    }
    tick(0);
    return {mesh,tick,dispose(){mesh.removeFromParent();geo.dispose();mat.dispose();mesh.dispose()}};
  }
  const burningLights=new Map();
  function lightSources(receiver){
    if(!receiver||!burningLights.size)return [];
    const nearest=[];
    for(const [root,row] of burningLights){
      let visible=true;
      for(let o=root;o;o=o.parent)if(!o.visible){visible=false;break}
      if(!visible||!root.parent)continue;
      root.getWorldPosition(row.position);
      const q=row.position,d2=(q.x-receiver.x)**2+(q.z-receiver.z)**2;
      if(d2>43*43)continue;
      nearest.push({x:q.x,y:q.y+row.height,z:q.z,power:row.power,d2});
    }
    return nearest.sort((a,b)=>a.d2-b.d2).slice(0,3);
  }
  function buildStructure(T,art,kind,variant,id,radius=2){
    radius=clamp(Number(radius)||2,.35,5);kind=types[kind]||kind;
    const root=new T.Group(),pal=palettes[variant]||palettes.grass;
    root.name='Лагерь сахуров · '+kind;
    const intact=buildIntact(T,art,kind,pal,id,radius);root.add(intact);
    // Unvisited healthy camps do not allocate two invisible variations.
    let burned=null,debris=null,fire=null,fall=null,previous=null,transition=0,disposed=false;
    root.userData.updateVisual=(dt,state={})=>{
      if(disposed)return;
      const d=clamp(Number(state.damage)||0),repair=typeof state.rebuilding==='number'?clamp(state.rebuilding):state.rebuilding?.5:0;
      const broken=state.destroyed??(d>=1);
      if(broken&&previous===false){
        transition=.65;fall?.dispose();fall=fragments(T,id,radius,pal);root.add(fall.mesh);
      }
      previous=broken;transition=Math.max(0,transition-Math.max(0,dt||0));
      const building=repair>0&&repair<1;
      intact.visible=!broken&&!building&&d<.54||repair>=1;
      const showBurned=!intact.visible&&(!broken||building&&repair>.48),showDebris=broken&&(!building||repair<=.48)&&!intact.visible;
      if(showBurned&&!burned){burned=buildIntact(T,art,kind,pal,id,radius,true);root.add(burned)}
      if(showDebris&&!debris){debris=ruin(T,art,pal,id,radius,kind);root.add(debris)}
      if(burned)burned.visible=showBurned;if(debris)debris.visible=showDebris;
      if(fall&&(!broken||!fall.tick(dt))){fall.dispose();fall=null}
      // Model state transitions do not modify colliders or damage. The ruined
      // shell remains at the correct map location until authoritative rebuild.
      if(state.burning||transition>.001){
        const power=state.burning?Math.max(.24,1-d*.38):transition*.62;
        if(!fire){fire=particles(T,id,radius);root.add(fire.group)}
        fire.tick(dt,power);
        if(!burningLights.has(root))burningLights.set(root,{position:new T.Vector3(),height:Math.min(1.7,radius*.53),power:0});
        burningLights.get(root).power=power;
      }else if(fire){fire.dispose();fire=null;burningLights.delete(root)}
    };
    root.userData.disposeVisual=()=>{if(disposed)return;disposed=true;burningLights.delete(root);fire?.dispose();fall?.dispose();fire=fall=null;for(const m of [intact,burned,debris])m?.traverse(o=>{if(o.geometry)o.geometry.dispose()});root.removeFromParent()};
    root.userData.radius=radius;root.userData.kind=kind;root.userData.variant=variant;
    return root;
  }
  function create(T,scene,art,ground){
    const objects=new Set();
    return {make(kind,o={}){
      const r=Number.isFinite(o.radius)?o.radius:Math.max(.45,Math.hypot((o.width||3)*.5,(o.depth||3)*.5));
      const root=buildStructure(T,art,kind,o.variant,o.id??o.seed??kind,r);
      root.position.set(Number(o.x)||0,Number.isFinite(o.y)?o.y:ground?.(o.x,o.z)||0,Number(o.z)||0);root.rotation.y=Number(o.angle)||0;
      if(Number.isFinite(o.scale))root.scale.setScalar(o.scale);
      scene.add(root);objects.add(root);
      return {root,update:(dt,state)=>root.userData.updateVisual(dt,state),dispose(){objects.delete(root);root.userData.disposeVisual()}};
    },tick(){},dispose(){for(const o of objects)o.userData.disposeVisual();objects.clear()}};
  }
  function createRaidEffects(T,scene){
    // Short, bounded visual-only events; no simulated damage, fire spread,
    // or collision. Sustained fire lives on the structure state above.
    const live=[];let serial=0;
    function emit(position,radius,life,power){
      if(!position||!Number.isFinite(position.x+position.y+position.z))return null;
      if(live.length>=12)live.shift().fx.dispose();
      const fx=particles(T,'raid-'+(++serial),clamp(Number(radius)||1,.35,5));fx.group.position.copy(position);scene.add(fx.group);fx.tick(0,power);
      const q={fx,age:0,life,power};live.push(q);return q;
    }
    return {ignite:(p,r)=>emit(p,r,1.65,.85),destroy:(p,r)=>emit(p,r,.75,1.),tick(dt){for(let i=live.length-1;i>=0;i--){const o=live[i];o.age+=Math.min(.1,Math.max(0,dt||0));if(o.age>=o.life){o.fx.dispose();live.splice(i,1);continue}o.fx.tick(dt,o.power*(1-o.age/o.life))}},dispose(){for(const o of live)o.fx.dispose();live.length=0}};
  }
  global.FieldCampArt=Object.freeze({buildStructure,create,palettes,lightSources});global.createRaidEffects=createRaidEffects;
})(globalThis);
