// North shoulder of the pass. Local metres, +z downhill toward the south gate.
function cedarPlan(){
  const X=1080,Z=1827,name="Кедровый Звон";
  const {min,max,abs,hypot,sin,cos,PI}=Math;
  const smooth=t=>(t=min(1,max(0,t)),t*t*(3-2*t));
  const plots=[
    // type, centre, frontage, depth, quarter turns, trim, eave height
    ["Дом старейшин",-4,-13,10,7,0,0x96402e,5.25],
    ["Красильня",10,-14,7,6,0,0x275764,3.35],
    ["Травница",20,-9,6,6,-1,0x496047,3.04],
    ["Горная кузня",13,14,8,7,2,0x7e3432,3.92],
    ["Постоялый двор",-1,16,10,7,2,0x286268,5.14],
    ["Пекарня",-15,13,7,6,2,0x934135,3.31],
    ["Мастерская саней",-23,3,7,6,1,0x35616b,3.64],
    ["Сторожка",-21,-11,6,7,1,0x9d4c32,4.14],
    ["Ткацкая",-12,-21,6,5,0,0x865040,3.06],
    ["Дровосек",3,-23,6,5,0,0x42635e,3.52]
  ];
  const houses=plots.map(([label,x,z,w,d,q,trim,H],i)=>{
    const a=PI*q/2,c=Math.round(cos(a)),s=Math.round(sin(a));
    return {i,label,x,z,w,d,a,trim,H,c,s,r:w/2,l:d/2,
      u:c?w/2:d/2,v:c?d/2:w/2,door:[x+s*d/2,z+c*d/2]};
  });
  const lanes=[
    [[38,0],[32,3],[24,4],[12,4],[4,2],[-7,1],[-14,3],[-20,3]],
    [[39,22],[31,14],[27,8],[24,4]],
    [[-14,10],[-14,3],[-14,-7],[-13,-14],[-12,-18]],
    [[-14,-7],[-4,-6],[5,-6],[11,-7],[17,-9]],
    [[-15,8],[-4,9],[3,8],[12,8],[19,5]],
    [[-4,-10],[-4,-6],[-5,1],[-4,9]],
    [[10,-11],[11,-7],[12,4],[12,8],[13,11]],
    [[-1,13],[-1,8]], [[-15,10],[-15,8]],
    [[-18,-11],[-14,-10]],[[3,-20],[4,-17],[5,-6],[5,2]],
    [[-12,-18],[-9,-18],[4,-17]]
  ];
  const segments=lanes.flatMap((l,i)=>l.slice(1).map(([b,d],j)=>{
    const [a,c]=l[j],dx=b-a,dz=d-c;
    return {a,c,dx,dz,inv:1/(dx*dx+dz*dz),r:i<2?1.77:i<7?1.35:1};
  }));
  function path(x,z){
    let best=hypot(x+.3,z*.95)-6.4;
    for(const {a,c,dx,dz,inv,r} of segments){
      const t=max(0,min(1,((x-a)*dx+(z-c)*dz)*inv));
      best=min(best,hypot(x-a-dx*t,z-c-dz*t)-r);
    }
    return best;
  }
  const near=(x,z,r=0)=>x>X-30-r&&x<X+28+r&&z>Z-29-r&&z<Z+22+r;
  const reserved=(x,z)=>near(x,z,1)||near(x,z,14)&&path(x-X,z-Z)<1.9;
  const grade=(x,z)=>58.7-.196*x+.116*z+.32*sin(x*.195+z*.13);
  function shape(cn,x0,z0,step,width){
    for(const h of houses)h.y=grade(...h.door);
    for(let i=Math.floor((X-39-x0)/step);i<(X+40-x0)/step;i++)
      for(let j=Math.floor((Z-37-z0)/step);j<(Z+32-z0)/step;j++){
        const x=x0+i*step-X,z=z0+j*step-Z,k=i+j*width;
        const weight=smooth((x+38)/10)*smooth((36-x)/11)*smooth((z+35)/9)*smooth((30-z)/10);
        if(!weight)continue;
        let y=grade(x,z),ceiling=Infinity;
        for(const h of houses){
          const d=max(abs(x-h.x)-h.u,abs(z-h.z)-h.v);
          if(d<1.6)ceiling=min(ceiling,h.y+.018);
          if(d<5)y+=(h.y-y)*smooth((5-d)/3.43);
        }
        // Keep the fire ring and the sentry platform level.
        for(const [a,b,r] of [[0,0,3.5],[-10,-2,2.52],[23,4,2.8]])
          y+=(grade(a,b)-y)*smooth((r+2.7-hypot(x-a,z-b))/2.7);
        cn[k]+=(min(ceiling,y)-cn[k])*weight;
      }
  }
  function pave(pixels,surface,k,x,z){
    if(!near(x,z,14))return;
    x-=X;z-=Z;
    const d=path(x,z)+.13*sin(3*x-5*z),t=smooth((.74-d)/1.07);
    if(!t)return;
    const sand=(d<-.12?[204,173,128]:[164,127,95]);
    for(let i=0;i<3;i++)pixels[k*4+i]+=t*(sand[i]-pixels[k*4+i]);
    surface[k*4]*=1-t;surface[k*4+1]*=1-t;surface[k*4+2]=max(surface[k*4+2],255*t);
  }
  return {X,Z,name,houses,lanes,near,reserved,shape,pave,path};
}

function createCedar(T,scene,art,plan,api){
  const {X,Z,houses,name}=plan,{sin,cos,hypot,abs,min,max,PI}=Math;
  const at=(x,z)=>api.floor(X+x,Z+z);
  const wood=0x663928,bark=0x412a28,pine=0xa96036,honey=0xd3904d,iron=0x32353e,
    stone=0x80716a,cream=0xffe6b5,amber=0xffb03f,red=0x943332,gilt=0xe6a348,
    slates=[0x394251,0x4c5564,0x57616a,0x405361],tiles=[0xa4462d,0xbc5833,0x913629,0x9e442f];
  let seed=938712;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(rand()*a.length)];
  const root=new T.Group(),streets=new T.Group(),warband=new T.Group();
  scene.add(root,warband);root.position.set(X,0,Z);root.name=name;root.add(streets);
  const walls=[],smoke=[];
  function wall(x,z,w,d,top,base=0){
    walls.push({x,z,r:w/2,l:d/2,top,base});
  }
  function localWall(h,x,z,w,d,top){
    wall(h.x+x*h.c+z*h.s,h.z+z*h.c-x*h.s,h.c?w:d,h.c?d:w,h.y+top);
  }
  function contact(p,r=.32){
    if(!plan.near(p.x,p.z,5))return;
    let x=p.x-X,z=p.z-Z;
    for(const b of walls){
      if(p.y>b.top||p.y+1.35<b.base)continue;
      const dx=x-b.x,dz=z-b.z,u=b.r+r-abs(dx),v=b.l+r-abs(dz);
      if(u>0&&v>0){if(u<v)x+=Math.sign(dx||1)*u;else z+=Math.sign(dz||1)*v}
    }
    p.x=x+X;p.z=z+Z;
  }
  function trace(a,b,lift=0){
    if(max(a.x,b.x)<X-31||min(a.x,b.x)>X+31||max(a.z,b.z)<Z-31||min(a.z,b.z)>Z+25)return 1;
    let hit=1;
    const x=a.x-X,z=a.z-Z,dx=b.x-a.x||1e-8,dz=b.z-a.z||1e-8,dy=b.y-a.y||1e-8;
    for(const w of walls){
      const u=(w.x-w.r-x)/dx,v=(w.x+w.r-x)/dx,m=(w.z-w.l-z)/dz,n=(w.z+w.l-z)/dz,
        t=(w.top-a.y-lift)/dy,s=(w.base-a.y-lift)/dy;
      const enter=max(0,min(u,v),min(m,n),min(t,s)),exit=min(hit,max(u,v),max(m,n),max(t,s));
      if(enter<exit)hit=enter;
    }
    return hit;
  }
  function room(x,z){
    if(!plan.near(x,z))return null;
    return houses.find(h=>abs(x-X-h.x)<h.u&&abs(z-Z-h.z)<h.v);
  }
  function mesh(parent,title,build,x=0,y=0,z=0){
    const m=art(build,"Дом · "+title);m.position.set(x,y,z);parent.add(m);m.castShadow=true;return m;
  }
  function lantern({box,pole,cone},x,y,z){
    pole(iron,x,y,z,.177,.5,.177);
    pole(amber,x,y,z,.19,.376,.19);
    cone(iron,x,y+.346,z,.267,.21,.267);
    for(const k of [-1,1])box(bark,x+k*.14,y,z+.119,.027,.41,.035);
  }
  function buildHouse(h){
    const {x,z,y,r,l,H,trim,i}=h,group=new T.Group();
    root.add(group);group.position.set(x,y,z);group.rotation.y=h.a;
    for(const s of [-1,1]){
      localWall(h,s*r,0,.24,2*l,H);
      localWall(h,s*(r+.94)/2,l,r-.94,.24,H);
    }
    localWall(h,0,-l,2*r,.25,H);
    const roof=i%3===0?tiles:slates;
    const rise=(i%2?.83:.69)*(r+.61),eave=H-.09;
    h.shell=mesh(group,h.label,tools=>{
      const {box,rod,pole,bud,tri}=tools;
      box(0x75645b,0,-1.416,0,2*r+.18,2.88,2*l+.18);
      const wash=[0xdeb483,0xe1c89d,0xba7950,0xcca178][i%4];
      box(wash,0,H/2,-l,2*r,H,.21);
      // The road bends behind the inns. Carry the half-timbering around
      // the back, including louvres and masonry at the footing.
      for(let k of [-1,0,1]){
        const a=k*r*.616;
        box(bark,a,1.835,-l-.16,1.274,1.469,.14);
        box(0xba6a31,a,1.834,-l-.249,1.043,1.25,.056);
        box(wood,a,1.815,-l-.29,.062,1.304,.089);
        for(let side of [-1,1]){
          box(trim,a+.77*side,1.822,-l-.184,.306,1.464,.093);
          box(wood,a,1.83+.24*side,-l-.28,1.096,.076,.064);
        }
        box(pine,a,1.052,-l-.291,1.74,.117,.349);
      }
      for(let k of [-1,1]){
        box(wood,k*r*.318,H*.5,-l-.164,.128,H,.152);
        if(H>3.64)rod(wood,[0,2.78,-l-.145],[k*r*.787,H,-l-.145],.109);
      }
      box(wood,0,2.736,-l-.171,2*r,.178,.169);
      for(let k=0;k<2;k++){
        box(k?stone:0x9a8672,0,.228+k*.334,-l-.137,r*2,.312,.189);
        for(const sign of [-1,1])box(k?stone:0x9a8672,sign*(r+.138),.228+k*.334,0,.192,.312,2*l);
      }
      box(wood,0,(H+2.42)/2,l,1.94,H-2.42,.23);
      for(const s of [-1,1]){
        box(wash,s*r,H/2,0,.21,H,l*2);
        box(wash,s*(r+.94)/2,H/2,l,r-.94,H,.21);
        box(bark,s*.926,1.23,l+.04,.195,2.46,.4);
        box(honey,s*.915,1.37,l+.27,.075,2.12,.08);
        for(const m of [-1,1]){
          box(wood,s*r,H/2,l*m,.34,H+.28,.34);
          for(let j=0;j<4;j++)box(j%2?stone:0x9b8270,s*r,.164+j*.29,m*l,.52,.275,.48);
        }
        for(const v of [-1,1]){
          const a=v*l*.51;
          box(trim,s*(r+.14),1.75,a,.116,1.48,1.38);
          box(0x513534,s*(r+.223),1.75,a,.093,1.22,1.064);
          for(const j of [-1,1])for(const k of [-1,1])
            box(j===k?0xffbe55:0xd68137,s*(r+.28),1.75+.28*j,a+.252*k,.04,.499,.416);
          box(wood,s*(r+.25),1.026,a,.432,.115,1.6);
        }
        const u=s*(r+.93)/2;
        box(bark,u,1.738,l+.14,1.31,1.52,.199);
        for(const j of [-1,1])for(const k of [-1,1])
          box(k===1?0xffd576:amber,u+.261*j,1.74+.298*k,l+.258,.422,.501,.068);
        for(const k of [-1,1]){
          box(trim,u+.834*k,1.73,l+.18,.36,1.39,.14);
          for(let j=0;j<5;j++)box(bark,u+.834*k,1.25+j*.24,l+.266,.323,.037,.039);
        }
        box(wood,u,.962,l+.26,1.723,.192,.584);
        box(trim,u,1.089,l+.459,1.49,.18,.201);
        for(let j=-3;j<=3;j++){
          bud(0x485838,u+j*.19,1.241,l+.455,.166,.154,.156);
          bud(j%2?0xd53938:0xffcb71,u+j*.19,1.355+rand()*.1,l+.485,.082,.09,.08);
        }
        for(const k of [-1,1]){
          box(bark,0,H,k*l,2*r+.35,.235,.42);
          tri(wash,[-r,H,k*l],[r,H,k*l],[0,H+rise-.38,k*l]);
          for(let j=-2;j<=2;j++){
            const t=rise*(1-abs(j)*.27)-.32;
            box(wood,j*r*.27,H+t*.5,k*l,.162,t,.231);
          }
          rod(bark,[s*r,H,k*(l+.07)],[0,H+rise-.25,k*(l+.07)],.128);
        }
        // Lapped slate or clay courses, verge boards and ridge caps.
        const width=r+.64,angle=Math.atan2(rise,width),len=hypot(width,rise);
        box(bark,s*width/2,eave+rise/2,0,len+.18,.212,2*l+1.3,0,0,-s*angle);
        const bands=Math.ceil(len/.433);
        for(let j=0;j<bands;j++){
          const t=(j+.5)/bands;
          for(let k=0;k<6;k++){
            const dz=(2*l+1.29)/6;
            box(pick(roof),s*width*(1-t),eave+rise*t+.146,(k-2.5)*dz,len/bands+.037,.107,dz-.01,0,0,-s*angle+.055*s);
          }
        }
        for(let k of [-1,1]){
          box(wood,s*width/2,eave+rise/2,k*(l+.69),len+.21,.33,.138,0,0,-s*angle);
          box(honey,s*width/2,eave+rise/2+.033,k*(l+.775),len+.18,.068,.075,0,0,-s*angle);
        }
        for(let k=0;k<6;k++)box(wood,s*(r+.246),H+.018,(k-2.5)*l*.372,.96,.159,.178);
      }
      box(wood,0,2.46,l+.161,2.34,.192,.442);
      box(trim,0,2.697,l+.242,1.65,.298,.188);
      for(let k=-2;k<=2;k++)box(k===0?gilt:cream,k*.311,2.699,l+.352,.135,.135,.058,0,0,.785);
      lantern(tools,-1.13,2.46,l+.61);
      box(iron,-1.13,2.832,l+.344,.061,.084,.625);
      if(H>3.74){
        box(wood,0,3.038,l+.396,2*r+.12,.197,.973);
        box(trim,0,3.816,l+.811,2*r+.16,.122,.152);
        for(let k=-r;k<=r;k+=.37)box(wood,k,3.416,l+.811,.084,.778,.111);
        for(let k=-1;k<=1;k++){
          box(bark,k*1.73,3.91,l+.143,1.19,1.447,.134);
          for(let side of [-1,1])box(amber,k*1.73+side*.239,4.05,l+.251,.38,.779,.075);
        }
      }
      // The village's brass lozenge is repeated on the watch and on every lintel.
      const crest=H+rise*.364;
      box(bark,0,crest,l+.19,1.01,1.01,.188,0,0,.785);
      box(trim,0,crest,l+.296,.816,.816,.068,0,0,.785);
      for(let k=-1;k<=1;k++)box(gilt,k*.206,crest,l+.342,.104,k?.311:.56,.082);
      box(wood,0,H+rise+.149,0,.39,.272,2*l+1.64);
      const top=H+rise+.75;
      box(stone,-r*.51,top-1.42,-.8,.74,2.84,.79);
      for(let j=0;j<4;j++)box(j%2?0x9b8677:stone,-r*.51,top-.724+j*.207,-.8,.784,.185,.829);
      box(bark,-r*.51,top,-.8,.928,.142,.935);
      if(i%3!==2)smoke.push([x-r*.51*h.c-.8*h.s,y+top,z+r*.51*h.s-.8*h.c,h]);
    });
    h.inside=mesh(group,h.label+" · очаг",tools=>{
      const {box,pole,bud,rod}=tools;
      for(let j=0;j<14;j++)box(j%3?0xa16440:pine,0,.026,(j-6.5)*l/7,2*r,.144,l/7-.014);
      box(trim,0,.114,.3,2.31,.026,2.81);
      for(let k of [-1,1]){
        box(cream,0,.133,.3+k*1.216,2.07,.025,.084);
        box(wood,r*k,.55,0,.174,1.12,l*2);
        box(bark,(r+1)*k/2,.27,l,r-1,.54,.24);
      }
      box(wood,0,1.29,-l,2*r,2.64,.173);
      box(stone,0,1,-l+.32,1.87,2.1,.78);
      box(bark,0,.64,-l+.775,1.235,1.01,.146);
      for(let k=-2;k<3;k++)bud(k%2?amber:0xe75a27,k*.154,.31+rand()*.17,-l+.92,.156,.362,.143);
      box(honey,0,1.53,-l+.818,1.73,.11,.286);
      for(const k of [-1,1]){
        const a=k*(r-.76);
        box(i===3?iron:pine,a,.52,0,1.16,.85,2.54);
        if(k===1&&i%2){
          box(trim,a,1.01,0,1.134,.136,2.528);box(cream,a,1.126,-.835,.96,.197,.602);
        }else for(let j=-2;j<=2;j++){
          const paint=[0x9e4229,0x449488,0xedc879,0x5d782d][(j+2+i)%4];
          if(i===2||i===1||i===8)pole(paint,a,1.235,j*.455,.173,.601,.173);
          else if(i===3||i===6)rod(iron,[a-.39,1,j*.46],[a+.35,1.07,j*.46],.067);
          else bud(i===5?0xd9a457:paint,a,1.059,j*.45,.268,.192,.161);
        }
        lantern(tools,a,1.572,-l+.37);
        localWall(h,a,0,1.2,2.58,1.23);
      }
      localWall(h,0,-l+.5,1.91,1,2.12);
    });
    h.inside.visible=false;
  }
  houses.forEach(buildHouse);
  const towerX=-10,towerZ=-2,foot=at(towerX,towerZ);
  wall(towerX,towerZ,4.23,4.23,foot+14);
  mesh(streets,"Звонница",tools=>{
    const {box,rod,pole,cone,bud,tri}=tools;
    box(stone,0,1.71,0,4.14,4.38,4.14);
    for(let i=0;i<4;i++){
      const a=i*PI/2,c=cos(a),s=sin(a);
      function panel(ink,x,y,z,w,h,d){
        box(ink,x*c+z*s,y,z*c-x*s,w,h,d,0,a);
      }
      for(let j=0;j<8;j++){
        for(let k=0;k<4;k++)panel(pick([0x89766e,0x918075,0x82716c]),(k-1.5)*1.02,.244+j*.476,2.088,1.002,.461,.139);
      }
      panel(bark,0,2.58,2.192,.361,1.066,.084);
      panel(honey,0,3.98,2.047,4.66,.35,.467);
      panel(wood,0,6.41,2.21,5.1,.348,.572);
      for(let k=-5;k<=5;k++)panel(wood,k*.449,6.998,2.48,.105,1.04,.138);
      panel(red,0,7.526,2.48,5.08,.157,.181);
      panel(red,0,5.21,2.524,1.17,2.39,.086);
      panel(gilt,0,5.41,2.612,.57,.57,.062);
      panel(bark,0,5.41,2.66,.24,.24,.052);
      for(let k of [-1,1])panel(gilt,k*.489,5.24,2.591,.054,2.39,.064);
      panel(wood,0,10.56,2,4.52,.424,.381);
      panel(wood,1.826,7.162,1.826,.403,6.787,.403);
      for(const k of [-1,1]){
        const v=(x,y)=>[k*x*c+1.83*s,y,1.83*c-k*x*s];
        rod(bark,v(1.81,8.7),v(.63,10.45),.164);
        rod(pine,v(1.81,4.035),v(.05,6.32),.157);
      }
      function roof(t,u){
        const r=3.38*(1-t);
        return [(u*c+s)*r,10.76+4.18*t-.49*sin(t*PI),(c-u*s)*r];
      }
      for(let j=0;j<12;j++){
        for(let k=-6;k<6;k++){
          const a=roof(j/12,k/6),b=roof(j/12,(k+1)/6),
            d=roof((j+1)/12,k/6),e=roof((j+1)/12,(k+1)/6),shade=pick(slates);
          tri(shade,a,b,d);tri(shade,b,e,d);
        }
        rod(0xcb9153,roof(j/12,1),roof((j+1)/12,1),.093);
      }
      rod(honey,roof(0,-1),roof(0,1),.129);
      lantern(tools,2.375*c,9.938,2.375*s);
    }
    for(let j=0;j<8;j++)box(j%2?pine:wood,0,6.566,(j-3.5)*.622,5,.159,.622);
    box(bark,0,10.23,0,4.196,.29,.348);
    pole(gilt,0,15.596,0,.097,2.1,.097);
    bud(gilt,0,16.75,0,.193,.206,.193);
  },towerX,foot,towerZ);
  const bell=mesh(streets,"Медный колокол",({pole,bud})=>{
    pole(bark,0,-.183,0,.129,.444,.129);
    for(const [dy,r] of [[.47,.43],[.69,.67],[.9,.699],[1.13,.731],[1.33,.81],[1.54,.99]]){
      pole(dy===1.54?gilt:0xb77934,0,-dy,0,r,.228,r);
    }
    bud(iron,0,-1.777,0,.177,.263,.177);
  },towerX,foot+10.18,towerZ);
  // A single batched streetscape. The changing skyline follows the slope.
  mesh(streets,"Дозорная тропа",tools=>{
    const {box,pole,bud,cone,rod}=tools;
    const gx=23,gz=4,y=at(gx,gz);
    for(const k of [-1,1]){
      const z=gz+2.68*k;
      wall(gx,z,1.26,1.26,y+5.4);
      box(wood,gx,y+2,z,.638,4.86,.638);
      for(let j=0;j<4;j++)box(j%2?0xa48973:stone,gx,y+.12+j*.386,z,1.245,.375,1.245);
      for(let j of [1.71,3.55,4.18])box(bark,gx,y+j,z,.816,.192,.836);
      rod(honey,[gx,y+2.67,z],[gx,y+4.25,gz+1.13*k],.127);
      lantern(tools,gx+.54,y+3.46,z);
      box(red,gx,y+2.846,z+k*.981,.091,2.94,1.341);
      box(gilt,gx+.089,y+2.92,z+k*.982,.088,.715,.715,Math.PI/4);
      box(red,gx+.151,y+2.92,z+k*.982,.07,.372,.372,Math.PI/4);
      for(let j=0;j<4;j++)box(pick(tiles),gx+k*(.16+.31*j),y+5.721-.223*j,gz,.481,.146,8.88,0,0,-.628*k);
      for(let offset of [2,3.23,4.46,5.69]){
        const a=z+offset*k,b=at(gx,a);
        box(wood,gx,b+.76,a,.311,2.08,.32);
        cone(bark,gx,b+2,a,.234,.52,.233);
        for(let h of [.48,1.38])box(pine,gx,b+h,a-k*.56,.19,.234,1.47);
        wall(gx,a-.54*k,.34,1.49,b+1.91);
      }
    }
    for(let w of [4.25,4.92])box(wood,gx,y+w,gz,.79,.313,8.84);
    box(red,gx+.42,y+4.582,gz,.12,.805,3.81);
    for(let j=-3;j<=3;j++)box(j===0?cream:gilt,gx+.521,y+4.59,gz+j*.493,.061,.274,.274,.785);
    // Alpine doorway aprons, stacks of firewood and dressed stone skirting.
    for(const h of houses){
      const {x,z,y,w,r,l,a,c,s}=h;
      const place=(u,v)=>[x+c*u+s*v,z-s*u+c*v];
      for(let side of [-1,1]){
        for(let i=0;i<4;i++){
          const [u,v]=place(side*(1.015+(i+.5)*(r-1.015)/4),l+.131);
          box(i%2?stone:0x9c8873,u,y+.174,v,(r-1.015)/4-.014,.388,.166,0,a);
        }
      }
      for(let i=-1;i<=1;i++){
        const [u,v]=place(i*.584,l+.388);
        box(i?0xb99877:0xc2a383,u,y-.094,v,.57,.324,.84,0,a);
      }
      if(h.i===6||h.i===5||h.i===3){
        const [u,v]=place(-r*.64,l+.33);
        const ring=(angle,d)=>[u+c*cos(angle)*d,y+.616+sin(angle)*d,v-s*cos(angle)*d];
        for(let i=0;i<12;i++){
          const k=i*PI/6;
          rod(bark,ring(k,.65),ring(k+PI/6,.65),.064);
          rod(honey,ring(k,0),ring(k,.63),.028);
        }
        bud(iron,u,y+.616,v,.149,.153,.151);
        wall(u,v,c?1.32:.19,c?.19:1.32,y+1.29);
      }
    }
    // Communal hearth, copper kettle and split logs.
    const py=at(0,0);
    wall(0,0,2.47,2.47,py+1.7);
    for(let j=0;j<16;j++){
      const a=PI*j/8,x=sin(a),z=cos(a);
      box(j%2?stone:0x9a8d7e,x,py+.15,z,.402,.336,.411,0,a);
      if(j%4===0)rod(bark,[-x*.8,py+.355,-z*.8],[x*.74,py+.422,z*.74],.127);
    }
    for(let i=0;i<3;i++)rod(wood,[1.15*sin(i*2.094),py,1.15*cos(i*2.094)],[0,py+2.62,0],.07);
    rod(iron,[0,py+2.38,0],[0,py+1.52,0],.034);
    bud(iron,0,py+1.265,0,.519,.396,.519);pole(0xb67336,0,py+1.449,0,.528,.095,.528);
    // Awnings, baskets of winter fruit and bundles of mountain herbs.
    for(const [x,z,ink] of [[7.8,5.39,red],[-8.26,5.9,0x24696a],[8.29,-3.09,0x987339]]){
      const y=at(x,z);
      wall(x,z,3.23,1.29,y+1.4);
      for(let k of [-1,1])pole(wood,x+k*1.52,y+1,z,.091,3,.091);
      for(let j=-5;j<=5;j++){
        box(j%2?ink:cream,x+j*.334,y+2.39,z,.334,.084,2.46,.263);
        box(j%2?ink:cream,x+j*.334,y+1.967,z+1.164,.333,.244,.082);
      }
      box(wood,x,y-.085,z,3.1,2.138,1.19);
      for(let j=0;j<4;j++)box(pine,x,y+.125+j*.246,z+.616,3.164,.204,.082);
      for(let j=-1;j<2;j++){
        box(honey,x+j,y+.987,z,.94,.181,.944);
        for(let k=0;k<14;k++)bud([0xcf4728,0xe89b34,0x749048][j+1],x+j+rand()*.65-.33,y+1.135+rand()*.11,z+rand()*.686-.31,.126,.133,.123);
      }
    }
    for(const [x,z] of [[-8,8.4],[16,5.93],[-7,-6.7],[19,.89],[-17,6.8],[5.3,10.6],[-19,-4.5],[6,-10]]){
      const y=at(x,z);
      wall(x,z,.27,.27,y+3.23);
      box(wood,x,y+1.56,z,.196,3.477,.196);
      box(wood,x+.257,y+3.168,z,1.114,.149,.171);
      lantern(tools,x+.641,y+2.786,z);
      for(let j=0;j<7;j++){
        const a=j*2.4;
        bud(0x53643b,x+.321*sin(a),y+.188,z+.31*cos(a),.324,.338,.331);
        bud(j%2?0xe36635:0xffcf5a,x+.377*sin(a),y+.485,z+.35*cos(a),.088,.101,.091);
      }
    }
    for(const h of houses){
      const {x,z,r,l,s,c,y}=h;
      const a=x+c*(r+1.01),b=z-s*(r+1.01);
      if(plan.path(a,b)<.49)continue;
      const Y=at(a,b);
      wall(a,b,1.39,1.49,Y+1.3);
      if(h.i%2){
        for(let j=0;j<3;j++)for(let k=0;k<4-j;k++)
          rod(j%2?wood:pine,[a-.61,Y+.139+.261*j,b+.278*(k+j*.5-1.5)],[a+.61,Y+.139+.261*j,b+.278*(k+j*.5-1.5)],.144);
      }else for(let k of [-1,1]){
        pole(pine,a+.328*k,Y+.469,b,.307,.964,.307);
        for(let t of [.141,.769])pole(iron,a+.328*k,Y+t,b,.32,.073,.32);
      }
    }
    // Low dry-stone borders with carved ends and hanging red mountain berries.
    // The player can still approach every threshold from the central lane.
    for(const h of houses){
      for(const side of [-1,1]){
        const count=Math.floor((h.r-1.42)/.51);
        const here=(u,v)=>[h.x+h.c*u+h.s*v,h.z-h.s*u+h.c*v];
        for(let i=0;i<count;i++){
          const u=side*(1.46+i*.51),[x,z]=here(u,h.l+.72),y=at(x,z);
          if(plan.path(x,z)<.14||walls.some(b=>abs(x-b.x)<b.r+.235&&abs(z-b.z)<b.l+.235))continue;
          for(let j=0;j<2;j++)
            box(pick([0x998473,0x897466,0xb19878]),x,y+.016+j*.202,z,.505,.194,.49,0,h.a);
          wall(x,z,h.c?.5:.48,h.c?.48:.5,y+.51);
          bud(pick([0x354d31,0x455b36,0x516138]),x,y+.414,z,.369,.251,.334);
          for(let j=0;j<4;j++){
            const [a,b]=here(u+rand()*.327-.16,h.l+.764+rand()*.23);
            bud(pick([0xe24925,0xf6a428,0xffdb94]),a,y+.545+rand()*.165,b,.084,.093,.083);
          }
        }
      }
    }
    // A timber well with a crank, rope and bucket on the upper lane.
    const wx=-17.1,wz=-1,wy=at(wx,wz);
    wall(wx,wz,2.77,2.52,wy+2.88);
    for(let i=0;i<14;i++){
      const a=i*PI/7;
      for(let j=0;j<5;j++){
        const d=a+j%2*PI/14;
        box(j===4?0xd4ac84:pick([0x978576,0x80716a,0x766663]),wx+1.01*sin(d),wy-.189+j*.28,wz+1.01*cos(d),.53,.272,.41,0,d);
      }
    }
    pole(0x295666,wx,wy+.74,wz,.937,.096,.937);
    for(const sign of [-1,1]){
      box(wood,wx+1.065*sign,wy+1.317,wz,.227,3.376,.223);
      box(pick(tiles),wx,wy+2.969,wz+.646*sign,3.224,.168,1.58,.531*sign);
      for(let i=-5;i<=5;i++)
        box(0xc06946,wx+.29*i,wy+3.073,wz+.646*sign,.072,.077,1.58,.531*sign);
    }
    rod(bark,[wx-1.36,wy+2,wz],[wx+1.46,wy+2,wz],.138);
    rod(honey,[wx+1.445,wy+2,wz],[wx+1.445,wy+1.6,wz],.066);
    rod(cream,[wx,wy+2,wz],[wx,wy+.68,wz],.026);
    pole(pine,wx+.493,wy+1.31,wz+.886,.263,.485,.263);
    pole(iron,wx+.493,wy+1.492,wz+.886,.27,.046,.27);
    // Flat stepping stones set into the walked bed at the gate and market.
    for(let j=0;j<160;j++){
      const x=rand()*47-20,z=rand()*28-14;
      if(plan.path(x,z)>-.04||hypot(x,z)<1.76)continue;
      const r=.103+rand()*.282,angle=rand()*6.28,point=(a,m)=>{
        const u=x+r*cos(a+angle)*m,v=z+r*.7*sin(a+angle)*m;
        return [u,at(u,v)+.026,v];
      };
      const tint=pick([0xb89875,0xc1a080,0xac8c6b,0xd1ae88]);
      for(let i=0;i<5;i++)tools.tri(tint,point(0,0),point(i*PI*.4,1),point((i+1)*PI*.4,1));
    }
    // A braided line of festival flags sags between the eaves.
    for(const [x0,z0,x1,z1] of [[-4,-9,10,-10],[-15,10,-1,12],[13,10,19,-6],[-4,-9,-10,-2],[10,-10,13,10]]){
      const point=t=>[x0+(x1-x0)*t,at(x0,z0)*(1-t)+at(x1,z1)*t+4.35-3.54*t*(1-t),z0+(z1-z0)*t];
      const count=Math.floor(hypot(x0-x1,z0-z1)/.97);
      for(let i=0;i<count;i++){
        const a=point(i/count),b=point((i+1)/count);
        rod(bark,a,b,.023);
        if(i%4!==1)tools.tri([red,gilt,cream,0x377472][i%4],a,b,[(a[0]+b[0])/2,a[1]-.731,(a[2]+b[2])/2]);
      }
    }
  });
  const flame=mesh(streets,"Костёр",({cone})=>{
    for(let i=-3;i<=3;i++)cone(i%2?0xff7c1c:0xffd555,i*.142,.63,cos(i)*.27,.232,.711+sin(i)*.321,.232);
  },0,at(0,0),0);
  flame.material=new T.MeshBasicMaterial({vertexColors:true});
  // Ground glow uses vertex colours, avoiding a new lighting shader variant
  // on every material in the world when the hearth comes into view.
  const glow=mesh(streets,"Отблеск",({tri})=>{
    for(let i=0;i<32;i++){
      const point=(k,r)=>[sin(k*PI/16)*r,at(0,0)+.055,cos(k*PI/16)*r];
      for(let j=0;j<10;j++){
        const r=.29*j,ink=[0xff8124,0xff8124,0xef7213,0xdc5612,0xa6470d,0x863507,0x6a2a03,0x522204,0x3c1502,0x1e0801][j];
        tri(ink,point(i,r),point(i+1,r),point(i,r+.29));
        tri(ink,point(i,r+.29),point(i+1,r),point(i+1,r+.29));
      }
    }
  });
  glow.castShadow=false;glow.material=new T.MeshBasicMaterial({vertexColors:true,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
  const sparks=new T.InstancedMesh(new T.IcosahedronGeometry(.032,0),
    new T.MeshBasicMaterial({color:0xffce61}),18);
  sparks.frustumCulled=false;streets.add(sparks);
  const steam=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshBasicMaterial({color:0xd6d0c3,transparent:true,opacity:.195,depthWrite:false}),smoke.length*5);
  steam.frustumCulled=false;streets.add(steam);
  const puff=new T.Object3D();
  function draw(view,time,walker){
    const dist=hypot(view.x-X,view.z-Z,view.y-60);
    root.visible=dist<720;
    if(!root.visible)return;
    const current=walker&&room(walker.x,walker.z);
    for(const h of houses){
      h.shell.visible=h!==current;
      h.inside.visible=h===current;
    }
    sparks.visible=glow.visible=dist<75&&!current;
    glow.material.opacity=.52+.074*sin(time*17)+.046*cos(time*11.31);
    if(sparks.visible){
      for(let i=0;i<18;i++){
        const f=(time*.547+i*.317)%1;
        puff.position.set(.56*cos(i*13)+f*.54,at(0,0)+.67+f*2.15,.42*sin(i+4*f));
        puff.scale.setScalar(1-f);puff.scale.y*=1.93;
        puff.updateMatrix();sparks.setMatrixAt(i,puff.matrix);
      }
      sparks.instanceMatrix.needsUpdate=true;
    }
    flame.scale.y=.94+.112*cos(time*11.7);
    bell.rotation.z=(clock<alarm?.48:.062)*sin(time*5);
    steam.visible=dist<160;
    if(!steam.visible)return;
    let j=0;
    for(const [x,y,z,h] of smoke){
      if(h===current)continue;
      for(let i=0;i<5;i++){
        const t=(time*.24+i*.2+x*.3+9)%1;
        puff.position.set(x+2*t*t+.138*sin(time+t*8),y+2.84*t,z+.235*sin(t*5+x));
        puff.scale.setScalar(.422*sin(t*PI)+.061);puff.rotation.y=time*.64+t;
        puff.updateMatrix();steam.setMatrixAt(j++,puff.matrix);
      }
    }
    steam.count=j;steam.instanceMatrix.needsUpdate=true;
  }
  // On alarm all sentries share one breadth-first search, refreshed only
  // when the destination cell changes. Return paths use the same wall mask.
  const n=125,mid=62,step=.56,size=n*n,free=new Uint8Array(size);
  const pos=i=>new T.Vector3(X+(i%n-mid)*step,0,Z+(Math.floor(i/n)-mid)*step);
  const cell=p=>mid+Math.round((p.x-X)/step)+n*(mid+Math.round((p.z-Z)/step));
  const queue=new Int32Array(size),toward=new Int32Array(size);
  let goal=-1,alarm=0,clock=0;
  const guards=[],targets=[];
  const history=api.cedarHistory?.state??{dead:0,claimed:false};
  const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
  function route(p,home=false){
    let target=cell(p);
    if(!home&&target===goal)return;
    goal=target;
    toward.fill(-1);
    if(!free[target]){
      let best=2;
      for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
        const k=goal+i+j*n;
        if(!free[k])continue;
        const d=dist(pos(k),p);
        if(d<best){best=d;target=k}
      }
    }
    if(!free[target])return;
    queue[0]=target;toward[target]=target;
    for(let i=0,end=1;i<end;i++){
      const a=queue[i];
      for(const b of [a-1,a+1,a-n,a+n]){
        if(!free[b]||toward[b]>=0)continue;
        toward[b]=a;queue[end++]=b;
      }
    }
  }
  function prepare(){
    if(guards.length)return;
    for(let i=0;i<size;i++){
      const p=pos(i);
      if(!plan.near(p.x,p.z,2))continue;
      p.y=api.floor(p.x,p.z);
      const q=p.clone();contact(q,.45);
      if(dist(p,q)<.001)free[i]=1;
    }
    const circle=new T.RingGeometry(.93,1,32),warning=new T.MeshBasicMaterial({color:0xff682f,side:T.DoubleSide});
    for(const [i,[x,z,a,b,type]] of [
      [24,2.4,28,5,"spear"],[22,5.6,17,4,"watch"],
      [11,-7,11,3,"spear"],[3,7,-6,8,"watch"],
      [-5,1,-5,-6,"chief"],[-14,-8,-14,5,"spear"],[-16,4,-16,8,"watch"]
    ].entries()){
      const g=api.enemy(type),p=g.root.position;
      p.set(X+x,at(x,z),Z+z);
      Object.assign(g,{cedar:true,p,home:p.clone(),post:new T.Vector3(X+a,at(a,b),Z+b),
        hp:(history.dead&1<<i)?0:type==="chief"?7:type==="spear"?4:3,type,cedarID:i,wind:0,timer:.62+rand(),hit:0,back:false,aim:p.clone()});
      const ink=type==="chief"?red:type==="watch"?0x2d6871:0x663747;
      mesh(g.root.children[0],"Караул",({pole,box,bud,cone})=>{
        pole(ink,0,1.311,0,.443,.161,.443);
        pole(gilt,0,1.255,0,.45,.049,.45);
        cone(ink,0,1.563,0,.418,.371,.418);
        bud(type==="chief"?gilt:cream,0,1.754,0,.103,.129,.103);
        box(gilt,0,1.346,.451,.122,.123,.048,0,0,.785);
        pole(ink,0,.245,0,.426,.229,.426);
        box(ink,.224,.066,.328,.178,.412,.092,0,0,.29);
        if(type==="chief"){
          for(let j=-2;j<=2;j++)box(gilt,j*.14,1.484,.364-abs(j)*.04,.082,j%2?.24:.414,.092);
          box(red,0,.457,-.439,.864,1.089,.117,.18);
        }
      });
      if(type==="spear"){
        for(const child of g.grip.children)child.visible=false;
        mesh(g.grip,"Копьё",({pole,cone,box})=>{
          pole(wood,0,.495,0,.053,1.96,.053);
          pole(gilt,0,1.39,0,.083,.162,.083);
          cone(0xc5d5da,0,1.697,0,.136,.493,.136);
          box(red,.137,1.32,0,.35,.146,.048);
        });
      }
      if(type==="chief")g.root.scale.setScalar(1.19);
      g.root.rotation.y=Math.atan2(a-x,b-z);
      g.ring=new T.Mesh(circle,warning);g.ring.rotation.x=-PI/2;g.ring.visible=false;
      // Each sentry can retrace a safe route after losing the hero.
      route(p,true);g.retreat=toward.slice();
      g.root.visible=!!g.hp;g.maxHp=g.combatMaxHP=type==="chief"?7:type==="spear"?4:3;
      warband.add(g.root,g.ring);guards.push(g);
    }
  }
  function ringAlarm(){
    if(clock>=alarm){
      api.bell();api.music();
    }
    alarm=clock+5;
  }
  function struck(g){
    if(!g.hp){
      g.root.visible=g.ring.visible=false;
      const j=targets.indexOf(g);if(j>=0)targets.splice(j,1);
      const bit=1<<g.cedarID;
      if(!(history.dead&bit)){history.dead|=bit;api.cedarHistory?.save?.()}
      if(!guards.some(s=>s.hp)){
        alarm=0;if(!history.claimed){history.claimed=true;api.cedarHistory?.save?.();api.acquire("Колокольчик дозора")}return;
      }
    }
    ringAlarm();
  }
  function tick(hero,dt,walking){
    targets.length=0;
    const here=plan.near(hero.x,hero.z,20);
    warband.visible=here&&!api.peace();
    if(!warband.visible||!walking){
      for(const g of guards){g.wind=0;g.ring.visible=false}
      alarm=0;return;
    }
    for(const g of guards)if(g.hp)targets.push(g);
    if(api.paused()||!api.enabled())return;
    clock+=dt;
    const inBounds=plan.near(hero.x,hero.z,3);
    for(const g of targets){
      g.sees=inBounds&&dist(g.p,hero)<17&&trace(g.p,hero,1)===1&&!api.cover(g.p,hero);
      if(!g.wind&&g.sees&&dist(g.p,hero)<(g.type==="spear"?12:10))ringAlarm();
    }
    if(alarm>clock&&inBounds)route(hero);
    for(const g of targets){
      const {p,home,post}=g;
      g.hit=max(0,g.hit-dt);g.timer-=dt;
      const alerted=alarm>clock&&inBounds&&dist(home,hero)<22;
      const range=g.type==="spear"?2.56:g.type==="chief"?2.12:1.64;
      const wind=g.type==="chief"?.76:.59;
      let aim=g.back?home:post;
      if(alerted){
        if(g.sees)aim=hero;
        else{
          const next=toward[cell(p)];
          aim=next>=0?pos(next):home;
        }
      }else if(trace(p,aim,1)<1){
        const next=g.retreat[cell(p)];
        g.back=true;aim=next>=0?pos(next):home;
      }else if(dist(aim,p)<.32){g.back=!g.back}
      const d=dist(p,aim),dx=(aim.x-p.x)/(d||1),dz=(aim.z-p.z)/(d||1);
      if(!g.wind&&d>.08)g.root.rotation.y=Math.atan2(dx,dz);
      if(alerted&&g.sees&&d<range-.08&&!g.wind&&g.timer<=0&&g.hit<=0){
        g.wind=wind;g.aim.copy(p);
      }
      let walk=0,swing=0;
      g.ring.visible=false;
      if(g.wind){
        g.wind=max(0,g.wind-dt);swing=(1-g.wind/wind)**3;
        g.ring.visible=g.wind>0;g.ring.position.copy(g.aim);g.ring.position.y+=.135;
        g.ring.scale.setScalar(range*(.88+.12*swing));
        if(!g.wind){
          if(g.sees&&dist(hero,g.aim)<range&&abs(p.y-hero.y)<1.86&&!api.dodge())api.hurt();
          api.play("choppy",p,.38,.84);g.timer=1.28+rand()*.45;
        }
      }else if(d>(alerted&&g.sees?range*.67:.067)){
        const stride=min(d,dt*(alerted?2.45:1.06)*(g.hit>0?.16:1));
        p.x+=dx*stride;p.z+=dz*stride;walk=1;
      }
      for(const o of targets)if(o!==g){
        const l=dist(o.p,p);
        if(l>.001&&l<1.17){const k=(1.17-l)*min(.49,dt*6)/l;p.x+=(p.x-o.p.x)*k;p.z+=(p.z-o.p.z)*k}
      }
      contact(p,.37);p.y=api.floor(p.x,p.z);
      g.pose(clock*(alerted?10:6),walk,1.58*swing,g.hit>.05);
    }
  }
  return {draw,prepare,tick,struck,trace,room,contact,guards,targets};
}
