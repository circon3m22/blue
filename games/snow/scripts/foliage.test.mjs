import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';

// Record the actual sprite placement commands without requiring a GPU on CI.
const compiled=await build({
  stdin:{contents:`
    export {Batch} from './lab/batch';
    export {World} from './lab/world';
    export {Scene} from './lab/scene';
  `,resolveDir:fileURLToPath(new URL('../',import.meta.url))},
  bundle:true,platform:'browser',format:'iife',jsx:'automatic',globalName:'game',write:false
});
const {Batch,World,Scene}=runInNewContext(compiled.outputFiles[0].text+';game',{
  document:{createElement:()=>({getContext:()=>({})})}
});

function layer(){
  const commands=[];
  const ctx={
    save(){},restore(){},clearRect(){commands.length=0},
    translate(...args){commands.push(args)},transform(...args){commands.push(args)},
    drawImage(_,id){commands.push(id)}
  };
  return {commands,dataset:{},getContext:type=>type==='2d'?ctx:null};
}

test('passing a trunk changes depth without moving, replacing or splitting its foliage',()=>{
  const back=layer(),front=layer(),batch=new Batch(back,front);
  batch.atlas.entries={get:id=>({u:id,w:64,h:70,ox:32,oy:55})};
  const world=new World(true,[{kind:'fir',x:200.4,y:226.25,r:5,scale:1.04,variant:5}]);
  const fir=world.objects[0];
  const palm={...fir,kind:'palm',variant:2,scale:1.12};
  for(const tree of [fir,palm]){
    const draw=(x,y)=>{
      world.x=x;world.y=y;
      batch.begin(0,0);
      const over=tree.y>y+2;
      Scene.prototype.props.call({world,batch},tree,over);
      batch.flush();
      assert.equal((over?back:front).commands.length,0);
      return (over?front:back).commands.slice();
    };
    const reference=draw(201,238);
    assert.ok(reference.includes(tree===fir?'fir5b0':'leaf0'));
    for(const x of [38,111,200,302,407]){
      for(const y of [62,190,224,225,370])assert.deepEqual(draw(x,y),reference);
    }
  }
});
