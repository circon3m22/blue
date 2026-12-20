import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const game=new URL('../games/irbis-game/',import.meta.url);
test('BASE 11 entrance art and contact share a safe landing inside the maze border',async()=>{
  const [css,slides,board]=await Promise.all(['game.css','slides.js','level-11.js'].map(x=>readFile(new URL(x,game),'utf8')));
  const context={window:{}};
  runInNewContext(slides,context);
  runInNewContext(board,context);
  const target=context.window.IRBIS_DATA.slides[32].shapes;
  function geometry(id){
    const select='\\.scene\\[data-screen="33"\\] \\.shape\\[data-shape="'+id+'"\\]';
    const match=css.match(new RegExp('#game\\[data-mode="base"\\] '+select+'\\s*\\{\\s*transform: translate\\(([-.0-9]+)px, ([-.0-9]+)px\\);'));
    assert.ok(match,'a BASE-only landing adjustment exists for '+id);
    const original=target.find(x=>x.id===id).geom;
    const dx=Number(match[1]),dy=Number(match[2]);
    return {...original,x:original.x+dx,y:original.y+dy,cx:original.cx+dx,cy:original.cy+dy};
  }
  const art=geometry('13'),hit=geometry('62');
  assert.ok(Math.hypot(art.cx-hit.cx,art.cy-hit.cy)<.2,'the contact is centered on the drawn entrance');
  const inside=area=>area.x>16&&area.y>16&&area.x+area.w<1264&&area.y+area.h<704;
  assert.ok(inside(art)&&inside(hit),'the whole entrance lies inside, not on the lethal frame');
  assert.equal(target.find(x=>x.id==='62').click.dest,'next');
  const shapes=context.window.IRBIS_DATA.slides[33].shapes;
  assert.equal(shapes.find(x=>x.id==='hoop-exit').click.dest,37);
  assert.ok(shapes.find(x=>x.id==='hoop-walls').hover,'the wall still collides');
});
