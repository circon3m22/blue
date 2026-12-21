// Match the renderer's WebGL 2 drawing buffer attributes. The only hint that
// changes on the second canvas is the GPU preference.
const compatibleAttributes={alpha:true,depth:true,stencil:false,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:'default',failIfMajorPerformanceCaveat:false}
const primaryOptions={antialias:true,powerPreference:'high-performance'}
const compatibleOptions={antialias:true,powerPreference:'default'}
const noContext='Error creating WebGL context.'
const selectedAttributes='Error creating WebGL context with your selected attributes.'
function release(context){
 if(!context)return true
 try{
  if(!context.isContextLost())context.getExtension('WEBGL_lose_context')?.loseContext()
  return context.isContextLost()
 }catch{return false}
}
export function startMapRenderer(WebGLRenderer,original){
 try{return {canvas:original,renderer:new WebGLRenderer({canvas:original,...primaryOptions})}}
 catch(primary){
  // In this Three failure branch its bare diagnostic call returned a real
  // context, but no renderer exists to own it. Do not leave it allocated.
  const message=String(primary?.message??'')
  if(message===selectedAttributes){
   let bareContext
   try{bareContext=original.getContext('webgl2')}catch{throw primary}
   if(!release(bareContext))throw primary
  }else if(message!==noContext)throw primary
  // The no-context branch also covers native bind failures when both of
  // Three's initial requests returned null. Never retry unrelated errors.
  const canvas=original.cloneNode(false)
  let context,renderer
  try{
   context=canvas.getContext('webgl2',compatibleAttributes)
   if(!context||context.isContextLost())throw primary
   // A second lookup on a canvas with an existing WebGL 2 context returns
   // that same allocation. Let Three take its usual (opaque-clear) path.
   renderer=new WebGLRenderer({canvas,...compatibleOptions})
   if(renderer.getContext()!==context||context.isContextLost())throw primary
   original.replaceWith(canvas)
   return {canvas,renderer}
  }catch{
   try{renderer?.dispose()}catch{}
   release(context)
   throw primary
  }
 }
}
