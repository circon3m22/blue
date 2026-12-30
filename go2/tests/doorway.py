"""Held-input tests. Stage only the approach to each door on a completed test save;
let normal requestAnimationFrame, character physics, collision and camera do the crossing.
No warps or calls to tick during a measured crossing."""
from math import cos,sin,hypot
def check_walks(page,mobile,game=None):
    # Pointer/keyboard belong to the outer browser; JS and HUD live in the game frame.
    game=game or page
    cdp=page.context.new_cdp_session(page) if mobile else None
    # The full mission route finishes at the castle gate on the actual island.
    # Walk back to the unlocked water intake and enter via the game's action,
    # instead of teleporting to an interior as our first room.
    assert game.evaluate("qa.keep.roomId==='out'")
    if mobile:
        x,y=game.evaluate("()=>{const r=southPad.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}")
        for kind,px,py in [('touchStart',x,y),('touchMove',x-24,y-24)]:
            cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'id':1,'x':px,'y':py}]})
    else:
        page.keyboard.down('a');page.keyboard.down('w')
    try:
        game.wait_for_function("!keepAct.hidden && keepAct.textContent==='Спуститься в канализацию'",timeout=14000)
    finally:
        if mobile:cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        else:page.keyboard.up('a');page.keyboard.up('w')
    if mobile:game.locator('#keepAct').tap()
    else:page.keyboard.press('e')
    game.wait_for_function("qa.keep.roomId==='b8' && !document.body.classList.contains('landing')")
    samples=[]
    for src,dst in [('b8','b9'),('b9','b5'),('b5','b9'),('c3','c2'),('l8','l9'),('g3','g2'),('r8','r9')]:
        dx,dz,turn=game.evaluate("""([src,dst])=>{const k=qa.keep;k.enter(src,null);const d=k.doors.find(d=>d.to===dst);return [d.dx,d.dz,qa.w.turn]}""",[src,dst])
        # Native view right=(cos(turn),sin(turn)); forward is orthogonal.
        vx,vz=dx*cos(turn)+dz*sin(turn),-dx*sin(turn)+dz*cos(turn)
        if not mobile:
            ix,iz=max(((ix,iz) for ix in [-1,0,1] for iz in [-1,0,1] if ix or iz),key=lambda d:(d[0]*vx+d[1]*vz)/hypot(*d))
            vx,vz=ix/hypot(ix,iz),iz/hypot(ix,iz)
        ux,uz=cos(turn)*vx-sin(turn)*vz,sin(turn)*vx+cos(turn)*vz
        game.evaluate("""([dst,ux,uz])=>{const k=qa.keep,p=qa.C.p,a=k.origin,d=k.doors.find(x=>x.to===dst);p.set(a.x+d.x+d.dx*.68-ux*2.35,a.y,a.z+d.z+d.dz*.68-uz*2.35);k.collide(p);qa.w.reset(p);window.samples=[];
          const pull=()=>{if(!window.collecting)return;const camera=qa.w.camera.position;window.samples.push([k.roomId,p.x,p.z,camera.x,camera.z,Number(k.frozen),Number(document.getElementById('keepShade')?getComputedStyle(document.getElementById('keepShade')).opacity:0)]);requestAnimationFrame(pull)};
          window.collecting=true;requestAnimationFrame(pull)}""",[dst,ux,uz])
        if mobile:
            x,y=game.evaluate("()=>{const r=southPad.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}")
            for kind,px,py in [('touchStart',x,y),('touchMove',x+vx*34,y+vz*34)]:
                cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'id':1,'x':px,'y':py}]})
        else:
            keys=([('a' if ix<0 else 'd')] if ix else [])+([('w' if iz<0 else 's')] if iz else [])
            for key in keys:page.keyboard.down(key)
        try:
            game.wait_for_function("(dst)=>window.samples.filter(s=>s[0]===dst).length>=7",arg=dst,timeout=14000)
        except Exception as e:
            print("failed doorway",src,dst,game.evaluate("()=>[qa.keep.roomId,qa.C.p.toArray(),window.samples.slice(-5),document.body.className,document.querySelector('#citadel header').innerText]"),flush=True)
            raise e
        finally:
            if mobile:cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
            else:
                for key in keys:page.keyboard.up(key)
        data=game.evaluate("()=>{window.collecting=false;return window.samples}")
        at=next(i for i,row in enumerate(data) if row[0]==dst)
        assert at>0 and all(row[0]==src for row in data[:at]),(src,dst,'unexpected room')
        before,after=data[at-1],data[at]
        step=hypot(after[1]-before[1],after[2]-before[2])
        cam=hypot(after[3]-before[3],after[4]-before[4])
        advance=(data[-1][1]-after[1])*dx+(data[-1][2]-after[2])*dz
        assert step<.7 and cam<1 and advance>.14 and not any(row[-2] or row[-1] for row in data),(src,dst,step,cam,advance)
        siblings=game.evaluate("""()=>{const q=qa.keep,id=q.roomId;let rooms=[];q.stage.traverse(m=>{if(m.name.startsWith('CastleRoom:'))rooms.push([m.name.slice(11),m.material.color.r,m.geometry.getAttribute('position').count])});return rooms}""")
        active=next(v[1] for v in siblings if v[0]==dst)
        assert len(siblings)>1 and any(0<val<active and vertices>100 for room,val,vertices in siblings if room!=dst),(dst,siblings)
        samples.append([src,dst,round(step,3),round(cam,3),round(advance,3),len(siblings)])
    print(('touch' if mobile else 'keyboard')+' held crossings [from,to,actor step,camera step,advance,drawn rooms]',samples,flush=True)
