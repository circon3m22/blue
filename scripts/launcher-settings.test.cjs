const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {test}=require('node:test');
const {join}=require('node:path');
const s=fs.readFileSync(join(__dirname,'../launcher/index.html'),'utf8');
const readPart=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)+1));
function fixture({asset=true,saved={},reduce=false}={}){
  const switches=['anim','wallpaper','glow','music','snd'].map(k=>({dataset:{k},setAttribute(n,v){this[n]=v}}));
  const controls={},flags={},log=[],timers=new Map();
  let t=0;
  const storage=new Map([['bluelauncher',JSON.stringify(saved)],['game-save','safe'],['blue:aura:v1:ABC','42'],['blue:music-volume','77']]);
  const q=(sel)=>controls[sel]??=(sel==='#p-set'?{querySelectorAll:()=>switches}: {style:{removeProperty(k){log.push(k)}},classList:{remove(k){log.push(k)}}});
  const mv=q('#music-volume');
  Object.assign(mv,{value:'77',defaultValue:'18',listeners:[()=>storage.set('blue:music-volume',mv.value)],
    addEventListener(_key,fn){mv.listeners.push(fn)},dispatchEvent(e){for(const fn of mv.listeners)fn(e)}});
  let imgs=0;const music=[];
  const context=vm.createContext({
    q,root:{classList:{toggle:(k,v)=>flags[k]=v}},G:[{},{},{wallpaper:'BG'}],
    window:{BLUE_LAUNCHER_MUSIC:asset?'assets/library/music.mp3':null,BlueMusic:{setEnabled(v){music.push(v)}}},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},matchMedia:()=>({matches:reduce}),Event,
    setTimeout(fn){timers.set(++t,fn);return t},clearTimeout:(id)=>timers.delete(id),
    Image:class{constructor(){imgs++} async decode(){}},
  });
  vm.runInContext(readPart('const settingsDefaults=','let last,user')+readPart('let wallpaperTimer','function playedMs(')+readPart('/* настройки */','/* управление */')+'apply();',context);
  return {q,flags,storage,timers,settings:()=>JSON.parse(storage.get('bluelauncher')),music, switch:k=>switches.find(b=>b.dataset.k===k),
    schedule:()=>vm.runInContext('scheduleWallpaper(G[i])',context), images:()=>imgs};
}
test('old preferences, wallpaper cancellation, audio and resetting only launcher settings',()=>{
const f=fixture({saved:{anim:false,wallpaper:false,glow:false,snd:true,music:true}});
assert.equal(f.flags.calm,true);
assert.equal(f.flags.noglow,true);
assert.equal(f.switch('snd')['aria-checked'],'true');
f.schedule();
assert.equal(f.timers.size,0);
assert.equal(f.images(),0);
f.switch('wallpaper').onclick();
assert.equal(f.timers.size,1);
f.switch('wallpaper').onclick();
assert.equal(f.timers.size,0);
assert.deepEqual(f.music,[true]);
f.switch('music').onclick();
assert.equal(f.q('#music-volume').disabled,true);
assert.equal(f.q('#music-feedback').hidden,true);
f.q('#settings-reset').onclick();
assert.deepEqual(f.settings(),{anim:true,wallpaper:true,glow:true,snd:true,music:true,rollover:true,transitions:true,hints:true,stats:true,resume:true});
assert.equal(f.storage.get('blue:music-volume'),'18');
assert.equal(f.q('#music-volume-value').textContent,'18%');
assert.equal(f.q('#music-volume').disabled,false);
assert.equal(f.storage.get('game-save'),'safe');
assert.equal(f.storage.get('blue:aura:v1:ABC'),'42');
assert.deepEqual(f.music,[true,false,true]);
const noFile=fixture({asset:false,reduce:true});
assert.equal(noFile.switch('music').disabled,true);
assert.equal(noFile.switch('music')['aria-checked'],'false');
assert.equal(noFile.q('#music-feedback').hidden,false);
noFile.q('#settings-reset').onclick();
assert.equal(noFile.settings().anim,false);
});
