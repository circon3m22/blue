// Simulation coordinates are in snow-field units, camera offsets in metres.
const Downhill=(()=>{
  const ease=(a,b,t)=>{
    const u=Math.max(0,Math.min(1,(t-a)/(b-a)))
    return u*u*(3-2*u)
  }
  function direct(game,ski,dt,shore){
    if(game.chapter!=='descent'||!ski.onSkis||ski.finished)return false
    const p=game.player,left=shore(p.x)-p.y
    if(!ski.crest){
      ski.crest=true
      game.shot={at:game.time,angle:p.angle}
    }
    if(!game.shot&&left<190&&!ski.lift){
      game.shot={stop:true,at:game.time,angle:p.angle,x:p.x,y:p.y,
        run:Math.max(0,Math.min(left-64,35+ski.speed*.23)),speed:ski.speed,side:ski.vx<0?-1:1}
    }
    const cut=game.shot
    if(!cut)return false
    const t=game.time-cut.at
    ski.seconds+=dt
    game.clearInput()
    if(!cut.stop){
      const crouch=ease(.45,1.42,t)*(1-ease(2,2.7,t))
      p.angle=cut.angle+(Math.PI/2-cut.angle)*ease(0,1.6,t)
      ski.vx=ski.vy=ski.speed=0
      ski.tuck=crouch;ski.edge=.22*Math.sin(5*t)*crouch
      if(t>=2.7){ski.speed=ski.vy=76;ski.edge=0;game.shot=null}
    }else{
      const sweep=ease(.06,.89,t),load=ease(0,.35,t)*(1-ease(.78,1.52,t))
      const x=cut.x+cut.side*cut.run*.31*sweep
      const y=Math.min(shore(x)-48,cut.y+cut.run*(1-(1-Math.min(1,t/1.26))**2))
      if(ski.canStand(x,y,9)){p.x=x;p.y=y}
      p.angle=cut.angle+(Math.PI/2-cut.side*1.38-cut.angle)*sweep
      ski.edge=cut.side*load;ski.brake=load;ski.tuck=.62*load
      ski.speed=cut.speed*Math.max(0,1-t/1.26)
      ski.vx=ski.vy=0
      if(load>.16&&ski.seconds>=ski.nextSpray){
        ski.spray(p,'powder',.64+.63*load)
        ski.nextSpray=ski.seconds+.048
        const old=ski.lastTrack
        ski.mark(p,1,1,1)
        if(old&&old!==ski.lastTrack)game.field.carveSkis(old,ski.lastTrack)
      }
      if(t>=2.2){
        game.shot=null;ski.park(p)
        game.changeChapter('river');game.lesson=null
      }
    }
    game.skiSurface=game.field.height(p.x,p.y)
    return true
  }
  function frame(game){
    if(game.chapter!=='descent')return 0
    const shot=game.shot
    if(!shot)return 1
    const t=game.time-shot.at
    return shot.stop?1-ease(1.05,2.2,t):ease(.15,2.67,t)
  }
  // Release a fractured crown, then feed a widening front with slower debris.
  function slide(e,t,advance,xAt,yAt,height,draw,unit){
    const front=advance(t),fade=1-ease(1.92,3.45,t)
    for(let i=0;i<148;i++){
      const seed=i*137.508,side=(i*.618034%1)*2-1
      const dust=i>=84,weight=(i*.38197%1),delay=(i*.75488%1)**2
      const u=Math.max(0,front*(1-.65*delay)-.12*side**2)
      const width=(27+51*u)*e.strength
      const drift=dust?13*t*weight:0
      const x=xAt(e,u)+side*width+drift
      const y=yAt(e,u)-side*width*e.direction*.48+5*Math.sin(seed+u*7)
      const grow=ease(0,.34,t-delay*.19)*fade
      const radius=(dust?.14+.34*weight:.054+.21*weight)*grow*e.strength
      if(radius<.008)continue
      const roll=Math.abs(Math.sin(seed+u*12))
      const lift=dust?(roll+.32)*grow*(.23+front*.89):radius*(.29+roll)
      draw(x/unit,height(x,y)+lift,y/unit,radius,dust,seed+u*9)
    }
  }
  return {direct,frame,slide}
})()
