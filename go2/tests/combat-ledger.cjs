const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=name=>fs.readFileSync(__dirname+'/../'+name,'utf8');
function boot(){
 const mem={},Campaign={challenge:'story'};
 const ctx=vm.createContext({Campaign,localStorage:{getItem:k=>mem[k],setItem:(k,v)=>mem[k]=v}});
 vm.runInContext(read('combat-rules.js')+'\n'+read('arsenal.js')+';globalThis.A=Arsenal;',ctx);
 return {ctx,A:ctx.A,L:ctx.CombatLedger,Campaign,mem};
}
test('real Arsenal Challenge armour affects running only; Story and swimming retain original factors',()=>{
 const {A,Campaign}=boot();
 for(const id of ['hide','steel','gold','boots'])A.give(id);
 A.wear('boots');A.wear('steel');
 assert.equal(A.landSpeed(true,0),1.1);assert.equal(A.landSpeed(false,0),1);
 Campaign.challenge='challenge';
 assert.ok(Math.abs(A.landSpeed(true,0)-1.034)<1e-10);
 assert.equal(A.landSpeed(false,0),1);assert.equal(A.landSpeed(true,0,false),1);
 A.wear('gold');assert.ok(Math.abs(A.landSpeed(true,0)-.99)<1e-10);
 A.wear('hide');assert.equal(A.landSpeed(true,0),1.1);
 A.wear('hide');assert.equal(A.landSpeed(true,0),1.1);
 assert.match(A.catalog.gold[3],/−10%.*Испытании/);
});
test('opt-in ledger records actual magazines, reserve, HP and mission segments; reload transfers do not create ammunition',()=>{
 const {A,L,mem}=boot();let mission='mission-2',hp=3,coins=5,meds=2,context='world',camp=null;
 L.configure(()=>({mission,encounter:context,hp,weapon:A.guns[A.weapon],reserve:A.qty('ammo'),clips:A.clips,armor:A.outfit.body,protection:A.protection,coins,meds,camp,difficulty:'story'}));
 A.give('pistol');A.give('volley');A.give('twin');A.give('ammo',30);A.give('frag',1);A.select(1);
 A.reload(1,17);A.reload(5,9);A.reload(7,2);
 assert.equal(L.report().segments.length,0);
 L.start('newcomer');L.observe(.1);A.fire(1);A.fire(1);A.reload(1,17);A.select(5);A.volley(5);
 A.select(7);assert.equal(A.volley(7).length,5);A.toss(0);
 A.give('ammo',6);coins+=1;hp=1;L.observe(.1);hp=0;L.event('death');hp=3;L.observe(.1);
 L.event('melee','paw');context='camp:alpha';camp={alarm:false,reinforcements:0,guards:5,buildings:3,prisoners:0};L.observe(.1);
 camp={alarm:true,reinforcements:1,airRaid:true,guards:4,buildings:2,prisoners:1};A.fire(7);L.observe(.1);
 mission='mission-3';context='world';camp=null;A.select(1);L.observe(.1);hp=2;meds--;L.observe(.1);
 const result=L.stop();
 const [start,field,next]=result.segments;assert.equal(result.active,false);assert.equal(start.mission,'mission-2');
 assert.equal(start.start.ammo,30);assert.equal(start.ammoSpent,6);assert.equal(start.end.ammo,30);assert.equal(start.ammoSupplyNet,6);
 assert.deepEqual(JSON.parse(JSON.stringify(start.weaponRounds)),{pistol:2,volley:3,twin:1});
 assert.deepEqual(JSON.parse(JSON.stringify(start.weaponTriggers)),{pistol:2,volley:1,twin:1});
 assert.equal(start.throwUses.frag,1);assert.equal(start.meleeSwings.paw,1);assert.equal(start.deaths,1);
 assert.equal(start.hpLost,3);assert.equal(start.hpRestored,3);assert.equal(start.minHP,0);assert.equal(start.coinNet,1);
 assert.equal(field.encounter,'camp:alpha');assert.equal(field.start.camp.alarm,false);assert.equal(field.end.camp.airRaid,true);assert.equal(field.ammoSpent,1);
 assert.equal(next.mission,'mission-3');assert.equal(next.hpLost,1);
 assert.equal(Object.keys(mem).some(k=>/ledger|telemetry/i.test(k)),false);
 const copy=L.report();copy.segments[0].ammoSpent=999;assert.equal(L.report().segments[0].ammoSpent,6);
 A.fire(1);assert.equal(L.report().segments.length,3);assert.equal(L.start().segments.length,1);
});
test('live production wires native combat and death paths to diagnostic hooks, not synthetic counters',()=>{
 const html=read('index.html');assert.match(html,/CombatLedger\.configure\(/);assert.match(html,/T\?C\.attack\('saveKit'\):v\.combat\('saveKit'\)/);
 assert.match(html,/LastLight\.bind\(\(\)=>\{CombatLedger\.event\('death'\)/);
 assert.equal((html.match(/CombatLedger\.event\('melee'/g)||[]).length,2);
 assert.match(html,/coins:Journey\.coinCount,meds:rescue\.med\.count/);
});
