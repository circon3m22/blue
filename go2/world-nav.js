// Route advice uses the island's real pedestrian surfaces, with distinct
// upper/lower cave nodes. It never drives the character or moves geometry.
globalThis.WorldNav=(()=>{
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const pos=(x,z,layer='upper')=>({x,z,layer});
  const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
  function create({paths,sample,solid=()=>false,bounds}){
    const [x0,x1,z0,z1]=bounds,inside=p=>p.x>=x0&&p.x<=x1&&p.z>=z0&&p.z<=z1;
    const nodes=[],cells=new Map(),edges=[];
    const key=(x,z,l)=>Math.round(x/4)+','+Math.round(z/4)+','+l;
    let built=false,memo;
    function ground(p){
      if(!valid(p)||!inside(p))return null;
      const v=sample(p.x,p.z,p.layer||'upper');
      if(!v||!Number.isFinite(v.y)||v.depth>.56||v.walkable===false)return null;
      return {...p,y:v.y,portal:!!v.portal};
    }
    function clear(a,b,transition=false){
      if(a.layer!==b.layer&&!transition)return false;
      const d=distance(a,b),n=Math.max(1,Math.ceil(d/1.35));
      let q=ground(a);if(!q)return false;
      for(let j=1;j<=n;j++){
        const f=j/n,p=ground({x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,layer:j===n?b.layer:a.layer});
        if(!p||Math.abs(p.y-q.y)>Math.max(.92,d/n*.93)||solid({...q,y:q.y+.66},{...p,y:p.y+.66}))return false;
        q=p;
      }
      return true;
    }
    function link(a,b,transition=false){
      if(a===b||edges[a].some(([i])=>i===b)||!clear(nodes[a],nodes[b],transition))return false;
      const d=Math.hypot(distance(nodes[a],nodes[b]),(nodes[a].y-nodes[b].y)*1.22);
      edges[a].push([b,Math.max(d,.2)]);edges[b].push([a,Math.max(d,.2)]);return true;
    }
    function add(p){
      const q=ground(p);if(!q)return -1;
      const k=key(q.x,q.z,q.layer),rows=cells.get(k)||[];
      const same=rows.find(i=>distance(nodes[i],q)<.6);
      if(same!==undefined)return same;
      const i=nodes.push(q)-1;edges.push([]);rows.push(i);cells.set(k,rows);return i;
    }
    function build(){
      if(built)return;built=true;
      for(const path of paths){
        const layer=path.layer||'upper',points=path.points||path,from=(x,z)=>pos(x,z,layer);
        let last=-1;
        for(let i=0;i<points.length;i++){
          const [x,z]=points[i],a=points[i-1];
          const n=a?Math.max(1,Math.ceil(Math.hypot(x-a[0],z-a[1])/(path.fine?1.35:4.6))):1;
          for(let j=1;j<=n;j++){
            const t=j/n,p=from(a?a[0]+(x-a[0])*t:x,a?a[1]+(z-a[1])*t:z);
            const next=add(p);
            if(last>=0&&next>=0)link(last,next);
            last=next;
          }
        }
      }
      // Shared junctions between independently-authored road sets. Linking is
      // limited to nearby cells and always checked for actual solid passage.
      for(let i=0;i<nodes.length;i++){
        const a=nodes[i],u=Math.round(a.x/4),v=Math.round(a.z/4);
        for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++){
          for(const j of cells.get((u+x)+','+(v+z)+','+a.layer)||[])
            if(j>i&&distance(a,nodes[j])<6.4)link(i,j);
          if(a.portal){
            const l=a.layer==='lower'?'upper':'lower';
            for(const j of cells.get((u+x)+','+(v+z)+','+l)||[])
              if(nodes[j].portal&&distance(a,nodes[j])<2.8)link(i,j,true);
          }
        }
      }
    }
    function resolve(next,layer='upper'){
      const p=Array.isArray(next)?pos(Number(next[0]),Number(next[1]),layer):{...next,layer:next?.layer||layer};
      if(!valid(p)||!inside(p))return null;
      const g=ground(p);if(g&&!solid({...g,y:g.y+.66},{...g,x:g.x+.05,y:g.y+.66}))return g;
      for(const radius of [1.5,3,5,8])for(let i=0;i<12;i++){
        const a=i*Math.PI/6,off=ground(pos(p.x+radius*Math.cos(a),p.z+radius*Math.sin(a),p.layer));
        if(off&&!solid({...off,y:off.y+.66},{...off,x:off.x+.05,y:off.y+.66}))return off;
      }
      return null;
    }
    function connectors(p){
      let out=[];
      const nearest=nodes.map((q,i)=>[i,q.layer===p.layer?distance(q,p):Infinity]).filter(([,d])=>d<92).sort((a,b)=>a[1]-b[1]);
      for(const [i,d] of nearest.slice(0,55)){
        if(clear(p,nodes[i]))out.push([i,Math.max(.01,d)]);
        if(out.length>=8)break;
      }
      return out;
    }
    function pathBetween(start,end){
      const a=ground(start),b=ground(end);if(!a||!b)return null;
      if(a.layer===b.layer&&clear(a,b))return [a,b];
      build();const S=connectors(a),G=connectors(b);
      if(!S.length||!G.length)return null;
      const goal=new Map(G),cost=new Float32Array(nodes.length).fill(Infinity),prev=new Int32Array(nodes.length).fill(-1),open=[],seen=new Set();
      for(const [i,g] of S){cost[i]=g;open.push([i,g+distance(nodes[i],b)])}
      let hit=-1,best=Infinity;
      while(open.length){
        open.sort((a,b)=>b[1]-a[1]);const [i,f]=open.pop();
        if(f>=best)break;if(seen.has(i))continue;seen.add(i);
        if(goal.has(i)&&cost[i]+goal.get(i)<best){hit=i;best=cost[i]+goal.get(i)}
        for(const [j,d] of edges[i]){
          const g=cost[i]+d;if(g+.001>=cost[j])continue;
          cost[j]=g;prev[j]=i;open.push([j,g+distance(nodes[j],b)]);
        }
      }
      if(hit<0)return null;
      const out=[b];for(let i=hit;i>=0;i=prev[i])out.push(nodes[i]);out.push(a);out.reverse();
      // Keep short route bends around walls and tight boardwalks intact.
      const simplify=[out[0]];for(let i=1;i<out.length;){
        let far=Math.min(out.length-1,i+5);
        for(;far>i;far--)if(out[far].layer===simplify.at(-1).layer&&clear(simplify.at(-1),out[far]))break;
        simplify.push(out[far]);i=far+1;
      }
      return simplify;
    }
    function guide(player,target){
      const start=pos(player.x,player.z,player.capeLayer==='lower'?'lower':'upper');
      const end={...target,layer:target.layer||'upper'};
      const tag=end.x+','+end.z+','+end.layer;
      if(!memo||memo.tag!==tag||memo.start.layer!==start.layer||distance(memo.start,start)>6||Date.now()-memo.time>3500){
        memo={tag,start,route:pathBetween(start,end),time:Date.now()};
      }
      if(!memo.route)return null;
      let next=memo.next||1;
      // A bend can be close across water or a wall. Only retire it when
      // the shortcut is walkable, and never steer back to a retired bend.
      // Probe at most once per 20 cm, not on every HUD/minimap draw.
      if(next<memo.route.length-1&&distance(start,memo.route[next])<2.9&&
        (!memo.probe||distance(start,memo.probe)>=.2)){
        memo.probe=start;
        while(next<memo.route.length-1&&distance(start,memo.route[next])<2.9){
          const bend=memo.route[next],after=memo.route[next+1];
          if(bend.layer!==start.layer)break;
          const portal=start.layer!==after.layer&&bend.portal&&after.portal&&distance(start,bend)<.75&&ground(start)?.portal;
          if(!clear(start,after,portal))break;
          next++;
        }
        memo.next=next;
      }
      const route=[{...start,y:player.y},...memo.route.slice(next)];
      const length=route.slice(1).reduce((sum,p,i)=>sum+distance(route[i],p),0);
      return {points:route,heading:route[1],length};
    }
    return {resolve,pathBetween,guide,clear,stats(){build();return {nodes:nodes.length,edges:edges.reduce((a,b)=>a+b.length,0)/2}}};
  }
  return {create}
})();
