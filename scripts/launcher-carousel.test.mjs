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
const source=read('function layout(){','let wallpaperTimer')+
  read('function show(first){','function tick()')+
  read('function go(n){','/* страница игры */');

function carousel(){
  const document={activeElement:null};
  const item=()=>({
    offsetWidth:200,tabIndex:0,style:{setProperty(){}},attrs:new Map(),
    classList:{toggle(){}},querySelector:()=>null,
    setAttribute(key,value){this.attrs.set(key,value);},
    removeAttribute(key){this.attrs.delete(key);},
    focus(){document.activeElement=this;},
  });
  const G=Array.from({length:6},(_,n)=>({art:null,n:String(n),t:'Label',c:'#000'}));
  const tiles=G.map(item),dots={children:G.map(item)},prev=item(),next=item(),labels={};
  const c=createContext({document,G,tiles,dots,prev,next,innerWidth:1280,calm:true,
    q:name=>labels[name]??=(item()),bg:item(),cap:item(),renderPlaytime(){},artworkPath(){},scheduleWallpaper(){},tick(){}});
  const run=code=>runInContext(code,c);
  run('let i=2;\n'+source+'\nlayout();show(true);');
  return {document,prev,next,tiles,dots,run};
}

test('only the selected game tile is in Tab order; the selected dot announces its state',()=>{
  const x=carousel();
  assert.deepEqual(x.tiles.map(t=>t.tabIndex),[-1,-1,0,-1,-1,-1]);
  assert.deepEqual(x.dots.children.map(d=>d.attrs.get('aria-current')), [undefined,undefined,'true',undefined,undefined,undefined]);
  x.tiles[2].focus();
  x.run('go(3)');
  assert.equal(x.document.activeElement,x.tiles[3]);
  assert.deepEqual(x.tiles.map(t=>t.tabIndex),[-1,-1,-1,0,-1,-1]);
  assert.equal(x.dots.children[2].attrs.has('aria-current'),false);
  assert.equal(x.dots.children[3].attrs.get('aria-current'),'true');
});

test('arrow controls retain focus until disabled at the first or last item',()=>{
  const x=carousel();
  x.next.focus();
  x.run('go(4)');
  assert.equal(x.document.activeElement,x.next);
  x.run('go(5)');
  assert.equal(x.next.disabled,true);
  assert.equal(x.document.activeElement,x.tiles[5]);
  x.prev.focus();
  x.run('go(0)');
  assert.equal(x.prev.disabled,true);
  assert.equal(x.document.activeElement,x.tiles[0]);
});
