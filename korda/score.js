// Each region keeps its own playhead. Only decode a cue on the first visit.
const KordaScore = (() => {
  let context, output, current, region = 'island', combatTimer, fighting = false
  let enabled = true
  try { enabled = localStorage.getItem('korda.music') !== 'off' } catch {}
  const tracks = new Map()
  // Render each island theme once at audio rate. Tails wrap across the loop.
  const themes = {
    dunes: [0.34, 50, [0,1,4,5,7,8,10], [0,4,5,1], [7,6,4,-1,5,4,2,1,0,-1,2,3,4,-1,1,-1]],
    canopy: [0.43, 45, [0,2,3,5,7,9,10], [0,3,6,4], [4,-1,7,9,-1,8,4,-1,2,3,-1,5,7,-1,4,3]],
    meadow: [0.28, 53, [0,2,4,6,7,9,11], [0,4,1,3], [2,4,7,-1,8,9,8,7,4,-1,3,4,2,-1,1,-1]],
    coast: [0.5, 48, [0,2,4,5,7,9,10], [0,6,3,0], [7,-1,-1,4,2,-1,3,4,1,-1,0,-1,4,-1,6,-1]],
    mangrove: [0.39, 43, [0,2,3,5,7,8,10], [0,5,1,0], [2,-1,-1,4,-1,8,7,-1,1,-1,0,4,-1,3,2,-1]]
  }
  function arrange(name) {
    const [beat,key,mode,bass,lead]=themes[name],rate=22050
    const clip=context.createBuffer(1,Math.round(beat*64*rate),rate),out=clip.getChannelData(0)
    function note(at,n,vol,decay) {
      const hz=440*2**((key+mode[(70+n)%7]+12*Math.floor(n/7)-69)/12)
      const start=Math.round(at*beat*rate)
      for(let j=0;j<rate*decay*5;j++){
        const t=j/rate,x=t*6.283185*hz,env=vol*Math.min(1,t*55)*Math.exp(-t/decay)
        out[(start+j)%out.length]+=env*(Math.sin(x)+.29*Math.sin(2.003*x)+.12*Math.sin(3*x))
      }
    }
    for(let i=0;i<64;i++){
      const b=bass[i>>4],n=lead[i%16]
      if(i%4===0)note(i,b-7,.21,beat*2)
      if(i%4===2)note(i,b+4,.105,beat*1.6)
      if(n>=0){note(i,n+(i>>4===1?2:0),.15,beat*.83);note(i+3,n,.035,beat*1.25)}
    }
    return clip
  }
  function update() {
    if (!context) return
    const name = fighting ? 'battle' : region
    const now = context.currentTime
    output.gain.setTargetAtTime(enabled ? .33 : 0, now, .08)
    if (!enabled || name === current) return
    current = name
    for (const [id, gain] of tracks) {
      gain.setTargetAtTime(id === name ? 1 : 0, now, .65)
    }
    if (tracks.has(name)) return
    const channel = context.createGain()
    channel.gain.value = 0
    tracks.set(name, channel.gain)
    const cue = themes[name] ? Promise.resolve().then(()=>arrange(name)) : fetch('./audio/' + name + '.mp3')
      .then(response => response.arrayBuffer())
      .then(bytes => context.decodeAudioData(bytes))
    cue.then(buffer => {
        if (context.state === 'closed') return
        const source = context.createBufferSource()
        source.buffer = buffer
        source.loop = true
        source.connect(channel).connect(output)
        source.start()
        channel.gain.setTargetAtTime(current === name ? 1 : 0, context.currentTime, .55)
      }).catch(error => {
        tracks.delete(name)
        if (current === name) current = null
        console.warn('Korda music', name, error)
      })
  }
  function bind(ctx, destination, initial) {
    context = ctx
    output = ctx.createGain()
    output.gain.value = 0
    output.connect(destination)
    if (initial) region = initial
    update()
  }
  function enter(name) {
    if (name !== region) { region = name; update() }
  }
  function combat() {
    clearTimeout(combatTimer)
    if (!fighting) { fighting = true; update() }
    combatTimer = setTimeout(() => { fighting = false; update() }, 11000)
  }
  const button = document.querySelector('#music')
  function label() {
    button.textContent = 'Музыка · ' + (enabled ? 'вкл' : 'выкл')
    button.setAttribute('aria-pressed', String(enabled))
  }
  if (button) {
    label()
    button.onclick = () => {
      enabled = !enabled
      try { localStorage.setItem('korda.music', enabled ? 'on' : 'off') } catch {}
      label()
      update()
    }
  }
  return { bind, enter, combat }
})()
