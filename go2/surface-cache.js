// Download alongside the game scripts. Decompress byte-for-byte, with a
// procedural fallback for offline play and browsers without stream support.
globalThis.SurfaceCache=(()=>{
  const data=new Map()
  async function load(name,size){
    if(typeof DecompressionStream==='undefined')return
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),4500)
    try{
      const response=await fetch('./'+name+'.rgba.bin?v=1',{signal:controller.signal})
      if(!response.ok)return
      const stream=response.body.pipeThrough(new DecompressionStream('deflate'))
      const bytes=await new Response(stream).arrayBuffer()
      if(bytes.byteLength===size)data.set(name,new Uint8Array(bytes))
    }catch{}finally{clearTimeout(timer)}
  }
  let job
  return {get ready(){return job??=Promise.all([load('trees',512*512*4),load('ground',1536*1024*4)])},take(name){const pixels=data.get(name);data.delete(name);return pixels}}
})()
