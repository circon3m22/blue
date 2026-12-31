const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../../launcher/go2-access.js'),'utf8');
const read=audience=>vm.runInNewContext(source.replace(/const audience='[^']+';/,"const audience='"+audience+"';")+';BlueGo2Access',{});
const reviewer={id:'reviewer',email:'GAZAN@KNOPIK.LOCAL'},ordinary={id:'ordinary',email:'player@example.test'};
test('one switch independently controls authenticated downloads and play, without guest access',()=>{
 for(const [audience,install,play] of [['preview',false,false],['preload',true,false],['blue-accounts',true,true]]){
  const access=read(audience);assert.equal(access.audience,audience);
  assert.equal(access.canInstall(reviewer),true);assert.equal(access.canPlay(reviewer),true);
  assert.equal(access.canInstall(ordinary),install);assert.equal(access.canPlay(ordinary),play);
  assert.equal(access.canInstall(null),false);assert.equal(access.canPlay({email:reviewer.email}),false);
  assert.equal(access.isReviewer({id:'player',email:'othergazan@knopik.local'}),false);
 }
});

test('authorized scheduled release opens at 17:00 Khabarovsk, not one millisecond earlier',()=>{
 const at=Date.parse('2026-12-31T17:00:00+10:00');let now=at-1;
 const access=vm.runInNewContext(source.replace(/const audience='[^']+';/,"const audience='scheduled';")+';BlueGo2Access',{Date:{parse:Date.parse,now:()=>now}});
 assert.equal(at,Date.parse('2026-12-31T07:00:00Z'));
 assert.equal(access.audience,'preload');assert.equal(access.canInstall(ordinary),true);
 assert.equal(access.canPlay(ordinary),false);assert.equal(access.canPlay(reviewer),true);
 now=at;assert.equal(access.audience,'blue-accounts');assert.equal(access.canPlay(ordinary),true);
 assert.equal(access.canPlay(null),false);assert.equal(access.canInstall({}),false);
 now=at+86400000;assert.equal(access.canPlay(ordinary),true);
});
