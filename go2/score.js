// Stream in a region's recording on demand. Only the current cue and its
// fading predecessor play. Keep a small decoded cache for border crossings.
const KordaScore = (() => {
  let context, output, current, region, combatTimer, fighting = false, pending
  let enabled = true
  try { enabled = localStorage.getItem('go2.music') !== 'off' } catch {}
  const tracks = new Map()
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
  const desired=()=>region==='siege'||region==='vault'&&fighting?'siege':fighting?'battle':region
  async function update() {
    if (!context) return
    const name=desired()
    output.gain.setTargetAtTime(enabled ? Campaign.musicLevel*(name === 'island' ? .43 : .33) : 0, context.currentTime, .08)
    if (!enabled || name === current?.name) { pending = null; return }
    if (pending === name) return
    pending = name
    const buffer = await prepare(name)
    if (pending !== name || context.state === 'closed') return
    pending = null
    if (!buffer) {
      // A missed first download used to silence a region until the next crossing.
      setTimeout(() => {
        if (enabled && desired() === name && context.state !== 'closed') update()
      }, 5000)
      return
    }
    const now = context.currentTime
    const fade = name === 'fracture' || name === 'voyage' ? .16 : .85
    if (current) {
      current.gain.setTargetAtTime(0, now, fade / 4)
      current.source.stop(now + fade * 1.5)
    }
    const source = context.createBufferSource(), channel = context.createGain()
    source.buffer = buffer
    source.loop = name !== 'voyage'
    source.connect(channel).connect(output)
    channel.gain.value = 0
    channel.gain.setTargetAtTime(1, now, fade / 3)
    source.start()
    current = {name,source,gain:channel.gain}
  }
  function bind(ctx,destination,initial='island') {
    context=ctx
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
    if (stage === 'sleeping') prepare('dawn')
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
      try { localStorage.setItem('go2.music', enabled ? 'on' : 'off') } catch {}
      label()
      update()
    }
  }
  return { bind, enter, combat, winter, prepare }
})()
