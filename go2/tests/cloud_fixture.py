"""Synthetic BLUE identity + CAS server for local browser regression tests.
Never points at production, sends no real emails/credentials and uses no real account.
"""
import base64,json,threading,copy
from pathlib import Path
from urllib.parse import urlparse
A='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';B='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';KEY='blue-fixture-auth'
HOST='https://blue-fixture.example'
def b64(v):return base64.urlsafe_b64encode(json.dumps(v).encode()).decode().rstrip('=')
def session(uid=A):return {'user':{'id':uid,'email':'gazan@knopik.local'},'access_token':b64({'alg':'none'})+'.'+b64({'sub':uid})+'.fixture','refresh_token':'fixture-only'}
def envelope(values=None):return {'format':'KNOPIK-GO2-SAVE','version':2,'revision':0,'mode':'campaign','branches':{'campaign':values or {}},'savedAt':0,'writer':''}
class CloudFixture:
 def __init__(self,initial=None):
  self.lock=threading.Lock();self.rows={};self.operations={};self.requests=[];self.reject=False
  if initial is not None:self.seed(A,initial)
 def seed(self,uid,save):self.rows[uid]={'revision':1,'save':copy.deepcopy(save),'updated_at':'2026-01-01T00:00:00Z'}
 def state(self,uid=A):return copy.deepcopy(self.rows.get(uid,{'revision':0,'save':None,'updated_at':None}))
 @staticmethod
 def scripts(verified_email="gazan@knopik.local"):
  config=f'window.BLUE_AUTH={{url:{json.dumps(HOST)},key:"sb_publishable_fake",storageKey:{json.dumps(KEY)}}};'
  supa=f'''window.supabase={{createClient:()=>{{const read=()=>{{try{{return JSON.parse(localStorage.getItem({json.dumps(KEY)}))||null}}catch{{return null}}}};return {{auth:{{getSession:async()=>({{data:{{session:read()}}}}),getUser:async()=>({{data:{{user:read()?.user?{{id:read().user.id,email:{json.dumps(verified_email)}}}:null}}}}),onAuthStateChange:()=>({{data:{{subscription:{{unsubscribe(){{}}}}}}}})}},rpc:async()=>({{data:0,error:null}})}}}}}};'''
  return config,supa
 def install(self,ctx,uid=A,auth=True,route_assets=True,verified_email="gazan@knopik.local"):
  config,supa=self.scripts(verified_email)
  if auth:ctx.add_init_script(f"if(location.protocol==='http:'&&localStorage.getItem({json.dumps(KEY)})===null)localStorage.setItem({json.dumps(KEY)},{json.dumps(json.dumps(session(uid)))})")
  if route_assets:
   ctx.route('**/auth-config.js*',lambda r:r.fulfill(status=200,content_type='application/javascript',body=config))
   ctx.route('**/supabase.js*',lambda r:r.fulfill(status=200,content_type='application/javascript',body=supa))
   access=Path(__file__).resolve().parents[2]/'launcher/go2-access.js'
   ctx.route('**/go2-access.js*',lambda r:r.fulfill(status=200,content_type='application/javascript',body=access.read_text(encoding='utf-8')))
  ctx.route(HOST+'/rest/v1/rpc/**',self.rpc)
 def rpc(self,r):
  req=r.request;headers={'access-control-allow-origin':'*','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'apikey, authorization, content-type, accept','access-control-max-age':'120'}
  def response(status,row):r.fulfill(status=status,headers=headers,content_type='application/json',body=json.dumps(row))
  if req.method=='OPTIONS':return response(200,{})
  if self.reject:return response(503,{'error':'fixture offline'})
  token=req.headers.get('authorization','').replace('Bearer ','').split('.')
  try:uid=json.loads(base64.urlsafe_b64decode(token[1]+'='*(-len(token[1])%4)))['sub'];assert uid in [A,B]
  except Exception:return response(401,{})
  action=urlparse(req.url).path.split('/')[-1];args=req.post_data_json or {}
  status,body=self._rpc_result(uid,action,args)
  return r.fulfill(status=status,headers=headers,content_type='application/json',body=body)
 def _rpc_result(self,uid,action,args):
  # The sync Playwright fulfill can dispatch another route handler on the
  # same Python thread. Never await browser I/O while holding this lock.
  def response(status,row):return status,json.dumps(row)
  with self.lock:
   self.requests.append((uid,action))
   row=self.state(uid)
   if action=='blue_go2_load':return response(200,row)
   if action=='blue_go2_save':
    op=(uid,args['p_request_id']);prior=self.operations.get(op)
    if prior:
     if prior['args']!=args:return response(409,{'error':'operation reused differently'})
     return response(200,{**prior['row'],'fresh':False})
    if args['p_expected_revision']!=row['revision']:return response(200,{**row,'status':'conflict','fresh':False})
    row={'revision':row['revision']+1,'save':copy.deepcopy(args['p_save']),'updated_at':'2026-01-01T00:00:01Z'}
    self.rows[uid]=row;result={**row,'status':'applied','fresh':True};self.operations[op]={'args':copy.deepcopy(args),'row':result}
    return response(200,result)
   return response(404,{'error':'unknown fixture RPC'})
