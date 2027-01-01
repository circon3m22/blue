// Stream in a region's recording on demand. Only the current cue and its
// fading predecessor play. Keep a small decoded cache for border crossings.
const KordaScore = (() => {
  let context, output, current, region, combatTimer, fighting = false, pending
  let dying=false, deathClip, deathBus, sting
  // Keep the one-shot out of the three-track rotation cache and music fader.
  function preloadDeath(ctx){
    return fetch('./audio/last-light.mp3').then(response=>{
      if(!response.ok)throw Error('HTTP '+response.status)
      return response.arrayBuffer()
    }).then(data=>ctx.decodeAudioData(data)).catch(error=>{
      if(ctx===context)deathClip=null
      console.warn('Last Light audio',error)
    })
  }
  function death(active){
    if(dying===active)return
    dying=active
    if(!context||context.state==='closed')return
    if(!active){
      if(sting?.buffer)sting.stop()
      sting=null
      update()
      return
    }
    clearTimeout(timer);clearTimeout(combatTimer)
    pending=null;fighting=false
    const ctx=context, now=ctx.currentTime
    // Close the entire music bus, including any previous crossfade.
    output.gain.cancelScheduledValues(now)
    output.gain.setValueAtTime(0,now)
    current?.source.stop(now)
    current=null
    const shot=sting=ctx.createBufferSource()
    ;(deathClip??=preloadDeath(ctx)).then(buffer=>{
      if(!buffer||sting!==shot||!dying||ctx.state==='closed')return
      const elapsed=ctx.currentTime-now
      if(elapsed>=buffer.duration)return
      shot.buffer=buffer
      shot.connect(deathBus)
      shot.start(0,elapsed)
    })
  }
  let enabled = true
  try { enabled = localStorage.getItem('go2.music') !== 'off' } catch {}
  const tracks = new Map()
  // Only free-roam cues alternate. Keep combat and scripted cues deterministic.
  const paired = new Set(['island','harbour','mangrove','marsh','dunes','winter',
    'meadow','coast','canopy','vault','echoes','dawn'])
  const nextTake = new Map()
  const alternate = name => name+'-b'
  let timer
  function rotate(track) {
    clearTimeout(timer)
    if (!paired.has(track.name) || !enabled || track !== current) return
    const check = () => {
      if (!enabled || track !== current || context.state === 'closed') return
      // An AudioContext pauses with the app, while a wall timer can keep running.
      const duration=track.source.buffer.duration
      const left=duration-(context.currentTime-track.start)%duration
      if (left<=1.5 && desired()===track.name) {
        update(true)
        return
      }
      if (left<=8 && desired()===track.name) prepare(nextTake.get(track.name))
      timer=setTimeout(check,Math.max(150,1000*(left>8?left-8:left-1.5)))
    }
    check()
  }
  function prepare(name) {
    if (!context || !enabled) return
    if (!tracks.has(name)) {
      const job = fetch('./audio/' + name + '.mp3')
        .then(response => {
          if (!response.ok) throw Error(name+' '+response.status)
          return response.arrayBuffer()
        })
        .then(bytes => context.decodeAudioData(bytes))
        .catch(error => {
          tracks.delete(name)
          console.warn('Korda music', error)
        })
      tracks.set(name,job)
      if (tracks.size > 3) tracks.delete(tracks.keys().next().value)
    }
    return tracks.get(name)
  }
  const bikeTrack='pitbike-tun'
  let bikeMusic=false
  function setBikeMusic(on){
    if(on&&(!enabled||!context||dying||context.state==='closed'))return false
    if(on===bikeMusic)return true
    bikeMusic=on
    // Stop even if the previous zone was evicted and cannot load offline.
    if(!on&&current?.name===bikeTrack){
      const now=context.currentTime
      current.gain.setTargetAtTime(0,now,.04)
      current.source.stop(now+.2)
      current=null
    }
    update()
    return true
  }
  const desired=()=>bikeMusic?bikeTrack:region==='siege'||region==='vault'&&fighting?'siege':fighting?'battle':region
  function musicGain(value){
    const now=context.currentTime
    output.gain.cancelScheduledValues(now)
    if(globalThis.KordaMix?.applyGain)KordaMix.applyGain(output.gain,value,context,.08)
    else if(context.state==='running')output.gain.setTargetAtTime(value,now,.08)
    else output.gain.setValueAtTime(value,now)
  }
  async function update(advance=false) {
    if (!context || dying) return
    const name=desired()
    musicGain(enabled ? Campaign.musicLevel*(name === 'battle'||name==='siege' ? .37 : .36) : 0)
    if (!enabled) { clearTimeout(timer); pending=null; return }
    const same=current?.name===name
    if (same && advance!==true) {
      if (pending?.name!==name) { pending=null; rotate(current) }
      return
    }
    if (pending?.name===name) return
    const request=pending={name}
    const pair=paired.has(name)
    let take=pair ? nextTake.get(name) || alternate(name) : name
    let buffer=await prepare(take)
    if (pending!==request || context.state==='closed') return
    if (!buffer && pair && !same) {
      take=take===name?alternate(name):name
      buffer=await prepare(take)
      if (pending!==request || context.state==='closed') return
    }
    pending=null
    if (!buffer) {
      if(name===bikeTrack){
        setBikeMusic(false)
        return
      }
      // The playing take loops safely through an offline transition.
      clearTimeout(timer)
      timer=setTimeout(()=>{
        if(enabled && desired()===name && context.state!=='closed')update(same)
      },5000)
      return
    }
    clearTimeout(timer)
    const now=context.currentTime
    const fade = name===bikeTrack ? .2 : same ? 1.5 : (name === 'fracture' || name === 'voyage') ? .16 : .85
    if (current) {
      current.gain.setTargetAtTime(0, now, fade / 4)
      current.source.stop(now + fade * 1.5)
    }
    const source = context.createBufferSource(), channel = context.createGain()
    source.buffer = buffer
    source.loop = name !== 'voyage'
    source.connect(channel).connect(output)
    channel.gain.value = 0
    channel.gain.setTargetAtTime(name===bikeTrack ? .48 : globalThis.KordaMix?.musicTrim(take)??1, now, fade / 3)
    source.start()
    current = {name,source,gain:channel.gain,start:now}
    if (pair) {
      nextTake.set(name,take===name?alternate(name):name)
      rotate(current)
    }
  }
  function bind(ctx,destination,initial='island') {
    if(context!==ctx)deathClip=preloadDeath(ctx)
    context=ctx
    deathBus=globalThis.KordaMix?.channel(ctx,destination,'sfx')??destination
    output=ctx.createGain()
    output.gain.value=0
    output.connect(destination)
    region ??= initial
    update()
  }
  function winter(engine) {
    const stage = engine.chapter
    const river = engine.riverRun
    const dawn = ['waking','clean','equip','approach','descent','river','crossing','crossed'].includes(stage)
    const ice = stage === 'crossing' && river && !river.finished && river.age >= 0
    enter(ice ? 'fracture' : dawn ? 'dawn' : 'winter')
    if (stage === 'sleeping') prepare(nextTake.get('dawn')||alternate('dawn'))
    if (stage === 'river' || stage === 'crossing') prepare('fracture')
    if (stage === 'crossed') prepare('voyage')
  }
  function enter(name) {
    if (name === region) return
    region = name
    if (name === 'island'||name==='vault'||name==='dawn'||name==='echoes'||name==='talons') {
      clearTimeout(combatTimer)
      fighting = false
    }
    update()
  }
  function combat() {
    if(dying)return
    // Let the original South Beach theme play through the first fight.
    if (region === 'island'||region==='echoes'||region==='talons') return
    clearTimeout(combatTimer)
    if (!fighting) { fighting = true; update() }
    combatTimer = setTimeout(() => { fighting = false; update() }, 11000)
  }
  addEventListener('go2volume',update)
  const button = document.querySelector('#music')
  function label() {
    button.textContent = 'Музыка · ' + (enabled ? 'вкл' : 'выкл')
    button.setAttribute('aria-pressed', String(enabled))
  }
  if (button) {
    label()
    button.onclick = () => {
      enabled = !enabled
      if(!enabled)setBikeMusic(false)
      try { localStorage.setItem('go2.music', enabled ? 'on' : 'off') } catch {}
      label()
      update()
    }
  }
  return { setBikeMusic, get bikeMusic(){return bikeMusic}, bind, enter, combat, winter, prepare, death }
})()
