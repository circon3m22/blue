// Peaceful, optional island encounters, authored in metres on walkable paths.
// One active scene, streamed within 27m. No NPC tick, timer or draw calls at distance.
const IslandEncounters=(()=>{
  const {min,max,sin,cos,hypot,PI}=Math, clamp=t=>max(0,min(1,t));
  const key=id=>'island:encounter:v1:'+id;
  function sites({port,cove,cedar,map}){
    const rel=(o,x,z)=>[o[0]+x,o[1]+z];
    // Paths run along the Cove deck / existing cedar lanes. Fisherman
    // coordinates use the actual rotated port axes, not a world-space guess.
    return [
      {id:'creel',name:'Незваный улов',points:[port(-66,76),port(-65,74),port(-64,72),port(-63,65)],hint:'В перевёрнутой верше что-то шевелится. Остановись рядом.',ending:'Краб наконец добрался до воды.'},
      {id:'wake',name:'Три огня Заводи',points:[-12,-7,-2,3].map((x,i)=>rel(cove,x,i%2?.74:-.74)),hint:'На гати погасли фонари. Проводи огонёк вдоль досок.',ending:'Гать снова видна с другого берега.'},
      {id:'letters',name:'Ветер на почте',points:[[23,4],[19.1,4],[15.4,4],[12,6.1]].map(([x,z])=>rel(cedar,x,z)),hint:'Ветер унёс три письма. Подбери их и верни к сумке.',ending:'Все три письма вернулись в сумку почтальона.'},
      {id:'sun',name:'Стекло пустыни',points:[map(1620,2141)],hint:'Осколок рисует свет на песке. Встань в отблеск.',ending:'На мгновение в стекле проступил старый солнечный знак.'},
      {id:'swifts',name:'Перевальная почта',points:[map(1434,760)],hint:'Привал у тура. Замри ненадолго: птицы вернутся.',ending:'Стаи ласточек здесь отмечают дорогу через перевал.'}
    ];
  }
  const C={oak:0xa26642,dark:0x4c3840,flax:0xe9b86f,gold:0xffcc66,cream:0xf9ead0,sea:0x66ccbc,ink:0x293d54,
    coral:0xe07756,red:0xa64e44,moss:0x688a62,pale:0xb1b5b2,slate:0x647486};
  function form(A,id,n,glow){
    const {box,rod,pole,bud,tri}=A,c=C;
    if(id==='creel'&&n===0){
      for(const d of [-1,1])for(let i=0;i<8;i++){
        const a=i*PI/4,b=a+PI/4;
        rod(c.flax,[.55*d,.3+.29*cos(a),.31*sin(a)],[.55*d,.3+.29*cos(b),.31*sin(b)],.028);
        if(d>0)rod(c.oak,[-.55,.3+.29*cos(a),.31*sin(a)],[.55,.3+.29*cos(a),.31*sin(a)],.029)
      }
      for(const x of [-.3,0,.3])for(let j=0;j<8;j++){
        const a=j*PI/4,b=a+PI/4;rod(c.flax,[x,.3+.29*cos(a),.31*sin(a)],[x+.12,.3+.29*cos(b),.31*sin(b)],.012)
      }
      box(c.sea,0,.61,-.08,.16,.09,.2);return
    }
    if(id==='creel'){
      bud(c.red,0,.14,0,.29,.145,.2);bud(c.coral,0,.19,.02,.28,.10,.19);
      for(const d of [-1,1]){for(let i=0;i<3;i++){const z=.06-i*.1;rod(c.red,[.16*d,.12,z],[d*(.34+i*.025),.045,z-.085],.029)}
        rod(c.coral,[.15*d,.12,.1],[.35*d,.21,.23],.047);
        for(const z of [.19,.285])bud(c.coral,.38*d,.21,z,.065,.067,.077);
        bud(c.ink,.104*d,.245,.14,.037,.045,.032)
      }return
    }
    if(id==='wake'&&n<4){
      pole(c.dark,0,.48,0,.074,.96,.074);box(c.oak,0,.94,0,.37,.075,.36);
      for(const x of [-.126,.126])for(const z of [-.126,.126])box(c.dark,x,1.1,z,.034,.3,.034);
      const lo=A.vertexCount?.();
      box(c.gold,0,1.11,0,.19,.19,.16);
      if(glow&&Number.isFinite(lo))glow.push(lo,A.vertexCount());
      box(c.sea,0,1.32,0,.38,.09,.38);box(c.gold,0,1.4,0,.1,.07,.1);return
    }
    if(id==='wake'){for(let i=0;i<6;i++)bud(i%2?c.gold:c.cream,.19*sin(i*2.39),.087*cos(i*1.52),.145*sin(i*2.82),.047,.048,.045);return}
    if(id==='letters'&&!n){
      box(c.dark,0,.12,0,.82,.16,.5);box(c.oak,0,.35,0,.74,.46,.43,0,0,-.045);
      box(c.coral,0,.48,.22,.71,.18,.045);for(const d of [-1,1]){box(c.flax,d*.22,.36,.25,.07,.24,.035);box(c.gold,d*.22,.29,.27,.12,.07,.03)}
      rod(c.dark,[-.31,.53,0],[-.18,.75,0],.035);rod(c.dark,[-.18,.75,0],[.23,.75,0],.035);rod(c.dark,[.23,.75,0],[.31,.53,0],.035);return
    }
    if(id==='letters'){box(c.cream,0,0,0,.43,.024,.33);
      tri(c.flax,[-.215,.017,.155],[.215,.017,.155],[0,.02,-.04]);box([c.red,c.sea,c.moss][n-1],.12,.024,-.085,.082,.01,.071);return}
    if(id==='sun'&&!n){for(let j=0;j<3;j++){const a=j*PI*2/3;rod(c.oak,[.42*cos(a),.02,.42*sin(a)],[0,1.07,0],.049)}
      box(c.dark,0,1.04,0,.56,.11,.44);for(const s of [-1,1])rod(c.flax,[.17*s,1.09,0],[0,1.53,0],.035);
      tri(c.sea,[-.17,1.12,-.01],[.17,1.12,-.01],[0,1.49,-.01]);return}
    if(id==='sun'){for(let i=0;i<8;i++){const a=i*PI/4;
      box(i%2?c.flax:c.gold,.41*cos(a),.045,.41*sin(a),.25,.04,.055,0,-a)}
      bud(c.cream,0,.065,0,.13,.06,.13);return}
    if(!n){for(let i=0;i<4;i++){const s=.41-i*.075;bud(i%2?c.slate:c.pale,.06*cos(i),.13+i*.17,.04*sin(i),s,.18,s*.74)}
      rod(c.oak,[0,.57,0],[0,1.29,0],.028);tri(c.red,[0,1.26,0],[.35,1.17,.03],[0,1.08,0]);return}
    bud(c.ink,0,0,0,.08,.075,.22);bud(c.cream,0,-.028,.07,.06,.052,.13);bud(c.ink,0,.026,.13,.08,.08,.092);
    for(const d of [-1,1]){tri(c.ink,[d*.045,.015,.1],[d*.51,.13,-.17],[d*.18,.027,-.13]);
      tri(c.slate,[d*.18,.027,-.13],[d*.51,.13,-.17],[d*.33,.07,-.09]);
      tri(c.ink,[0,0,-.07],[d*.115,-.012,-.3],[d*.041,0,-.135])}
  }
  // Geometry is allocated on local activation only. CoveArt's vertex-colour
  // material is shared with the world and must NOT be disposed on exit.
  function rig(art,scene,s){
    const nodes=[],count=({creel:2,wake:5,letters:4,sun:2,swifts:4})[s.id];
    const lamps=[];
    for(let i=0;i<count;i++){
      const glow=[],m=art(a=>form(a,s.id,i,glow),s.name+' '+i);nodes.push(m);scene.add(m);
      if(glow.length)lamps[i]={glow,on:null}
    }
    return {nodes,light(i,on){
      const lamp=lamps[i];if(!lamp||lamp.on===on)return;lamp.on=on;
      const col=nodes[i].geometry.getAttribute('color'),[a,b]=lamp.glow;
      for(let j=a;j<b;j++)col.setXYZ(j,on?1:.055,on?.66:.088,on?.18:.105);
      col.needsUpdate=true
    },hide(state){for(const n of nodes)n.visible=!state},
      release(){for(const n of nodes){scene.remove(n);n.geometry.dispose()}}}
  }
  function create({sites,art,scene,floor,notify,seen,claim,calm=()=>true,suitable=()=>true,random=Math.random,visual=rig}){
    let active=null,wait=10+12*random(),poll=0,blockedSite=null;
    const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),near=(p,q,r)=>dist(p,q)<r&&Math.abs(q.y-p.y)<2.05;
    const ground=(x,z)=>{const y=floor(x,z);return {x,y,z}};
    function dismiss(left=false){
      if(!active)return;
      const s=active.site;active.view.release();active=null;
      blockedSite=s;wait=left?35+random()*25:85+random()*65;poll=1;
    }
    function start(site){
      const ps=site.points.map(([x,z])=>ground(x,z));
      if(!ps.every(q=>Number.isFinite(q.y)))return;
      const reprise=!!seen(key(site.id));
      active={site,ps,view:visual(art,scene,site),t:0,phase:0,mask:0,hold:0,step:1,aged:0,final:-1,notice:false,reprise,prev:null,collect:[]};
      // Completed encounters only reappear as quiet living scenery.
      if(reprise)active.final=0;
      if(site.id==='sun'){
        const o=ps[0];active.sunFloor=Array.from({length:24},(_,j)=>{
          const a=j*PI/12;return ground(o.x+2.35*cos(a),o.z+2.35*sin(a)).y
        })
      }
    }
    function finish(a){if(a.final>=0)return;a.final=a.t;claim(key(a.site.id));notify(a.site.ending)}
    function update(p,dt,gate){
      if(!p||!gate){if(active)dismiss(true);return}
      if(gate==='pause'){if(active)active.view.hide(true);return}
      dt=min(.12,max(0,Number(dt)||0));if(!dt)return;
      if(!active){
        poll-=dt;wait-=dt;if(poll>0)return;poll=1.05+random()*.5;
        if(blockedSite&&hypot(p.x-blockedSite.points[0][0],p.z-blockedSite.points[0][1])>42)blockedSite=null;
        if(wait>0)return;
        const eligible=sites.filter(s=>s!==blockedSite&&hypot(p.x-s.points[0][0],p.z-s.points[0][1])<26&&suitable(s.id));
        if(!eligible.length||!calm(p))return;
        if(random()>.65){poll=3+random()*5;return}
        start(eligible[Math.floor(random()*eligible.length)]);if(!active)return
      }
      const a=active,ps=a.ps,org=ps[0],s=a.site,id=s.id,nodes=a.view.nodes;
      if(dist(p,org)>38||Math.abs(p.y-org.y)>17||!calm(p)){dismiss(true);return}
      a.t+=dt;a.view.hide(false);
      if(a.t>86||(a.final>=0&&a.t-a.final>(a.reprise?20:8))){dismiss();return}
      const t=a.t,end=a.final<0?-1:t-a.final;
      const place=(i,q,y=0)=>nodes[i].position.set(q.x,q.y+y,q.z);
      function cue(){if(!a.notice&&!a.reprise){a.notice=true;notify(s.hint)}}
      function blendPos(points,u){
        let t=clamp(u)*(points.length-1),i=min(points.length-2,Math.floor(t)),f=t-i;f=f*f*(3-2*f);
        const b=points[i],c=points[i+1];return {x:b.x+(c.x-b.x)*f,y:b.y+(c.y-b.y)*f,z:b.z+(c.z-b.z)*f}
      }
      if(id==='creel'){
        const trapped=end<0;place(0,org);nodes[0].rotation.z=trapped?.038*sin(t*5):.98*clamp(end*2);
        nodes[0].position.y+=trapped?0:.26*clamp(end*2);const crab=trapped?org:blendPos(ps,end/5.5);
        place(1,crab,trapped?.025:.014+.03*Math.abs(sin(t*13)));nodes[1].rotation.y=trapped?-.71:Math.atan2(ps[3].x-org.x,ps[3].z-org.z);
        if(trapped&&near(p,org,3))cue();
        a.hold=trapped&&near(p,org,1.55)?a.hold+dt:0;
        if(a.hold>.75)finish(a);
      }else if(id==='wake'){
        for(let i=0;i<4;i++){place(i,ps[i]);a.view.light?.(i,i<a.step||end>=0)}
        const target=ps[a.step];const prev=ps[max(0,a.step-1)];
        const fly=end<0?blendPos([prev,target],clamp(a.aged*1.16)):{...ps[3],y:ps[3].y+min(end,3)*.65};
        place(4,fly,1.55+.18*sin(t*3));
        if(!a.phase){if(near(p,org,3))cue();if(near(p,org,1.65)){a.phase=1;a.aged=0}}
        if(a.phase&&end<0){a.aged+=dt;if(a.aged>.9&&near(p,target,1.65)){if(a.step===3)finish(a);else{a.step++;a.aged=0}}}
      }else if(id==='letters'){
        place(0,org);if(near(p,org,3))cue();
        if(near(p,org,1.8))a.phase=1;
        for(let i=1;i<=3;i++){
          const m=nodes[i],q=ps[i];place(i,q,.17+.16*(1+sin(t*1.4+i)));
          m.position.x+=.22*sin(t*1.7+i);m.rotation.set(.26*sin(t*2.1+i),t*.53+i,.22*cos(t*1.7+i));
          if(end<0&&a.phase&&near(p,q,1.48))a.mask|=1<<(i-1);
          m.visible=end<0&&!(a.mask&1<<(i-1));
        }
        if(a.mask===7&&end<0){if(!a.prompt){a.prompt=true;notify('Три письма. Осталось положить их в сумку.')}if(near(p,org,1.6))finish(a)}
      }else if(id==='sun'){
        place(0,org);const theta=t*.12+.7,u=(theta*12/PI)%24,i=Math.floor(u),fraction=u-i;
        const h=a.sunFloor[i]*(1-fraction)+a.sunFloor[(i+1)%24]*fraction;
        const q={x:org.x+2.35*cos(theta),y:h,z:org.z+2.35*sin(theta)};
        place(1,q,.035);nodes[1].rotation.y=-theta;nodes[1].scale.setScalar(end<0?1:min(2.6,1+end*.47));
        if(near(p,org,4))cue();a.hold=end<0&&near(p,q,.89)?a.hold+dt:0;
        if(a.hold>.6)finish(a)
      }else{
        place(0,org);if(near(p,org,3))cue();
        const quiet=a.prev&&hypot(p.x-a.prev[0],p.z-a.prev[1])<dt*.44&&Math.abs(p.y-a.prev[2])<dt*.65;
        a.hold=end<0&&near(p,org,3.2)&&quiet?a.hold+dt:0;a.prev=[p.x,p.z,p.y];
        if(a.hold>2.7)finish(a);
        for(let i=1;i<4;i++){const m=nodes[i],angle=t*.87+i*2.09;
          const gliding=end>=0,dx=gliding?end*1.7+i*.52:1.55*cos(angle),dz=gliding?-end*1.15+i*.38:1.55*sin(angle);
          m.position.set(org.x+dx,org.y+(gliding?1.42+min(end,5)*.51:2.55+.31*sin(angle)),org.z+dz);
          m.rotation.set(.05*sin(t*7),gliding?2.16:-angle,.2*sin(t*10+i))
        }
      }
    }
    return {update,reset:()=>dismiss(true),get current(){return active?.site.id||null}}
  }
  return {key,sites,create,form}
})();
