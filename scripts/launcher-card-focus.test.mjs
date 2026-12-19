import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createContext, runInContext } from 'node:vm';
import test from 'node:test';

const html=await readFile(new URL('../launcher/index.html',import.meta.url),'utf8');
const read=(before,after)=>{
  const a=html.indexOf(before),b=html.indexOf(after,a);
  assert.ok(a>=0&&b>a);
  return html.slice(a,b);
};
const source=read('function openDetail(', 'function refreshLibrary(');
const clicks=read("stage.addEventListener('click'", "q('#cont').onclick=");

function harness(){
  const document={body:{},activeElement:null};
  const item=id=>({id,focus(){document.activeElement=this;},style:{setProperty(){}},setAttribute(){},toggleAttribute(){}});
  const tile=item('tile'),action=item('action'),settings=item('settings'), detail=item('detail');
  const classes=new Set(),framed=[],delayed=[],labels={},timeline={};
  const stage={addEventListener(name,fn){timeline[name]=fn;}};
  const q=id=>labels[id]??=item(id);
  const c=createContext({document,stage,tiles:[tile],detail,action,settings,
    root:{classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)}},q,
    G:[{id:'one',n:'Game'}],builds:{one:{version:'1.0.0',release:'test'}},calm:true,
    setArtwork(){},mountOne(){},unmountOne(){},renderPlaytime(){},resetPlay(){},go(){},
    syncFocus(){detail.inert=!classes.has('detail-open');},
    primaryDetailAction:()=>action,
    requestAnimationFrame:cb=>framed.push(cb),setTimeout:(cb,ms)=>delayed.push({cb,ms}),
  });
  runInContext('let detailPlayEpoch=0,detailFocus,i=0,moved=false;\n'+source+'\n'+clicks,c);
  return {document,tile,action,settings,detail,framed,delayed,
    click(detail){timeline.click({detail,target:{closest:()=>({dataset:{k:'0'}})}});},
    close(){runInContext('closeDetail()',c);}};
}

test('keyboard opening moves focus from the selected tile immediately and can recover a later native blur',()=>{
  const x=harness();x.tile.focus();x.click(0);
  assert.equal(x.document.activeElement,x.action);
  x.framed[0]();
  x.document.activeElement=x.document.body; // opening sequence transiently cleared focus
  assert.equal(x.delayed[0].ms,240);
  x.delayed[0].cb();
  assert.equal(x.document.activeElement,x.action);
});

test('one opening never overrides another active control or a later card state',()=>{
  const x=harness();x.tile.focus();x.click(0);
  x.settings.focus();x.framed[0]();x.delayed[0].cb();
  assert.equal(x.document.activeElement,x.settings);
  x.close();
  assert.equal(x.document.activeElement,x.tile);
  x.document.activeElement=x.document.body;
  x.delayed[0].cb();
  assert.equal(x.document.activeElement,x.document.body);
});

test('pointer opening does not force the immediate keyboard focus path',()=>{
  const x=harness();x.tile.focus();x.click(1);
  assert.equal(x.document.activeElement,x.tile);
  x.document.activeElement=x.document.body;x.framed[0]();
  assert.equal(x.document.activeElement,x.action);
});
