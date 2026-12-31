// North-up cartographic footprints use the original world metres. Marker
// glyphs are independent screen-pixel symbols, never world-space objects.
globalThis.IslandAtlas=(()=>{
  const TAU=Math.PI*2;
  function rect(g,x,z,w,d,color){g.fillStyle=color;g.fillRect(x-w/2,z-d/2,w,d)}
  function oval(g,x,z,r,color){g.fillStyle=color;g.beginPath();g.arc(x,z,r,0,TAU);g.fill()}
  function poly(g,points,color){g.fillStyle=color;g.beginPath();points.forEach(([x,z],i)=>i?g.lineTo(x,z):g.moveTo(x,z));g.closePath();g.fill()}
  // These coordinates come from the same world objects as the raid AI.
  // Never reroll sites when opening a map or the field book.
  function districts(g,camps,voyage){
    function roof(x,z,r,c){
      oval(g,x+.35,z+.52,r+.16,'#34283488')
      oval(g,x,z,r,'#473036');oval(g,x,z,r*.87,c)
      for(let j=0;j<8;j++){
        const a=j*TAU/8,tip=t=>[x+Math.cos(t)*r*.83,z+Math.sin(t)*r*.83]
        poly(g,[[x,z],tip(a),tip(a+.57)],j<3?'#46233748':'#ffe6a945')
      }
      oval(g,x,z,r*.24,'#633f39')
    }
    for(const c of camps){
      const {x,z}=c.data
      oval(g,x,z,c.radius,'#a37b4c88')
      for(const {p,r,kind,data,angle} of c.structures){
        g.save();g.translate(p.x,p.z);g.rotate(-angle)
        if(!data.hp){
          rect(g,0,0,r*1.6,r*1.3,'#574943')
          rect(g,-r*.38,r*.2,r*.46,r*.38,'#988467')
        }else if(kind==='tent')roof(0,0,r,'#c89152')
        else{
          const hue={tower:'#526878',store:'#b48749',barracks:'#903e32'}[kind]||'#b85f38'
          rect(g,0,0,r*1.92,r*1.61,'#452f36');rect(g,0,0,r*1.72,r*1.43,hue)
          rect(g,0,-r*.34,r*1.72,r*.68,'#ffeac159')
          rect(g,0,r*.78,.83,.3,'#ffd57b')
        }
        g.restore()
      }
      oval(g,x,z,1.3,'#574145');oval(g,x,z,.64,'#ffb943')
      rect(g,c.chest.x,c.chest.z,1.48,.88,'#f8cb6a')
    }
    const [x,z]=voyage.sites.bogfort
    oval(g,x,z,11.76,'#80775688')
    for(const [u,v] of voyage.palisade)oval(g,u,v,.43,'#573339')
    for(const [u,v,r] of voyage.garrison)roof(u,v,r,r>3?'#bfa55c':'#708357')
  }
  function buildings(houses,camps,voyage,fort,mill,beacon,fountain){
    const rows=houses.filter(h=>h.door).map(h=>({
      id:h.stamp!=null?'home'+h.stamp:'house:house-loot-v1:'+h.id.replace('-',':'),name:h.group+' · '+h.name,x:h.x,z:h.z,r:Math.max(h.w,h.d)*.5+3
    }))
    function add(id,name,[x,z],r=10){rows.push({id,name,x,z,r})}
    add('fortress','Замок сахуров',fort,40)
    add('landmark:8','Северный маяк',beacon,14)
    add('keeper-house','Дом смотрителя',[beacon[0]-10,beacon[1]-4],6)
    add('landmark:mill','Старая мельница',mill,13)
    add('shell-fountain','Фонтан Ракушек',fountain,7)
    add('structure-port','Пирс Ракушек',voyage.sites.port,12)
    add('structure-sluice','Главный шлюз',voyage.sites.sluice,9)
    add('structure-camp','Лесной стан',voyage.sites.camp,13)
    add('bogfort','Чёрная кочка · гарнизон',voyage.sites.bogfort,15)
    for(const c of camps)add('raid-'+c.id,(c.spec.size==='large'?'Крепость · ':'Аванпост · ')+c.name,[c.data.x,c.data.z],c.radius+6)
    return rows
  }
  function castle(g,x,z,plan){
    g.save();g.translate(x,z);
    const [fx,fz,fw,fd]=plan.foundation;
    // The foundation and exposed courts are stone, NOT a single roof.
    rect(g,fx+2,fz+3,fw+2,fd+2,'#23283999');
    rect(g,fx,fz,fw,fd,'#494653');
    for(const [cx,cz,w,d] of plan.courts){
      rect(g,cx,cz,w,d,'#77717e');
      for(let j=0;j<4;j++)rect(g,cx,cz-d/2+(j+.5)*d/4,w-.3,.35,'#9b909c');
    }
    for(const [cx,cz,a,len] of plan.curtains){
      g.save();g.translate(cx,cz);g.rotate(-a);
      rect(g,0,-1.69,len,3.3,'#45495c');
      rect(g,0,-1.78,len,2.72,'#74778b');
      rect(g,0,0,len,1.05,'#b1acb9');
      for(let j=0;j<Math.round(len/2);j++)
        rect(g,len*((j+.5)/Math.round(len/2)-.5),0,1.21,1.06,'#d0c6c4');
      g.restore();
    }
    // Hipped roofs use the exact same hall dimensions and ridge orientation
    // as the exterior mesh, including its 0.8 m eaves.
    for(const [cx,cz,w,d,h,rise,alongZ] of plan.halls.slice().sort((a,b)=>a[4]+a[5]-b[4]-b[5])){
      g.save();g.translate(cx,cz);if(alongZ)g.rotate(Math.PI/2);
      const width=(alongZ?d:w)+1.6,depth=(alongZ?w:d)+1.6;
      const r=width/2,b=depth/2,k=Math.max(w,d)*.33;
      rect(g,.65,.65,width+.5,depth+.5,'#30354f');
      poly(g,[[-r,-b],[r,-b],[k,0],[-k,0]],'#85849d');
      poly(g,[[-r,b],[r,b],[k,0],[-k,0]],'#525571');
      poly(g,[[-r,-b],[-r,b],[-k,0]],'#6c7086');
      poly(g,[[r,-b],[r,b],[k,0]],'#373e55');
      rect(g,0,0,k*2+.6,.37,'#aabbb5');
      g.restore();
    }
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
    // Central bell lantern and its spire sit on the great hall.
    oval(g,0,-3.3,2.9,'#30354f');oval(g,0,-3.3,2.25,'#838ca0');
    oval(g,0,-3.3,.7,'#efc374');
    g.restore();
  }
  // One registry feeds both baked roof footprints and interactive destinations.
  // Entries retain the authored transform and true exterior door coordinates;
  // no undiscovered building ever enters the visible marker/list.
  function houses({Harbour,Fl,G2,Cedar,Cove,Wilds,beach}){
    const rows=[];
    for(const h of Harbour.homes){
      const [x,z]=Fl(h.x,h.z);
      rows.push({id:'port-'+h.i,group:'Ракушки',name:h.name||'Дом',x,z,w:h.r*2,d:h.l*2,a:h.a+G2,
        color:h.ruin?'#756d69':'#c85a38',door:h.ruin?null:Fl(...Harbour.town(h,h.door,h.l+1)),stamp:h.i});
    }
    for(const h of Cedar.houses)rows.push({id:'cedar-'+h.i,group:Cedar.name,name:h.label,
      x:Cedar.X+h.x,z:Cedar.Z+h.z,w:h.w,d:h.d,a:h.a,color:h.i%3?'#464962':'#ac4829',
      door:[Cedar.X+h.door[0]+h.s*.85,Cedar.Z+h.door[1]+h.c*.85]});
    for(const h of Cove.houses)rows.push({id:'cove-'+h.id,group:'Тихая Заводь',name:h.room,
      x:h.x,z:h.z,w:7,d:6,a:h.dir>0?0:Math.PI,color:'#90513b',door:[h.x,h.z+h.dir*3.8]});
    for(const h of Wilds.rooms)rows.push({id:'forest-'+h.id,group:'Лесной стан',name:h.name,
      x:h.x,z:h.z,w:h.w,d:h.d,a:0,color:'#9d5631',door:[h.x,h.z+h.d/2+.85]});
    for(const [i,h] of beach.cottages().entries()){
      const [x,z]=h.point(0,0),[dx,dz]=h.point(0,1);
      rows.push({id:'beach-'+i,group:'Дикий пляж',name:h.name||'Домик '+(i+1),x,z,w:5.4,d:4.7,
        a:Math.atan2(dx-x,dz-z),color:'#c85a38',door:h.point(0,1.8)});
    }
    return rows;
  }
  function houseHit(pins,x,y,metresToPixels){
    // Nearest roof centre wins, including closely clustered port buildings.
    // Use real rotated footprint, plus a small touch tolerance.
    let best=null,dist=Infinity;
    for(const p of pins){
      const [cx,cy,h]=p,dx=(x-cx)/metresToPixels,dz=(y-cy)/metresToPixels;
      const c=Math.cos(h.a),s=Math.sin(h.a),u=dx*c-dz*s,v=dx*s+dz*c;
      const pad=Math.min(2.4,5/metresToPixels);
      if(Math.abs(u)>h.w/2+pad||Math.abs(v)>h.d/2+pad)continue;
      const d=dx*dx+dz*dz;
      if(d<dist){best=h;dist=d}
    }
    return best;
  }
  function castleHit(x,z,plan){
    const [cx,cz,w,d]=plan.foundation;
    if(Math.abs(x-cx)<=w/2&&Math.abs(z-cz)<=d/2)return true;
    return plan.towers.some(([tx,tz,r])=>Math.hypot(x-tx,z-tz)<=r+1);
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
    if(kind==='atelier'){
      rect(g,0,0,7,10,'#216761');rect(g,0,-3,11,4,'#216761');rect(g,0,-4,3,2,'#f2dfa7')
      rect(g,1,0,2,2,'#ffb545')
    }else if(kind==='castle'){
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
    }else if(kind==='spring'){
      oval(g,0,3,5,'#367b83');rect(g,0,3,7,1,'#b4e1ce');
      for(const x of [-3,0,3]){rect(g,x,-2,1,5,ink);rect(g,x+1,-5,1,3,ink);}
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
  // Use the outside encounter's live target once the siege has started.
  function objective(rescue,keep,eyrie,fort,gate){
    if(keep&&!keep.data.end&&(keep.data.started||rescue?.finale)){
      const target=keep.data.started&&keep.signal()?.target
      const pos=target||{x:fort[0]+gate[0],z:fort[1]+gate[1]}
      return {pos,name:target?'Замок сахуров · двор':'Замок сахуров · ворота'}
    }
    const mission=rescue?.mapGoal()
    if(mission)return mission
    const pos=eyrie?.destination
    return pos?{pos,name:eyrie.followup||'Гнёзда скебобов'}:null
  }
  function objectivePin(g,x,y){
    g.save();g.translate(x,y)
    for(const [color,r] of [['#1a132f',13],['#bd84ff',10]]){
      g.fillStyle=color
      g.fillRect(-r,-18-r,r*2,r*2)
      g.fillRect(-r+3,-21-r,r*2-6,3)
      for(let i=0;i<4;i++)g.fillRect(-8+i*2,-18+r+i*2,16-i*4,2)
    }
    g.fillStyle='#211733';g.fillRect(-2,-27,4,10);g.fillRect(-2,-15,4,4)
    g.restore()
  }
  return {objective,objectivePin,districts,buildings,castle,castleHit,houses,houseHit,wreck,lighthouse,mill,nest,marker,overview};
})();
