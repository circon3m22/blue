const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(require.resolve('../games/ottisk/campaign.js'), 'utf8');
const one = require('../launcher/blue-one/achievements.js');

test('Ottisk starts at chapter one once after v2 and keeps future progress and awards', () => {
  const values = new Map([['ottisk-campaign-v2', JSON.stringify({ last:16, completed:[1,2,3] })]]);
  const storage = { getItem:key=>values.get(key), setItem:(key,value)=>values.set(key,value) };
  const boot = () => vm.runInNewContext(source + '\n({campaignProgress,saveChapter})', {
    window:{BLUE_GAME_STORAGE:storage}, document:{documentElement:{toggleAttribute(){}}}
  });
  assert.equal(boot().campaignProgress().unlocked, 0);
  assert.equal(boot().campaignProgress().completed.length, 0);
  boot().saveChapter(1,true);
  assert.equal(boot().campaignProgress().unlocked, 1);
  assert.equal(one.earned('ottisk',storage)[1].earned,true);
  values.delete('ottisk-campaign-v2');
  assert.equal(one.earned('ottisk',storage)[0].earned,true);
});
