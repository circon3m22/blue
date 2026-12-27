// Hand-pixelled equipment. Coordinates are on a 40 × 40 grid, including
// the keyline. Merge runs by paint so HUD and picker reuse the same SVG.
const GearKit=(()=>{
  const ink='241932',edge='443048',shade='39384d',iron='5d6175',steel='919fb1',
    light='c1d5d9',white='fff5d5',red='d9443b',gold='ffbe43',wood='9a5437'
  const cache=[]
  function icon(id){
    if(cache[id])return cache[id]
    const rows=Array.from({length:40},()=>[])
    function box(c,x,y,w,h){
      for(let j=y;j<y+h;j++)rows[j].fill(c,x,x+w)
    }
    for(const row of rows)row.length=40
    function oval(c,x,y,w,h){
      for(let j=-h;j<=h;j++){
        const d=Math.round(w*Math.sqrt(1-j*j/(h*h)))
        box(c,x-d,y+j,2*d+1,1)
      }
    }
    function line(c,x,y,u,v,r=1){
      const n=Math.max(Math.abs(u-x),Math.abs(v-y),1)
      for(let i=0;i<=n;i++)box(c,Math.round(x+i*(u-x)/n),Math.round(y+i*(v-y)/n),r,r)
    }
    function plate(c,x,y,w,h){
      box(c,x+1,y,w-2,h);box(c,x,y+1,w,h-2)
    }
    function cylinder(x,y,w,h,c,s,l){
      plate(s,x,y,w,h);box(c,x+1,y+1,w-4,h-2);box(l,x+3,y+1,2,h-2)
      box(l,x+1,y+1,w-5,1);box(white,x+3,y+1,2,2)
    }
    function fuse(c){
      box(shade,15,7,9,5);box(c,16,8,5,3);box(light,16,8,1,2)
      box(iron,13,5,11,2);box(light,14,5,8,1)
      line(ink,23,5,30,11,4);line(steel,23,5,30,11,2)
      box(shade,31,12,2,14);box(iron,31,12,1,12)
      box(ink,30,25,3,1)
    }
    function band(y,c,s,l){
      box(s,12,y,15,6);box(c,12,y,12,6);box(l,14,y,2,6)
    }
    if(id===0){
      for(const [x,y] of [[7,16],[15,10],[24,10],[32,16]]){
        oval(ink,x,y,4,6);oval('c26a3e',x,y,3,5);oval('f7ad56',x,y-1,3,4);box(white,x-2,y-3,2,3)
      }
      oval(ink,19,27,11,9);oval('a64731',19,27,10,8)
      oval('f3913c',19,25,9,7);oval('ffd06d',19,24,7,5)
      box(white,15,21,5,2);box(wood,18,33,4,2)
    }else if(id===1){
      line(ink,10,16,5,29,9);line(wood,11,18,7,29,6)
      line('e19559',11,18,7,29,2);line('6d3736',15,21,12,30,2)
      for(let i=0;i<3;i++)line('633335',11-i,23+3*i,14-i,22+3*i)
      box(gold,10,30,2,2);box(shade,16,24,8,2);line(shade,23,23,25,18,2)
      line(iron,18,18,19,22,2);box(shade,6,14,25,5)
      plate(iron,5,10,30,7);box(steel,7,10,26,4);box(light,7,10,26,1)
      box(white,14,10,10,1);box(shade,18,11,7,2);box(ink,33,12,2,4)
      for(let i=0;i<3;i++)line(shade,9+i*2,11,8+i*2,15)
      box(iron,7,8,4,2);box(gold,31,8,2,2);box(gold,13,17,2,1)
    }else if(id===2){
      line('6d3632',6,30,29,7,5);line(wood,6,30,29,7,3)
      line('b46a38',18,15,29,4,8);line('ea9b4e',18,15,29,4,5)
      line('ffda81',18,15,29,4,2);line('743e35',24,18,35,7,2)
      line('ffe5a0',26,11,31,6);line(wood,23,17,29,11)
      for(const i of [0,6]){line(shade,19+i,14-i,25+i,20-i,2);line(light,19+i,14-i,22+i,17-i,2)}
      for(let i=0;i<4;i++)line(i%2?red:'f78546',8+i*2,28-i*2,11+i*2,31-i*2,2)
      line(gold,4,30,9,35,2)
    }else if(id===3){
      line(shade,4,12,12,17,2);line(iron,4,20,12,18,2);box(wood,3,12,3,11)
      box(shade,23,19,2,6);box(shade,17,24,7,2);box(steel,20,20,1,3)
      box(ink,12,18,7,14);box(iron,13,20,5,10);box(shade,15,23,3,11);box(steel,15,29,1,5);box(iron,14,34,6,1)
      box(shade,29,13,8,5);box(steel,32,14,5,1)
      plate(shade,9,11,22,10);box(iron,10,12,20,5);box(light,10,11,19,1)
      box(ink,15,13,9,3);box(steel,16,13,4,2);box(gold,21,14,2,1)
      box(iron,11,8,3,3);box(iron,27,8,2,3);box(steel,18,8,5,2)
      for(let i=0;i<4;i++)box(i%2?wood:'ce8147',24+2*i,17,2,5)
      box(steel,11,18,2,1)
    }else if(id===4){
      fuse('759252')
      oval('343728',17,24,10,12)
      for(const [y,x,w,h] of [[12,13,9,3],[16,10,15,4],[21,8,19,5],[27,8,19,4],[32,12,11,3]]){
        box('505933',x,y,w,h);box('808c46',x,y,w-3,h-1);box('b9bd64',x+2,y,3,1)
        for(const a of [14,21])if(a>x&&a<x+w-1)box('33332d',a,y,1,h)
      }
      oval(ink,27,11,5,5);oval(steel,27,11,4,4);oval(ink,27,11,3,3);box(white,25,8,3,1)
    }else if(id===5){
      cylinder(8,19,15,17,'84acaa','3c6874','cfe8d2')
      box('97c1b6',10,17,11,4);box('689598',13,10,5,9);box(white,14,12,2,8)
      cylinder(10,22,11,12,'dc732a','92402b','ffa637')
      box(white,10,21,2,6);box(gold,13,22,7,1);box('92432c',13,11,4,4)
      box('467c84',11,8,9,3);box(light,12,8,7,1)
      line('946245',15,7,20,4,3);line('e3b470',20,4,28,12,3)
      line(white,15,7,20,4);line(white,20,4,27,11)
      oval(red,29,13,5,5);line(red,28,5,31,12,2);line('ff8726',33,8,31,13,2)
      oval('ff9325',29,13,4,4);line(gold,29,9,27,14,3);oval(white,29,15,2,2)
    }else if(id===6||id===7){
      const flash=id===7
      fuse(flash?'b44037':iron)
      cylinder(11,12,17,23,flash?'889e88':'a9bacc',flash?'4b6055':'667287',flash?'c8d0ab':'e1efed')
      for(const y of [11,33])cylinder(10,y,19,4,iron,shade,steel)
      if(flash){
        band(20,red,'972e3a','ff8360')
        for(const y of [16,29])for(let x=14;x<26;x+=4)box(shade,x,y,2,2)
        line(gold,30,5,33,2,2);line(white,34,7,36,7,2)
      }else band(20,'417abe','2d4d8c','73bfef')
    }else{
      cylinder(7,5,26,31,'c69f66','856143','f7d597')
      box('e3c18c',10,7,19,26);box('ac7d4d',18,7,2,26)
      for(const y of [12,26]){box('553f35',7,y,26,4);box('796143',8,y,23,2)}
      box('604735',17,5,5,31);box('917954',18,6,3,29)
      line('386680',14,22,10,19,2);box('386680',10,10,2,10);box('386680',11,9,4,2)
      line(red,25,24,28,20,2);box(red,28,16,2,5)
      box(red,25,8,4,3);box(white,26,8,2,1)
      plate(ink,13,14,13,16);box('494559',14,15,11,13);box(ink,15,16,9,4);box('9ebc6d',16,17,7,2)
      box('dcffa1',17,17,2,1)
      for(let i=0;i<9;i++)box(i===8?red:steel,16+i%3*3,21+Math.floor(i/3)*3,2,2)
    }
    const colors=new Map()
    for(let y=0;y<40;y++){
      let row=rows[y]
      for(let x=0;x<40;){
        let color=row[x]
        if(!color&&[rows[y-1],row,rows[y+1]].some(a=>a&&(a[x-1]||a[x]||a[x+1])))color=ink
        const start=x++
        if(!color)continue
        while(x<40&&row[x]===color)x++
        colors.set(color,(colors.get(color)||'')+'M'+start+' '+y+'h'+(x-start)+'v1h-'+(x-start)+'z')
      }
    }
    return cache[id]='<svg viewBox="0 0 40 40" shape-rendering="crispEdges" aria-hidden="true">'+
      [...colors].map(([c,path])=>'<path fill="#'+c+'" d="'+path+'"/>').join('')+'</svg>'
  }
  let ctx,bus
  function sound(cue,index=0){
    if(ctx?.state!=='running')return
    const t=ctx.currentTime
    function hit(f,to,length,volume,delay=0,shape='triangle'){
      const v=ctx.createOscillator(),gain=ctx.createGain(),start=t+delay
      v.type=shape;v.frequency.setValueAtTime(f,start);v.frequency.exponentialRampToValueAtTime(to,start+length)
      gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(volume,start+.003)
      gain.gain.exponentialRampToValueAtTime(.0001,start+length)
      v.connect(gain).connect(bus);v.start(start);v.stop(start+length+.002)
      v.onended=()=>{v.disconnect();gain.disconnect()}
    }
    if(cue==='open'){hit(170,580,.13,.23);hit(740,1240,.09,.08,.04)}
    if(cue==='tick')hit(680+index*95,340,.055,.12)
    if(cue==='cancel')hit(370,114,.11,.14)
    if(cue==='pick'){hit(420,122,.105,.23);hit(1200,880,.09,.13,.037)}
    if(cue==='arm'){hit(870,870,.09,.14);hit(1170,1170,.09,.14,.12)}
    if(cue==='flash'){hit(1290,140,.19,.3,0,'sawtooth');hit(2040,1870,.68,.054,.03,'sine')}
  }
  return {icon,sound,bind(context,master){ctx=context;bus=master}}
})()
