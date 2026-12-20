import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const dir=new URL('../games/irbis-game/',import.meta.url);
const names=['slides.js','level-11.js','lite.js','hard.js','touch-course.js','game.js'];
const files=await Promise.all(names.map(x=>readFile(new URL(x,dir),'utf8')));
const ctx={window:{}};
for(const body of files.slice(0,-1))runInNewContext(body,ctx);
const game=files.at(-1),start=game.indexOf('  const editions='),end=game.indexOf('  const profile=');
const level=game.slice(game.indexOf('  function boardLevel('),game.indexOf('  function recordTransition('));
const goal=game.slice(game.indexOf('  function advanceLink('),game.indexOf('  function safeWorld('));
const append=`const trail=window.createIrbisTouchCourse();let seq=0;
window.probe={
    collect(name){
      mode=name;slides=editions[name].slides;
      const active=slides.flatMap((s,i)=>s.hasHover&&boardLevel(i+1)?[[i+1,boardLevel(i+1)]]:[]);
      const anchors=trail.sourceMap(slides,finales[name].credits,boardLevel,courses[name].entrances,{width,height});
      return active.map(([i,l])=>{
        seq=i;const flat=(items)=>items.flatMap(item=>[item,...flat(item.children||[])]);
        const edges=flat(slides[i-1].shapes).flatMap(item=>["click","hover"].filter(k=>goalLink(item,k)).map(k=>{
          const to=trail.destination(item[k],seq,finales[mode].credits);
          return {id:item.id,k,to,level:boardLevel(to)??courses[mode].entrances.get(to),credits:to===finales[mode].credits};
        }));
        return {board:i,level:l,edges,anchors:(anchors.get(i)||[]).length};
      });
    }
  };`;
runInNewContext(game.slice(start,end)+level+goal+append,ctx);

test('all 105 playable Irbis scenes have an authored route to the next level or end credits',()=>{
  let total=0;
  for(const mode of ['base','lite','hard']){
    const entries=ctx.window.probe.collect(mode), map=new Map(entries.map(x=>[x.board,x]));
    function reaches(board,level,seen=new Set()){
      if(seen.has(board))return false;
      seen.add(board);
      return (map.get(board)?.edges||[]).some(e=>e.credits||e.level>level||reaches(e.to,level,seen));
    }
    assert.equal(entries.length,35,mode);
    total+=entries.length;
    for(const entry of entries){
      assert.ok(reaches(entry.board,entry.level),`${mode} ${entry.level} (scene ${entry.board})`);
      const alternate={base:[63,65],lite:[44,46],hard:[48,50]}[mode].includes(entry.board);
      assert.ok(alternate||entry.anchors>0,`${mode} ${entry.level} has authored start data`);
    }
  }
  assert.equal(total,105);
});

test('level 11 finishes only on its real crystal, with the original next-board destination',()=>{
  for(const [mode,board,goalId,to] of [['base',34,'hoop-exit',37],['lite',24,'2',26],['hard',26,'16',28]]){
    const row=ctx.window.probe.collect(mode).find(x=>x.board===board);
    assert.deepEqual(Array.from(row.edges,x=>[x.id,x.k,x.to]),[[goalId,'click',to]],mode);
  }
  const shortcuts=ctx.window.probe.collect('lite').find(x=>x.board===50);
  assert.deepEqual(Array.from(shortcuts.edges,x=>[x.id,x.k,x.to]),[['61','click',52]]);
});
