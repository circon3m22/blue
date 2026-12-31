import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
const source = await readFile(new URL('../games/ottisk/play-ui.js', import.meta.url), 'utf8');

function fixture(){
  const nodes = new Map(), outside = {}, stats = {pause:0,resume:0,saves:0};
  let hit=outside;
  const touch={active:false,pouring:false,vector:null};
  function element(id){
    if(nodes.has(id))return nodes.get(id);
    const listeners=new Map();
    const node={id,open:false,textContent:'',classList:{add(){}},addEventListener(type,fn){listeners.set(type,fn);},setAttribute(){},insertAdjacentHTML(){},after(){},focus(){},querySelector(){return element('completion-actions');},
      contains(n){return n===this;},
      setPointerCapture(id){this.captured=id;},
      showModal(){this.open=true;},close(){this.open=false;},
      send(type,{pointerId=1,isPrimary=true,pointerType='touch',button=0,detail=1}={}){
        const e={pointerId,isPrimary,pointerType,button,detail,clientX:5,clientY:5,preventDefault(){this.prevented=true;}};
        if(type==='click')this.onclick(e);else listeners.get(type)?.(e);return e;
      }};
    nodes.set(id,node);return node;
  }
  const document={hidden:false,body:{classList:{add(){}}},getElementById:element,querySelector:element,elementFromPoint(){return hit;}};
  const context={window:{},document,chapterByNumber:new Map([[2,{index:1,title:'Ушко',instruction:'Подсказка'}]]),levelNumber:2,
    mobileView:{matches:true},flowTime:null,solved:false,impressions:{hint:''},tutorial:{message:''},
    saveChapter(){stats.saves++;},paperGesture:()=>({read:()=>touch,release(){Object.assign(touch,{active:false,pouring:false,vector:null});}})};
  const api=runInNewContext(source+`\ncreatePlayUI({onWake(){wake()},onSuspend(){suspend()},onReplay(){},onSound(){},isReady(){return true}})`,{
    ...context,wake(){stats.resume++;},suspend(){stats.pause++;Object.assign(touch,{active:false,pouring:false,vector:null});}
  });
  const pause=element('pause'),resume=element('panel-play'),panel=element('chapter-panel');
  return {api,stats,touch,pause,resume,panel,point(target){hit=target;}};
}

test('secondary pause, third-finger pouring pause, and secondary resume work once, even without click',()=>{
  const f=fixture(),{pause,resume,panel,stats,touch}=f;
  touch.active=true;touch.pouring=true;touch.vector={x:1,y:0};
  f.point(pause);
  const event=pause.send('pointerdown',{pointerId:3,isPrimary:false});
  assert.equal(event.prevented,true);assert.equal(pause.captured,3);
  assert.equal(panel.open,false,'no pause before release');
  pause.send('pointerup',{pointerId:2,isPrimary:false});
  assert.equal(panel.open,false,'only owning pointer may activate');
  pause.send('pointerup',{pointerId:3,isPrimary:false});
  assert.equal(panel.open,true);assert.equal(stats.pause,1);
  assert.equal(touch.active,false);assert.equal(touch.pouring,false);
  pause.send('click',{pointerId:3,isPrimary:false});assert.equal(stats.pause,1);
  f.point(resume);
  resume.send('pointerdown',{pointerId:4,isPrimary:false});
  resume.send('pointerup',{pointerId:4,isPrimary:false});
  assert.equal(panel.open,false);assert.equal(stats.resume,1);
  resume.send('click',{pointerId:4,isPrimary:false});assert.equal(stats.resume,1);
  assert.equal(stats.saves,1,'pausing does not award or complete a chapter');
});

test('release outside, cancel and lost capture never activate even if a click follows',()=>{
  const f=fixture(),{pause,panel,stats,touch}=f;
  touch.active=true;
  for(const kind of ['pointerup','pointercancel','lostpointercapture']){
    f.point(null);pause.send('pointerdown',{pointerId:2,isPrimary:false});
    pause.send(kind,{pointerId:2,isPrimary:false});pause.send('click',{pointerId:2,isPrimary:false});
    assert.equal(panel.open,false,kind);assert.equal(stats.pause,0,kind);
  }
  f.point(pause);pause.send('pointerdown',{pointerId:2,isPrimary:false});pause.send('pointerup',{pointerId:2,isPrimary:false});
  assert.equal(stats.pause,1,'the next real secondary touch remains available');
  // Resume must obey the same cancel/drag-out semantics.
  f.point(null);for(const kind of ['pointerup','pointercancel','lostpointercapture']){
    f.resume.send('pointerdown',{pointerId:4,isPrimary:false});
    f.resume.send(kind,{pointerId:4,isPrimary:false});f.resume.send('click',{pointerId:4,isPrimary:false});
    assert.equal(panel.open,true);assert.equal(stats.resume,0);
  }
});

test('ordinary lone touch, mouse, and keyboard retain native click semantics',()=>{
  const f=fixture(),{pause,resume,panel,stats}=f;
  f.point(pause);
  const e=pause.send('pointerdown');assert.equal(e.prevented,undefined);
  pause.send('pointerup');assert.equal(panel.open,false);
  pause.send('click');assert.equal(panel.open,true);assert.equal(stats.pause,1);
  f.point(resume);resume.send('pointerdown');resume.send('pointerup');assert.equal(panel.open,true);
  resume.send('click');assert.equal(panel.open,false);assert.equal(stats.resume,1);
  pause.send('pointerdown',{pointerType:'mouse'});pause.send('pointerup',{pointerType:'mouse'});pause.send('click',{pointerType:'mouse'});
  assert.equal(panel.open,true);assert.equal(stats.pause,2);
  panel.oncancel({preventDefault(){}});assert.equal(panel.open,false);assert.equal(stats.resume,2);
  pause.send('click',{detail:0});assert.equal(panel.open,true);assert.equal(stats.pause,3);
  resume.send('click',{detail:0});assert.equal(panel.open,false);assert.equal(stats.resume,3);
});

test('shared input release cancels pending captured buttons without activating on stale release',()=>{
  const f=fixture(),{pause,resume,panel,stats,touch}=f;
  touch.active=true;f.point(pause);
  pause.send('pointerdown',{pointerId:2,isPrimary:false});
  f.api.release();pause.send('pointerup',{pointerId:2,isPrimary:false});pause.send('click',{pointerId:2,isPrimary:false});
  assert.equal(panel.open,false);assert.equal(stats.pause,0);
  pause.send('pointerdown');pause.send('pointerup');pause.send('click');
  assert.equal(panel.open,true);
  f.point(resume);
  resume.send('pointerdown',{pointerId:3,isPrimary:false});
  f.api.release();resume.send('pointerup',{pointerId:3,isPrimary:false});resume.send('click',{pointerId:3,isPrimary:false});
  assert.equal(panel.open,true);assert.equal(stats.resume,0);
  resume.send('pointerdown');resume.send('pointerup');resume.send('click');
  assert.equal(panel.open,false);assert.equal(stats.resume,1);
});
