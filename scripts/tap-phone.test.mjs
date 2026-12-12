import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {shouldFrameTap,tapDesktopEntry,tapPhonePage} from './tap-phone.mjs';

const pc={userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'};
function entry({device=pc,fine=true,top=true,coarse=false}={}){
  const window={matchMedia:query=>({matches:query.includes('coarse')?coarse:fine})};
  window.top=top?window:{};
  const moved=[],html={style:{}};
  vm.runInNewContext(tapDesktopEntry.slice(8,-9),{
    window,document:{documentElement:html},navigator:device,
    location:{href:'https://example.test/blue/games/knopik-tap/',replace:url=>moved.push(url)},URL
  });
  return {moved,html,window};
}

test('the desktop entry moves only the outer Windows or Mac-style window',()=>{
  const shell=entry();
  assert.deepEqual(shell.moved,['https://example.test/blue/games/knopik-tap/phone.html']);
  assert.equal(shell.window.BLUE_TAP_LEAVING,true);
  assert.equal(shell.html.style.visibility,'hidden');
  assert.deepEqual(entry({top:false}).moved,[]);
  assert.deepEqual(entry({fine:false,coarse:true}).moved,[]);
  assert.deepEqual(entry({fine:false}).moved,shell.moved);
  assert.equal(shouldFrameTap(true,true,{userAgent:'iPhone Safari'}),false);
  assert.equal(shouldFrameTap(true,true,{platform:'MacIntel',maxTouchPoints:5}),false);
  assert.equal(shouldFrameTap(true,true,{userAgentData:{mobile:true}}),false);
});
test('phone shell does not boot a game or load the SDK itself',()=>{
  const page=tapPhonePage({launcher:'../../',authStorageKey:'fixture'});
  assert.match(page,/\.phone-glass\{width:390px;height:844px/);
  assert.match(page,/screen\.src = '\.\/';/);
  assert.doesNotMatch(page,/supabase\.js|Dynamic Island|\bnotch\b/);
  const script=page.match(/<script>([\s\S]+)<\/script>/)[1];
  const window={matchMedia:()=>({matches:true})};window.top=window;
  const moved=[];
  vm.runInNewContext(script,{window,URL,
    navigator:pc,localStorage:{getItem:()=>null},
    location:{href:'https://example.test/blue/games/knopik-tap/phone.html',replace:url=>moved.push(url)},
  });
  assert.deepEqual(moved,['https://example.test/blue/?game=knopik-tap']);
});
