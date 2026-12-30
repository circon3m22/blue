// A photo is a new native WebGL frame, not an enlarged preview or DOM screenshot.
const KordaStill=(()=>{
  function limits(renderer,mobile=matchMedia('(pointer:coarse)').matches){
    const gl=renderer.getContext()
    const viewport=gl.getParameter(gl.MAX_VIEWPORT_DIMS)
    const cap=Math.min(renderer.capabilities.maxTextureSize,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),4096)
    return {maxWidth:Math.min(cap,viewport[0]),maxHeight:Math.min(cap,viewport[1]),
      pixels:renderer.economy?1800000:mobile?4480000:8294400}
  }
  function plan(w,h,budget){
    const s=Math.min(Math.sqrt(budget.pixels/(w*h)),budget.maxWidth/w,budget.maxHeight/h)
    if(!Number.isFinite(s)||s<=0)throw new Error('Неверные размеры кадра.')
    return s
  }
  function drain(gl){
    for(let n=0;n<16&&!gl.isContextLost()&&gl.getError()!==gl.NO_ERROR;n++){}
  }
  function checked(gl){
    return !gl.isContextLost()&&gl.getError()===gl.NO_ERROR
  }
  function snapshot(canvas){
    // preserveDrawingBuffer is false: copy synchronously, inside the render
    // callback. The encoder has its own canvas, so restore the game before
    // encoding and storing the (potentially large) PNG.
    const copy=document.createElement('canvas')
    copy.width=canvas.width;copy.height=canvas.height
    const ctx=copy.getContext('2d',{alpha:false})
    if(!ctx)throw new Error('Не удалось выделить память для фотографии.')
    ctx.drawImage(canvas,0,0)
    const sample=document.createElement('canvas');sample.width=sample.height=8
    const check=sample.getContext('2d')
    if(check){
      check.drawImage(copy,0,0,8,8)
      const px=check.getImageData(0,0,8,8).data
      if(!px.some((x,i)=>i%4!==3&&x>2)){
        copy.width=copy.height=0
        throw new Error('Графический кадр оказался пустым.')
      }
    }
    const width=copy.width,height=copy.height
    const encoded=new Promise((resolve,reject)=>{
      try{copy.toBlob(blob=>{
        copy.width=copy.height=0
        if(blob?.size&&blob.type==='image/png')resolve(blob)
        else reject(new Error('Не удалось записать PNG.'))
      },'image/png')}catch(e){copy.width=copy.height=0;reject(e)}
    })
    return {encoded,width,height}
  }
  function controller(active,location){
    let queued=false,busy=false
    const emit=(state,message,extra={})=>document.dispatchEvent(new CustomEvent('go2capturestatus',{detail:{state,message,...extra}}))
    document.addEventListener('go2capture',()=>{
      if(!active()||queued||busy)return
      queued=true;emit('busy','Снимаем фотографию…')
    })
    function flush(render){
      if(!queued)return
      queued=false
      if(!active()){emit('error','Фоторежим закрыт.');return}
      busy=true
      let frame
      try{frame=render()}catch(error){busy=false;emit('error',error?.message||'Не удалось снять фотографию.');return}
      const {encoded,width,height,quality}=frame
      const metadata={width,height,quality,createdAt:Date.now(),location:location()}
      encoded.then(async blob=>{
        try{
          const id=await KordaPhotoGallery.save(blob,metadata)
          emit('saved',quality==='PRO'?'Фото сохранено в галерею.':'Фото сохранено в режиме '+quality+'.',{id,...metadata})
        }catch(error){
          // A complete PNG must not be discarded even if IndexedDB is full.
          emit('error',(error?.message||'Галерея недоступна.')+' Фото готово; его можно скачать.',{...metadata,blob})
        }
      },error=>emit('error',error?.message||'Не удалось подготовить PNG.')).finally(()=>{busy=false})
    }
    return {flush,emit,get queued(){return queued}}
  }
  return {limits,plan,drain,checked,snapshot,controller}
})()
