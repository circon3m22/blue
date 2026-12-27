// Exposed, south-facing limestone. The same bedding direction controls the
// native height field, outcrops and the fissures running down to the sea.
globalThis.CapeWilds=(()=>{
  const {sin,cos,hypot,abs,min,max,floor,PI}=Math,tau=2*PI;
  const smooth=t=>(t=min(1,max(0,t)))*t*(3-2*t);
  const fields=[[872,1010,2552,2724],[1238,1371,2577,2700]];
  function weight(x,z){
    if(x<1100)return smooth((1-hypot((x-942-.38*(2656-z))/64,(z-2656)/68)) *4)
      *smooth((1010-x)/15);
    return smooth((1-hypot((x-1303+.26*(2638-z))/65,(z-2638)/61))*4);
  }
  const ridge=(x,z)=>sin(x*.35-z*.127+.51*sin(z*.32))+.54*cos(z*.43+x*.11)+.28*sin(x*.93+z*.44);
  function grade(x,z,y){
    const w=weight(x,z);
    if(!w)return y;
    const r=ridge(x,z),rock=1.6*smooth((r+.35)*1.6)+.46*r-.85;
    let h=y+rock*smooth((y+1.6)/4)+.48*r;
    if(x<1100){
      // A saddle over the dry passage, a second rise above its blind branch.
      for(const [a,b,u,v,t] of [[935,2679,24,17,14.4],[941,2668,19,17,15.8],[948,2681,15,12,12.4]]){
        const d=hypot((x-a)/u,(z-b)/v);
        h=max(h,(t+.95*r)*smooth((1-d)*1.43));
      }
    }else{
      const u=(2*(x-1306.1)+9*(z-2638.1))/Math.sqrt(85),d=(9*(x-1306.1)-2*(z-2638.1))/Math.sqrt(85);
      h+=smooth((12-abs(d+.6*r))/9)*smooth((34-abs(u))/14)*(1.26+r*.72);
    }
    return y+(h-y)*w*smooth((y+2.4)/2.3);
  }
  function paint(p,cn,k,x,z,w,step){
    const h=cn[k],a=weight(x,z)*smooth((h+.08)/1.8);
    if(!a)return;
    const r=ridge(x,z),s=hypot(cn[k+1]-cn[k-1],cn[k+w]-cn[k-w])/(2*step);
    const stone=smooth((s+.095*r-.27)/.54),dry=smooth(.4+.4*sin(.2*z+.12*x)+.13*r);
    const grass=[88+48*dry,121+20*dry,72+7*dry],bed=[151,136,115];
    for(let i=0;i<3;i++){
      const c=grass[i]+(bed[i]-grass[i])*stone+7*r;
      p[4*k+i]+=(c-p[4*k+i])*a*(.48+.43*stone);
    }
  }
  const rand=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function band(tri,c,a,b,d,e){tri(c,a,b,d);tri(c,d,b,e)}
  // Split ledges with a rolled lip, fracture planes, a thin pale seam and
  // a weathered crown. All rings share a hold on the same fault lines.
  function ledge({tri},x,y,z,rx,rz,h,angle,seed,wet=false){
    const rnd=rand(seed),n=h>1.3?11:7,c=cos(angle),s=sin(angle);
    const base=Array.from({length:n},(_,i)=>{
      const a=(i+.45*rnd())*tau/n,r=.87+.2*rnd();
      return [cos(a)*r,sin(a)*r,rnd()-.5];
    });
    const ink=wet?[0x39464d,0x596460,0x798075,0x878678,0x575958,0x85857a,0xa9a390]:
      [0x554948,0x806860,0xa48a75,0xc3ac8e,0x756052,0xab9178,0xcaba98];
    const rows=h>1.3?[[0,.81,0],[.19,1,1],[.51,.94,2],[.565,.89,3],[.6,.89,4],[.63,1,5],[.9,.92,6],[1,.68,6]]:
      [[0,.81,1],[.35,1,2],[.78,.85,5],[1,.54,6]];
    let last;
    for(const [t,r,k] of rows){
      const row=base.map(([u,v,f])=>{
        const U=rx*(u*r+.14*t+.046*rnd()),V=rz*(v*r-.1*t+.045*rnd());
        return [x+c*U-s*V,y+h*t+min(h,rx)*(.13*u+.15*f+.025*rnd()),z+s*U+c*V];
      });
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        if(last)band(tri,ink[k]-(rnd()<.3?0x090807:0),last[i],row[i],last[j],row[j]);
        if(t===0||t===1)tri(ink[t?6:0],row[i],row[j],[x,y+h*t,z]);
      }
      last=row;
    }
  }
  // Individually folded blades, with a warmer second face toward the sun.
  function tuft({tri},x,y,z,s,seed,flowers=false){
    const rnd=rand(seed),pal=[[0x256353,0x67a470],[0x587737,0xa4b94f],[0x76853a,0xd4c867],[0x305f44,0x7d9940]][seed&3];
    for(let i=0;i<11;i++){
      const a=i*2.4+seed,c=cos(a),d=sin(a),r=s*(.26+.53*rnd()),h=s*(.3+.74*rnd()),w=s*(.045+.085*rnd());
      const P=[x,y-.08,z],B=[x+c*r*.46,y+h*.68,z+d*r*.46],tip=[x+c*r+.16*s,y+h*(i%3?.86:.33),z+d*r];
      for(const j of [-1,1]){
        const v=[B[0]+j*w*d,B[1]-.06*s,B[2]-j*w*c];
        tri(pal[0],P,v,B);tri(pal[j>0?1:0],B,v,tip);
      }
      if(flowers&&i%3===0){
        const [u,v,q]=tip,b=.094*s;
        for(let l=0;l<5;l++){
          const a=l*tau/5;
          tri(seed%3?0xff9951:0xf16a77,[u,v,q],[u+b*cos(a),v+b*.44,q+b*sin(a)],[u+b*cos(a+1.2),v+b*.75,q+b*sin(a+1.2)]);
        }
      }
    }
  }
  function vine({tri},x,y,z,h,seed){
    const rnd=rand(seed),n=Math.ceil(h*8);
    let p=[x,y,z];
    for(let i=1;i<=n;i++){
      const t=i/n,s=(i%2?1:-1)*(.13+.21*rnd())*(1-t*.58),q=[x+.09*sin(i*.58),y-h*t,z+.1*t];
      tri(0x465330,p,q,[p[0]+.03,p[1],p[2]+.025]);
      const tip=[q[0]+s*.43,q[1]-abs(s),q[2]+s],k=[q[0]+s*.6,q[1]-.04,q[2]+s*.36];
      tri(i%3?0x668634:0x9dae49,p,k,tip);tri(0x38582f,p,q,tip);
      p=q;
    }
  }
  // Overlapping groups of broad sea-grape leaves. Smaller leaves follow
  // the exposed edge, ochre tips break up the shaded foliage underneath.
  function scrub({tri},x,y,z,s,seed){
    const rnd=rand(seed);
    for(let i=0;i<42;i++){
      const a=i*2.399+seed,d=rnd(),u=cos(a),v=sin(a),h=.41+.66*(1-d*d)+.32*rnd();
      const p=[x+u*d*s*.53,y+s*h*.52,z+v*d*s*.53];
      const q=[x+u*d*s,y+s*h,z+v*d*s],w=s*(.11+.18*rnd());
      const b=[q[0]+u*w,q[1]+w*.22,q[2]+v*w];
      const tip=[q[0]+u*w*1.72,q[1]-w*.25,q[2]+v*w*1.72];
      const col=d>.76?[0x274938,0x437141]:h>1.16?[0x779136,0xb7bd54]:[0x346436,0x709539];
      for(const sign of [-1,1]){
        const edge=[q[0]+v*w*sign,q[1]-.14*w,q[2]-u*w*sign];
        tri(0x2d5235,[x,y-.14,z],p,edge);
        tri(col[0],p,b,edge);tri(col[sign===1?1:0],edge,b,tip);
      }
    }
  }
  function palm({tri},x,y,z,h,a,seed){
    const rnd=rand(seed),u=cos(a)*h*.32,v=sin(a)*h*.32;
    const trunk=t=>[x+u*t*(2-t),y+h*t,z+v*t*(2-t)];
    let prev;
    for(let i=0;i<=15;i++){
      const t=i/15,[X,Y,Z]=trunk(t),r=h*(.035-.016*t+.018*Math.exp(-14*t));
      const row=Array.from({length:7},(_,j)=>[X+r*cos(j*tau/7),Y,Z+r*sin(j*tau/7)]);
      if(prev)for(let j=0;j<7;j++){
        const k=(j+1)%7;
        band(tri,[0x614633,0x977150,0x896340][i%3],prev[j],prev[k],row[j],row[k]);
      }
      prev=row;
    }
    const [X,Y,Z]=trunk(1);
    for(let j=0;j<14;j++){
      const a=2.4*j+seed,c=cos(a),d=sin(a),l=h*(.28+.23*rnd()),k=.9-j*.096;
      const at=t=>[X+c*l*t+.1*l*t*t,Y+l*(k*t-.85*t*t),Z+d*l*t];
      const pal=j<6?[0x679333,0x8cb343,0xb0be54]:[0x285e39,0x477f35,0x669038];
      for(let i=0;i<10;i++){
        const t=i/10,p=at(t),q=at(t+.1),w=l*(.05+.19*sin(PI*t))*(.8+.28*rnd());
        for(const m of [-1,1]){
          const leaf=[q[0]-m*d*w+c*w*.42,q[1]-w*(.34+.48*rnd()),q[2]+m*c*w+d*w*.42];
          tri(pal[(i+j+(m+1)/2)%3],p,q,leaf);
          tri(pal[0],p,leaf,[p[0]-m*d*w*.44,p[1]-w*.16,p[2]+m*c*w*.44]);
        }
      }
    }
  }
  // Tileable pigment for both cliffs. Bake the joint network once, with
  // pale chipped rims and fine salt pits. No per-fragment noise or lights.
  let stone;
  function limestone(T){
    const n=256,bytes=new Uint8ClampedArray(n*n*4),rnd=rand(82491);
    const cells=Float32Array.from({length:64*64},rnd);
    function noise(x,y,f){
      x*=f;y*=f;
      const i=floor(x),j=floor(y),u=smooth(x-i),v=smooth(y-j);
      const at=(a,b)=>cells[(a&(f-1))+64*(b&(f-1))];
      return ((1-u)*at(i,j)+u*at(i+1,j))*(1-v)+((1-u)*at(i,j+1)+u*at(i+1,j+1))*v;
    }
    for(let i=0;i<n*n;i++){
      const u=(i%n)/n,v=floor(i/n)/n;
      const a=noise(u,v,4),b=noise(u,v,16),g=noise(u,v,64);
      const w=.029*a+.008*b+.003*g,y=v+w+.024*sin(tau*u);
      const joint=abs(sin(tau*(2*u+v+3*w+.08*sin(tau*v))));
      const seam=abs(sin(tau*(y*3+u)));
      const fissure=min(joint+.28*smooth((b-.51)*5),seam+.2*smooth((a-.34)*6));
      const pore=(rnd()-.5)*36+26*(g-.5),salt=b>.81&&g>.45;
      const shade=191+63*(a-.5)+38*(b-.5)+pore+9*sin(41*tau*y)+
        (fissure<.052?-88:fissure<.109?28:0)+(salt?24:0);
      const moss=smooth((a*.57+b*.32+g*.11-.65)*8);
      bytes.set([shade-35*moss,shade+7*moss,shade+10-58*moss,255],i*4);
    }
    const map=new T.DataTexture(new Uint8Array(bytes.buffer),n,n);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.NearestFilter;map.needsUpdate=true;
    return map;
  }
  // Project the runner onto the same plane as each outcrop. Cut only
  // foreground fragments within the sightline. Keep shadows and the rest
  // of the arch intact, even directly underneath the keystone.
  const focus={value:null};
  function sightline(shader){
    shader.uniforms.capeFocus=focus;
    shader.fragmentShader='uniform vec4 capeFocus;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(capeFocus.w>0.){
        vec3 delta=(viewMatrix*vec4(capeFocus.xyz,1.)).xyz+vViewPosition;
        if(delta.z<-.38){
          float rim=smoothstep(1.48,3.54,length(delta.xy));
          float dither=fract(dot(floor(gl_FragCoord.xy),vec2(.375,.5625)));
          if(rim<=dither)discard;
        }
      }`);
  }
  function weather(T,...meshes){
    stone??=limestone(T);focus.value??=new T.Vector4();
    for(const mesh of meshes){
      const geo=mesh.geometry,{position:p,normal:n,color:c}=geo.attributes,uv=new Float32Array(p.count*2);
      for(let i=0;i<p.count;i++){
        const x=p.getX(i)-1100,y=p.getY(i),z=p.getZ(i)-2650;
        const top=abs(n.getY(i))>.73;
        uv[2*i]=(top||abs(n.getZ(i))>.66?x:z)/6.7;
        uv[2*i+1]=(top?z:y-.083*x-.041*z)/6.7;
        c.setXYZ(i,1.22*c.getX(i),1.22*c.getY(i),1.22*c.getZ(i));
      }
      geo.setAttribute('uv',new T.BufferAttribute(uv,2));
      mesh.material=mesh.material.clone();
      mesh.material.map=stone;mesh.material.onBeforeCompile=sightline;
    }
  }
  // Only clear the stock canopy on the promontories proper.
  function reserved(x,z,pad=0){
    return (x<1100?z>2614-pad:z>2593-pad)&&weight(x,z)>.44;
  }
  const solids=[];
  let ray;
  const obstacles=[];
  function cameraRock(T,...meshes){
    ray??=new T.Raycaster();
    obstacles.push(...meshes);
  }
  // An orbiting camera can reach the far side of the arch even while
  // both the player and camera endpoints are in open air.
  function orbit(p,target,eye){
    if(!ray||hypot(p.x-1306,p.z-2638)>28&&hypot(p.x-937,p.z-2678)>31)return;
    const d=ray.ray.direction.subVectors(eye,target);
    ray.far=d.length();ray.near=.48;
    ray.ray.origin.copy(target);d.normalize();
    const [hit]=ray.intersectObjects(obstacles,false);
    if(hit)eye.copy(target).addScaledVector(d,max(.46,hit.distance-.21));
  }
  function register(x,z,rx,rz,a,top){
    solids.push({x,z,rx:rx+.26,rz:rz+.26,c:cos(a),s:sin(a),top});
  }
  function contact(p){
    if(p.z<2584||p.capeLayer==='lower'||(p.x>1020&&p.x<1220))return;
    for(const q of solids){
      if(p.y>q.top||abs(p.x-q.x)+abs(p.z-q.z)>2*(q.rx+q.rz))continue;
      const x=p.x-q.x,z=p.z-q.z,u=x*q.c+z*q.s,v=z*q.c-x*q.s;
      const r=hypot(u/q.rx,v/q.rz);
      if(r>=1)continue;
      const U=r?u/r:q.rx,V=r?v/r:0;
      p.x=q.x+U*q.c-V*q.s;p.z=q.z+U*q.s+V*q.c;
    }
  }
  function build(T,scene,art,ground){
    const groups=[];
    // Spatial batches keep the little rosettes off the distant draw list.
    for(const [side,[x0,x1,z0,z1]] of fields.entries()){
      const rnd=rand(1931+side),objects=[[],[]];
      const trail=side?CapeEast.fullRoute:[...CapeExplore.westApproach,...CapeWest.path];
      const dist=(x,z)=>{
        let d=1e5;
        for(let i=1;i<trail.length;i++){
          const [a,b]=trail[i-1],u=trail[i][0]-a,v=trail[i][1]-b;
          const t=max(0,min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)));
          d=min(d,hypot(x-a-u*t,z-b-v*t));
        }
        return d;
      };
      function clear(x,z,r){
        if(!reserved(x,z)||dist(x,z)<1.9+r)return false;
        if(side){
          const dx=x-1306.1,dz=z-2638.1;
          if(abs(dx*CapeEast.arch.v-dz*CapeEast.arch.u)<5+r&&abs(dx*CapeEast.arch.u+dz*CapeEast.arch.v)<18+r)return false;
          return !CapeEast.reserved(x,z,r*.9);
        }
        return !CapeWest.reserved(x,z,r)&&!CapeWest.cavity(x,z);
      }
      for(let j=0;j<310;j++){
        const x=x0+rnd()*(x1-x0),z=z0+rnd()*(z1-z0),y=ground(x,z);
        const slope=hypot(ground(x+1,z)-ground(x-1,z),ground(x,z+1)-ground(x,z-1))*.5;
        if(y< -1.65||y>1.4&&slope<.72||!clear(x,z,1.3))continue;
        const a=-.42+.5*(rnd()-.5),r=1.18+2.64*rnd(),h=.22+r*(.08+min(.46,slope*.27));
        if(!clear(x,z,r)||solids.some(q=>hypot(x-q.x,z-q.z)<r*.82))continue;
        objects[0].push(api=>{
          ledge(api,x,y-h-1,z,r,.61*r,2*h+1,a,j+183,y<1.6);
          ledge(api,x+.68*r,y-h-1,z+.28*r,.69*r,.37*r,1.57*h+1,a,j+315,y<1.6);
        });
        if(y+h>.14)register(x,z,r,.65*r,a,y+.89*h);
      }
      for(let i=0;i<570;i++){
        const x=x0+rnd()*(x1-x0),z=z0+rnd()*(z1-z0),y=ground(x,z);
        if(y<1.3||!clear(x,z,1.45)||abs(ground(x+1,z)-ground(x-1,z))>1.25)continue;
        if(side&&abs(z-2638)<10&&abs(x-1306)<30||solids.some(q=>hypot(x-q.x,z-q.z)<q.rx+2.14))continue;
        const h=5.1+3.8*rnd(),a=PI*rnd();
        objects[0].push(api=>palm(api,x,y-.32,z,h,a,i));
        register(x,z,.29,.29,0,y+h);
      }
      for(let i=0;i<1200;i++){
        const x=x0+rnd()*(x1-x0),z=z0+rnd()*(z1-z0);
        if(!reserved(x,z)||!clear(x,z,0)||ground(x,z)<.71||solids.some(q=>hypot(x-q.x,z-q.z)<q.rx*.69))continue;
        for(let j=0;j<4;j++){
          const X=x+1.9*rnd()-1,Z=z+1.9*rnd()-1,Y=ground(X,Z),s=.3+.65*rnd();
          if(Y<.58||dist(X,Z)<1.68||abs(ground(X+.5,Z)-ground(X-.5,Z))>1.25)continue;
          objects[1].push(api=>tuft(api,X,Y-.045,Z,s,i+j%2,i%5===0));
        }
      }
      // Windbreaks follow sheltered hollows and frame the trail openings.
      for(let j=0;j<390;j++){
        const x=x0+rnd()*(x1-x0),z=z0+rnd()*(z1-z0),y=ground(x,z);
        if(y<1.6||!clear(x,z,.43)||ridge(x,z)>.66||abs(ground(x,z+.6)-ground(x,z-.6))>1.6)continue;
        const s=.62+rnd()*.94;
        objects[0].push(api=>scrub(api,x,y-.26,z,s,j));
      }
      for(const [x,z,r] of side?[[1299,2641.9,1.35],[1298,2633,1],[1312,2641,1.25],[1310,2633,1.15],
        [1317,2636,1.1],[1294,2636,1.4],[1324,2624,1.11],[1315,2636,1.5]]:
        [[958,2676,1.25],[949,2676,1.3],[950,2682.6,.88],[955,2672,1.24],[944,2689,1.1],
         [921,2678,1.24],[919,2669,1.04],[959,2667,1.5],[965,2672,1.42]]){
        objects[0].push(api=>scrub(api,x,ground(x,z)-.12,z,r,x));
        for(let i=0;i<15;i++){
          const a=i*2.39,X=x+cos(a)*r*1.25,Z=z+sin(a)*r;
          if(dist(X,Z)>1.24)objects[1].push(api=>tuft(api,X,ground(X,Z)-.045,Z,.48+.4*sin(i)**2,x+i,i%2));
        }
      }
      for(const [k,list] of objects.entries()){
        const mesh=art(api=>list.forEach(draw=>draw(api)),k?'Мысы · морские лилии и агавы':'Мысы · сланец и кокосовые рощи');
        if(!k)weather(T,mesh);
        mesh.castShadow=!k;scene.add(mesh);groups.push({mesh,side,k});
      }
    }
    return (p,cam,t,walking)=>{
      const v=p||cam?.position;
      const fixed=walking&&cam?.isOrthographicCamera&&!!p;
      const cut=fixed&&CapeExplore.underground(p);
      if(fixed&&!cut)focus.value.set(p.x,p.y+.74,p.z,1);
      else focus.value.w=0;
      for(const {mesh,side,k} of groups){
        mesh.visible=!!v&&(side||!cut)&&hypot(v.x-(side?1305:942),v.z-(side?2638:2660))<(k?153:430);
      }
    };
  }
  return {cameraRock,orbit,weather,fields,paint,grade,reserved,ledge,band,tuft,palm,vine,register,contact,build,reset:()=>{solids.length=obstacles.length=0}};
})();
