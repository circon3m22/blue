import test from 'node:test';
import assert from 'node:assert/strict';
import {createPassageProgress} from '../island/passage-progress.mjs';

const db=(entries=[])=>{
 const data=new Map(entries);
 return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),data};
};

test('old saves, settings shortcut and test previews never consume the real passage',()=>{
 const island='knopik-snow-campaign-v1',winter='knopik-snow-journey-v1';
 const storage=db([[island,'existing campaign'],[winter,'crossed']]);
 const a=createPassageProgress(()=>storage);
 a.finish(null); // direct route
 assert.equal(a.forCrossing(true),'preview');
 a.finish('preview');
 a.finish('replay');
 assert.equal(a.forCrossing(),'arrival');
 assert.deepEqual([...storage.data],[[island,'existing campaign'],[winter,'crossed']]);
});

test('finish and explicit skip complete the real transition once, even after reload',()=>{
 const storage=db();
 const create=()=>createPassageProgress(()=>storage);
 assert.equal(create().forCrossing(),'arrival');
 // Merely opening the film is not finishing it.
 assert.equal(create().forCrossing(),'arrival');
 create().finish('arrival');
 assert.equal(create().forCrossing(),null);
 assert.equal(create().forCrossing(true),'preview');
});

test('disabled storage remembers completed transition until the tab is closed',()=>{
 const progress=createPassageProgress(()=>{throw Error('disabled');});
 assert.equal(progress.forCrossing(),'arrival');
 progress.finish('arrival');
 assert.equal(progress.forCrossing(),null);
});
