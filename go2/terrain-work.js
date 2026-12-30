// Startup-only CPU work. This file is deliberately independent of WebGL and
// Three. A task checkpoint yields to input/paint rather than a microtask loop.
const TerrainWork=(()=>{
  let start=0,port=null,queue=[]
  function turn(){
    if(typeof MessageChannel==="undefined"){
      if(typeof scheduler!=="undefined"&&scheduler.yield)return scheduler.yield()
      return new Promise(resolve=>setTimeout(resolve,0))
    }
    if(!port){port=new MessageChannel();port.port1.onmessage=()=>queue.shift()?.()}
    return new Promise(resolve=>{queue.push(resolve);port.port2.postMessage(0)})
  }
  function checkpoint(force=false){
    if(!start)start=performance.now()
    if(!force&&performance.now()-start<36)return null
    return turn().then(()=>{start=performance.now()})
  }
  // The spline controls are authored once on the main thread with the real
  // Three curves. The pure survey samples precisely those same coordinates in
  // the worker and transfers the arrays, avoiding serialization of a 3D scene.
  async function survey(generate){
    let worker,url
    try{
      if(typeof Worker==="undefined")return generate()
      const curves=generate(null,true)
      const script='const generate='+generate.toString()+';onmessage=({data})=>{try{const result=generate(data);postMessage(result,Object.values(result).filter(ArrayBuffer.isView).map(a=>a.buffer))}catch(e){postMessage({failure:String(e)})}}'
      url=URL.createObjectURL(new Blob([script],{type:'application/javascript'}))
      worker=new Worker(url)
      const result=await new Promise((resolve,reject)=>{
        const timeout=setTimeout(()=>reject(new Error("terrain worker timeout")),15000)
        const finish=fn=>value=>{clearTimeout(timeout);fn(value)}
        worker.onmessage=finish(e=>e.data?.failure?reject(Error(e.data.failure)):resolve(e.data))
        worker.onerror=finish(reject)
        worker.postMessage(curves)
      })
      return result
    }catch(error){
      console.warn("Terrain survey: using local simulation",error)
      return generate()
    }finally{
      worker?.terminate()
      if(url)URL.revokeObjectURL(url)
    }
  }
  return {checkpoint,survey}
})()
