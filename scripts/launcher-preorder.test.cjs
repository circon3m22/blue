const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const launcher=path.join(__dirname,'..','launcher');
const html=fs.readFileSync(path.join(launcher,'index.html'),'utf8');
const clip=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const G=vm.runInNewContext(clip('const G=[','const builds=')+'G');
const i=G.findIndex(g=>g.id==='knopik-go2'),game=G[i];

test('GO2 has artwork and preorder metadata but no game link',()=>{
  assert.equal(game.preorder.version,'1.0');
  assert.equal(game.preorder.preload,'30.12.26');
  assert.doesNotMatch(html,/\/go2\/|games\/knopik-go2\//);
  for(const name of [game.art,game.wallpaper]){
    const bytes=fs.readFileSync(path.join(launcher,'assets','library',name));
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
  }
});

test('GO2 orders are reversible, profile-specific and cannot launch or install',async()=>{
  const data=new Map(),play={};
  const ctx=vm.createContext({G,i,play,authReady:true,user:{id:'a'},q:()=>({}),
    builds:{[game.id]:{}},refreshLibrary(){},
    localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}});
  vm.runInContext(clip('function preorderKey(', "addEventListener('storage'")+
    clip('async function launch(', "q('#back').onclick="),ctx);
  play.onclick();
  assert.equal(ctx.hasPreorder(game),true);
  ctx.user={id:'b'};
  assert.equal(ctx.hasPreorder(game),false);
  ctx.user={id:'a'};
  play.onclick();
  assert.equal(data.size,0);
  for(const action of ['install','play','update'])await ctx.launch(game.id,action);
});
