const {test}=require('node:test'),fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const divert=vm.runInNewContext(fs.readFileSync(__dirname+'/../keep.js','utf8')+';keepDiversion');
test('only two authored ordinary castle rooms allow a concealed alarm; bosses remain mandatory',()=>{
 for(const id of ['r5','g9','c5','g5']){
   const save={dead:{},flags:{}},g={tag:id+'.0',hp:5,root:{visible:true}};
   assert.equal(divert(save,id,[g],false),false);assert.equal(g.hp,5);
   const allowed=['c5','g5'].includes(id);assert.equal(divert(save,id,[g],true),allowed);
   if(allowed){assert.equal(g.hp,0);assert.equal(g.root.visible,false);assert.equal(save.flags[id+'!'],true);assert.equal(save.flags[id+'+'],true);assert.ok(save.dead[id+'.0']&&save.dead[id+'.12']&&save.dead[id+'.13']);assert.equal(divert(save,id,[g],true),false)}
   else assert.equal(g.hp,5);
 }
});
