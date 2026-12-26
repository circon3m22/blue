// Each region keeps its own playhead. Only decode a cue on the first visit.
const KordaScore = (() => {
  let context, output, current, region = 'island', combatTimer, fighting = false
  let enabled = true
  try { enabled = localStorage.getItem('korda.music') !== 'off' } catch {}
  const tracks = new Map()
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
    fetch('./audio/' + name + '.mp3')
      .then(response => response.arrayBuffer())
      .then(bytes => context.decodeAudioData(bytes))
      .then(buffer => {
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
