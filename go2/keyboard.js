// Treat digital movement as a short joystick throw before terrain physics.
// Travel is limited in units per second, with a quicker return to neutral.
function keyboardDrive(){
  let x=0,z=0
  return {
    reset(){x=z=0},
    step(keys,dt){
      const held=(a,b)=>Number(keys.has(a)||keys.has(b))
      const dx=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')
      const dz=held('KeyS','ArrowDown')-held('KeyW','ArrowUp')
      const scale=Math.max(1,Math.hypot(dx,dz))
      const tx=dx/scale,tz=dz/scale
      const distance=Math.hypot(tx-x,tz-z)
      const travel=Math.min(.08,dt)*(dx||dz?8:14)
      if(distance<=travel){x=tx;z=tz}
      else {x+=(tx-x)*travel/distance;z+=(tz-z)*travel/distance}
      return [x,z]
    }
  }
}
