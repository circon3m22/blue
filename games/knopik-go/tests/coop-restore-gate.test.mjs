import test from 'node:test';
import assert from 'node:assert/strict';
import {HostRestoreGate,readRestoreMark} from '../app/coop-restore-gate.ts';
const nonce='a1234567-0123-4123-8123-0123456789ab',peer='b1234567-0123-4123-8123-0123456789ab';
const ack=(patch={})=>({v:7,type:'restore-ack',round:2,seed:123,nonce,clientId:peer,seq:10,...patch});
test('restore ACK must confirm one actually emitted authoritative snapshot; no stale/future/other client',()=>{
 const g=new HostRestoreGate(2,123,nonce);
 assert.deepEqual(g.mark(),{nonce,seed:123,phase:'waiting'});
 assert.equal(g.accept(ack(),peer),false);
 g.sent(10);g.sent(12);
 for(const wrong of [{seq:9},{seq:11},{seq:13},{seq:-1},{seq:10.1},{seq:'10'},{round:1},{round:3},{seed:124},{nonce:'wrong'},{type:'state'},{clientId:nonce}]){
  assert.equal(g.accept(ack(wrong),peer),false,JSON.stringify(wrong));
 }
 assert.equal(g.accept(ack(),nonce),false);assert.equal(g.accept(ack(),peer),true);
 assert.equal(g.mark().phase,'ready');assert.equal(g.accept(ack(),peer),false);
});
test('restore acknowledgment history remains bounded and old/out of order packets cannot unlock a later gate',()=>{
 const g=new HostRestoreGate(2,123,nonce);
 for(let i=1;i<=600;i++)g.sent(i);
 assert.equal(g.accept(ack({seq:1}),peer),false);
 assert.equal(g.accept(ack({seq:344}),peer),false);
 assert.equal(g.accept(ack({seq:601}),peer),false);
 assert.equal(g.accept(ack({seq:600,round:1}),peer),false);
 assert.equal(g.accept(ack({seq:599}),peer),true);
});
test('old guest/no ACK waits bounded connected time, not disconnected wall time, explicit retry never releases',()=>{
 const g=new HostRestoreGate(2,123,nonce);
 let t=0;assert.equal(g.tick(t,true),false);
 for(let i=0;i<19;i++){t+=500;assert.equal(g.tick(t,true),false);}
 assert.equal(g.tick(t+90000,false),false);t+=90000;assert.equal(g.tick(t,true),false);
 t+=500;assert.equal(g.tick(t,true),true);
 assert.equal(g.acknowledged,false);g.retry();assert.equal(g.tick(t+100,true),false);assert.equal(g.acknowledged,false);
});
test('optional marker is strict and version-independent old clients can ignore it',()=>{
 assert.deepEqual(readRestoreMark({nonce,seed:123,phase:'ready'},123),{nonce,seed:123,phase:'ready'});
 for(const value of [null,{}, {nonce:'bad',seed:123,phase:'waiting'},{nonce,seed:124,phase:'waiting'},{nonce,seed:123,phase:'bogus'}])assert.equal(readRestoreMark(value,123),null);
});
import {GuestRestoreGate} from '../app/coop-restore-gate.ts';
test('guest recovery survives several interrupted host incarnations and rejects their delayed markers',()=>{
 const g=new GuestRestoreGate(),first={nonce,seed:123,phase:'waiting'},second={nonce:peer,seed:123,phase:'waiting'};
 assert.equal(g.missing(first,false),false,'fresh authoritative packets prevent stale missing notification');
 assert.equal(g.missing(first,true),true);assert.equal(g.accept(null),'reject');
 assert.equal(g.accept(first),'waiting');assert.equal(g.pending,nonce);
 assert.equal(g.accept(second),'waiting','new host may replace interrupted recovery on a higher valid state seq');
 assert.equal(g.pending,peer);assert.equal(g.accept({...first,phase:'ready'}),'reject');
 assert.equal(g.missing(first,true),false);
 assert.equal(g.accept({...second,phase:'ready'}),'ready');assert.equal(g.pending,null);
 assert.equal(g.accept(second),'reject','late waiting packet cannot undo ready');
 assert.equal(g.missing(second,true),false);
 assert.equal(g.accept({...second,phase:'ready'}),'ready','repeated ready state stays compatible');
 assert.equal(g.accept(null),'normal','old normal host packets accepted outside a pending recovery');
});
