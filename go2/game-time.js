// One clock in the account shell. Winter and the island may coexist during travel.
window.bindGo2Time=function({cloud,client,storage}){
  let clock,account,last=null,sinceSync=0
  const current=()=>!!account&&cloud.status.userId===account
  const controller=new AbortController(),options={signal:controller.signal}
  function sample(stop=false){
    if(!clock||!current()){last=null;return}
    const now=performance.now(),previous=last
    let active=false
    try{
      active=!stop&&document.visibilityState==='visible'&&document.hasFocus()&&
        window.Go2CloudGate?.ready&&!window.go2Portrait&&!window.go2CloudPaused&&window.go2IsPlaying?.()
    }catch{} // A frame can disappear between a route change and the next tick.
    last=active?now:null
    if(previous===null)return
    const elapsed=Math.round(now-previous)
    // Never charge a suspended tab for the time the browser spent sleeping.
    if(elapsed>0&&elapsed<=5000){
      const key='blue:playtime:'+account+':go2:ms'
      try{
        const prior=Number(storage.getItem(key))
        storage.setItem(key,String((Number.isSafeInteger(prior)&&prior>0?prior:0)+elapsed))
        sinceSync+=elapsed
      }catch{}
    }
    if(!active||sinceSync>=30000){sinceSync=0;void clock.flush()}
  }
  const unsubscribe=cloud.subscribe(state=>{
    if(clock&&!current()){clock.stop();clock=null;account=null;last=null}
    if(clock||!state.userId||state.state!=='ok')return
    account=state.userId
    clock=window.BluePlaytime?.create({client,account,storage,isCurrent:current})
  })
  window.go2PlayedMs=()=>clock?.read('go2')??0
  const timer=setInterval(()=>sample(),1000)
  for(const name of ['focus','pageshow','go2cloudgate'])addEventListener(name,()=>sample(),options)
  document.addEventListener('visibilitychange',()=>sample(),options)
  document.addEventListener('freeze',()=>sample(true),options)
  addEventListener('blur',()=>sample(true),options)
  addEventListener('pagehide',event=>{
    sample(true)
    if(!event.persisted){
      clearInterval(timer);controller.abort();unsubscribe()
      clock?.stop()
    }
  },options)
}
