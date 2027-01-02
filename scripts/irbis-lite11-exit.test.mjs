import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const path=new URL('../games/irbis-game/',import.meta.url);
const source=readFileSync(new URL('game.js',path),'utf8');
const liteText=readFileSync(new URL('lite.js',path),'utf8');
const data=JSON.parse(liteText.slice(liteText.indexOf('{'),liteText.lastIndexOf('}')+1));
const body=source.match(/    if\(mode==="lite" && next===entries\.lite\.get\(11\)\+1\)\{[\s\S]*?\n    \}/)?.[0];
assert.ok(body);
const reorder=new Function('mode','next','entries','current',body);
const fixture=()=>{const parent={},order=[],node=id=>({id,parentNode:parent,before(other){const at=order.indexOf(other);if(at>=0)order.splice(at,1);order.splice(order.indexOf(this),0,other);}});
 const exit=node('2'),trap=node('33'),other=node('hazard');order.push(other,exit,trap);
 return {order,exit,trap,parent,entries:{lite:new Map([[11,23]])},current:{items:new Map([['2',{root:exit}],['33',{root:trap}]])}};};
test('LITE11 original exit is an authored moving model; top trap is a distinct transparent forward rectangle',()=>{
 const board=data.slides[23];const exit=board.shapes.find(x=>x.id==='2'),trap=board.shapes.find(x=>x.id==='33');
 assert.ok(exit.model);assert.equal(exit.click.dest,26);assert.equal(trap.click.dest,'next');assert.ok(!trap.model&&!trap.routeCrystal&&!trap.hover&&!trap.trigger);assert.match(data.graphics[trap.art].svg,/fill-opacity="0"/);
 assert.ok(board.shapes.indexOf(exit)<board.shapes.indexOf(trap));assert.ok(board.effects.some(e=>e.id==='2'&&e.type==='animMotion'&&e.start===27000&&e.duration===2000));
});
test('only actual LITE11 moves existing trap below existing visible exit without removing or changing either',()=>{
 const f=fixture();reorder('lite',24,f.entries,f.current);assert.deepEqual(f.order.map(x=>x.id),['hazard','33','2']);assert.equal(f.current.items.get('33').root,f.trap);assert.equal(f.trap.parentNode,f.parent);assert.equal(f.exit.parentNode,f.parent);
});
test('BASE/HARD and all other LITE stages leave order unchanged; missing or different-parent trap safe',()=>{
 for(const [mode,screen] of [['base',34],['hard',26],['lite',23],['lite',26],['base',24],['hard',24],['lite',58]]){const f=fixture();reorder(mode,screen,f.entries,f.current);assert.deepEqual(f.order.map(x=>x.id),['hazard','2','33']);}
 const f=fixture();f.trap.parentNode={};reorder('lite',24,f.entries,f.current);assert.deepEqual(f.order.map(x=>x.id),['hazard','2','33']);f.current.items.delete('33');assert.doesNotThrow(()=>reorder('lite',24,f.entries,f.current));
});
