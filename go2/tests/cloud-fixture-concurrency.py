"""Synthetic browser regression for the CAS fixture's concurrent route responses.

Run: timeout 60s python go2/tests/cloud-fixture-concurrency.py
CHROME may select the local Chromium executable. Never uses the production service.
"""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from cloud_fixture import CloudFixture,envelope,session,A,B,HOST
import os,threading,sys

class Home(BaseHTTPRequestHandler):
 def do_GET(self):
  body=b'<html><title>Synthetic CAS fixture</title></html>'
  self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*args):pass

class DropReply:
 def __init__(self,route):self.route=route;self.request=route.request
 def fulfill(self,**kwargs):return self.route.abort('failed')

class LostAckFixture(CloudFixture):
 def __init__(self,*args):super().__init__(*args);self.dropped=False
 def rpc(self,r):
  if r.request.method=='POST' and r.request.url.endswith('/blue_go2_save') and (r.request.post_data_json or {}).get('p_request_id')=='lost-ack' and not self.dropped:
   self.dropped=True;return super().rpc(DropReply(r))
  return super().rpc(r)

def context(browser,uid,base,fixture):
 ctx=browser.new_context()
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 fixture.install(ctx,uid=uid,route_assets=False)
 tab=ctx.new_page();tab.goto(base)
 return ctx,tab

def calls(tab,uid,requests,serial=False):
 return tab.evaluate('''async({base,token,requests,serial})=>{const call=async({action,args})=>{try{const r=await fetch(base+action,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(args)});return {http:r.status,body:await r.json()}}catch(e){return {http:0,body:null}}};if(!serial)return Promise.all(requests.map(call));const out=[];for(const x of requests)out.push(await call(x));return out}''',{'base':HOST+'/rest/v1/rpc/','token':session(uid)['access_token'],'requests':requests,'serial':serial})

def load():return {'action':'blue_go2_load','args':{}}
def save(op,rev,value):return {'action':'blue_go2_save','args':{'p_request_id':op,'p_expected_revision':rev,'p_save':envelope({'fixture_value':value})}}
def body(row):assert row['http']==200,row;return row['body']

def main():
 server=ThreadingHTTPServer(('127.0.0.1',0),Home)
 thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();base=f'http://127.0.0.1:{server.server_port}/'
 fixture=LostAckFixture(envelope());fixture.seed(B,envelope({'fixture_value':'other'}))
 serial='--serial-control' in sys.argv
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--disable-dev-shm-usage'])
   ctx,tab=context(browser,A,base,fixture);other,tab2=context(browser,A,base,fixture);independent,tab3=context(browser,B,base,fixture)
   try:
    assert [body(r)['revision'] for r in calls(tab,A,[load() for _ in range(8)],serial)]==[1]*8
    print('8 loads: exact initial snapshot',flush=True)
    results=[body(r)for r in calls(tab,A,[save('competing-a',1,'a'),save('competing-b',1,'b')],serial)]
    assert sorted(x['status'] for x in results)==['applied','conflict'],results
    assert {x['revision'] for x in results}=={2};winner=next(x for x in results if x['status']=='applied');assert winner['fresh'] is True
    assert fixture.state(A)['save']==winner['save'] and len(fixture.operations)==1
    print('competing saves: one applied, one conflict, revision 2',flush=True)
    duplicate=save('duplicate',2,'same')
    results=[body(r)for r in calls(tab,A,[duplicate,duplicate],serial)]
    assert [x['status'] for x in results]==['applied','applied'] and {x['revision'] for x in results}=={3}
    assert sorted(x['fresh']for x in results)==[False,True] and results[0]['save']==results[1]['save'];assert len(fixture.operations)==2
    misuse=calls(tab,A,[save('duplicate',2,'different')],serial)[0];assert misuse['http']==409 and fixture.state(A)['revision']==3
    print('duplicate receipt exactly once; changed same ID rejected',flush=True)
    lost=save('lost-ack',3,'lost')
    assert calls(tab,A,[lost],serial)[0]['http']==0 and fixture.dropped and fixture.state(A)['revision']==4
    replay=body(calls(tab2,A,[lost],serial)[0]);assert replay['status']=='applied' and not replay['fresh'] and replay['revision']==4 and len(fixture.operations)==3
    stale=body(calls(tab2,A,[save('stale',3,'stale')],serial)[0]);assert stale['status']=='conflict' and stale['revision']==4 and not stale['fresh'];assert stale['save']==fixture.state(A)['save']
    print('lost ACK recover same receipt; second-device stale save conflicts',flush=True)
    assert body(calls(tab3,B,[load()],serial)[0])['revision']==1 and fixture.state(B)['save']['branches']['campaign']=={'fixture_value':'other'}
    assert body(calls(tab2,A,[load()],serial)[0])['save']['branches']['campaign']=={'fixture_value':'lost'}
    fixture.reject=True;offline=calls(tab,A,[load()],serial)[0];assert offline['http']==503;fixture.reject=False
    assert body(calls(tab,A,[load()],serial)[0])['revision']==4 and len(fixture.operations)==3
    print('independent identity/offline/reconnect unchanged',flush=True)
    print('CLOUD FIXTURE CONCURRENCY PASS',flush=True)
   finally:ctx.close();other.close();independent.close();browser.close()
 finally:server.shutdown();server.server_close();thread.join()

if __name__=='__main__':main()
