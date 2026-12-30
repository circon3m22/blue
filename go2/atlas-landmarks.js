// North-up cartographic footprints use the original world metres. Marker
// glyphs are independent screen-pixel symbols, never world-space objects.
globalThis.IslandAtlas=(()=>{
  const TAU=Math.PI*2;
  function rect(g,x,z,w,d,color){g.fillStyle=color;g.fillRect(x-w/2,z-d/2,w,d)}
  function oval(g,x,z,r,color){g.fillStyle=color;g.beginPath();g.arc(x,z,r,0,TAU);g.fill()}
  function poly(g,points,color){g.fillStyle=color;g.beginPath();points.forEach(([x,z],i)=>i?g.lineTo(x,z):g.moveTo(x,z));g.closePath();g.fill()}
  function castle(g,x,z,plan){
    g.save();g.translate(x,z);
    const [cx,cz,w,d]=plan.roof;
    // The footprint and eight towers come from the same exterior plan as
    // the real castle, including the open southern gate and side galleries.
    rect(g,0,2,w+5,d+13,'#23283999');
    for(const s of [-1,1]){
      rect(g,s*27+2,1,5,55,'#252a3ba0');
      rect(g,s*27,-1,3.8,52,'#49394c');
      rect(g,s*27-.6,-1,1.4,52,'#d3c4b8');
      rect(g,s*15,23,19,3.8,'#49394c');
      rect(g,s*15,22.4,18,1.6,'#ad9ba3');
    }
    rect(g,cx,cz,w+2,d+2,'#30354f');
    rect(g,cx,cz,w,d,'#525571');
    rect(g,cx,cz-d*.22,w,d*.56,'#85849d');
    for(let i=1;i<8;i++){
      const dz=-d/2+i*d/8;
      rect(g,cx,cz+dz,w-2,.62,i<4?'#a0a0b7':'#343951');
    }
    rect(g,cx,cz,w-2,1.4,'#c7c3ca');
    rect(g,cx,cz+d*.34,w-3,1.1,'#393b54');
    for(const [tx,tz,r] of plan.towers){
      oval(g,tx+2,tz+3,r+1.4,'#232739a0');
      oval(g,tx,tz,r+1.4,'#493a51');
      oval(g,tx,tz,r+.6,'#b0a8bc');
      oval(g,tx,tz,r-.1,'#515672');
      poly(g,[[tx-r*.73,tz-r*.33],[tx,tz-r*.92],[tx+r*.72,tz-r*.38],[tx,tz]],'#b2aebe');
      poly(g,[[tx-r*.72,tz+r*.38],[tx,tz+r*.88],[tx+r*.73,tz+r*.33],[tx,tz]],'#30354f');
      oval(g,tx,tz,.65,'#efc374');
    }
    rect(g,0,22.8,6.6,2.4,'#6e442e');
    rect(g,0,24,3.2,1.1,'#d9b178');
    poly(g,[[0,-12],[5,-10],[0,-8]],'#b84b47');
    g.restore();
  }
  function wreck(g,ship){
    const {x,z,yaw,side=1}=ship;
    g.save();g.translate(x,z);g.rotate(-yaw);g.scale(side,1);
    poly(g,[[-3.9,-2.5],[1,-2.9],[4.4,-1.7],[5.3,0],[4.4,1.7],[1,2.9],[-3.9,2.5]],'#23334099');
    poly(g,[[-3.9,-2.25],[.8,-2.5],[3.6,-1.65],[4.65,0],[3.6,1.65],[.8,2.5],[-3.9,2.25]],'#583b39');
    poly(g,[[-3.6,-1.6],[.6,-1.8],[3.9,0],[.6,1.8],[-3.6,1.6]],'#ad7b52');
    for(let j=0;j<5;j++)rect(g,-3+j*1.03,0,.42,3.25-j*.15,j%2?'#714636':'#d7a170');
    if(side<0){rect(g,-2.3,0,2.6,3,'#76503e');rect(g,-2.3,0,.6,3,'#c89158')}
    g.restore();
  }
  function lighthouse(g,x,z,roof){
    oval(g,x+4,z+5,5.25,'#25314499');
    for(const [r,col] of [[4.7,'#6a534d'],[3.95,'#f1dfbd'],[3.2,'#6d5350'],[2.62,'#be4c39'],[1.2,'#f9d174']])
      oval(g,x,z,r,col);
    // Keeper's actual cottage position and footprint in northLight.
    roof(x-10,z-4,8.15,6.65,0,'#ba5340');
  }
  function mill(g,x,z){
    oval(g,x+2,z+2,3.65,'#283344aa');
    oval(g,x,z,3.54,'#653b3c');oval(g,x,z,2.91,'#b45f3d');oval(g,x,z,1.25,'#dfad64');
    rect(g,x,z+4.15,13.4,1.05,'#513d3d');
    rect(g,x-4.1,z+4.15,5.4,.62,'#edd5a1');rect(g,x+4.1,z+4.15,5.4,.62,'#edd5a1');
  }
  function nest(g,x,z){
    oval(g,x+1,z+1,3.4,'#26314288');oval(g,x,z,3.0,'#66463b');oval(g,x,z,2.1,'#ad7f48');
    oval(g,x,z,1.05,'#efdbab');
  }
  // Adapt the cartographic marker size, but do not modify discovery or world
  // objects. Every symbol is a small, native-pixel-inspired shape, not ! cues.
  function marker(g,kind,x,y,r=8){
    g.save();g.translate(Math.round(x),Math.round(y));g.scale(r/8,r/8);
    rect(g,0,0,16,16,'#182a44');rect(g,0,0,13,13,'#f2dfa7');
    const ink='#493848',gold='#bb8148',blue='#356f86';
    if(kind==='castle'){
      rect(g,0,1,8,7,ink);rect(g,-4,-1,3,10,ink);rect(g,4,-1,3,10,ink);
      for(const s of [-4,0,4])rect(g,s,-5,2,2,ink);rect(g,0,3,2,4,'#f2dfa7');
    }else if(kind==='lighthouse'){
      rect(g,0,1,4,9,ink);rect(g,0,-1,4,2,'#b54a3e');rect(g,0,-5,6,3,ink);
      rect(g,0,-5,3,1,'#ffe9a4');rect(g,-5,-5,2,1,gold);rect(g,5,-5,2,1,gold);
    }else if(kind==='wreck'){
      poly(g,[[-6,-2],[6,-2],[3,4],[-3,4]],ink);rect(g,0,-2,1,9,gold);poly(g,[[0,-6],[5,-2],[0,-2]],'#89553d');rect(g,0,5,10,1,blue);
    }else if(kind==='mill'){
      rect(g,0,2,4,8,ink);poly(g,[[-3,0],[0,-4],[3,0]],gold);
      rect(g,0,-1,11,1,ink);rect(g,0,-1,1,10,ink);
      rect(g,-4,-2,3,3,ink);rect(g,4,1,3,3,ink);
    }else if(kind==='bridge'){
      rect(g,0,0,12,4,ink);for(let j=-4;j<=4;j+=4)rect(g,j,0,2,8,gold);
      rect(g,0,5,12,1,blue);
    }else if(kind==='raid'||kind==='cacheRaid'||kind==='raided'){
      const paint=kind==='raid'?'#ad352d':kind==='cacheRaid'?'#cb8223':'#337269'
      rect(g,0,0,14,14,paint)
      if(kind==='raided')poly(g,[[-5,0],[-3,-2],[-1,0],[4,-5],[6,-3],[-1,4]],'#fff6cc')
      else if(kind==='cacheRaid'){
        rect(g,0,0,10,7,ink);rect(g,0,0,10,1,'#ffecab');rect(g,0,1,2,3,'#ffecab')
      }else{
        rect(g,-3,0,2,10,'#fff2c6');poly(g,[[-2,-5],[5,-5],[3,-2],[5,1],[-2,1]],'#fff2c6')
      }
    }else if(kind==='camp'){
      poly(g,[[-6,4],[0,-5],[6,4]],ink);poly(g,[[0,-1],[2,4],[-2,4]],gold);
    }else if(kind==='nest'){
      oval(g,0,1,6,ink);oval(g,0,1,4,gold);
      oval(g,-2,0,1.4,'#f8eaca');oval(g,2,1,1.5,'#f8eaca');
    }else if(kind==='cave'){
      poly(g,[[-6,5],[-5,-2],[0,-6],[5,-2],[6,5]],ink);poly(g,[[-3,5],[-3,0],[0,-2],[3,0],[3,5]],'#b5a28a');
      rect(g,0,4,5,1,blue);
    }else if(kind==='arch'){
      rect(g,-4,1,3,9,ink);rect(g,4,1,3,9,ink);rect(g,0,-4,8,3,ink);rect(g,0,4,4,1,blue);
    }else if(kind==='beach'){
      poly(g,[[-6,-2],[0,-6],[6,-2]],gold);rect(g,0,1,1,7,ink);rect(g,0,5,10,1,blue);
    }else{
      poly(g,[[-6,-1],[0,-6],[6,-1]],gold);rect(g,0,2,8,7,ink);rect(g,0,3,2,4,'#f2dfa7');
      if(kind==='town'||kind==='village'){rect(g,-5,0,2,6,ink);rect(g,5,0,2,6,ink)}
    }
    g.restore();
  }
  // Overview mode intentionally fits the whole atlas while the world
  // discovery state is left untouched. Returning restores the earlier view.
  function overview(w,h){return {cx:w/2,cy:h/2,zoom:1}}
  return {castle,wreck,lighthouse,mill,nest,marker,overview};
})();
