// One receiver for the winter prologue, voyage and island. The sound goes
// through the same master gain as footsteps and the score.
globalThis.FieldRadio=(()=>{
  let context,bus,panel,timeout,source,buffer
  function bind(ctx,dest){context=ctx;bus=globalThis.KordaMix?.channel(ctx,dest,"radio")??dest;buffer=null}
  function silence(){
    if(!source)return
    source.stop();source=null
  }
  function squelch(name,text,duration){
    silence()
    const ctx=context
    if(!ctx||ctx.state!=='running')return
    const rate=ctx.sampleRate
    // A band-limited carrier and irregular, formant-like bursts. No words.
    const length=Math.min(duration||6,.48+text.length*.051,5.6)
    if(!buffer)buffer=ctx.createBuffer(1,Math.ceil(rate*6),rate)
    const y=buffer.getChannelData(0),pitch=[184,133,156,102][faces.indexOf(name)]||142
    let phase=0,start=0,end=.12,note=0,low=0,high=0
    for(let i=0;i<Math.floor(rate*length);i++){
      const t=i/rate
      if(t>end){start=t;end=t+.094+Math.random()*.124;note=pitch*(.82+.45*Math.random())}
      const u=(t-start)/(end-start),env=Math.max(0,Math.sin(4.12*u))
      const edge=Math.min(t,length-t),noise=Math.random()*2-1
      phase+=6.283*note*(1.09-.18*u)/rate
      const hum=env*(.042*Math.sin(phase*3)+.033*Math.sin(phase*6+.5*Math.sin(phase*2)))
      // The key opens with a short radio chirp. The gate closes with
      // filtered static. Each voice has its own pitch and vowel spacing.
      const key=t<.115?.09*Math.sin(t*(7500-9600*t))*Math.sin(27.3*t):0
      const tail=Math.max(0,1-Math.abs(length-t-.062)/.055)
      const word=Math.floor(t*text.length/length)
      const vowel=(text.charCodeAt(word)%5)*.51
      const talk=hum+env*(.042*Math.sin(phase*2)+.028*Math.sin(phase*4+vowel*Math.sin(phase)))
      const gap=/[ .?!,–…]/.test(text[word])
      const x=noise*(.025+.17*tail+(t<.08?.11:.026*env))+key+(edge>.13&&!gap?talk:0)
      low+=(x-low)*Math.min(1,14500/rate);high+=(low-high)*Math.min(1,2600/rate)
      y[i]=Math.min(1,edge*155)*(low-high)
    }
    source=ctx.createBufferSource();source.buffer=buffer;source.connect(bus)
    source.start(0,0,length)
  }
  // Four orthographic renders of the actual island actors, in sheet order.
  const faces=['Кнопик','Черемша','Катрол','Фонарщик']
  function hide(){
    clearTimeout(timeout);silence()
    if(panel)panel.hidden=true
  }
  function show(name,text,seconds=0){
    globalThis.StoryJournal?.recordRadio(name,text)
    if(!panel){
      panel=document.createElement('aside')
      panel.id='fieldRadio';panel.setAttribute('role','status')
      panel.innerHTML='<i aria-hidden="true"></i><div><b></b><small aria-hidden="true"><em></em> РАЦИЯ</small><div></div></div>'
      document.body.append(panel)
    }
    clearTimeout(timeout)
    panel.hidden=false
    panel.setAttribute('data-face',Math.max(0,faces.indexOf(name)))
    panel.querySelector('b').textContent=name
    panel.querySelector('div div').textContent=text
    squelch(name,text,seconds)
    if(seconds)timeout=setTimeout(hide,seconds*1000)
  }
  function quote(line,seconds){
    const m=/^(Черемша|Кнопик|Катрол|Фонарщик)(?: +\/ +по рации)? · (.+)$/.exec(line)
    if(!m)return false
    show(m[1],m[2],seconds)
    return true
  }
  return {bind,show,hide,quote}
})()
