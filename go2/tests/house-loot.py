"""Native island house coverage and pickup regression.
CHROME=/path/to/chromium python go2/tests/house-loot.py

Uses a fresh synthetic browser profile. Test-only hooks expose existing door
collision and the real inventory update; nothing is injected into production.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import os,json
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[2]
source=(root/'go2/index.html').read_text()
hook='F().prepare();keep.prepare();cedar.prepare();'
assert source.count(hook)==1
source=source.replace('cottages(){return y?.homes.houses??[]},',
 '''qaHouseWalk(dt,dx,dz,time){it(dt,time,0,dx,dz,false,false)},
      cottages(){return y?.homes.houses??[]},''',1)
source=source.replace(hook,hook+'''
  window.houseQA=(()=>{
    const {abs,hypot}=Math
    function walk(p,t,hit,floor){
      for(let n=0;n<250;n++){
        const dx=t[0]-p.x,dz=t[1]-p.z,d=hypot(dx,dz)
        if(d<.13)return true
        const s=Math.min(.09,d)/d
        p.x+=dx*s;p.z+=dz*s;hit(p);p.y=floor(p.x,p.z)
      }
      return hypot(t[0]-p.x,t[1]-p.z)<.22
    }
    const checks=[],fail=(s,p)=>{throw Error(s+' '+JSON.stringify(p?.toArray?.()||p))}
    const coin=()=>JSON.parse(localStorage.getItem('go2.journal.1')||'{}').loot?.['Дублон']||0
    const opened=()=>Object.keys(Arsenal.state.opened).filter(k=>k.startsWith('house-loot-v1:')).sort()
    function verify(p,id,outer,approach){
      const spot=houseLoot(p)
      if(!spot||spot.id!==id)fail('Room not recognised '+id,p)
      const reward=HouseLoot.reward(...id.split(':').slice(1).map((v,i)=>i?Number(v):v))
      const q=spot
      if(!approach([q.x,q.z]))fail('Loot path blocked '+id,p)
      if(hypot(p.x-q.x,p.z-q.z)>.22||abs(p.y-q.y)>.9)fail('Loot on wrong floor '+id,p)
      const before={...Arsenal.state.bag},coins=coin()
      supplies(p,true,false,.016,spot)
      if(spot.type==='chest'){
        const button=document.getElementById('supply')
        if(button.hidden||!button.textContent.includes('сундук'))fail('Chest cannot open '+id,p)
        button.click()
      }
      if(Arsenal.state.opened[id]!==true)fail('Not collected '+id,p)
      for(const [k,n] of Object.entries(reward.items))if(Arsenal.qty(k)!==(before[k]||0)+n)fail('Wrong count '+id+':'+k)
      if(coin()!==coins+(reward.prize?1:0))fail('Wrong coin '+id)
      const snap=JSON.stringify(Arsenal.state.bag),money=coin()
      // Same floor, leave, re-enter and persistent state all forbid farming.
      supplies(p,true,false,.016,spot)
      supplies(outer,false,false,.016,null)
      supplies(p,true,false,.016,spot)
      if(JSON.stringify(Arsenal.state.bag)!==snap||coin()!==money)fail('Repeat loot '+id)
      if(supplies.qaEntries().some(e=>e.id===id))fail('Respawned mesh '+id)
      checks.push({id,type:spot.type,items:spot.items,coin:!!spot.prize,p:[q.x,q.y,q.z]})
    }
    function port(h){
      Harbour.clear()
      const xy=(u,z)=>Fl(...Harbour.town(h,u,z))
      const start=xy(h.door,h.l+1.4),p=new Z(start[0],h.base+.115,start[1]),out=p.clone()
      const floor=(x,z)=>Harbour.floor(x,z)??Ge(x,z)
      const collide=pt=>v.portContact(pt)
      const inner=xy(h.door,h.l-.83)
      if(!walk(p,inner,collide,floor)||Harbour.room!==h)fail('Port door '+h.i,p)
      Harbour.draw(p)
      const key=HouseLoot.key('port',h.i)
      verify(p,key,out,t=>walk(p,t,collide,floor))
      Harbour.clear();Harbour.draw(p)
    }
    function cove(h){
      const floor=(x,z)=>Cove.walk(x,z)??Ge(x,z)
      const p=new Z(h.x,Cove.deck,h.z+h.dir*4.4),out=p.clone()
      const near=[h.x,h.z+h.dir*.72]
      if(!walk(p,near,Cove.contact,floor))fail('Cove door '+h.id,p)
      verify(p,HouseLoot.key('cove',h.id),out,t=>walk(p,t,Cove.contact,floor))
    }
    function mountain(h){
      const start=[Cedar.X+h.door[0]+h.s*1.35,Cedar.Z+h.door[1]+h.c*1.35]
      const floor=(x,z)=>(cedar.room(x,z)?.y+.105)||Ge(x,z)
      const p=new Z(start[0],floor(...start),start[1]),out=p.clone()
      const near=[Cedar.X+h.x+h.s*(h.l-.78),Cedar.Z+h.z+h.c*(h.l-.78)]
      if(!walk(p,near,cedar.contact,floor))fail('Cedar door '+h.i,p)
      verify(p,HouseLoot.key('cedar',h.i),out,t=>walk(p,t,cedar.contact,floor))
    }
    function forest(h){
      const p=new Z(h.x,h.y,h.z+h.d/2+1.35),out=p.clone()
      const floor=(x,z)=>Ge(x,z)
      if(!walk(p,[h.x,h.z+h.d/2-.83],Wilds.contact,floor))fail('Forest door '+h.id,p)
      verify(p,HouseLoot.key('forest',h.id),out,t=>walk(p,t,Wilds.contact,floor))
    }
    function cottages(){
      // Use the original separate beach walker and its real motion,
      // collision, rotated floors and entrance obstacles.
      if(W)Yt(false);Yt(true,false,null);v.distant(()=>{})
      for(const [i,h] of v.cottages().entries()){
        v.start(0,14.5,false,false)
        const start=h.point(0,2.48);v.p.set(start[0],v.foot(...start),start[1])
        const p=v.p,out=p.clone()
        const slide=t=>{
          for(let n=0;n<350;n++){
            const dx=t[0]-p.x,dz=t[1]-p.z,d=hypot(dx,dz)
            if(d<.16){v.cancelMove();return true}
            v.qaHouseWalk(.02,dx/d*.76,dz/d*.76,20+n*.02)
          }
          return hypot(t[0]-p.x,t[1]-p.z)<.22
        }
        if(!slide(h.point(0,.82)))fail('Beach door '+i,p)
        verify(p,HouseLoot.key('beach',i),out,slide)
      }
    }
    return {
      run(){
        const total=Harbour.openHomes.length+Cove.houses.length+Cedar.houses.length+Wilds.rooms.length+7
        if(Arsenal.state.opened&&opened().length)throw Error('Fresh fixture required')
        Harbour.openHomes.forEach(port)
        Cove.houses.forEach(cove)
        Cedar.houses.forEach(mountain)
        Wilds.rooms.forEach(forest)
        cottages()
        if(checks.length!==total||opened().length!==total||total!==73)throw Error('House count changed')
        return {checks,opened:opened(),bag:{...Arsenal.state.bag},coins:coin(),ruins:Harbour.homes.filter(h=>h.ruin).map(h=>h.i)}
      },
      verifySaved(){return {opened:opened(),bag:{...Arsenal.state.bag},coins:coin()}}
    }
  })();
''')
locker=(root/'go2/locker.js').read_text().replace('update.group=group',
'''update.qaEntries=()=>entries.map(e=>({id:e.id,type:e.type,p:e.mesh.position.toArray()}));update.group=group''')
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def copyfile(self,source,outputfile):
        try:super().copyfile(source,outputfile)
        except (BrokenPipeError,ConnectionResetError):pass

if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            def launch():
                return pw.chromium.launch(executable_path=os.getenv('CHROME') or None,args=['--no-sandbox','--enable-unsafe-swiftshader',
                   '--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio'])
            errors=[]
            url=f'http://127.0.0.1:{server.server_port}/go2/#shells'
            def game(browser,state=None):
                page=browser.new_page(viewport={'width':720,'height':405},storage_state=state)
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.route('**/go2/',lambda r:r.fulfill(content_type='text/html',body=source))
                page.route('**/locker.js*',lambda r:r.fulfill(content_type='application/javascript',body=locker))
                page.set_default_timeout(120000)
                page.goto(url,wait_until='domcontentloaded')
                page.wait_for_function("document.querySelector('#goatBoot')?.dataset.state==='ready'&&window.houseQA")
                return page
            b=launch();page=game(b)
            result=page.evaluate('houseQA.run()')
            print('73 HOUSE PATHS + PICKUPS',json.dumps(result,ensure_ascii=False),flush=True)
            assert result['ruins']==[22,23,24]
            # The stress run visits and furnishes all 46 port homes at once.
            # Close its old GPU world before starting a genuinely cold process,
            # preserving only this synthetic profile's actual browser storage.
            state=page.context.storage_state();b.close()
            b=launch();page=game(b,state)
            saved=page.evaluate('houseQA.verifySaved()')
            assert saved['opened']==result['opened'] and saved['coins']==result['coins'] and saved['bag']==result['bag'],saved
            assert not errors,errors
            print('COLD RELOAD',len(saved['opened']),'unique opened IDs',saved['coins'],'coins',saved['bag'],flush=True)
            b.close()
    finally:server.shutdown()
