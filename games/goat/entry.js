// Bundle both journeys, initialise only one world and one WebGL context.
function travel(to){
 location.hash=to
 location.reload()
}
if(/^#(island|beach)$/.test(location.hash)){
 const button=document.createElement('button')
 button.textContent='Зимний пролог'
 button.onclick=()=>travel('winter')
 document.querySelector('#shore').after(button)
 import('./main.js')
}else import('./winter.js').then(({start})=>start(()=>travel('island')))
