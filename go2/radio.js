// One receiver for the winter prologue, voyage and island. The sound goes
// through the same master gain as footsteps and the score.
globalThis.FieldRadio=(()=>{
  let context,bus,panel,timeout,source,buffer
  function bind(ctx,dest){context=ctx;bus=dest;buffer=null}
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
    const y=buffer.getChannelData(0),pitch=name==='Кнопик'?183:name==='Рыжик'?163:128
    let phase=0,start=0,end=.12,note=0,low=0,high=0
    for(let i=0;i<Math.floor(rate*length);i++){
      const t=i/rate
      if(t>end){start=t;end=t+.094+Math.random()*.124;note=pitch*(.82+.45*Math.random())}
      const u=(t-start)/(end-start),env=Math.max(0,Math.sin(4.12*u))
      const edge=Math.min(t,length-t),noise=Math.random()*2-1
      phase+=6.283*note*(1.09-.18*u)/rate
      const hum=env*(.042*Math.sin(phase*3)+.033*Math.sin(phase*6+.5*Math.sin(phase*2)))
      const x=noise*(edge<.09?.21:.041+env*.06)+(edge>.13?hum:0)
      low+=(x-low)*Math.min(1,14500/rate);high+=(low-high)*Math.min(1,2600/rate)
      y[i]=Math.min(1,edge*155)*(low-high)
    }
    source=ctx.createBufferSource();source.buffer=buffer;source.connect(bus)
    source.start(0,0,length)
  }
  function portrait(canvas,name){
    const c=canvas.getContext('2d')
    const block=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
    const cat=name==='Черемша',fox=name==='Рыжик',dog=name==='Кнопик'
    const ink='#251f2c',white='#ffebcc',coat=fox?'#bd612d':cat?'#a5806c':dog?'#e1aa69':'#795b4e'
    const gear=fox?'#52704e':cat?'#246078':dog?'#b43c3c':'#d08b37'
    block('#193a4e',0,0,24,24)
    for(let y=2;y<24;y+=4)block('#25485c',0,y,24,1)
    block(ink,4,19,16,5);block(gear,5,20,14,4)
    for(const x of [3,16]){
      block(ink,x,3,5,12);block(ink,x+1,2,3,1)
      block(dog?'#683e2f':coat,x+1,4,3,dog?11:7)
      if(!dog)block('#df9577',x+2,5,1,3)
    }
    block(ink,5,6,14,12);block(ink,7,17,10,3);block(coat,6,7,12,10)
    if(cat)for(const x of [9,11,14])block('#60453f',x,7,1,x===11?4:3)
    if(dog)block(white,11,7,2,8)
    for(const x of [8,14]){
      block(ink,x,11,2,3);block(cat?'#ffbf43':'#fff',x,11,1,1)
    }
    block(white,8,14,8,4);block(ink,10,14,4,2);block(ink,11,16,2,1)
    if(cat)for(const x of [3,16])block(white,x,15,5,1)
    if(!dog&&!cat){
      block(ink,6,2,12,5);block(gear,7,3,10,4);block(ink,3,6,18,2)
      block(gear,3,6,18,1);block('#ffcf68',10,4,4,2)
      if(!fox)block('#fff8d0',11,3,2,3)
    }
    block('#ffbe65',7,20,10,1)
  }
  function hide(){
    clearTimeout(timeout);silence()
    if(panel)panel.hidden=true
  }
  function show(name,text,seconds=0){
    if(!panel){
      panel=document.createElement('aside')
      panel.id='fieldRadio';panel.setAttribute('role','status')
      panel.innerHTML='<canvas width="24" height="24"></canvas><div><b></b><small>▂▄▆ РАЦИЯ</small><div></div></div>'
      const style=document.createElement('style')
      style.textContent=`
        #fieldRadio:not([hidden]){display:flex;position:fixed;z-index:125;bottom:max(7vh,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);align-items:center;gap:12px;padding:8px 14px 8px 8px;width:min(510px,64vw);box-sizing:border-box;pointer-events:none;background:#101c2bee;border:2px solid #718894;box-shadow:0 3px #081020,inset 3px 0 #f6bc65;color:#fff4dc;font:clamp(13px,1.8vw,17px)/1.32 Tiny,sans-serif;text-align:left}
        #fieldRadio canvas{position:static;width:clamp(45px,9vw,66px);height:auto;flex:none;image-rendering:pixelated;border:1px solid #567483}
        #fieldRadio b{color:#ffd184}#fieldRadio small{color:#7ed9cb;font-size:10px;letter-spacing:1px;margin-left:12px}
        @media(max-width:630px){#fieldRadio:not([hidden]){width:93vw;bottom:calc(120px + env(safe-area-inset-bottom))}body:is(.landing,.sailing) #fieldRadio:not([hidden]){bottom:6vh}}
        @media(max-height:500px) and (orientation:landscape){#fieldRadio:not([hidden]){width:57vw;bottom:5vh;font-size:12px;padding:5px 10px}#fieldRadio canvas{width:42px}}
      `
      document.head.append(style);document.body.append(panel)
    }
    clearTimeout(timeout)
    panel.hidden=false
    portrait(panel.querySelector('canvas'),name)
    panel.querySelector('b').textContent=name
    panel.querySelector('div div').textContent=text
    squelch(name,text,seconds)
    if(seconds)timeout=setTimeout(hide,seconds*1000)
  }
  function quote(line,seconds){
    const m=/^(Черемша|Кнопик|Рыжик|Фонарщик)(?: +\/ +по рации)? · (.+)$/.exec(line)
    if(!m)return false
    show(m[1],m[2],seconds)
    return true
  }
  return {bind,show,hide,quote}
})()
