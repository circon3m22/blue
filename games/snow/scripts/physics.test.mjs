import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

const compiled=await build({
  stdin:{contents:`
    export {SnowField,SnowEngine} from './src/snow-engine';
    export {Exploration} from './lab/exploration';
    export {World,input} from './lab/world';
    export {courseAt} from './lab/lifeboat';
    export {navigation} from './lab/navigation';
    export {remaining} from './island/path-light';
    export {front} from './lab/breaker';
    export {woodFront,woodBack,woodColors} from './lab/sahur-body';
    export {Rescue} from './lab/rescue';
    export {homes,interact} from './lab/buildings';
    export {routes,seaDistance,beachDistance,mountainZoom,height,delta,beacon,trail,escarpment} from './lab/coast';
    export {depth} from './lab/tide';
    export {defaultNeighborhoodProgress} from './go/app/neighborhood-progress';
    export {props,HUT,WIND,SKIS,LOGBOOK} from './src/snow-map';
    export {SKI_START,riverEdge} from './src/snow-ski-course';
    export {routeAt,routePoint,LOG} from './src/snow-route';
  `,resolveDir:fileURLToPath(new URL('../',import.meta.url))},
  bundle:true,format:'esm',platform:'node',write:false
});
const {remaining,navigation,courseAt,Exploration,SnowField,SnowEngine,World,input,woodFront,woodBack,woodColors,Rescue,front,homes,interact,trail,escarpment,routes,seaDistance,beachDistance,mountainZoom,height,delta,beacon,depth,defaultNeighborhoodProgress,
  props,HUT,WIND,SKIS,LOGBOOK,SKI_START,riverEdge,routeAt,routePoint,LOG}=await import(
  'data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].contents).toString('base64')
);
const events={change(){},progress(){},home(){},run(){},sound(){}};
function drift(){
  const engine=SnowEngine.forTest(defaultNeighborhoodProgress(),events,'intro:drift');
  engine.takeControl();
  return engine;
}
function tick(engine,frames){
  for(let i=0;i<frames;i++)engine.advance(1/60);
}

test('SnowField compacts and fresh snow softens a track, even across a tile seam',()=>{
  const field=new SnowField(),x=576,y=1440;
  const fresh=field.height(x,y);
  assert.ok(fresh>20);
  field.press(x,y,0,true,.72);
  const once=field.height(x,y);
  field.press(x,y,0,true,.72);
  assert.ok(once<fresh&&once-field.height(x,y)<fresh-once);
  assert.ok(field.firmness(x-1,y)>.4&&field.firmness(x+1,y)>.4);
  const packed=field.firmness(x,y);
  for(let i=0;i<30;i++)field.deposit(x,y,18,16,4,true);
  assert.ok(field.firmness(x,y)<packed);
  assert.ok(field.original(x,y)<=fresh+6.001);
  assert.ok(field.takeDirty().length>0);
  assert.equal(field.dirty,false);
});

test('Fresh banks settle locally and conserve displaced volume',()=>{
  const field=new SnowField(),x=600,y=1278;
  const sum=()=>{
    let v=0;
    for(let i=-16;i<=16;i++)for(let j=-16;j<=16;j++)v+=field.height(x+i*6,y+j*6);
    return v;
  };
  const full=sum();
  field.press(x,y,.27,true,.94);
  const volume=sum(),v=field.version;
  assert.ok(volume<full&&field.height(x,y)<field.original(x,y));
  for(let i=0;i<45;i++)field.settle();
  assert.ok(field.version>v&&Math.abs(sum()-volume)<.002);
  const stable=field.version;
  field.settle();
  assert.equal(field.version,stable);
});

test('Walking back through a drift is faster, standing still stops displacing snow',()=>{
  const e=drift();
  const start=e.player.x;
  e.setInput(1,0);tick(e,140);
  const end=e.player.x;
  assert.ok(e.lastPaw&&e.sink>0);
  e.setInput(-1,0);tick(e,140);
  assert.ok(end-e.player.x>(end-start)*1.05);
  e.setInput(0,0);tick(e,140);
  const v=e.field.version;
  tick(e,100);
  assert.equal(e.field.version,v);
});

test('Dive rolls leave a gap in the snow before the shoulder ploughs through it',()=>{
  const e=drift();
  const {x,y}=e.player;
  assert.ok(e.jump());
  assert.equal(e.dodge(),false);
  tick(e,25);
  assert.equal(e.field.version,0);
  tick(e,23);
  assert.ok(e.lastLanding&&e.field.height(x,y)<e.field.original(x,y));
  assert.ok(e.dodge());
  assert.equal(e.jump(),false);
  tick(e,10);
  const apex={...e.player};
  assert.ok(e.jumpLift>28&&e.player.x>x+30);
  tick(e,11);
  assert.ok(e.lastPlow&&e.player.x>x+80);
  assert.equal(e.jumpLift,0);
  assert.ok(e.field.firmness(apex.x,apex.y)<.2);
  assert.ok(e.field.firmness(e.player.x,e.player.y)>.4);
});

test('The same fixed terrain steps give the same result at 30 and 60 fps',()=>{
  const a=drift(),b=drift();
  a.setInput(1,0);b.setInput(1,0);
  tick(a,180);
  for(let i=0;i<90;i++)b.advance(1/30);
  assert.deepEqual(a.player,b.player);
  assert.equal(a.field.version,b.field.version);
  assert.equal(a.sink,b.sink);
});

test('A felled spruce leaves a stump and a burst deforms the same SnowField',()=>{
  const w=new World(true,[{kind:'fir',x:20,y:0,r:5,scale:1,variant:0}]);
  const keys=input(),field=new SnowField();
  w.onSnow=(x,y,r)=>field.press(600+x,1278+y,0,true,.98,r*2);
  w.damage(w.objects[0],6,1);
  for(let i=0;i<120;i++)w.step(keys);
  assert.equal(w.objects[0].kind,'stump');
  w.bursts.release(w,{x:20,y:0});
  for(let i=0;i<90;i++)w.step(keys);
  assert.ok(field.firmness(620,1278)>.6);
});

test('Only the cabin has lanterns. The forest and ski slope have natural cover',()=>{
  const wild=new Set(['fir','tree','tallFir','tallTree','shrub','rowan','thicket','grass','stump','wall','log','rock']);
  const built=props.filter(p=>!wild.has(p.kind)&&p.kind!=='wind');
  assert.deepEqual(built.map(p=>[p.kind,p.x-HUT.x,p.y-HUT.front]),[['lamp',-191,25],['lamp',191,25]]);
  assert.ok(props.some(p=>p.kind==='wind'&&p.x===WIND.x&&p.y===WIND.y));
  for(const area of [p=>p.x<HUT.x,p=>p.y>SKI_START.y+300&&p.x>9500]){
    const cover=props.filter(p=>p.kind==='thicket'&&area(p));
    assert.equal(new Set(cover.map(p=>p.variant%6)).size,6);
  }
});

test('Knopik can follow the whole prologue from the woods to the cabin',()=>{
  const e=new SnowEngine(defaultNeighborhoodProgress(),events,true,31092);
  e.takeControl();
  e.beginAction('run');
  const seen=new Set();
  for(let frame=0;frame<10000&&e.stage!=='free';frame++){
    seen.add(e.stage);
    const {x,y}=e.player;
    const pt=routePoint(routeAt(x,y).along+39);
    const dx=pt.x-x,dy=pt.y-y,norm=Math.hypot(dx,dy)||1;
    e.setInput(dx/norm,dy/norm);
    if(y>983&&y<1034&&Math.abs(x-2640)<85&&!e.dodgeTime)e.dodge();
    if(e.stage==='gorge'&&y>LOG.y&&y<LOG.y+62&&e.jumpReady)e.jump();
    if(!e.cinematic&&e.runReady)e.beginAction('run');
    e.advance(1/60);
  }
  assert.deepEqual([...seen],['drift','gorge','whiteout','shelter','arrival']);
  assert.equal(e.stage,'free');
  assert.ok(e.inside);
  assert.equal(e.chapter,'journal');
});

test('The wind observation completes the cabin journal and skis still work',()=>{
  const e=SnowEngine.forTest(defaultNeighborhoodProgress(),events,'chapter:journal');
  assert.ok(e.interact());
  assert.equal(e.chapter,'wind');
  e.closeDialogue();
  Object.assign(e.player,{x:WIND.x+36,y:WIND.y+27});
  assert.ok(e.interact());
  tick(e,90);
  assert.equal(e.chapter,'record');
  assert.match(e.view().dialogue,/Рукав/);
  e.closeDialogue();
  Object.assign(e.player,{x:LOGBOOK.x-22,y:LOGBOOK.y+32});
  assert.ok(e.interact());
  tick(e,75);
  assert.equal(e.chapter,'sleep');
  const morning=SnowEngine.forTest(defaultNeighborhoodProgress(),events,'chapter:clean');
  assert.ok(Math.hypot(morning.player.x-SKIS.x,morning.player.y-SKIS.y)<65);
  assert.ok(morning.interact());
  tick(morning,80);
  assert.ok(morning.interact()&&morning.wearingSkis);
  assert.equal(morning.chapter,'approach');
});

test('The beach spawns enemies away from the player, with a clear path to swim',()=>{
  const w=new World(false),keys=input();
  assert.ok(w.crabs.length>0);
  for(let i=0;i<720;i++)w.step(keys);
  assert.equal(w.hp,3);
  keys.y=1;keys.sprint=true;
  for(let i=0;i<310;i++)w.step(keys);
  assert.ok(w.swimming);
});

test('A quick second throw is buffered once and cancelled on interruption',()=>{
  const w=new World(true),k=input();
  const tap=()=>{k.toss={x:90,y:15};k.release=true;w.step(k)};
  tap();tap();
  assert.equal(w.bursts.flights.length,1);
  assert.equal(k.release,false);
  for(let i=0;i<200;i++)w.step(k);
  assert.equal(w.serial,2);
  w.roll=.3;tap();w.bursts.cancel();w.roll=0;
  for(let i=0;i<120;i++)w.step(k);
  assert.equal(w.serial,2);
});

test('Palm falls as one object and retains its variant and unique seed',()=>{
  const w=new World(false),k=input();
  const palm=w.objects.find(o=>o.kind==='palm');
  const {seed,variant}=palm;
  w.damage(palm,2,1);
  assert.ok(palm.hp>0&&palm.hp<palm.strength);
  w.damage(palm,8,-1);
  for(let i=0;i<30;i++)w.step(k);
  assert.ok(palm.fall>0&&palm.fall<1&&palm.fallDir===-1);
  for(let i=0;i<150;i++)w.step(k);
  assert.equal(palm.kind,'stump');
  assert.equal(palm.variant,variant);
  assert.equal(palm.seed,seed);
  assert.ok(palm.r>0);
});

test('A beach shrub bends away from contact and springs back',()=>{
  const w=new World(false),k=input(),plant=w.objects.find(o=>o.kind==='green');
  w.objects=[plant];w.crabs=[];w.chairs=[];w.balls=[];
  plant.x=10;plant.y=0;
  for(let i=0;i<45;i++)w.step(k);
  assert.ok(plant.bend>.15&&plant.compression>.12);
  w.x=-60;
  for(let i=0;i<130;i++)w.step(k);
  assert.ok(Math.abs(plant.bend)<.02&&plant.compression<.01);
});

test('Arcade selections have separate timing, sounds and projectile patterns',()=>{
  for(const [gun,count,cue] of [['glock',1,'pop'],['ak',1,'rattle'],['scatter',7,'thump']]){
    const w=new World(true),k=input(),events=[];
    w.emit=key=>events.push(key);
    w.gun=gun;k.fire=true;w.step(k);
    assert.equal(w.shots.length,count);
    assert.equal(new Set(w.shots.map(s=>s.angle)).size,count);
    assert.equal(events[0],cue);
    for(let i=0;i<16;i++)w.step(k);
    assert.equal(events.length,gun==='ak'?2:1);
  }
});

test('Water impacts shed droplets, disturb the sea and leave no blast mark',()=>{
  const w=new World(false),k=input();
  w.bursts.release(w,{x:92,y:58});
  for(let i=0;i<100;i++)w.step(k);
  assert.equal(w.bursts.splashes.length,1);
  assert.equal(w.bursts.flashes.length+w.bursts.marks.length,0);
  assert.ok(w.bursts.splashes[0].drops.length>100);
  for(let i=0;i<120;i++)w.step(k);
  assert.ok(w.bursts.splashes[0].drops.some(d=>d.wet));
  for(let i=0;i<180;i++)w.step(k);
  assert.equal(w.bursts.splashes.length,0);
});

test('Queued items keep their selection and smoke interrupts sight',()=>{
  const w=new World(true),k=input();
  for(const payload of ['smoke','fire'])w.bursts.release(w,{x:44,y:0},payload);
  for(let i=0;i<160;i++)w.step(k);
  assert.deepEqual(w.bursts.clouds.map(c=>c.smoke),[true,false]);
  assert.ok(w.bursts.clouds[0].blocks(w,{x:100,y:0}));
  for(let i=0;i<800;i++)w.step(k);
  assert.equal(w.bursts.clouds.length,0);
});

test('Paw mode attacks without firing',()=>{
  const w=new World(false),k=input();
  w.paw=true;k.fire=true;w.step(k);
  assert.ok(w.punch>0&&!w.armed&&!w.shots.length);
});

test('Buggy steers continuously, brakes and releases the driver on solid ground',()=>{
  const w=new World(false),car=w.buggy,k=input();
  assert.ok(!car.toggle(w));
  w.y=-20;assert.ok(car.toggle(w));
  const angles=new Set();
  k.y=-1;k.x=-.8;
  for(let i=0;i<65;i++){w.step(k);angles.add(car.yaw)}
  assert.ok(angles.size>55&&car.tracks.length&&car.speed>20);
  assert.ok(car.wheels.some(q=>q.spin!==0));
  const before=car.speed;k.brake=true;
  for(let i=0;i<70;i++)w.step(k);
  assert.ok(car.speed<before*.15);
  assert.ok(car.toggle(w)&&!car.driving);
  w.step(input());assert.ok(!w.swimming&&car.contact(w.x,w.y).d>25);
});

test('buggy impacts scale with speed and falling palms damage nearby trees',()=>{
  for(const speed of [20,65,150]){
    const w=new World(false),car=w.buggy,k=input();
    Object.assign(car,{x:0,y:-50,vx:speed,vy:0,yaw:0,driving:true});
    w.x=0;w.y=-50;
    const [tree,next]=w.objects.filter(o=>o.kind==='palm');
    Object.assign(tree,{x:46,y:-50,scale:1,r:7});
    Object.assign(next,{x:108,y:-50});
    w.objects=[tree,next];w.crabs=[];w.chairs=[];w.balls=[];
    w.step(k);
    if(speed===20)assert.equal(tree.hp,5);
    if(speed===65)assert.ok(tree.hp>0&&tree.hp<5);
    if(speed===150){
      assert.ok(tree.fall&&car.vx>0&&car.vx<speed);
      assert.equal(next.hp,5);
      car.vx=car.vy=0;
      for(let i=0;i<120;i++)w.step(k);
      assert.equal(tree.kind,'stump');
      assert.ok(next.hp<5);
    }
  }
});

test('one-stick drive, optional full throttle, braking and reverse near rest',()=>{
  const w=new World(false),car=w.buggy,k=input();
  w.objects=[];w.chairs=[];w.crabs=[];w.balls=[];
  Object.assign(car,{x:0,y:-200,yaw:0,driving:true});
  const run=n=>{for(let i=0;i<n;i++)w.step(k)};
  k.stick=true;k.y=-.09;run(24);
  assert.equal(car.speed,0);
  k.y=-1;run(30);
  assert.ok(car.steer<0&&car.speed>15);
  const partial=car.throttle;
  k.gas=true;run(45);
  assert.ok(car.yaw<0&&car.speed>50&&car.throttle>partial);
  k.stick=false;k.y=0;run(12);
  assert.ok(car.speed>70);
  k.brake=true;run(90);
  assert.ok(car.speed<1);
  k.brake=false;k.stick=true;k.x=-Math.cos(car.yaw);k.y=-Math.sin(car.yaw)*.7;
  run(24);
  assert.ok(car.vx*Math.cos(car.yaw)+car.vy*Math.sin(car.yaw)<-10);
});

test('buggy can leave the beach and reach every fork without driving through water or obstacles',()=>{
  const w=new World(false),car=w.buggy,k=input();
  w.y=-20;assert.ok(car.toggle(w));k.gas=true;
  for(let i=0;i<410;i++)w.step(k);
  assert.ok(car.y<-455&&car.speed>190);
  for(const path of routes)for(let i=1;i<path.length;i++){
    const [x,y]=path[i-1],[u,v]=path[i];
    for(let n=0;n<=50;n++){
      const a=x+(u-x)*n/50,b=y+(v-y)*n/50;
      assert.ok(seaDistance(a,b)<-20);
      for(const o of w.nearby(a,b,120))if(o.r){
        assert.ok(Math.hypot(o.x-a,(o.y-b)/.72)>o.r+30,o.kind+' at '+o.x+','+o.y);
      }
    }
  }
});

test('same shore field surrounds the island, feeds mangrove channels and leaves the jetty walkable',()=>{
  for(const [x,y] of [[0,250],[2350,-1200],[-2280,-1300],[200,-3520],[-1460,-1260],[1660,-838]]){
    assert.ok(depth(x,y,0)>17);
  }
  assert.ok(delta(-1460,-1260)>.95);
  assert.equal(depth(1660,-800,0),0);
  assert.ok(height(-540,-2180)>58);
  assert.equal(height(0,0),0);
  assert.ok(seaDistance(beacon.x,beacon.y)<-70);
  const w=new World(false);
  for(const boat of w.objects.filter(o=>o.kind==='boat'))assert.ok(seaDistance(boat.x,boat.y)>21);
});

test('new forest and mangroves keep the beach tree damage and stump physics',()=>{
  const w=new World(false);
  for(const variant of [6,10]){
    const p=w.objects.find(o=>o.kind==='palm'&&o.variant===variant);
    const seed=p.seed;
    w.damage(p,7,1);
    for(let i=0;i<150;i++)w.step(input());
    assert.equal(p.kind,'stump');assert.equal(p.seed,seed);assert.ok(p.r>0);
  }
  const crate=w.objects.find(o=>o.kind==='gear');
  w.damage(crate,2,-1);assert.equal(crate.r,0);
});

test('each gun empties its own magazine and blocks fire until reload completes',()=>{
  for(const [gun,capacity,cue] of [['glock',17,'pop'],['ak',30,'rattle'],['scatter',1,'thump']]){
    const w=new World(true),k=input(),events=[];
    w.emit=id=>events.push(id);w.gun=gun;k.fire=true;
    for(let i=0;i<600&&!w.reload;i++)w.step(k);
    assert.equal(w.ammo[gun],0);
    assert.equal(events.filter(id=>id===cue).length,capacity);
    assert.equal(w.reload.gun,gun);
    for(let i=0;i<70;i++)w.step(k);
    assert.equal(events.filter(id=>id===cue).length,capacity);
    k.fire=false;
    for(let i=0;i<180;i++)w.step(k);
    assert.equal(w.reload,undefined);
    assert.equal(w.ammo[gun],capacity);
    assert.equal(events.filter(id=>id.startsWith('action')).length,3);
  }
});

test('manual reload can be interrupted without refilling either magazine',()=>{
  const w=new World(true),k=input();
  k.fire=true;w.step(k);k.fire=false;w.startReload();
  assert.ok(w.reload);
  w.gun='ak';w.step(k);
  assert.equal(w.reload,undefined);
  assert.equal(w.ammo.glock,16);assert.equal(w.ammo.ak,30);
  w.gun='glock';w.startReload();
  for(let i=0;i<156;i++)w.step(k);
  assert.equal(w.ammo.glock,17);assert.ok(w.armed);
});

test('all pellets start at the projected muzzle, with the center shot aimed at the cursor',()=>{
  const w=new World(true),k=input();
  w.gun='scatter';w.z=8;w.muzzle=()=>({x:26,y:-24});
  k.fire=true;k.aim=0;k.target={x:132,y:7};w.step(k);
  assert.equal(w.shots.length,7);
  for(const q of w.shots){
    assert.ok(Math.abs(q.x-Math.cos(q.angle)*q.distance-26)<.001);
    assert.ok(Math.abs(q.y-q.z-Math.sin(q.angle)*q.distance*.72+24)<.001);
  }
  assert.ok(Math.abs(Math.tan(w.shots[3].angle)*.72-31/106)<.001);
  assert.ok(w.particles.some(p=>p.kind==='shell'));
});

test('a tree between the character and the muzzle stops a point-blank shot',()=>{
  const w=new World(true,[{kind:'fir',x:14,y:0,scale:1,variant:1,r:5}]),k=input();
  const tree=w.objects[0],hp=tree.hp;
  w.muzzle=()=>({x:23,y:-15});k.aim=0;k.fire=true;
  w.step(k);
  assert.equal(tree.hp,hp-1);
  assert.equal(w.shots.length,0);
});

test('both mountain roads reach the high plateau on foot and with analog steering',()=>{
  const w=new World(false),k=input();
  for(const driving of [false,true])for(const path of routes.slice(-2)){
    const actor=driving?w.buggy:w;
    const [x,y]=path[0];
    w.buggy.driving=driving;
    Object.assign(actor,{x,y,vx:0,vy:0,turn:0,steer:0,speed:0,
      yaw:Math.atan2((path[1][1]-y)/.72,path[1][0]-x)});
    let i=1,peak=0;
    for(let n=0;i<path.length&&n<6200;n++){
      const [u,v]=path[i],a=u-actor.x,b=(v-actor.y)/(driving?1:.72),d=Math.hypot(a,b);
      if(d<(driving?48:9)){i++;continue}
      k.stick=driving;k.sprint=true;k.x=a/d;k.y=b/d;
      w.step(k);
      peak=Math.max(peak,height(actor.x,actor.y));
      assert.ok(trail(actor.x,actor.y)<40);
    }
    assert.equal(i,path.length);
    assert.ok(peak>300);
  }
  assert.ok(w.objects.some(p=>escarpment(p.x,p.y)));
});

test('each doorway, both lighthouse floors and the return point work with a parked buggy',()=>{
  const w=new World(false),k=input(),car=w.buggy;
  const plans=new Set();
  for(const home of homes){
    w.x=home.x;w.y=home.y+20;
    w.step(k);
    assert.ok(interact(w));
    assert.equal(w.room.home,home);
    plans.add(w.room.plan);
    if(home.tower){
      k.x=1;for(let i=0;i<190;i++)w.step(k);
      k.x=0;k.y=-1;for(let i=0;i<175;i++)w.step(k);
      assert.equal(w.room.prompt(w),'К линзе');
      interact(w);assert.ok(w.room.climb);
      for(let i=0;i<335;i++)w.step(input());
      assert.ok(w.room.upper);
      assert.equal(w.room.prompt(w),'Вниз');
      interact(w);assert.ok(w.room.climb);
      for(let i=0;i<335;i++)w.step(input());
      assert.equal(w.room.upper,false);
      k.y=0;w.x=0;w.y=55;
    }
    interact(w);assert.equal(w.room,undefined);
    assert.equal(w.x,home.x);assert.equal(w.y,home.y+26);
    assert.equal(car.x,13);assert.equal(car.y,-52);
  }
  assert.equal(plans.size,11);
});

test('island boulders vary by location and remain stable on restart',()=>{
  const shapes=w=>w.objects.filter(p=>p.kind==='stone').map(p=>p.variant);
  const a=shapes(new World(false));
  assert.ok(new Set(a).size>=50);
  assert.deepEqual(a,shapes(new World(false)));
});

test('the inland fork stays green across the edge of the mangrove field',()=>{
  for(let y=-1340;y<=-1240;y+=5)for(let x=-865;x<=-775;x+=5){
    assert.ok(beachDistance(x,y)>120,`sand at ${x},${y}`);
  }
  assert.ok(beachDistance(0,0)<50);
  assert.ok(seaDistance(-1531,-1292)>0);
});

test('only elevation pulls back the camera, with equal easing at 30 and 120 fps',()=>{
  for(const {x,y} of homes)assert.equal(mountainZoom(1,height(x,y),1),1);
  const summit=height(-461,-2050);
  const run=(start,z,hz)=>{
    let scale=start;
    for(let i=0;i<hz;i++){
      const next=mountainZoom(scale,z,1/hz);
      assert.ok(z?next<scale:next>scale);
      scale=next;
    }
    return scale;
  };
  const top=run(1,summit,30);
  assert.ok(top<.72&&top>.71);
  assert.ok(Math.abs(top-run(1,summit,120))<1e-8);
  assert.ok(run(top,0,60)>.99);
});

test('buggy can hit the deep-water limit under throttle and reverse onto dry sand',()=>{
  const w=new World(false),car=w.buggy,k=input();
  Object.assign(car,{x:0,y:-35,yaw:Math.PI/2,driving:true});
  k.y=-1;
  let deepest=-Infinity;
  for(let i=0;i<360;i++){
    w.step(k);
    deepest=Math.max(deepest,seaDistance(car.x,car.y));
    assert.ok(Number.isFinite(car.speed));
  }
  assert.ok(deepest>23&&deepest<25);
  k.y=1;
  for(let i=0;i<240;i++)w.step(k);
  assert.ok(seaDistance(car.x,car.y)<-10);
  assert.equal(car.driving,true);
});

test('Three flashes plays from the radio through driving, clearing the pier and signalling',()=>{
  const w=new World(false),k=input(),car=w.buggy;
  const m=w.rescue=new Rescue(w);
  assert.equal(m.use(w),true);
  k.y=-1;
  for(let i=0;i<60;i++)w.step(k);
  assert.ok(car.toggle(w));
  k.stick=true;
  for(let i=0;i<4100&&m.stage==='run';i++){
    const x=m.target.x-car.x,y=m.target.y-car.y,d=Math.hypot(x,y)||1;
    k.x=x/d;k.y=y/d;w.step(k);
  }
  assert.equal(m.stage,'pier','car reached '+car.x+','+car.y);
  assert.ok(car.toggle(w));
  k.stick=false;k.sprint=true;w.gun='ak';
  for(let i=0;i<2400&&!(m.stage==='signal'&&m.prompt(w));i++){
    const x=m.target.x-w.x,y=m.target.y-w.y;
    k.x=1;k.y=Math.max(-1,Math.min(1,(-800-w.y)/12));
    k.aim=Math.atan2(y/.72,x);k.fire=m.stage==='pier';
    k.jump=m.crest>w.x+31&&m.crest<w.x+42;
    w.step(k);
  }
  assert.equal(m.stage,'signal','foot reached '+w.x+','+w.y);
  assert.equal(m.prompt(w),'Дать сигнал');
  for(let i=0;i<550&&m.stage==='signal';i++){
    if(m.aligned)m.use(w);
    w.step(input());
  }
  assert.equal(m.stage,'arrival');
  for(let i=0;i<1570;i++)w.step(input());
  assert.equal(m.stage,'done');
});

test('storm checkpoint survives reload, a missed wave, death and a mistimed signal',()=>{
  const data=new Map([['knopik-snow-journey-v1','crossed']]);
  const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const load=(reset=false)=>{
    const w=new World(false);w.rescue=new Rescue(w,reset,storage);return w;
  };
  let w=load();
  w.rescue.use(w);
  assert.equal(load().rescue.stage,'run');
  w.x=1400;w.y=-800;w.step(input());
  w=load();
  assert.equal(w.rescue.stage,'pier');
  assert.equal(w.x,1405);
  w.x=1440;
  for(let i=0;i<420;i++)w.step(input());
  assert.equal(w.hp,2);
  w.x=1440;w.invulnerable=0;w.hp=1;
  for(let i=0;i<640;i++)w.step(input());
  assert.equal(w.hp,3);
  assert.equal(w.x,1405);
  for(const p of w.objects)if(p.kind==='gear'&&p.y===-801)w.damage(p,4,1);
  w.step(input());
  w=load();
  assert.equal(w.rescue.stage,'signal');
  w.x=1670;w.rescue.use(w);
  assert.equal(w.rescue.pulses,0);
  for(let i=0;i<500;i++){
    w.step(input());
    if(w.rescue.aligned)w.rescue.use(w);
  }
  assert.equal(load().rescue.stage,'done');
  assert.equal(load(true).rescue.stage,'call');
  assert.equal(data.get('knopik-snow-journey-v1'),'crossed');
});

test('pier obstacles deflect the crest until the final piece is broken',()=>{
  const w=new World(false),m=w.rescue=new Rescue(w);
  m.use(w);w.x=1405;w.y=-800;w.step(input());
  assert.deepEqual(m.cargo.map(p=>p.variant),[6,9,12]);
  for(const p of m.cargo){
    const clear=front(p.x,p.y,[]),base=p.variant;
    assert.ok(front(p.x,p.y,m.cargo)>clear+8);
    w.damage(p,.5,1);w.damage(p,.5,1);
    assert.equal(p.variant,base+1);assert.ok(p.r<17);
    w.damage(p,1,1);
    assert.equal(p.variant,base+2);assert.ok(p.r>0);
    w.damage(p,3,1);
    assert.equal(p.r,0);assert.equal(front(p.x,p.y,m.cargo),clear);
  }
});

test('storm is already active on landing and boats have a clear berth',()=>{
  const w=new World(false),m=w.rescue=new Rescue(w);
  assert.equal(m.storm,1);
  w.step(input());assert.ok(w.wind>1);
  assert.ok(w.objects.every(p=>p.kind!=='boat'||Math.abs(p.y+827)>52||Math.abs(p.x-1690)>166));
  m.use(w);w.x=1180;w.y=-800;
  w.step(input());assert.equal(m.stage,'run');assert.ok(m.crest>1700);
});

test('breakers continue after clearing the pier, can be jumped and can kill at the lamp',()=>{
  const w=new World(false),m=w.rescue=new Rescue(w,false,{getItem:()=> 'pier',setItem(){},removeItem(){}});
  for(const p of m.cargo)w.damage(p,3,1);
  w.x=1678;w.y=-800;m.crest=1725;
  const jump=input();jump.jump=true;w.step(jump);
  assert.equal(m.stage,'signal');assert.equal(m.surge,1);
  for(let i=0;i<80;i++)w.step(input());
  assert.ok(m.crest<w.x);assert.equal(w.hp,3);
  assert.ok(m.aligned);assert.ok(m.use(w));assert.equal(m.pulses,1);assert.ok(m.flash>.8);
  for(let i=0;i<450&&w.hp===3;i++)w.step(input());
  assert.equal(m.flash,0);assert.equal(w.hp,2);assert.equal(m.pulses,1);
  for(let i=0;i<1050&&!w.revive;i++)w.step(input());
  assert.ok(w.revive>0);
});

test('skis retain momentum on the runout and only unclip on request',()=>{
  const e=SnowEngine.forTest(defaultNeighborhoodProgress(),events,'chapter:descent');
  const s=e.skiRun;
  e.player.y=riverEdge(e.player.x)-440;s.vy=280;e.player.angle=Math.PI/2;
  e.setInput(0,1);tick(e,60);
  assert.ok(s.speed>200);assert.ok(s.brake<.01);
  tick(e,120);
  assert.ok(e.wearingSkis);assert.equal(e.view().interaction,'Снять лыжи');
  assert.ok(e.interact());tick(e,63);
  assert.equal(e.chapter,'river');assert.ok(!e.wearingSkis);
});

test('the arrival shore requires walking down to the bus stop',()=>{
  const e=SnowEngine.forTest(defaultNeighborhoodProgress(),events,'chapter:crossed');
  assert.equal(e.view().interaction,'');e.setInput(0,1);
  for(let i=0;i<220&&!e.view().interaction;i++)tick(e,1);
  assert.equal(e.view().interaction,'Ждать автобус');
  e.setInput(1,0);tick(e,65);
  assert.equal(e.view().interaction,'');
});

test('the cutter approaches continuously after the third flash and stops alongside the pier',()=>{
  const w=new World(false),m=w.rescue=new Rescue(w,false,{getItem:()=> 'signal',setItem(){},removeItem(){}});
  const waiting=m.ship;
  w.x=1670;
  for(let i=0;i<500&&m.stage==='signal';i++){
    assert.deepEqual(m.ship,waiting);
    m.step(w,1/120);if(m.aligned)m.use(w);
  }
  assert.equal(m.stage,'arrival');assert.deepEqual(m.ship,waiting);
  let previous=waiting;
  for(let i=0;i<1600;i++){
    m.step(w,1/120);
    const current=m.ship;
    assert.ok(Math.hypot(current.x-previous.x,current.y-previous.y)<1);
    assert.ok(current.x<=previous.x&&current.y>=previous.y);
    assert.ok(seaDistance(current.x,current.y)>0);
    previous=current;
  }
  assert.equal(m.stage,'done');assert.equal(m.ship.speed,0);
  assert.ok(waiting.x-m.ship.x>400);
});

function forestSave(){
  const data=new Map([['korda.storm.v1','done']]);
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  return (reset=false)=>{
    const w=new World(false);w.rescue=new Rescue(w,reset,storage);return w;
  };
}

test('Sahur body has two complete indexed 21 x 39 pixel grids',()=>{
  for(const body of [woodFront,woodBack]){
    assert.equal(body.length,39);
    for(const row of body){
      assert.equal(row.length,21);
      assert.ok([...row].every(pixel=>pixel==='.'||woodColors[pixel]));
    }
  }
});

test('old pistol reloads after every shot without firing again on hold',()=>{
  const load=forestSave(),w=load(),k=input();
  assert.equal(w.patrol.stage,'gift');assert.ok(w.patrol.use(w));
  assert.equal(w.gun,'old');assert.equal(w.capacity,1);
  k.fire=true;w.step(k);
  assert.equal(w.shots.length,1);
  assert.equal(w.ammo.old,0);assert.equal(w.reload.gun,'old');
  for(let i=0;i<220;i++)w.step(k);
  assert.equal(w.reload,undefined);
  assert.equal(w.ammo.old,1);assert.equal(w.shots.length,0);
  k.fire=false;w.step(k);k.fire=true;w.step(k);
  assert.equal(w.ammo.old,0);assert.equal(w.shots.length,1);
  assert.equal(load().patrol.stage,'road');
  assert.equal(load(true).patrol,undefined);
});

test('buggy can follow the forest trail and the mission survives a defeat',()=>{
  const load=forestSave(),w=load(),k=input(),car=w.buggy,m=w.patrol;
  m.use(w);
  k.x=-1;
  for(let i=0;i<180&&!car.nearby(w);i++)w.step(k);
  assert.ok(car.toggle(w));k.stick=true;
  for(let i=0;i<3200&&m.stage==='road';i++){
    const dx=m.target.x-w.x,dy=m.target.y-w.y,d=Math.hypot(dx,dy)||1;
    k.x=dx/d;k.y=dy/d;w.step(k);
  }
  assert.equal(m.stage,'fight','car reached '+w.x+','+w.y);
  assert.equal(m.enemies.length,8);assert.equal(load().patrol.stage,'fight');
  w.hp=1;w.hurt(1,0);
  for(let i=0;i<140;i++)w.step(input());
  assert.equal(car.driving,false);assert.equal(w.hp,3);
  assert.equal(w.gun,'old');assert.ok(w.x<650);
});

test('Sahurs lock aim, fire after warning, and a crate absorbs their bullet',()=>{
  const w=forestSave()(),m=w.patrol,k=input();
  m.use(w);w.x=380;w.y=-1390;w.step(k);
  m.enemies=m.enemies.filter(e=>e.id===1);
  const guard=m.enemies[0];guard.x=500;guard.y=w.y;m.elapsed=3;
  w.step(k);assert.equal(guard.state,'aim');
  const cover=w.cargo(425,w.y,1.5,1);
  for(let i=0;i<146;i++)w.step(k);
  assert.equal(m.rounds.length,0);
  for(let i=0;i<8;i++)w.step(k);
  assert.equal(m.rounds.length,5);
  for(let i=0;i<60;i++)w.step(k);
  assert.equal(cover.hp,1);assert.equal(w.hp,3);
  w.damage(cover,1,1);
  for(let i=0;i<340;i++)w.step(k);
  assert.equal(w.hp,2);
});

test('the forest can be cleared with only the old pistol and the medicine stays collected',()=>{
  const load=forestSave(),w=load(),k=input(),m=w.patrol;
  m.use(w);w.x=565;w.y=-1390;w.step(k);
  let deaths=0;
  for(let i=0;i<6000&&m.stage==='fight';i++){
    const live=m.enemies.filter(e=>e.hp&&!e.inside);
    live.sort((a,b)=>Math.hypot(w.x-a.x,w.y-a.y)-Math.hypot(w.x-b.x,w.y-b.y));
    const e=live[0];
    k.fire=false;
    if(e){
      k.target={x:e.x,y:e.y-22};
      k.aim=Math.atan2((k.target.y-w.y+15)/.72,e.x-w.x);
      k.fire=!w.reload&&!!w.ammo.old;
      if(!w.ammo.old)assert.equal(w.reload?.gun,'old');
      k.x=w.x>421?-.46:0;
      k.y=i%440<220?.54:-.54;
    }
    w.step(k);
    if(w.revive){deaths++;break}
  }
  assert.equal(deaths,0);
  assert.equal(m.stage,'recover',JSON.stringify(m.enemies));
  assert.equal(load().patrol.stage,'recover');
  assert.equal(m.use(w),false);w.x=m.target.x;w.y=m.target.y;
  assert.ok(m.use(w));assert.equal(m.stage,'bottle');
  assert.equal(load().patrol.stage,'bottle');
  assert.equal(w.hp,3);
  assert.equal(m.canThrow,false);
});

test('no Glock or thrown items in the mission, including after reload',()=>{
  const load=forestSave(),w=load(),k=input();
  assert.ok(w.paw);assert.ok(w.patrol.use(w));
  for(const world of [w,load()]){
    assert.equal(world.gun,'old');assert.equal(world.capacity,1);
    k.toss={x:83,y:0};k.release=true;world.step(k);
    assert.equal(world.bursts.flights.length,0);
    assert.equal(world.bursts.preview,undefined);
    for(const hut of world.objects.filter(p=>p.kind==='gear'&&p.variant>=15))assert.ok(routes.flat().every(([x,y])=>Math.hypot(x-hut.x,y-hut.y)>180));
  }
});

test('a roll during the swing dodges the club, while standing still takes a hit',()=>{
  const w=forestSave()(),m=w.patrol,k=input();
  m.use(w);w.x=494;w.y=-1390;w.step(k);
  m.enemies=m.enemies.slice(0,1);w.step(k);
  const e=m.enemies[0];
  assert.equal(e.state,'windup');
  for(let i=0;i<70;i++)w.step(k);
  assert.equal(w.hp,3);
  k.roll=true;w.step(k);
  for(let i=0;i<30;i++)w.step(k);
  assert.equal(w.hp,3);
  for(let i=0;i<600&&w.hp===3;i++)w.step(k);
  assert.equal(w.hp,2);
});

test('a gunner flanks solid cover and creates space before aiming',()=>{
  const w=forestSave()(),m=w.patrol,k=input();
  m.use(w);w.x=380;w.y=-1390;
  const guard=m.enemies[1];m.enemies=[guard];
  guard.x=408;guard.y=w.y;
  for(let i=0;i<30;i++)w.step(k);
  assert.ok(guard.x>417);assert.notEqual(guard.state,'aim');
  const obstacle=w.cargo(403,w.y,1,0);obstacle.hp=Infinity;
  for(let i=0;i<40;i++)w.step(k);
  assert.ok(Math.abs(guard.y-w.y)>2);assert.equal(m.rounds.length,0);
});

test('residents leave their own huts on alarm without waiting for kills',()=>{
  const load=forestSave(),w=load(),m=w.patrol;
  const original=m.enemies.slice();w.invulnerable=12;
  assert.equal(original.filter(e=>e.inside).length,4);
  m.use(w);w.x=507;w.y=-1400;w.step(input());
  for(let i=0;i<220;i++)w.step(input());
  assert.ok(original.some(e=>e.emerging>0&&e.inside));
  for(let i=0;i<510;i++)w.step(input());
  assert.ok(original.every(e=>m.enemies.includes(e)&&!e.inside));
  original[3].hit(w,5,0,0);w.step(input());
  const restored=load().patrol;
  assert.equal(restored.enemies.length,7);
  assert.ok(restored.enemies.every(e=>e.id!==3));
});

test('one bottle, retry on miss, spreading fire and persistent ruins',()=>{
  const load=forestSave(),w=load(),m=w.patrol;
  m.use(w);w.x=507;w.y=-1400;w.step(input());
  for(const enemy of m.enemies){enemy.inside=false;enemy.hit(w,5,0,0)}
  w.step(input());
  for(const stage of ['recover','bottle']){
    assert.equal(m.stage,stage);
    w.x=m.target.x;w.y=m.target.y;
    assert.ok(m.use(w));
  }
  assert.equal(m.stage,'ignite');
  assert.equal(w.bursts.payload,'fire');
  w.bursts.release(w,{x:95,y:34});
  w.bursts.release(w,{x:80,y:0});
  assert.equal(w.bursts.flights.length,1);
  for(let i=0;i<120;i++)w.step(input());
  assert.equal(m.stage,'bottle');assert.ok(m.use(w));
  const hut=m.huts[2],k=input();
  k.toss={x:hut.x-w.x,y:hut.y-w.y};k.release=true;w.step(k);
  for(let i=0;i<120;i++)w.step(input());
  assert.equal(m.stage,'burn');
  assert.ok(m.fireAge[2]>0);assert.ok(m.fireAge[0]<0);
  const resumed=load().patrol;
  assert.equal(resumed.stage,'burn');
  assert.ok(resumed.fireAge[2]===0);assert.ok(resumed.fireAge[0]<0);
  for(let i=0;i<840;i++)w.step(input());
  assert.equal(hut.r,0);assert.ok(m.huts[0].r>0);
  for(let i=0;i<2700;i++)w.step(input());
  assert.equal(w.watch.stage,'search');
  assert.equal(load().watch.stage,'search');
  for(const patrol of [m,load().patrol]){
    assert.equal(patrol.stage,'done');
    assert.ok(patrol.huts.every(h=>!h.r));assert.ok(patrol.fireAge.every(t=>t>=20));
  }
});

test('chart remembers land and water independently of a stage preview',()=>{
  const saved=new Map(),storage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
  const map=new Exploration(storage),village={x:1429,y:-801},ocean={x:0,y:440};
  map.visit(village);assert.ok(map.seen(village));assert.ok(!map.seen(ocean));
  const preview=new Exploration();preview.visit(ocean);
  assert.ok(!new Exploration(storage).seen(ocean));
  map.visit(ocean);
  const loaded=new Exploration(storage);
  assert.ok(loaded.seen(ocean)&&loaded.seen(village));
  assert.ok(!loaded.seen({x:375,y:-1400}));
});

test('The lamp can be operated with all three barriers intact, only from the pier',()=>{
  const w=new World(false),m=w.rescue=new Rescue(w,false,{getItem:()=> 'pier',setItem(){},removeItem(){}});
  assert.equal(m.prompt(w),'');
  w.x=1690;w.y=-800;w.swimming=true;
  assert.equal(m.use(w),false);
  w.swimming=false;
  assert.equal(m.prompt(w),'Дать сигнал');
  for(let i=0;i<620&&m.stage==='pier';i++){
    if(m.aligned)m.use(w);
    w.step(input());
  }
  assert.equal(m.stage,'arrival');
  assert.equal(m.pulses,3);
  assert.deepEqual(m.cargo.map(p=>p.hp),[3,3,3]);
});

test('Tree impacts on the descent depend on speed, and the stump stays passable',()=>{
  for(const speed of [136,400]){
    const e=SnowEngine.forTest(defaultNeighborhoodProgress(),events,'chapter:descent');
    const tree=props.find(p=>p.y>SKI_START.y+1800&&p.y<SKI_START.y+3300&&Math.abs(p.x-SKI_START.x)<450&&p.kind==='fir');
    const s=e.skiRun;
    Object.assign(e.player,{x:tree.x,y:tree.y-14,angle:Math.PI/2});
    Object.assign(s,{speed,vy:speed,vx:0});
    e.advance(1/60);
    assert.equal(e.felled.has(tree),speed===400);
    assert.equal(!!s.spill,speed===136);
    if(speed===400){
      assert.ok(s.speed>220&&s.speed<400);
      assert.ok(s.toppled.has(tree)&&e.canStand(tree.x,tree.y,8));
    }
  }
});

test('The low bough catches walking Knopik, a dive clears it and carries momentum',()=>{
  const e=drift();
  Object.assign(e.player,{x:2640,y:1000,angle:Math.PI/2});
  e.setInput(0,1);tick(e,52);
  assert.ok(e.player.y<=1033&&e.player.y>1024);
  assert.ok(e.dodge());tick(e,34);
  assert.ok(e.player.y>1110&&e.boughAt>0);
  assert.ok(!e.dodgeTime&&!e.jumpLift);
  const y=e.player.y;
  tick(e,6);
  assert.ok(e.player.y-y>10);
});

function watchSave(stage='search'){
  const data=new Map([['korda.storm.v1','done'],['korda.patrol.v1','done'],['korda.watch.v1',stage]]);
  return ()=>{
    const w=new World(false);
    w.rescue=new Rescue(w,false,{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
    return w;
  };
}

test('Watch search leads across the mangrove channel and the treatment persists',()=>{
  const load=watchSave(),w=load(),k=input();
  assert.equal(w.gun,'old');
  assert.equal(w.watch.use(w),false);
  let swam=false;
  for(let i=0;i<5000&&!w.watch.prompt(w);i++){
    const p=w.watch.target;
    const dx=p.x-w.x,dy=(p.y-w.y)/.72,d=Math.hypot(dx,dy)||1;
    k.x=dx/d;k.y=dy/d;k.sprint=true;w.step(k);
    swam||=w.swimming;
  }
  assert.equal(w.watch.prompt(w),'Перевязать Яна',JSON.stringify([w.x,w.y,w.watch.target]));
  assert.ok(swam);assert.ok(w.watch.use(w));
  assert.equal(w.watch.stage,'tow');assert.equal(load().watch.stage,'tow');
  for(let i=0;i<3000&&w.watch.stage==='tow';i++){
    const p=w.watch.target,dx=p.x-w.x,dy=(p.y-w.y)/.72,d=Math.hypot(dx,dy)||1;
    k.x=dx/d;k.y=dy/d;w.step(k);
  }
  assert.equal(w.watch.stage,'pass',JSON.stringify([w.x,w.y,w.watch.raft,w.water]));assert.equal(w.gun,'glock');
  assert.equal(load().watch.stage,'pass');
  for(let i=0;i<5600&&w.watch.stage==='pass';i++){
    const p=w.watch.target,dx=p.x-w.x,dy=(p.y-w.y)/.72,d=Math.hypot(dx,dy)||1;
    k.x=dx/d;k.y=dy/d;w.step(k);
  }
  assert.equal(w.watch.stage,'fight',JSON.stringify([w.x,w.y,w.watch.target]));
});

test('Generator needs a manual start and full charge even after defeating the guards',()=>{
  const load=watchSave('fight');
  let w=load();assert.equal(w.patrol.enemies.length,5);
  assert.equal(w.watch.use(w),false);
  w.patrol.enemies[0].hit(w,5,0,0);w.step(input());w=load();
  assert.equal(w.patrol.enemies.length,4);
  for(const enemy of w.patrol.enemies)enemy.hit(w,5,0,0);
  w.step(input());assert.equal(w.watch.stage,'fight');
  Object.assign(w,w.watch.mapPoint);
  assert.ok(w.watch.use(w));
  for(let i=0;i<1810;i++)w.step(input());
  assert.equal(w.watch.stage,'cell');
  Object.assign(w,w.watch.mapPoint);
  assert.ok(w.watch.use(w));assert.equal(w.watch.stage,'tower');
  w=load();assert.equal(w.watch.stage,'tower');
  const k=input();
  for(let i=0;i<6800&&!interact(w);i++){
    const p=w.watch.target,dx=p.x-w.x,dy=(p.y-w.y)/.72,d=Math.hypot(dx,dy)||1;
    k.x=dx/d;k.y=dy/d;k.sprint=true;w.step(k);
  }
  assert.ok(w.room?.home.tower,JSON.stringify([w.x,w.y,w.watch.target]));
});

test('The lighthouse stairs, lens, steering and final safe passage use real movement inputs',()=>{
  const load=watchSave('lens');
  let w=load();
  assert.ok(w.room?.home.tower);
  const k=input();
  k.x=1;for(let i=0;i<175;i++)w.step(k);
  k.x=0;k.y=-1;for(let i=0;i<162;i++)w.step(k);
  assert.equal(w.room.prompt(w),'К линзе');
  interact(w);assert.ok(w.room.climb);
  for(let i=0;i<335;i++)w.step(input());
  assert.ok(w.room.upper);
  k.x=-1;k.y=0;for(let i=0;i<147;i++)w.step(k);
  assert.ok(w.watch.use(w));assert.equal(w.watch.stage,'pilot');
  for(let i=0;i<350;i++)w.step(input());
  assert.ok(w.watch.boat.distance>0);
  for(let gate=1;gate<=4;gate++){
    for(let i=0;i<1630&&w.watch.stage==='pilot'&&w.watch.boat.rescued<gate;i++){
      const b=w.watch.boat;
      k.x=Math.max(-1,Math.min(1,(courseAt(Math.min(gate,b.distance+.018))-b.x)*12));
      w.step(k);
      assert.equal(b.hull,3);
    }
    assert.equal(w.watch.boat.rescued,Math.min(3,gate));
    if(gate===1){w=load();assert.equal(w.watch.boat.rescued,1);assert.ok(w.room.upper)}
  }
  assert.equal(w.watch.stage,'home');
  assert.equal(load().watch.stage,'home');
  for(let i=0;i<1210;i++)w.step(input());
  assert.equal(w.watch.stage,'done');assert.equal(load().watch.stage,'done');
});

test('The relay guards can be defeated with the pistol the keeper hands over',()=>{
  const w=watchSave('fight')(),k=input();
  assert.equal(w.gun,'glock');
  for(let i=0;i<4700&&w.watch.stage==='fight';i++){
    const alive=w.patrol.enemies.filter(e=>e.hp);
    const dist=e=>Math.hypot(w.x-e.x,(w.y-e.y)/.72);
    if(!alive.length){
      if(!w.watch.running&&w.watch.prompt(w))w.watch.use(w);
      const p=w.watch.mapPoint;
      k.x=Math.max(-1,Math.min(1,(p.x-w.x)/20));k.y=Math.max(-1,Math.min(1,(p.y-w.y)/20));k.fire=false;w.step(k);continue;
    }
    const e=alive.sort((a,b)=>dist(a)-dist(b))[0];
    k.target={x:e.x,y:e.y-22};
    k.aim=Math.atan2((k.target.y-w.y+15)/.72,e.x-w.x);
    k.fire=true;
    k.y=w.y> -2130?-.63:0;
    k.x=i%420<210?.51:-.51;
    if(alive.some(e=>e.state==='aim'&&e.left<.15)&&!w.roll&&!w.rollWait)k.roll=true;
    w.step(k);
  }
  assert.equal(w.watch.stage,'cell',JSON.stringify([w.hp,w.x,w.y,w.patrol.enemies.map(e=>e.hp)]));
});

test('A missed swimmer waits, and impacts reset only the current leg',()=>{
  const w=watchSave('pilot:1')(),b=w.watch.boat,k=input();
  assert.equal(b.rescued,1);
  b.hull=1;b.distance=1.33;b.x=-1;
  for(let i=0;i<300&&b.hull===1;i++)w.step(k);
  assert.equal(b.hull,3);assert.equal(b.rescued,1);assert.equal(b.distance,1);
  b.distance=1.97;b.x=-.96;
  for(let i=0;i<400;i++)w.step(k);
  assert.equal(b.distance,2);assert.equal(b.rescued,1);
  b.aim=b.swimmer;
  for(let i=0;i<400;i++)w.step(k);
  assert.equal(b.rescued,2);
});

test('Single guide projects onto a segment and the map and ground share the same route',()=>{
  const p={x:65,y:30},path=remaining(p,[{x:0,y:0},{x:100,y:0},{x:100,y:50}]);
  assert.deepEqual(path,[p,{x:65,y:0},{x:100,y:0},{x:100,y:50}]);
  const w=watchSave('search')();
  assert.deepEqual(navigation(w,true),navigation(w));
  w.destination={x:1180,y:-791,name:'Метка'};
  assert.ok(navigation(w).length>20);
  assert.equal(navigation(w,true).at(-1),w.destination);
  w.destination={x:-630,y:-1370,name:'Метка'};
  const pathWest=navigation(w,true);
  assert.ok(pathWest.every(p=>p.x<430&&p.y<-1200),'use the forest trail instead of doubling back to the village');
  assert.equal(pathWest.at(-1),w.destination);
});

test('A saboteur interrupts the station, and the player can restart without leaving the stage',()=>{
  const w=watchSave('fight')(),m=w.watch;
  Object.assign(w,m.mapPoint);
  w.y+=34;
  assert.ok(m.use(w));
  const guard=w.patrol.enemies[1];
  Object.assign(guard,m.mapPoint);guard.y-=12;
  for(const other of w.patrol.enemies)if(other!==guard)other.hit(w,5,0,0);
  for(let i=0;i<500&&m.running;i++)w.step(input());
  assert.equal(m.running,false);assert.equal(m.stage,'fight');assert.equal(m.jam,1);
  guard.hit(w,5,0,0);assert.ok(m.use(w));
  for(let i=0;i<1810;i++)w.step(input());
  assert.equal(m.stage,'cell');
});

test('Storm hull follows swell, banks into turns and slows when throttled down',()=>{
  const w=watchSave('pilot')(),k=input(),b=w.watch.boat;
  let low=Infinity,high=-Infinity,bank=0,pitch=0;
  for(let i=0;i<470;i++){
    k.x=i>345?.46:0;
    w.step(k);
    low=Math.min(b.lift,low);high=Math.max(b.lift,high);
    bank=Math.max(bank,Math.abs(b.roll));pitch=Math.max(pitch,Math.abs(b.pitch));
  }
  assert.ok(high-low>.65&&bank>.06&&pitch>.06);
  assert.ok(b.yaw>.05&&b.speed>6);
  k.y=1;k.x=0;
  for(let i=0;i<85;i++)w.step(k);
  assert.ok(b.speed<7);
});

test('A grazing impact cannot snap the launch sideways or pull it back across a reef',()=>{
  const w=watchSave('pilot')(),b=w.watch.boat;
  b.distance=.34;b.x=-.14;b.speed=8;
  b.move(w,input(),1/120);
  assert.equal(b.hull,2);
  assert.ok(b.distance>=.34&&Math.abs(b.x+.14)<.01);
  const x=b.x;
  for(let i=0;i<16;i++)b.move(w,input(),1/120);
  assert.ok(b.x>x&&b.x<0);
  assert.equal(b.hull,2);
});

test('Wake samples stay in world space and are cleared when the boat respawns',()=>{
  const w=watchSave('pilot')(),b=w.watch.boat;
  for(let i=0;i<360;i++)w.step(input());
  const first={...b.wake[0]};
  assert.ok(first.z<b.distance*67);
  for(let i=0;i<40;i++)w.step(input());
  assert.deepEqual(b.wake[0],first);
  b.restore(0);
  assert.equal(b.wake.length,0);
});

test('Spiral stair keeps the player on the helix and ignores a second tap',()=>{
  const w=watchSave('lens')();
  w.x=106;w.y=-12;
  interact(w);
  const ascent=w.room.climb;
  for(let i=0;i<105;i++)w.step(input());
  assert.ok(w.x<80&&w.y< -50);
  assert.equal(w.room.prompt(w),'');
  interact(w);
  assert.equal(w.room.climb,ascent);
  for(let i=0;i<125;i++)w.step(input());
  assert.ok(w.x>130&&w.y< -96);
  for(let i=0;i<110;i++)w.step(input());
  assert.equal(w.room.upper,true);
  assert.equal(w.room.climb,undefined);
  assert.equal(w.room.prompt(w),'Вниз');
});
