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
  let imgs=0,cancels=0;const music=[];
  const mq={matches:reduce,change:null,addEventListener(type,listener){assert.equal(type,'change');this.change=listener;}};
  const cap={children:[{getAnimations:()=>[{cancel:()=>cancels++}]}]};
  const context=vm.createContext({
    q,cap,root:{classList:{toggle:(k,v)=>flags[k]=v}},G:[{},{},{wallpaper:'BG'}],
    window:{BLUE_LAUNCHER_MUSIC:asset?'assets/library/music.mp3':null,BlueMusic:{setEnabled(v){music.push(v)}}},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},matchMedia:query=>{assert.equal(query,'(prefers-reduced-motion: reduce)');return mq;},Event,
    setTimeout(fn){timers.set(++t,fn);return t},clearTimeout:(id)=>timers.delete(id),
    Image:class{constructor(){imgs++} async decode(){}},
  });
  vm.runInContext(readPart('const settingsDefaults=','let last,user')+readPart('let wallpaperTimer','function playedMs(')+readPart('/* настройки */','/* управление */')+'apply();',context);
  return {q,flags,storage,timers,settings:()=>JSON.parse(storage.get('bluelauncher')),music, switch:k=>switches.find(b=>b.dataset.k===k),
    schedule:()=>vm.runInContext('scheduleWallpaper(G[i])',context), images:()=>imgs,
    deviceMotion:matches=>{mq.matches=matches;mq.change();}, cancels:()=>cancels};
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
assert.equal(noFile.settings().anim,true);
assert.equal(noFile.flags.calm,true);
});

test('system reduced motion takes precedence without overwriting the launcher preference',()=>{
  const f=fixture({saved:{anim:true},reduce:true});
  assert.equal(f.flags.calm,true);
  assert.equal(f.switch('anim')['aria-checked'],'false');
  assert.equal(f.switch('anim').disabled,true);
  assert.match(f.q('#setting-anim-description').textContent,/настройкой устройства/);
  f.switch('anim').onclick();
  assert.equal(f.settings().anim,true);
  f.deviceMotion(false);
  assert.equal(f.flags.calm,false);
  assert.equal(f.switch('anim')['aria-checked'],'true');
  assert.equal(f.switch('anim').disabled,false);
  const old=f.cancels();
  f.deviceMotion(true);
  assert.equal(f.flags.calm,true);
  assert.equal(f.cancels(),old+1);
  assert.equal(f.settings().anim,true);

  f.deviceMotion(false);
  f.switch('anim').onclick();
  assert.equal(f.settings().anim,false);
  f.deviceMotion(true);
  f.deviceMotion(false);
  assert.equal(f.flags.calm,true);
  assert.equal(f.settings().anim,false);
});

test('launcher CTA states and input borders meet the intended contrast; focused cover stays distinct',()=>{
  const css = fs.readFileSync(join(__dirname,'../launcher/console.css'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  function channel(a) {
    const b=a/255;
    return b<=.04045?b/12.92:((b+.055)/1.055)**2.4;
  }
  function light(rgb){return rgb.map(channel).reduce((s,c,i)=>s+c*[.2126,.7152,.0722][i],0);}
  function rgb(hex){return hex.match(/../g).map(ch=>parseInt(ch,16));}
  function ratio(a,b){const [lo,hi]=[light(a),light(b)].sort((x,y)=>x-y);return (hi+.05)/(lo+.05);}
  function value(selector,property){
    const rules=[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    const declaration=rules.find(([,selectors])=>selectors.trim().split(',').some(key=>key.trim()===selector));
    assert.ok(declaration,'missing rule '+selector);
    for(const entry of declaration[2].split(';')){
      const colon=entry.indexOf(':');
      if(entry.slice(0,colon).trim()===property)return entry.slice(colon+1).trim();
    }
    assert.fail('missing '+property+' for '+selector);
  }
  const white=[255,255,255];
  for(const selector of ['.play','.play.update-game','.play:not(:disabled):hover','.update-game:not([hidden])+.play','.update-game:not([hidden])+.play:not(:disabled):hover']){
    assert.ok(ratio(rgb(value(selector,'color').slice(1)),rgb(value(selector,'background').slice(1)))>=4.5,selector);
  }
  assert.ok(ratio(rgb(value('#welcome-auth input','border-color').slice(1)),rgb('111111'))>=3);
  const [r,g,b,a]=value('.bdg','background').match(/(?:\d+\.?\d*|\.\d+)/g).map(Number);
  assert.ok(ratio(white,[r,g,b].map(c=>c*a+255*(1-a)))>=4.5);
  assert.equal(value('.tile:focus-visible','outline'),'none');
  assert.doesNotMatch(css,/\.tile:focus-visible::after\s*\{|\.tile:focus-visible\s*\{[^}]*box-shadow:/);
  const frame=s.match(/\.tile::before\{[^}]*border:2px solid #([a-f0-9]{6})/i)?.[1];
  assert.ok(frame,'the existing single selection frame');
  assert.equal(value('.tile:focus-visible::before','opacity'),'1');
  const focusColor=rgb(value('.tile:focus-visible::before','border-color').slice(1));
  assert.ok(ratio(focusColor,rgb(frame))>=3);
  assert.ok(ratio(focusColor,rgb('000000'))>=3);
  assert.match(css,/@media \(forced-colors:active\)\s*\{[^}]*\}\s*\.tile:focus-visible::before\s*\{border-color:Highlight\}/);
  assert.match(value('.shelf-action:focus-visible','outline'),/3px solid/);
});

test('closing settings releases backdrop hit testing before the fade finishes',()=>{
  const closed=s.match(/^\.scrim\{([^}]+)\}/m)?.[1];
  const open=s.match(/^\.drawer-open \.scrim\{([^}]+)\}/m)?.[1];
  assert.match(closed,/\bpointer-events:none(?:;|$)/);
  assert.match(open,/\bpointer-events:auto(?:;|$)/);
  assert.match(closed,/\btransition:[^}]*visibility 0s \.4s/);
  assert.match(s,/q\('#scrim'\)\.onclick=closeDrawer/);
});
