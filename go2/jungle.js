// The south-west rain forest joins the mangroves. Each LOD uses the same
// trunk curve, crown centre, phyllotaxis and root collar.
const RainForest=(()=>{
  const {sin,cos,PI}=Math
  const contains=(x,z)=>z>2322+17*sin(x*.057)&&x<1077+5*sin(z*.049)
  const names=['coconut','kapok','banana','banyan','pandan']
  function tree({rod,bud,tri},k,h,lod){
    const tall=k===1||k===3,pandan=k===4
    const H=h*(tall?.68:.79),shift=h*(k===0?.125:.053)
    const spine=t=>[shift*(2*t-t*t),H*t,.28*sin(t*PI)]
    const n=[12,5,2][lod]
    for(let i=0;i<n;i++){
      const a=spine(i/n),b=spine((i+1)/n)
      if(!i)a[1]-=.46
      rod([0x5b4531,0x775842,0x664532][i%3],a,b,h*(tall?.037:.024)*(1.23-.58*i/n))
    }
    const [x,y,z]=spine(1)
    if(lod===0)for(let i=0;i<8;i++){
      const a=i*2.4,r=h*(pandan?.177:.117)
      const foot=[r*cos(a),-.28,r*sin(a)]
      if(tall)tri(0x64462f,spine(.42),foot,[0,0,0])
      rod(0x503b28,spine(pandan?.34:.17),foot,h*(pandan?.012:.017))
    }
    if(tall){
      for(let j=0;j<(lod===2?5:10);j++){
        const a=j*2.4+k,r=h*(.12+.099*sin(j*.92)),X=x+r*sin(a),Z=z+r*cos(a)
        const Y=y+h*(.12+.073*cos(j*1.73))
        if(lod<2)rod(0x64412e,spine(.66),[X,Y,Z],h*.019)
        bud([0x1d5241,0x347140,0x517e31,0x407636][j%4],X,Y,Z,h*.19,h*.118,h*.176,.13,a)
        if(!lod){
          bud(0x66923c,X,Y+.076*h,Z,h*.151,h*.067,h*.16,0,a)
          const length=(k===3?.62:.28)*h*(.57+.42*sin(j))
          for(let i=0;i<6;i++){
            const t=i/6,at=u=>[X+.22*sin(u*6+a),Y-u*length,Z+.17*sin(a+u*5)]
            rod(0x364728,at(t),at(t+1/6),.028)
            const [u,v,w]=at(t)
            tri(0x568b32,[u,v,w],[u+.18,v-.25,w-.05],[u-.114,v-.14,w+.13])
          }
        }
      }
    }
    const levels=lod===2?6:lod===1?10:15,steps=lod===2?2:lod===1?4:10
    for(let i=0;i<levels;i++){
      const a=i*2.399+k,c=cos(a),s=sin(a)
      const len=h*(tall?.135:pandan?.247:.373)*(1+.18*sin(a*7))
      const high=tall?.22*h:0,fall=.91-1.11*i/levels
      const leaf=(t,w,d)=>[x+c*t*len-s*w,y+high+len*(t*fall-.83*t*t)-d,z+s*t*len+c*w]
      for(let j=0;j<steps;j++){
        const t=j/steps,u=(j+1)/steps
        const width=len*(.035+(k===2?.158:pandan?.057:.118)*sin(PI*(t+u)*.5))
        const tint=(i+j)%3
        for(const m of [-1,1]){
          const A=leaf(t,0,0),B=leaf(u,0,0)
          const ragged=(!lod&&k===0)?.061:0
          const C=leaf(u+ragged,m*width,width*.52),D=leaf(t+ragged*1.73,m*width*.87,width*.46)
          tri([0x296745,0x49833e,0x6d9e36][tint],A,B,C)
          tri(m===1?0x316739:0x427e32,A,C,D)
        }
      }
      if(!lod&&i<6&&!tall)bud(k===2?0xa9a434:0x96602a,x+.27*c,y-.23,z+.27*s,.157,k===2?.34:.174,.16)
    }
    if(!lod)for(let j=0;j<3;j++){
      const a=j*2.4
      for(let i=0;i<7;i++){
        const b=i*.899,X=.91*cos(a),Z=.91*sin(a)
        tri(i%2?0x4b8a32:0x2d6839,[X,0,Z],[X+cos(b)*.6,.41,Z+.71*sin(b)],[X+.61*cos(b+.9),.67,Z+.6*sin(b+.9)])
      }
    }
  }
  // Only the inland south-west rainforest. Shore palms and the other
  // biomes continue to use their existing models, placement and palette.
  const clamp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
  // The western headland continues below the old inland altitude cutoff.
  // Leave the waterline clear and blend into the path at the beach settlement.
  function depth(x,z,y){
    if(z<=2356||x>=1076||y<=.12||y>=60)return 0
    const fringe=1069+6*sin(z*.049)+2*sin(z*.14)
    return ease((fringe-x)/15)*ease((z-2356)/20)*ease((y-.12)/1.28)*ease((60-y)/6)
  }
  // A pair of stable canopy voices in world coordinates. Sector assignment is
  // continuous at its edges; each emitter fades by distance in the ambient mixer.
  const sourceCells=new Map();
  function sources(p){
    const ix=Math.floor(p.x/22),iz=Math.floor(p.z/22),id=ix+iz*2048;
    if(sourceCells.has(id))return sourceCells.get(id);
    const out=[];
    for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++){
      const n=(Math.imul(i,894371)^Math.imul(j,7537))>>>0;
      out.push({x:i*22+5+(n%13),z:j*22+4+((n>>>5)%15),y:p.y+3.3});
    }
    if(sourceCells.size>=16)sourceCells.clear();
    sourceCells.set(id,out);return out;
  }
  const deep=(x,z,y)=>depth(x,z,y)>.24;
  // Two silhouettes share a tapered ringed stem. Local geometry can also be
  // written into the cape's static batches without adding more draw calls.
  function crown({tri},kind,h,lod,ox=0,oy=0,oz=0,yaw=0){
    const fern=kind===1,scale=h/7,cs=cos(yaw),sn=sin(yaw)
    const world=(x,y,z)=>[ox+scale*(x*cs+z*sn),oy+scale*y,oz+scale*(z*cs-x*sn)]
    const n=[8,6,4][lod],tiers=[12,6,3][lod],H=fern?4.65:3.72
    const stem=(t,i)=>{
      const r=.148+.068*(1-t)+.21*Math.exp(-t*18),a=i*2*PI/n
      return world(.32*t*t+r*cos(a),t*H,r*sin(a))
    }
    for(let i=0;i<n;i++)for(let j=0;j<tiers;j++){
      const a=stem(j/tiers,i),b=stem(j/tiers,i+1),c=stem((j+1)/tiers,i),d=stem((j+1)/tiers,i+1)
      const bark=(i+j)%3===0?0x664335:fern?0x48322b:0x806147
      tri(bark,a,c,b);tri(bark,b,c,d)
    }
    const leaves=fern?[15,11,7][lod]:[13,11,9][lod],steps=[9,5,3][lod]
    for(let i=0;i<leaves;i++){
      const angle=fern?i*2.4:(i/(leaves-1)-.5)*2.85
      const length=fern?2.45+.53*sin(i*7):3.31-.33*Math.abs(angle)
      const green=fern?[0x32734e,0x469557,0x78a341]:[0x137455,0x259162,0x73ad51]
      const point=(t,w)=>{
        const bend=.34*sin(PI*t)-Math.abs(w)*.31
        if(fern){
          const d=length*t
          return world(.32+d*cos(angle)-w*sin(angle),H+1.16*sin(t*PI*.91)-t*t*(.83+.8*sin(i)),d*sin(angle)+w*cos(angle))
        }
        return world(.32+length*t*sin(angle)+w*cos(angle),H+length*t*cos(angle)-w*sin(angle)+bend-.52*t*t,(i%2?.54:-.54)*t+w*.52)
      }
      for(let j=0;j<steps;j++){
        const t=j/steps,u=(j+1)/steps
        const width=v=>fern?.41*(1-v*.85):.055+.42*Math.max(0,sin((v-.23)*PI*1.24))
        const a=point(t,0),b=point(u,0)
        for(const s of [-1,1]){
          const c=point(fern?t+.09:t,width(t)*s),d=point(fern?u+.04:u,width(u)*s)
          tri(green[(i+(s>0?1:0))%3],a,b,c)
          if(!fern||lod>0)tri(s<0?0x226845:green[i%3],b,d,c)
          if(!lod)tri(0xb3c457,a,b,point(t,.017*s))
        }
      }
    }
    if(!fern&&lod<2)for(let i=0;i<5;i++){
      const a=i*2.4
      tri(i%2?0xef6431:0xffbd4b,world(.3,H-.45,0),world(.32+.8*cos(a),H+.2,.72*sin(a)),world(.46,H,.21))
    }
  }
  function deepTree(A,k,h,lod){
    if(k===0||k===4)return crown(A,k===4?1:0,h,lod)
    const {tri,bud,rod}=A,H=h*(k===1?.7:k===3?.59:.77);
    const spine=t=>[h*.043*sin(t*1.76+k)-h*.043*sin(k),H*t,.28*sin(t*PI)];
    const bark=[0x55423b,0x776047,0x413b32,0x695341,0x695647,0x3b4034],
      leaves=[0x234d41,0x315e43,0x436d40,0x527d43,0x729149,0x1e4c40,0x597c3c];
    const rim=(pt,r,i,n,phase=0)=>[pt[0]+r*cos(2*PI*i/n+phase),pt[1],pt[2]+r*sin(2*PI*i/n+phase)];
    const broad=k===1||k===3;
    // Enlarged buttress feet are part of the original physical trunk. They
    // flatten to ground before extending beyond its collision collar.
    const n=lod===0?9:lod===1?7:5,levels=lod===0?8:lod===1?4:2;
    const radius=h*(broad?.044:.025);
    for(let i=0;i<levels;i++)for(let j=0;j<n;j++){
      const t=i/levels,u=(i+1)/levels,a=spine(t),b=spine(u);
      if(!i)a[1]-=.18;
      const ra=radius*(1.29-.80*t),rb=radius*(1.29-.80*u);
      const points=(p,r,j,l)=>rim(p,r*(1+.095*sin(j*3.1+l*6)),j,n,.14*k);
      const P=points(a,ra,j,t),Q=points(a,ra,j+1,t),R=points(b,rb,j+1,u),S=points(b,rb,j,u);
      tri(bark[j%6],P,R,Q);tri(bark[(j+i%3)%6],P,S,R);
    }
    if(lod<2){
      for(let j=0;j<(lod?4:7);j++){
        const a=j*2.39+k,c=cos(a),s=sin(a),r=h*(broad?.145:.11),foot=[c*r,-.07,s*r],
          top=[c*radius*.74,H*(broad?.27:.13),s*radius*.74],
          heel=[c*radius*.66,.08,s*radius*.66];
        const w=radius*.57,L=[heel[0]+s*w,-.05,heel[2]-c*w],R=[heel[0]-s*w,-.05,heel[2]+c*w];
        tri(bark[1],L,top,foot);tri(bark[2],foot,top,R);tri(bark[0],R,top,L);
        if(!lod)tri(0x546a43,L,foot,[c*r*.55+s*w*.2,.011,s*r*.55-c*w*.2]);
      }
    }
    if(broad){
      const size=k===3?1.18:1,branches=lod===0?8:lod===1?6:5;
      for(let j=0;j<branches;j++){
        const turn=j*2.399+k,c=cos(turn),s=sin(turn),d=h*(.20+.048*sin(j*3.06))*size,
          a=spine(.50+.10*(j%3)),b=[d*.55*c,H*(.82+.04*sin(j)),d*.55*s],
          tip=[d*c,H+h*(.12+.071*cos(j*2.17)),d*s];
        if(lod!==2){rod(bark[j%6],a,b,h*.020);rod(bark[(j+1)%6],b,tip,h*.011)}
        // A forked limb supports distinct irregular crown lobes.
        const twigs=lod===0?3:lod===1?2:1;
        for(let l=0;l<twigs;l++){
          const side=(l-(twigs-1)/2)*.10*h,
            x=tip[0]+s*side,y=tip[1]+h*(.037*cos(l*2.7+j)),z=tip[2]-c*side,
            r=h*(.123+.023*sin(j+2*l))*size;
          if(!lod&&l!==1)rod(bark[(j+l)%6],b,[x,y,z],h*.0065);
          bud(leaves[(j+l)%6],x,y,z,r,h*.098,r*.91,.15,turn);
          if(lod!==2)bud(leaves[(l+j+2)%7],x-.033*h*c,y+.058*h,z-.023*h*s,r*.8,h*.063,r*.75,0,turn);
          if(lod===0){
            // Serrated, folded leaf sprays break hard crown edges without
            // individual transparent sprites; six opaque facets per spray.
            for(let u=0;u<3;u++){
              const phi=turn+u*2.39,leaf=[x+r*.82*cos(phi),y+h*.021,z+r*.82*sin(phi)],
                tip=[x+r*1.52*cos(phi),y-h*.026,z+r*1.52*sin(phi)],left=[leaf[0]-.21*r*sin(phi),leaf[1]+.067*h,leaf[2]+.21*r*cos(phi)],
                right=[leaf[0]+.31*r*sin(phi),leaf[1]-.028*h,leaf[2]-.31*r*cos(phi)];
              tri(leaves[(j+u+4)%7],leaf,left,tip);tri(leaves[(j+u+1)%7],leaf,tip,right);
            }
          }
        }
        // Strangler roots and creepers drape from branches; the lowest end
        // stays above walking head height unless directly on the trunk.
        if(lod===0&&j%2===0){
          const len=Math.min(tip[1]-2.12,h*(k===3?.64:.29)*(.8+.12*sin(j)));
          const point=t=>[tip[0]+.29*sin(t*7+j),tip[1]-Math.max(.4,len)*t,tip[2]+.23*sin(t*5+j)];
          for(let l=0;l<6;l++){
            const t=l/6,p=point(t);rod(k===3?0x6a5941:0x42603b,p,point((l+1)/6),k===3?.037:.026);
            if(k===1||l%2===0){
              const angle=l*2.39+j;tri(0x649144,p,[p[0]+.27*cos(angle),p[1]-.14,p[2]+.27*sin(angle)],[p[0]+.12*sin(angle),p[1]-.29,p[2]-.12*cos(angle)]);
            }
          }
        }
      }
      const top=spine(1);bud(0x73954e,top[0],H+h*.24,top[2],h*.205*size,h*.118,h*.177*size);
      if(!lod){
        bud(0x416d40,top[0]-.14*h,H+h*.18,top[2]+.075*h,h*.137,h*.09,h*.16);
        // Epiphytic bromeliads rooted in the branch forks.
        for(let i=0;i<3;i++){
          const p=spine(.49+i*.13),a=i*2.4;
          for(let j=0;j<7;j++){
            const b=j*.9+a,base=[p[0]+radius*cos(a),p[1],p[2]+radius*sin(a)],
              tip=[base[0]+.49*cos(b),base[1]+.31+.12*sin(j),base[2]+.49*sin(b)];
            tri(j%2?0x7d9c46:0x3b7545,base,[base[0]+.15*sin(b),base[1]+.18,base[2]-.15*cos(b)],tip);
          }
        }
      }
    }else{
      // Banana leaves / screwpine: torn longitudinal blades with a pronounced
      // midrib, not the coconut frond silhouette used on the beach.
      const leavesN=lod===0?11:lod===1?8:6,segments=lod===0?8:lod===1?4:2,top=spine(1);
      const len=h*(k===2?.37:.25);
      for(let j=0;j<leavesN;j++){
        const a=j*2.399,c=cos(a),s=sin(a),length=len*(.81+.22*sin(j*3.03)),lift=h*(.15-.12*j/leavesN);
        const point=(t,w=0,down=0)=>[top[0]+length*t*c-w*s,top[1]+lift*sin(t*PI*.78)-length*.49*t*t-down,top[2]+length*t*s+w*c];
        for(let i=0;i<segments;i++){
          const t=i/segments,u=(i+1)/segments,mid=(t+u)*.5,w=length*(k===2?.145:.065)*sin(mid*PI);
          for(const d of [-1,1]){
            const slash=(k===2&&!lod&&i%3===1)?(u-t)*.24:0,A=point(t),B=point(u),C=point(u-slash,d*w,.15*w),D=point(t+slash,d*w*.88,.12*w);
            tri(leaves[d<0?1+j%2:3+j%2],A,B,C);tri(leaves[d<0?2:4],A,C,D)
          }
          if(!lod){ // two facets, not an eight-sided cylinder per leaf segment
            const w=h*.0025;
            tri(0x9ca85c,point(t,-w,-w),point(u,-w,-w),point(u,w,-w));
            tri(0x9ca85c,point(t,-w,-w),point(u,w,-w),point(t,w,-w));
          }
        }
      }
      if(!lod&&k===2){
        const [x,y,z]=top;
        for(let i=0;i<7;i++)bud(i%2?0xa9a944:0x8e9848,x+.13*sin(i*2.4),y-.24-i*.067,z+.13*cos(i*2.4),.088,.139,.086,.3);
      }
    }
  }
  function undergrowth(A,k){
    const {tri}=A,pal=[0x244d3b,0x356b45,0x527b48,0x819d53,0x95b568];
    // Folded tropical foliage with low triangle counts and no alpha images.
    const origin=[0,-.024,0];
    const blade=(a,len,h,w,bend=0)=>{
      const p=(t,d)=>[t*len*cos(a)-d*sin(a),h*Math.sin(t*PI*.76)-.28*h*t*t+bend*t,-.04+t*len*sin(a)+d*cos(a)];
      for(let i=0;i<4;i++){
        const t=i/4,u=(i+1)/4,wide=w*sin(PI*(t+u)/2);
        for(const s of [-1,1]){
          tri(pal[(i+(s>0?1:0))%5],p(t,0),p(u,0),p(u,s*wide));
          tri(pal[(i+2)%5],p(t,0),p(u,s*wide),p(t,s*wide*.86));
        }
      }
      return p
    };
    if(k===0){
      for(let j=0;j<9;j++){
        const a=j*2.399,stem=blade(a,.94+.15*sin(j),.46+.085*cos(j),.071);
        // Fern pinnae flank the central rachis, tapered toward the edge.
        for(let i=1;i<=5;i++)for(const d of [-1,1]){
          const t=i/6,r=.17*sin(PI*t),a0=stem(t,0),b=stem(t+.055,d*r),c=stem(t+.14,0);
          tri(pal[(j+i)%5],a0,b,c);
        }
      }
    }else if(k===1){
      for(let j=0;j<6;j++)blade(j*2.399,.64+.22*sin(j),.65+.08*cos(j),.205);
      for(let i=0;i<3;i++){
        const a=i*2.4,h=.49+.13*sin(i*2.1),p=[.12*cos(a),h,.12*sin(a)];
        tri(0x768650,origin,[p[0]-.022,p[1],p[2]+.022],p);
        for(let j=0;j<6;j++){
          const a=j*PI/3,b=(j+1)*PI/3;
          tri(j%2?0xf0c173:0xcf7c47,p,[p[0]+.095*cos(a),h+.024,p[2]+.095*sin(a)],[p[0]+.11*cos(b),h+.039,p[2]+.11*sin(b)]);
        }
        tri(0xac573e,[p[0]-.025,h+.03,p[2]],[p[0]+.024,h+.034,p[2]],[p[0],h+.073,p[2]+.018])
      }
    }else{
      for(let j=0;j<8;j++)blade(j*2.399,.62+.24*sin(j),.52+.22*cos(j),.17,.08);
      for(let j=0;j<3;j++){
        const a=j*2.4,p=[.15*cos(a),.77+.09*cos(j),.15*sin(a)];
        tri(0xae8c49,origin,[p[0]-.02,p[1],p[2]-.023],p);
        for(let l=0;l<3;l++){
          const tip=[p[0]+.13*cos(a),p[1]-.08*l,p[2]+.13*sin(a)];
          tri(l%2?0xbe613a:0xe9a957,[p[0],p[1]-.07*l,p[2]],tip,[tip[0]-.052,p[1]-.11*l-.06,tip[2]+.06]);
        }
      }
    }
  }
  return {contains,tree,names,crown,depth,deep,deepTree,undergrowth,sources}
})()
