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
