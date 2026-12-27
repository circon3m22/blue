// Art-only forms: survey, dry paths, collidable trunk seats and berry IDs remain
// owned by the wetland simulation. A stand grades with salinity / hummock
// height rather than rolling the same species dice at every point.
const WetlandArt = (() => {
  const tau=Math.PI*2,{sin,cos,min,max}=Math;
  const trees=['stilt-pandan','silver-buttonwood','bog-paperbark','bog-larch'];
  const forms=['red-mangrove','saltwind-shelf-mangrove','black-mangrove','bruguiera',
    'ember-cypress','tidal-arch','veil-willow','lightning-snag',...trees];
  const horizons=[0x476947,0x597455,0x314f49,0x697543,0x5c6846,0x366956,
      0x637b50,0x776a57,0x527651,0x839277,0x829168,0x526955];
  const horizonShapes=[1,1,1,1,2,1,1,4,3,1,1,2];
  const covers={'water-spangles':0x799362,'saltwort':0x76845c,'peat-tussock':0x978c58,
    'bogbean':0x779369,'knees':0x755c42,'ghost-caps':0x74a393,'fen-iris':0x90849f,
    'cotton-grass':0xabac92,'water-lily':0x587e56,'fallen-limb':0x605947,
    'sun-cup':0x9b7856,'brackish-sedge':0x617b53,'sphagnum':0x93904f};
  const coverHeight={'water-spangles':.10,'water-lily':.17,'saltwort':.43,'peat-tussock':.53,
    'bogbean':.55,'knees':.75,'sphagnum':.24,'mire-grass':.31,'fallen-limb':.26,
    'ghost-caps':.31,'cotton-grass':.97,'cattail':1.32};
  const sat=v=>min(1,max(0,v));
  function stand(x,z){
    return .5+.25*sin(x*.047+z*.035+.8*cos(z*.051))+.16*cos(x*.094-z*.068)+.09*sin(z*.24-x*.091);
  }
  function bed(q){return Number.isFinite(q.habitat)?sat(q.habitat):sat(.72-.40*q.mud-q.waterDepth*.7)}
  function tree(original,tidal,x,z,rotation,q){
    if(original<5)return original; // keep the five original hand-authored species
    const patch=stand(x,z), dry=bed(q), roll=rotation/tau-Math.floor(rotation/tau);
    // Cold peat spires and pale multi-stem trunks break the draping marsh canopy.
    // The thin snag seats only receive a slender form; keep driftwood grottoes.
    if(original===7)return !tidal&&patch>.37&&roll<.68?11:7;
    const gradient=.60*patch+.22*dry+.18*roll;
    if(tidal)return gradient<.405?8:gradient>.585?9:5;
    return gradient<.436?11:gradient>.565?10:6;
  }
  function cover(original,tidal,x,z,rotation,q){
    const patch=stand(x+21,z-18),h=bed(q),roll=rotation/tau-Math.floor(rotation/tau);
    if(original==='water-lily')return patch+.19*roll>(tidal?.54:.64)?'water-spangles':original;
    if(tidal&&(original==='knees'||original==='brackish-sedge'||original==='rush-clump'))
      return patch+.21*h>.62&&q.waterDepth<.14?'saltwort':original;
    if(!tidal&&(original==='rush-clump'||original==='cotton-grass'||original==='sphagnum'))
      return patch+.22*roll<.54&&q.waterDepth<.09?'peat-tussock':original;
    if(!tidal&&(original==='cattail'||original==='marsh-fern')&&patch+.19*roll>.61&&q.waterDepth<.29)return 'bogbean';
    return original;
  }
  // All tiers share the same branching skeleton; only section counts, leaf
  // clusters and bark accents change, so ridgelines stay coherent on LOD swaps.
  function build(kind,lod,{tri,cane,blade,cap,polar}){
    if(!trees.includes(kind)&&!['water-spangles','saltwort','peat-tussock','bogbean'].includes(kind))return false;
    const v=(x,y,z)=>[x,y,z], foot=v(0,-.055,0), facets=lod===2?4:lod?5:6;
    const wob=(a,i)=>.5+.5*sin(a*8.731+i*2.514+4.17);
    function tuft(p,r,h,aspect,a,pal,seed){
      const N=lod===2?5:lod?6:8, top=polar(p,a,r*.13,h),under=polar(p,a+.71,r*.09,-h*.52);
      const ring=(i,inner)=>{
        const u=(i%N)*tau/N+a,rad=r*(.86+.22*wob(u,seed))*(inner?.62:1);
        return [p[0]+rad*cos(u),p[1]+h*((inner?.51:0)+.20*wob(u,seed+7)),p[2]+rad*aspect*sin(u)];
      };
      for(let j=0;j<N;j++){
        const s=ring(j,0),t=ring(j+1,0),hi=ring(j,1),hj=ring(j+1,1);
        tri(under,s,t,pal[0],.78+.12*wob(j,seed));
        if(lod===2){tri(s,top,t,pal[j%2+1],.86+.1*wob(j,seed));continue}
        tri(s,hi,t,pal[1],.81+.13*wob(j,seed));tri(hi,hj,t,pal[1+j%2],.80+.19*wob(j,seed+2));
        tri(hi,top,hj,pal[2],.89+.10*wob(j,seed+4));
      }
    }
    function strap(p,a,r,h,w,col){
      const mid=polar(p,a,r*.55,h*.47),rim=polar(p,a+.06,r*.8,h*.26),tip=polar(p,a+.10,r,-h*.46);
      const edge=(q,s)=>polar(q,a+1.57,s);
      const l=edge(mid,w),rr=edge(mid,-w),l2=edge(rim,w*.48),r2=edge(rim,-w*.48);
      tri(p,l,mid,col,.73,.11);tri(p,mid,rr,col,.98,.11);
      tri(l,l2,mid,col,.70,.14);tri(mid,l2,rim,col,.75,.19);tri(mid,rim,rr,col,1,.19);tri(rr,rim,r2,col,.91,.20);
      tri(l2,tip,rim,col,.80,.24);tri(rim,tip,r2,col,1.04,.24);
    }
    if(kind==='stilt-pandan'){
      // Three rings of sword leaves, forked trunks and slanting stilt roots.
      const bark=0x877358,trunk=v(.08,1.76,.06),fork=v(-.15,2.77,.16);
      cane(foot,trunk,.34,.23,bark,facets);cane(trunk,fork,.24,.14,bark,facets);
      for(let j=0;j<(lod===2?4:7);j++){
        let a=j*2.4+.34,lip=polar(trunk,a,.54,-.54),toe=polar(foot,a+.16,.91+.19*wob(a,1),-.12);
        cane(trunk,lip,.145,.105,0x8c6b51,facets);cane(lip,toe,.11,.047,0x77624e,facets);
      }
      for(let j=0;j<4;j++){
        const a=j*2.38+.23,top=polar(fork,a,j===3?.28:.80+.16*wob(a,3),j===3?1.90:.54+j*.31);
        cane(fork,top,.16,.09,bark,facets);
        for(let k=0,N=lod===2?7:lod?11:16;k<N;k++){
          const b=k*tau/N+.7*j,L=(j===3?1.28:1.04)*(.72+.40*wob(b,1)),col=[0x507658,0x64855b,0x91a36b,0x416957][k%4];
          if(lod===2){blade(top,b,L,-.31,.16,col,.27,.12);continue}
          strap(top,b,L,.55+.23*wob(b,2),.095+.035*wob(b,5),col);
          if(!lod&&k%3===0)blade(top,b+.17,L*.53,.59,.060,0x95ac72,.17,.12);
        }
        if(!lod&&j===1){const nut=polar(top,a,.19,-.29);cane(top,nut,.034,.027,bark,4);cap(nut,.15,.21,0xb47d4f,7)}
      }
    }else if(kind==='silver-buttonwood'||kind==='bog-paperbark'){
      // Silver buttonwoods spread low and laterally; the paperbarks rise in
      // luminous crooked pairs, with peeling bark visible below their crowns.
      const paper=kind==='bog-paperbark',bark=paper?0xb7aa8c:0x847966;
      const pal=paper?[0x455b4d,0x687d5b,0x89986b]:[0x475f57,0x708878,0x98a695];
      for(let j=0;j<(paper?3:4);j++){
        const a=j*2.38+.27,base=polar(foot,a,.10+.035*j),knee=polar(base,a,paper?.24:.52,paper?1.58:1.07);
        const mid=polar(knee,a+.53,paper?.27:.45,paper?1.35:.65),top=polar(mid,a-.33,paper?.32:.54,(paper?1.54:1.14)+.46*wob(a,3));
        cane(base,knee,j?.17:.31,j?.12:.23,bark,facets);cane(knee,mid,j?.13:.23,j?.10:.17,bark,facets);cane(mid,top,j?.095:.15,.056,bark,facets);
        tuft(top,paper?.78:.90,paper?.58:.40,.84,a,pal,j);
        const aux=polar(mid,a+1.24,.74,.5+.18*wob(a,1));cane(mid,aux,.11,.042,bark,facets);
        tuft(aux,paper?.75:.83,.41,.92,a+.81,pal,j+3);
        if(!lod){
          for(let k=0;k<8;k++){const b=k*2.4+j,p=polar(top,b,.65,.16);blade(p,b,.24+.12*wob(b,j),-.12,.084,pal[k%3],.09,.075)}
          if(paper)for(let k=0;k<5;k++){
            const t=(k+.5)/5,side=a+k*2.26,point=knee.map((v,i)=>v*t+base[i]*(1-t));
            const rim=polar(point,side,(j?.16:.27)*(1-t*.26)),end=polar(rim,side+.54,.062,-.105);
            tri(rim,polar(rim,side+1.5,.087,.038),end,k%2?0x7d715e:0xd9ccb1,.95);
          }
        }
      }
    }else if(kind==='bog-larch'){
      const H=5.13,needle=[0x3c5450,0x5b7462,0x859376],trunk=v(.08,H,.12);
      cane(foot,trunk,.21,.028,0x776a59,facets);
      // Sculpted staggered whorls leave genuine gaps instead of a solid cone.
      for(let j=0;j<5;j++){
        const h=1.48+j*.71,r=1.16*(1-j*.174),a=j*2.399,origin=v(.08*h/H,h,.12*h/H);
        for(let k=0,N=lod===2?4:lod?5:6;k<N;k++){
          const b=a+tau*k/N,p=polar(origin,b,r*.63,.14),tip=polar(origin,b,r,-.09);
          if(lod<2)cane(origin,p,.048,.019,0x6d6959,4);
          const l=polar(p,b+1.36,r*.29,.09),rgt=polar(p,b-1.36,r*.29,.09),crest=polar(p,b,-.15,.42);
          tri(origin,l,crest,needle[0],.84);tri(crest,l,tip,needle[1],.92);tri(crest,tip,rgt,needle[2],.89);
          if(!lod)for(let m=0;m<3;m++)blade(p,b+(m-1)*.65,r*.40,-.14,.083,needle[(k+m)%3],.05,.09);
        }
      }
    }else if(kind==='water-spangles'){
      // Paired floating rosettes leave the dark water between them visible.
      for(let j=0;j<7;j++){
        const a=j*2.4,p=polar(v(0,.026+j*.004,0),a,.16+.49*wob(a,1));
        for(let k=0;k<4;k++){
          const b=k*1.57+a,q=polar(p,b,.13+.045*wob(k,j),.011),m=polar(p,b,.073,.028);
          tri(p,polar(m,b+1.57,.059),q,0x78966d,.95);
          tri(p,q,polar(m,b-1.57,.059),0xa4ad78,.91);
        }
      }
    }else if(kind==='saltwort'){
      for(let j=0;j<7;j++){
        const a=j*2.399,p=polar(foot,a,.10),el=polar(p,a,.18+.07*wob(a,1),.18),tip=polar(el,a,.04,.22+.10*wob(a,j));
        cane(p,el,.042,.034,0x688469,4);cane(el,tip,.042,.015,j%3?0x86936e:0x9c806d,4);
        for(const s of [-1,1]){const n=polar(el,a+s*.91,.15,.13);cane(el,n,.035,.014,0x889c73,4)}
      }
    }else if(kind==='peat-tussock'){
      const soil=[0x4c5542,0x625f43,0x827a4b];tuft(v(0,.048,0),.34,.13,.86,.27,soil,1);
      for(let j=0;j<16;j++){
        const a=j*2.4,p=polar(v(0,.09,0),a,.09+.082*wob(a,3));
        strap(p,a,.29+.23*wob(a,5),.55+.33*wob(a,j),.029,[0x948e57,0x797f4b,0xaf9e65,0x68754c][j%4]);
      }
    }else{
      for(let j=0;j<6;j++){
        const a=j*2.4,top=polar(foot,a,.21+.23*wob(a,3),.25+.12*wob(a,5));
        cane(foot,top,.024,.016,0x72875b,4);
        for(let k=0;k<3;k++)blade(top,a+(k-1)*.89,.16+.07*wob(a,k),.07,.072,0x70905f,.077,.3);
        if(j===0||j===3){const bud=polar(top,a,.045,.17);cane(top,bud,.014,.010,0x789268,4);
          for(let k=0;k<5;k++)blade(bud,k*1.256,.07,.045,.03,0xd1c7ac,.022,.28)}
      }
    }
    return true;
  }
  return {trees,forms,tree,cover,build,horizons,horizonShapes,covers,coverHeight};
})();
