import assert from 'node:assert/strict';
import test from 'node:test';
import {canAccessKnopikGo,isKnopikGoLogin} from '../app/go-access.ts';

test('only verified player identities may load GO, including restored sessions',()=>{
  assert.equal(canAccessKnopikGo('14b063d8-1790-451b-a354-1f7dcaa41f13'),true);
  assert.equal(canAccessKnopikGo('f53a06e6-f782-4969-935a-124a0ea9abe5'),true);
  assert.equal(canAccessKnopikGo('bf214a80-2673-440b-9dfe-bd14c93f9ca0'),true);
  assert.equal(canAccessKnopikGo('fe41c821-bc46-4e4c-a495-4bb16d3498fb'),true);
  for(const id of ['Proclicker','fe41c821-bc46-4e4c-a495-4bb16d3498fc','8af40a74-bd79-4638-801e-5e6420702099','another-admin','Foma','foma','',null,undefined]) assert.equal(canAccessKnopikGo(id),false);
});

test('login accepts verified players, rejects Proha and other logins',()=>{
  for(const login of ['Foma','foma',' FOMA ','Proclick',' PROCLICK ','Gazan',' GAZAN ','Proclicker',' PROCLICKER ']) assert.equal(isKnopikGoLogin(login),true);
  for(const login of ['Proha','proha','Проха','Foma2','Proclickerr','Proclick3r','foma@knopik.local','']) assert.equal(isKnopikGoLogin(login),false);
});
