#!/usr/bin/env python3
"""Independent offline Chromium QA: feed a real KNOPIK GO static export only synthetic A/B save responses.
Usage: GO_QA_CHROME=/path/to/chromium python tests/browser/cloud-save-switch.py . out
No requests leave the intercepted browser context; no actual accounts, auth or money are involved.
"""
import json,mimetypes,os,re,subprocess,sys
from pathlib import Path
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
game=Path(sys.argv[1]).resolve(); export=Path(sys.argv[2]).resolve()
assert (export/'index.html').is_file(),export
save=json.loads(subprocess.check_output(['node','--disable-warning=ExperimentalWarning','--input-type=module','-e',"import {createDefaultSave} from './app/game-logic.ts'; console.log(JSON.stringify(createDefaultSave()));"],cwd=game,text=True))
ids=re.findall(r'"([0-9a-f-]{36})"',(game/'app/go-access.ts').read_text())
origin='http://127.0.0.1:3281'; prefix='/blue/games/knopik-go/'
def route(r):
 u=urlsplit(r.request.url)
 if u.netloc!='127.0.0.1:3281':return r.abort()
 if not u.path.startswith(prefix):return r.fulfill(status=404,body='not served')
 f=(export/unquote(u.path[len(prefix):])).resolve()
 if f!=export and export not in f.parents:return r.abort()
 if f.is_dir():f=f/'index.html'
 if not f.is_file():return r.fulfill(status=404,body='not found')
 return r.fulfill(status=200,content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream',body=f.read_bytes())
setup=r"""(({A,B,save,test})=>{
const q=window.independentQA={A,B,account:A,phase:'outage',writes:[],resume:null};
const cache=id=>'knopik-go:save:'+id,pending=id=>'knopik-go:save:pending:'+id;
const S=(best,coins)=>({...save,totalTaps:10000,runnerBest:best,walletCoins:coins});
q.rows={[A]:{user_id:A,source_id:null,revision:7,save:S(1000,111)},[B]:{user_id:B,source_id:null,revision:31,save:S(3000,333)}};
const put=(key,o)=>localStorage.setItem(key,JSON.stringify(o));
const get=key=>JSON.parse(localStorage.getItem(key)||'null');
put(cache(A),q.rows[A].save);put(pending(A),{baseRevision:7,savedAt:Date.now(),save:S(1234,222)});
put('knopik-go:offline-account:v1',{userId:A,username:'QA-A',isAdmin:false,difficulty:50,revision:7,verifiedAt:Date.now()});
if(['ack_Bpending','reject_Bpending'].includes(test))put(pending(B),{baseRevision:31,savedAt:Date.now(),save:S(3456,444)});
q.alocal=id=>({cache:get(cache(id))?.walletCoins,pending:get(pending(id))?.save?.walletCoins??null});
q.user=id=>{q.account=id;q.notify('SIGNED_IN',{user:{id}})};
q.online=phase=>{q.phase=phase;dispatchEvent(new Event('online'))};
const hold=()=>new Promise(resolve=>{q.resume=()=>{q.resume=null;resolve()}});const resp=data=>({status:200,data,error:null});
window.BLUE_SUPABASE={auth:{getUser:async()=>resp({user:{id:q.account}}),onAuthStateChange:fn=>{q.notify=fn;return{data:{subscription:{unsubscribe(){}}}}}},
from(table){let arg;const get=async()=>{const id=arg===true?q.account:arg;
if(table==='profiles')return resp({id,username:id===A?'QA-A':'QA-B',is_admin:false});
if(table!=='knopik_go_saves')return resp({difficulty:50});
if(id===A&&q.phase==='outage')return{status:503,error:{message:'unavailable'},data:null};
if(id===A&&q.phase==='wait-read'){const raw=structuredClone(q.rows[id]);q.phase='reading';await hold();return resp(raw)}
return resp(structuredClone(q.rows[id]));};return{select(){return this},eq(k,v){arg=v;return this},single:get,maybeSingle:get};},
rpc:async(name,p)=>{if(name!=='save_knopik_go_progress')throw new Error('Unexpected non-save RPC');
const id=q.account,row=q.rows[id];q.writes.push({owner:id===A?'A':'B',expected:p.expected_revision,coins:p.new_save.walletCoins,best:p.new_save.runnerBest});
if(id===A&&q.phase==='wait-commit'){q.phase='committing';await hold()}
if(id===A&&q.phase==='wait-reject'){q.phase='rejecting';await hold();throw new Error('Rejected old request')}
if(row.revision===p.expected_revision)Object.assign(row,{revision:row.revision+1,source_id:p.save_source_id,save:structuredClone(p.new_save)});
const result=structuredClone(row);if(id===A&&q.phase==='wait-ack'){q.phase='await-ack';await hold()}return resp(result);}
};})"""
cases=sys.argv[3:] or ['ack_Bpending','switch-back','read_switch','ack_switch','ok','equal-new-revision','conflict','aba-delayed-commit','aba-delayed-ack','reject_Bpending']
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('GO_QA_CHROME') or None,args=['--no-sandbox','--disable-dev-shm-usage'])
 for name in cases:
  ctx=b.new_context(viewport={'width':844,'height':390},has_touch=True,service_workers='block');ctx.route('**/*',route)
  ctx.add_init_script('('+setup+')('+json.dumps(dict(A=ids[0],B=ids[-1],save=save,test=name))+')')
  p=ctx.new_page();errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
  try:
   p.goto(origin+prefix,timeout=60000)
   def menu(n):p.wait_for_function('document.querySelector(\'nav[aria-label="Главное меню"]\')?.innerText.replace(/\\s/g,"").includes('+json.dumps(str(n))+')',timeout=20000)
   p.wait_for_function('!!window.independentQA?.notify',timeout=20000);menu(1234)
   def ev(s):return p.evaluate('(()=>{const q=window.independentQA;'+s+'})()')
   def wait(s):p.wait_for_function('(()=>{const q=window.independentQA;return '+s+'})()',timeout=18000)
   conflict=p.get_by_text('Обнаружены разные сохранения')
   if name=='switch-back':
    ev("q.online('wait-read')");wait('!!q.resume');ev('q.user(q.B)');menu(3000)
    ev("q.rows[q.A].revision=9;q.rows[q.A].save.walletCoins=999;q.rows[q.A].save.runnerBest=8765;q.user(q.A)");conflict.wait_for()
    ev('q.resume()');p.wait_for_timeout(1000)
    assert conflict.is_visible() and ev('return q.alocal(q.A).pending')==222 and ev('return q.writes.length')==0,'delayed read mutated newer A visit'
   elif name in ['aba-delayed-commit','aba-delayed-ack']:
    ev("q.online("+json.dumps('wait-commit' if name=='aba-delayed-commit' else 'wait-ack')+")");wait('!!q.resume');ev('q.user(q.B)');menu(3000)
    ev('q.user(q.A)');menu(1234);p.wait_for_timeout(500);assert ev('return q.writes.length')==1
    ev('q.resume()');wait('q.alocal(q.A).pending===null')
    assert ev('return q.rows[q.A].save.walletCoins===222&&q.rows[q.A].revision===8&&q.writes.length===1')
    ev("for(let i=0;i<5;i++)q.online('ok')");p.wait_for_timeout(550);assert ev('return q.writes.length')==1
   elif name in ['ack_Bpending','read_switch','ack_switch','reject_Bpending']:
    two_pending=name in ['ack_Bpending','reject_Bpending']
    ev("q.online("+json.dumps('wait-read' if name=='read_switch' else 'wait-reject' if name=='reject_Bpending' else 'wait-ack')+")");wait('!!q.resume');ev('q.user(q.B)');menu(3456 if two_pending else 3000)
    if two_pending:wait('q.rows[q.B].save.walletCoins===444&&!!q.resume')
    ev('q.resume()');p.wait_for_timeout(3250)
    if two_pending:
     assert ev('return q.rows[q.B].save.walletCoins===444&&q.rows[q.B].save.runnerBest===3456&&q.alocal(q.B).pending===null'),'B did not auto-flush; no online event used'
    else:assert ev('return q.rows[q.B].save.walletCoins===333&&q.alocal(q.B).cache===333')
    ev("q.phase='ok';q.user(q.A)");menu(1234);wait('q.alocal(q.A).pending===null')
    w=ev('return q.writes');assert [x for x in w if x['owner']=='A']==[{'owner':'A','expected':7,'coins':222,'best':1234}]*(2 if name=='reject_Bpending' else 1),w
    assert [x for x in w if x['owner']=='B']==([{'owner':'B','expected':31,'coins':444,'best':3456}] if two_pending else []),w
    if two_pending:
     ev("for(let i=0;i<5;i++)q.online('ok')");p.wait_for_timeout(550);assert ev("return q.writes.filter(w=>w.owner==='B').length")==1
   elif name=='ok':
    ev("q.online('ok')");wait('q.writes.length===1&&q.alocal(q.A).pending===null');ev("for(let i=0;i<5;i++)q.online('ok')");p.wait_for_timeout(550);assert ev('return q.writes.length')==1
   elif name=='equal-new-revision':
    ev("q.rows[q.A].revision=8;q.rows[q.A].save.runnerBest=1234;q.rows[q.A].save.walletCoins=222;q.online('ok')");wait('q.alocal(q.A).pending===null');assert ev('return q.writes.length')==0
   elif name=='conflict':
    ev("q.rows[q.A].revision=9;q.online('ok')");conflict.wait_for();assert ev('return q.alocal(q.A).pending===222&&q.writes.length===0')
   else:raise ValueError(name)
   assert not errors,errors;print(name,'OK',ev('return q.writes'),flush=True)
  except Exception:
   print('FAIL',name,p.locator('body').inner_text()[:1000],ev('return {writes:q.writes,phase:q.phase,a:q.alocal(q.A),b:q.alocal(q.B)}'),errors,flush=True);raise
  finally:ctx.close()
 b.close()
