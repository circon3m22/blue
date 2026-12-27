// The western granite shelf, middle slate folds and eastern frost cirques
// are parts of one bed. All coordinates are in the game's own metres.
const RidgeNature=(()=>{
  const {min,max,sin,cos,abs,hypot}=Math,TAU=Math.PI*2;
  const clamp=x=>max(0,min(1,x)), smooth=x=>(x=clamp(x),x*x*(3-2*x));
  const granite=(x,z)=>smooth((1090-x+.32*(z-1937)+11*sin(z*.039))/145);
  function relief(x,z,y,fold,scar,clearance){
    if(clearance<=6.5||y<28)return 0;
    let h=0;
    // A chain of glacially scoured outcrops: rounded stoss faces and
    // short plucked scarps, separated by shallow grassy saddles.
    for(const [a,b,L,W,amp] of bosses){
      const X=x-a,Z=z-b;
      if(abs(X)>L+W||abs(Z)>L+W)continue;
      const u=(.82*X+.572*Z)/L,v=(-.572*X+.82*Z)/W;
      const t=1-(u*u+v*v);
      if(t>0)h+=amp*t*t*(.86+.25*u+.2*fold)-1.12*t*t*smooth((u-.04)/.28);
    }
    // A single recognizable horseshoe (not noise stamped across all peaks):
    // bite into the bowl, leave the rim rising on the shadowed back wall.
    const u=(x-1221)/39,v=(z-1925)/32;
    if(abs(u)<1.33&&abs(v)<1.33){
      const radius=hypot(u+.07*fold,v+.10*scar);
      const rim=1-smooth(abs(radius-.79)/.37),bowl=1-smooth(radius/.82);
      h+=8.7*rim*smooth((.94-v)/1.15)-5.25*bowl;
    }
    // Short, oblique dip slopes ending in darker, undercut slate ledges.
    const band=smooth((x-995)/46)*smooth((1166-x)/42)*smooth((z-1848)/41)*smooth((2041-z)/53);
    if(band>.001){
      const phase=.094*(x-1040)+.066*(z-1944)+fold*.81+.42*sin(z*.042);
      const tooth=sin(phase)+.36*sin(phase*2+.55);
      h+=band*(1.72*tooth+1.05*smooth((tooth+.18)/.42)-.54);
    }
    return max(-6,min(10,h))*smooth((clearance-6.5)/8.3)*smooth((y-28)/31);
  }
  const bosses=[[856,1880,29,14,6.6],[877,1892,16,12,4.7],[913,1907,25,11,7.3],
    [938,1894,22,12,5.9],[956,1928,28,16,6.1],[860,1931,19,12,4.9],[971,1951,17,9,3.8]];
  // A low-poly triangle recorder; one instanced draw per existing model/LOD.
  // Stable outlines at all LODs, no alpha textures, and no new draw pools.
  function model(kind,lod,api){
    const {tri}=api,far=lod===2,near=lod===0;
    const hex=kind===10?[0x566270,0x697688,0x8a99a4,0xbbc5c8]:kind===9?[0x695e59,0x847b71,0x978c7d,0xafaa8d]:[0x47535e,0x586673,0x778391,0x89969d];
    function ring(x,z,y,rx,rz,a,n,lean=0,rough=.14){
      return Array.from({length:n},(_,i)=>{
        const t=TAU*i/n+a,f=1+rough*sin(i*7.13+a*17)+rough*.37*cos(i*2.7-a);
        return [x+rx*f*cos(t),y+lean*(rx*cos(t))+.06*rz*sin(i*7.9+a),z+rz*f*sin(t)];
      });
    }
    function join(A,B,colors){
      for(let i=0;i<A.length;i++){
        const j=(i+1)%A.length,c=colors[i%colors.length];
        tri(c,A[i],B[i],A[j]);tri(c,A[j],B[i],B[j]);
      }
    }
    function stone(x,z,rx,rz,h,a,slab=false,snow=false){
      const n=slab?5:7;
      const base=ring(x,z,-.52*h,rx*.94,rz*.94,a,n,0);
      const rim=ring(x+.05*h,z+.03*h,.39*h,rx,rz,a,n,slab?.26:.07);
      const top=ring(x+.13*h,z+.018*h,.84*h,rx*(slab?.83:.60),rz*(slab?.81:.66),a,n,slab?.24:.08);
      join(base,rim,[hex[1],hex[0],hex[1]]);
      join(rim,top,[hex[2],hex[1],hex[2],hex[1]]);
      const apex=[x+.09*h,h,z-.04*h];
      for(let i=0;i<n;i++)tri(snow?(i%3?0xcbd6d6:0xb6c4cd):hex[3-i%2],top[i],apex,top[(i+1)%n]);
      if(near&&kind!==11){
        // Mineral/lichen flecks lie on the cap triangle, not on camera-facing sprites.
        for(let i=0;i<n;i+=2){
          const p=top[i],q=top[(i+1)%n],sub=(u,v)=>[p[0]+u*(q[0]-p[0])+v*(apex[0]-p[0]),p[1]+u*(q[1]-p[1])+v*(apex[1]-p[1])+.007,p[2]+u*(q[2]-p[2])+v*(apex[2]-p[2])];
          tri(snow?0xe0e7e2:kind===9?0xa9a57c:0x9ca7a1,sub(.17,.13),sub(.18,.37),sub(.65,.17));
        }
      }
    }
    if(kind===8){ // Split slate blades, dipping in one direction.
      stone(.05,0,.92,.50,1.1,.37,true);
      stone(-.52,.40,.48,.28,.66,.37,true);stone(.54,-.54,.56,.27,.54,.39,true);
      return true;
    }
    if(kind===9){ // Three weathered blocks around a jointed granite tor.
      stone(-.36,.10,.55,.72,.74,.18);stone(.40,-.05,.51,.69,.97,.20);
      stone(.17,.55,.49,.33,.41,.69);
      return true;
    }
    if(kind===10){ // Wind scoops the sheltered side, snow rests on the lip only.
      stone(0,0,.88,.69,1.06,.27,true,true);
      stone(-.51,.59,.56,.40,.56,-.39,true,false);
      return true;
    }
    if(kind===11){
      // A deliberately small fan: six low sherds, each only five facets + cap.
      for(let i=0;i<6;i++){
        const a=i*2.399,x=.67*cos(a),z=.53*sin(a),d=.16+.08*sin(i*1.72),p=ring(x,z,-.082,d*1.51,d*.78,.41+i*.23,5,0);
        const t=[x+d*.23,.08+.08*cos(i*1.34),z-d*.16];
        for(let j=0;j<5;j++)tri(hex[(j+i)%3+1],p[j],t,p[(j+1)%5]);
      }return true;
    }
    function frond(c,A,B,w){
      const dx=B[0]-A[0],dz=B[2]-A[2],l=hypot(dx,dz)||1;
      const m=[.58*B[0]+.42*A[0],.57*B[1]+.43*A[1]+.20*w,.58*B[2]+.42*A[2]];
      const L=[m[0]-w*dz/l,m[1],m[2]+w*dx/l],R=[m[0]+w*dz/l,m[1],m[2]-w*dx/l];
      tri(c,A,L,B);tri(c,A,B,R);
    }
    function branch(A,B,r,s,c){
      const dx=B[0]-A[0],dy=B[1]-A[1],dz=B[2]-A[2],len=hypot(dx,dy,dz),hor=hypot(dx,dz);
      if(len<.001)return;
      const U=hor>.001?[-dz/hor,0,dx/hor]:[1,0,0],V=[(dy*U[2]-dz*U[1])/len,(dz*U[0]-dx*U[2])/len,(dx*U[1]-dy*U[0])/len];
      const rim=(P,r)=>[0,2.0944,4.1888].map(t=>P.map((v,j)=>v+r*(cos(t)*U[j]+sin(t)*V[j])));
      join(rim(A,r),rim(B,s),[c]);
    }
    if(kind===1||kind===5||kind===7){
      const small=kind===5,ice=kind===7,h=small?2.54:ice?5.95:7.95;
      const bark=ice?0x67696b:0x796358;
      const greens=ice?[0x496064,0x708482,0xa2ada4,0xced4c6]:small?[0x354e45,0x546952,0x708065,0x879472]:[0x344c48,0x526755,0x708164,0x8c9670];
      const arms=small?5:ice?8:7;
      const axis=t=>[h*(small?.19:.075)*t*t,h*t,h*.033*sin(t*4.3)];
      branch(axis(-.13),axis(.51),small?.15:.21,small?.10:.13,bark);
      branch(axis(.51),axis(.81),small?.10:.13,.075,bark);
      branch(axis(.81),axis(1),.075,.026,bark);
      for(let j=0;j<arms;j++){
        const t=j/(arms-1),a=j*2.399+.3,sz=small?1.12:ice?1.24:1.75;
        const rad=sz*(1-.46*t)*(1+.12*sin(j*6.7)),Y=h*((small?.19:ice?.31:.58)+t*(small?.57:ice?.61:.36));
        // Flagged krummholz and ice-scarred fir are lee-heavy, while
        // foothill pine forms broken parasol crowns on exposed branches.
        const X=axis(Y/h)[0]+rad*(cos(a)+(small?.63:ice?.29:.05)),Z=rad*sin(a);
        const A=axis(max(.06,Y/h-(small?.23:.16))),B=[X*.68,Y-(small?.29:.49),Z*.74],C=[X,Y,Z];
        branch(A,B,small?.087:.11,.054,bark);branch(B,C,.052,.026,bark);
        const r=small?.78:ice?.72:1.17,high=r*(ice?.83:small?.54:.49);
        const b=ring(X,Z,Y-.27*r,r*(1+.11*sin(j)),r*.78,a,far?5:7,0);
        const c=ring(X+.08*r,Z,Y+.20*r,r*.81,r*.61,a+.05,far?5:7,0);
        join(b,c,[greens[1],greens[0],greens[1]]);
        for(let l=0;l<c.length;l++){
          const next=(l+1)%c.length;
          tri(greens[ice&&(j+l)%4===0?3:l%3===0?1:2],c[l],[X+.19*r,Y+high,Z-.08*r],c[next]);
          tri(greens[0],b[next],[X,Y-.4*r,Z],b[l]);
          // Drape needles in broken sprays past the crown envelope. In the
          // high belt just the upward needles carry rime, never a white tree.
          if(!far){
            const theta=a+TAU*l/c.length,step=near?3:1;
            for(let f=0;f<step;f++){
              const d=theta+(f-1)*.34,dy=ice?-.26:small?-.16:-.12;
              const tip=[b[l][0]+(.20+.09*(f%2))*r*cos(d),b[l][1]+dy*r,b[l][2]+(.20+.09*(f%2))*r*sin(d)];
              frond(greens[ice&&(j+l+f)%8===0?3:(j+l+f)%4===0?2:1],c[l],tip,.10*r);
              if(near&&f===1){
                const fork=[tip[0]-.12*r*sin(d),tip[1]+.13*r,tip[2]+.12*r*cos(d)];
                frond(greens[ice?2:1],b[l],fork,.055*r);
              }
            }
          }
        }
      }return true;
    }
    if(kind<12||kind>14)return false;
    if(kind===12){ // Gentians: trumpet tubes with five folded blue lips.
      for(let i=0;i<4;i++){
        const a=i*2.4,x=.21*cos(a),z=.21*sin(a),h=.27+.12*(i%2);
        branch([x*.3,-.08,z*.3],[x,h,z],.024,.013,0x546e4d);
        for(let j=0;j<3;j++){const b=a+j*2.09;frond(0x637b54,[x*.4,.04,z*.4],[x+.25*cos(b),.12,z+.25*sin(b)],.056)}
        for(let j=0;j<5;j++){
          const b=j*TAU/5,p=[x+.076*cos(b),h+.052,z+.076*sin(b)],q=[x+.076*cos(b+TAU/5),h+.052,z+.076*sin(b+TAU/5)];
          tri(j%2?0x526b93:0x6179a2,[x,h-.068,z],p,q);
          tri(0x899ba9,p,[x+.124*cos(b+.56),h+.104,z+.124*sin(b+.56)],q);
        }
      }
    }else if(kind===13){ // Edelweiss: silver bracts in a star, over a grey rosette.
      for(let i=0;i<3;i++){
        const a=i*2.4,x=.24*cos(a),z=.24*sin(a),h=.18+i*.033;
        branch([x*.71,-.09,z*.71],[x,h,z],.024,.012,0x74836e);
        for(let j=0;j<7;j++){
          const b=a+j*TAU/7;
          frond(j%2?0x778671:0x626e60,[x,0,z],[x+.24*cos(b),.085,z+.24*sin(b)],.043);
          frond(j%2?0xc2c5aa:0xd9d8bd,[x,h,z],[x+.134*cos(b),h+.058,z+.134*sin(b)],.034);
        }
        tri(0xb3a471,[x-.043,h+.031,z-.022],[x,h+.062,z+.04],[x+.042,h+.032,z]);
      }
    }else{ // A low heather cushion with upright, not flat, flower spikes.
      for(let i=0;i<7;i++){
        const a=i*2.4,x=.30*cos(a),z=.26*sin(a),h=.23+.09*sin(i*1.6);
        branch([0,-.08,0],[x,h,z],.035,.014,0x6a6858);
        for(let j=1;j<=4;j++){
          const t=j/5,b=a+j*1.94,p=[x*t,h*t,z*t];
          frond(j<3?0x68744c:0x817761,p,[x*t+.16*cos(b),h*t+.086,z*t+.16*sin(b)],.046);
          if(j>2)frond(j===4?0xa18489:0x917479,p,[x*t+.072*cos(b+.8),h*t+.112,z*t+.072*sin(b+.8)],.049);
        }
      }
    }return true;
  }
  return {granite,relief,model};
})();
