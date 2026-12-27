// The same patch field governs the ground, tree mix and understory. Spatial
// variation is sampled only when planting/baking, never in the frame loop.
globalThis.InlandEcology=(()=>{
  const {sin,cos,floor,min,max,PI,imul}=Math,turn=PI*2;
  const smooth=t=>t*t*(3-2*t),clamp=t=>max(0,min(1,t));
  const grid=new Uint8Array(128*128);
  let seed=14016117;
  for(let i=0;i<grid.length;i++)grid[i]=(seed=(imul(1664525,seed)+1013904223)|0)>>>24;
  function noise(x,z){
    const i=floor(x),j=floor(z),u=smooth(x-i),v=smooth(z-j);
    const a=grid[(i&127)+((j&127)<<7)],b=grid[((i+1)&127)+((j&127)<<7)];
    const c=grid[(i&127)+(((j+1)&127)<<7)],d=grid[((i+1)&127)+(((j+1)&127)<<7)];
    return (a+(b-a)*u+v*(c+(d-c)*u-a-(b-a)*u))/255;
  }
  // 15–75 m colonies; coefficients are in metres in the island world.
  function soil(x,z,y){
    return clamp(.68*noise(x*.022+z*.007,z*.016-x*.003)+.32*noise(x*.061,z*.048)+.004*(y-24));
  }
  // Exclusively substitutes existing plants. Never create an obstacle and
  // never draw a random number from the placement / save-coordinate stream.
  function plant(k,t,meadow,y,a){
    const j=a/turn;
    if(k<4){
      if(k===1||j<.26)return k;
      if(t<.43)return j<.71?0:2;
      if(t>.60)return j<.72?2:3;
      return k;
    }
    if(k!==5&&k!==6&&k!==10)return k;
    if(meadow<1.10){
      if(t>.54)return j<.64?24:j<.89?25:k;
      return j<.71?25:j<.87?23:k;
    }
    if(j<(k===5?.13:.26))return k;
    if(y<29&&t<.45)return 22;
    if(t<.53)return 23;
    if(t>.60)return 24;
    return k;
  }
  function grade(p,i,t,meadow,weight){
    const lo=clamp((.55-t)*4),hi=clamp((t-.49)*4);
    // Wet hollows read fern-green; dry clearings have buff, straw-coloured
    // soil between the grass tufts. Keep blue shadow detail in both.
    p[i]=min(255,max(0,p[i]+weight*((meadow?11:15)*hi-(meadow?9:5)*lo)));
    p[i+1]=min(255,p[i+1]+weight*(3*hi+4*lo));
    p[i+2]=min(255,p[i+2]+weight*((meadow?7:10)*lo+2*hi));
  }
  const names=['Веерная пальма под пологом','Лесные колокольцы','Сухая метёлка','Тысячелистник'];
  const height=[.64,.83,.86,.50];
  // All forms are painted opaque facets. Thin blades share a spine; silhouettes
  // work on both sides at the native pixel grid without transparent billboards.
  function model(kind,tri){
    let state=3157+kind*99;
    const r=()=>((state=(imul(1664525,state)+1013904223)>>>0)/4294967296);
    const P=(x,y,z)=>[x,y,z];
    const off=(p,a,l,h,w=0)=>P(p[0]+l*sin(a)+w*cos(a),p[1]+h,p[2]+l*cos(a)-w*sin(a));
    function leaf(p,a,l,h,w,colors,drop=0){
      const m=off(p,a,l*.52,h*.64+.04),e=off(p,a,l,h-drop);
      const b=off(m,a,-l*.045,-w*.22,w),c=off(m,a,-l*.045,-w*.42,-w);
      tri(colors[0],p,b,m);tri(colors[1],b,e,m);
      tri(colors[2],m,c,p);tri(colors[1],m,e,c);
    }
    function stem(p,q,w,c){
      const u=P(p[0]-w,p[1],p[2]),v=P(p[0]+w,p[1],p[2]);
      const tip=P(q[0]+w*.46,q[1],q[2]);
      tri(c,u,v,tip);tri(c,u,tip,q);
      tri(c,p,P(p[0],p[1],p[2]+w),q);
    }
    if(kind===9){
      // One old nurse log, not a row of identical spheres: a longitudinal
      // fissure, torn sapwood, moss ribbons on the damp upper side and polypores.
      const bark=[0x4c3b35,0x645044,0x584439,0x725947,0x473b32,0x665144,0x59443a,0x756052];
      const ring=(j,i)=>{
        const a=i*turn/8,rad=[.26,.34,.31,.23][j]*(1+.07*sin(3*a+j*.6));
        return P([-1.27,-.55,.47,1.14][j]+(j===0||j===3?.09:0)*cos(3*a+.3),.15+.04*j+rad*cos(a),.045*sin(j*1.1)+rad*sin(a));
      };
      for(let j=0;j<3;j++)for(let i=0;i<8;i++){
        const u=ring(j,i),v=ring(j,i+1),w=ring(j+1,i+1),e=ring(j+1,i);
        tri(bark[i],u,v,w);tri(bark[(i+j)%8],u,w,e);
        if(i===0||i===7){
          const mix=(p,q,t)=>p.map((v,n)=>v+(q[n]-v)*t);
          const a=mix(u,v,.12),b=mix(e,w,.54),c=mix(e,w,.94);
          for(const p of [a,b,c])p[1]+=.008;
          tri(i?0x68804c:0x85965b,a,b,c);
        }
      }
      for(let s=0;s<2;s++){
        const j=s?3:0,c=P(s?1.14:-1.27,.15+.04*j,.045*sin(j*1.1));
        for(let i=0;i<8;i++)tri(i===2||i===6?0x6a513e:0xaa8969,c,ring(j,i),ring(j,i+1));
      }
      for(let i=0;i<5;i++){
        const x=i*.28-.65,p=P(x,.28+.06*sin(i),.24);
        const tip=off(p,.42,.15+.03*r(),.02);
        tri(0xb9a687,p,P(x-.13,p[1]+.045,.33),tip);tri(0x95816e,p,tip,P(x+.11,p[1]+.035,.33));
      }
    }else if(kind===22){
      const dark=[0x304f43,0x59784e,0x3e654d],light=[0x456844,0x879b65,0x5f8052];
      for(let j=0;j<5;j++){
        const a=j*2.39,h=.29+r()*.24,l=.12+r()*.15;
        const p=off([0,-.07,0],a,l,h),tip=off(p,a,.15,.13);
        stem([0,-.075,0],tip,.021,0x536849);
        // Pleated fan leaves: a continuous fan near the base, split spears
        // at the tips with a drooping outer rim.
        let prev=null;
        for(let i=-2;i<=2;i++){
          const v=i/2,b=a+v*.85,span=.43+.19*(1-v*v)+r()*.1,g=off(tip,b,span*.50,.16-.06*v*v);
          if(prev)tri(j%2?dark[2]:light[0],tip,prev,g);
          leaf(tip,b,span,.19-.14*v*v,.048+.012*r(),j%3===0?light:dark,.20);
          prev=g;
        }
      }
    }else if(kind===23){
      const green=[0x2d5947,0x63814d,0x436d49];
      for(let j=0;j<3;j++){
        const a=j*2.4,h=.50+r()*.37,b=off([0,-.05,0],a,r()*.37,0);
        const top=off(b,a,.22,h),bend=off(top,a,.16,-.08);
        stem(b,top,.017,0x556b43);stem(top,bend,.013,0x697846);
        for(let i=0;i<3;i++)leaf(off(b,a,.04*i,.13*i),a+i*2.24,.32-.045*i,.21,.057,green);
        for(let i=0;i<3;i++){
          const t=i*.31,st=off(b,a,.21*(.45+t),h*(.58+.52*t)),phi=a+.75*(i%2?1:-1);
          const bell=off(st,phi,.075,.015),neck=off(bell,phi,.018,-.015);
          stem(st,bell,.009,0x74905b);
          for(let n=0;n<5;n++){
            const angle=turn*n/5,c=off(neck,angle,.046,-.091),d=off(neck,angle+turn/5,.046,-.091);
            tri([0x687a9e,0x797da4,0x9295b0,0x738aab,0x5b708d][n],neck,c,d);
            tri(n%2?0xa4a8ba:0x849ab2,c,d,off(neck,angle+turn*.1,.057,-.124));
          }
        }
      }
    }else if(kind===24){
      const straw=[0x5c6645,0xa0a16c,0x7d8956];
      for(let j=0;j<10;j++){
        const a=j*2.4,b=off([0,-.075,0],a,r()*.21,0),h=.41+r()*.51,reach=.10+.22*r();
        const q=off(b,a,reach,h);
        stem(b,q,.014,0x9a9260);
        leaf(b,a+.46,.41+r()*.31,.22+r()*.2,.041,straw,.09);
        if(j%2)continue;
        // Seeds are interrupted wedges, not just golden triangles at the tips.
        for(let i=0;i<4;i++)for(let s of [-1,1]){
          const c=off(q,a,-reach*.09*i,-.058*i),b1=a+s*(1.0+.12*i);
          const e=off(c,b1,.034+.014*i,.094),v=off(c,b1,.028,.034,.014);
          tri(s>0?0xc1b88a:0x999366,c,v,e);
        }
      }
    }else if(kind===25){
      const sage=[0x466749,0x789165,0x5b7a56];
      for(let j=0;j<3;j++){
        const a=j*2.4,b=off([0,-.06,0],a,.10+r()*.32,0),h=.43+.32*r(),q=off(b,a,.10+.16*r(),h);
        stem(b,q,.015,0x758363);
        for(let e=0;e<3;e++)leaf(off(b,a,.04*e,.12*e),a+e*1.76,.22,.11,.050,sage);
        // Ivory cloudlets have flattened upper faces and shadowed undersides.
        for(let i=0;i<4;i++){
          const phi=i*turn/4,e=off(q,phi,.073+r()*.039,-r()*.031),top=off(e,phi,0,.020);
          for(let d=0;d<4;d++){
            const u=off(e,d*turn/4,.066,0),v=off(e,(d+1)*turn/4,.066,0);
            tri(d%2?0xd4cfa8:0xe9e1bd,top,u,v);
            if(d%2===0)tri(0x9b9973,off(e,phi,0,-.032),v,u);
          }
        }
      }
    }
  }
  return {soil,plant,grade,names,height,model};
})();
