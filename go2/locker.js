const Locker=(()=>{
  const A=Arsenal,items=A.catalog
  const color=id=>'#'+items[id][6]
  function art(id){
    if(A.guns.includes(id))return GearKit.icon(A.guns.indexOf(id))
    if(A.throws.includes(id))return GearKit.icon(4+A.throws.indexOf(id))
    const [,,,,slot,,tint]=items[id]
    const path=id==='ammo'?'M2 5h3v9H2zM7 3h3v11H7zM12 5h3v9h-3z':
      slot==='head'?'M2 10V6h2V4h8v2h2v4h1v2H1v-2Z':
      slot==='feet'?'M2 4h4v6h2v4H1v-3h1zM10 4h4v6h1v4H9V4z':
      'M2 3h4v2h4V3h4v4h-1v6h-3v1H6v-1H3V7H2Z'
    const trim={
      ammo:'M2 11h3v2H2zM7 11h3v2H7zM12 11h3v2h-3zM3 5h1v4H3zM8 3h1v5H8zM13 5h1v4h-1z',
      cap:'M3 9h12v2H3zM8 5h2v2H8z',helm:'M4 6h2v2H4zM7 4h2v6H7zM2 10h12v1H2z',
      coat:'M4 4h2v3h4V4h2v4H4zM7 8h2v5H7z',
      hide:'M3 10h10v2H3zM4 4h1v4H4zM11 4h1v4h-1z',
      steel:'M2 4h4v2H2zM10 4h4v2h-4zM4 8h8v1H4zM4 10h8v1H4zM5 12h6v1H5z',
      gold:'M2 4h3v3H2zM11 4h3v3h-3zM4 10h2v1h4v-1h2v2h-2v1H6v-1H4z',
      boots:'M2 5h4v2H2zM10 5h4v2h-4zM1 12h7v1H1zM9 12h6v1H9z',
      snow:'M1 9h7v1H1zM9 9h6v1H9zM0 13h8v2H0zM9 13h7v2H9z'
    }
    const detail={gold:'M7 6h2v1h1v2H9v1H7V9H6V7h1z',helm:'M3 11h2v3H3zM11 11h2v3h-2z',
      snow:'M2 11h1v2H2zM5 11h1v2H5zM10 11h1v2h-1zM13 11h1v2h-1z',hide:'M7 10h2v2H7z'}
    return '<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path stroke="#181328" stroke-width="2" fill="#'+(tint||'e8933c')+'" paint-order="stroke" d="'+path+'"/><path fill="#fff1b1" d="'+trim[id]+'"/><path fill="'+(id==='gold'?'#d93059':'#41334b')+'" d="'+(detail[id]||'')+'"/></svg>'
  }
  function costume(rect){
    const {head,body,feet}=A.outfit
    if(head){
      rect(62,5,20,5,'#251935');rect(64,4,16,5,color(head));rect(61,9,22,2,color(head))
      rect(66,5,9,1,'#ffecb4');rect(71,7,3,3,'#ffce4d')
      if(head==='helm')for(const x of [61,80])rect(x,10,3,5,color(head))
    }
    if(body){
      rect(65,24,14,8,'#3f2a40');rect(66,24,12,6,color(body))
      for(const x of [62,77])rect(x,24,5,3,color(body))
      rect(67,25,10,1,'#fff0c1');rect(71,28,2,3,'#ffcb49')
      if(body==='steel'||body==='gold')for(let x=67;x<78;x+=3)rect(x,27,1,2,'#483052')
    }
    if(feet)for(const x of [65,73]){
      rect(x+1,34,5,3,color(feet))
      if(feet==='snow')rect(x-1,39,9,2,'#ffcd77')
    }
  }
  function dress(head,body,legs,mount){
    for(const [id,[,,,,slot,,hex]] of Object.entries(items)){
      const c=parseInt(hex,16),dark=0x39263c,trim=0xffd26b
      if(slot==='head')mount(head,id,({pole,box,bud})=>{
        bud(c,0,.32,0,.46,.217,.43)
        pole(dark,0,.326,0,.468,.066,.433)
        box(trim,0,.34,.438,.098,.103,.034)
        if(id==='cap')box(c,0,.298,.42,.67,.048,.29)
        else for(const sign of [-1,1]){
          box(c,.414*sign,.214,.06,.076,.24,.34)
          box(trim,.416*sign,.133,.066,.087,.036,.35)
          box(0xe4efff,.12*sign,.5,.08,.04,.05,.22)
        }
      })
      if(slot==='body')mount(body,id,({pole,bud,box})=>{
        bud(c,0,0,0,.336,.316,.295)
        pole(dark,0,-.116,0,.339,.084,.307)
        pole(c,0,.151,0,.347,.123,.306)
        box(trim,0,-.105,.305,.114,.082,.046)
        for(const sign of [-1,1]){
          bud(c,sign*.314,.163,0,.12,.12,.172)
          box(trim,sign*.143,.047,.271,.045,.268,.044)
          if(id==='steel'||id==='gold')for(let j=0;j<3;j++)
            box(j===0?trim:dark,sign*.142,.106-j*.082,.293,.224,.022,.021)
        }
        if(id==='coat')box(c,0,-.076,-.251,.536,.42,.076)
      })
      if(slot==='feet')for(const foot of legs)mount(foot,id,({pole,bud,box})=>{
        pole(dark,0,-.22,0,.115,.156,.118)
        pole(c,0,-.15,0,.12,.053,.124)
        bud(c,0,-.264,.043,.15,.094,.184)
        box(dark,0,-.325,.044,.251,.054,.268)
        if(id==='snow'){
          for(const s of [-1,1])box(trim,s*.136,-.337,.07,.032,.04,.577)
          for(let j=0;j<5;j++)box(c,0,-.339,j*.13-.19,.271,.038,.049)
        }
      })
    }
  }
    // Inventory paper doll, independent of the HUD portrait and the WebGL renderer.
    function fitting(canvas){
      let seed=448
      const ctx=canvas.getContext("2d"),rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),w=canvas.width=144,h=canvas.height=44;
      const paint=(x,y,a,b,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.floor(x),Math.floor(y),a,b)};
      const palette={o:"#231932",d:"#6e3241",b:"#984a31",a:"#dd6531",r:"#fd9337",y:"#ffce66",c:"#fff2c6",w:"#fffbe7",m:"#9f2538",p:"#e0413b",s:"#297775"};
      const sprite=(x,y,rows)=>rows.split("/").forEach((row,j)=>[...row].forEach((v,i)=>{if(palette[v])paint(x+i,y+j,1,1,palette[v])}));
      for(let j=0;j<7;j++)paint(0,j*6,w,7,["#776387","#b7718a","#ec8370","#ffab6b","#ffd77b","#598d8b","#215870"][j]);
      for(let j=-6;j<=6;j++){
        const a=Math.round(Math.sqrt(40-j*j));paint(123-a,19+j,2*a,1,"#fff4aa");
      }
      for(let j=0;j<85;j++)paint(rand()*144,6+rand()*18,1+Math.floor(rand()*10),1,"#ffdf942e");
      for(let j=0;j<3;j++)for(let x=0;x<w;x++){
        const a=26+j*4+Math.sin(.19*x+2*j)*2+Math.cos(.08*x+j)*3+rand()*2;
        paint(x,a,1,20,["#b96968","#754765","#333653"][j]);
      }
      for(let j=0;j<36;j++)paint(rand()*144,33+rand()*10,2,1,j%2?"#f69951":"#993d61");
      for(let side of [-1,1])for(let j=0;j<26;j++){
        const x=72+side*(64-5*Math.sin(j/16));paint(x,12+j,3,1,"#302a47");
        for(let k=0;k<6;k++){
          const a=j*(k%2?-.81:.77);
          paint(72+side*64+a,11+Math.sin(k*2)*j*.35+j*j*.025,3,2+(j%3),"#302a47");
        }
      }
      paint(57,39,30,2,"#201e37");paint(60,40,22,2,"#201e37");
      sprite(78,20,"      ooo/     owwco/    owwcco/    owcccyo/   occcyyyo/   ocyyyrao/  oyrrraaao/  orraaaabo/ oaaaaabbo/ oabbbbbo/odbbbddo/ooooooo");
      if(Arsenal.outfit.body==="coat")sprite(61,23,"    ommmmmmmmmo/   ompppppppppmo/   oppppmmpppppo/  omppmmdmmppppmo/  oppmpmdmmppmppo/ omppmpmdmmppmpmo/ opppmpmdmmppmpmmo/omppmppmdmmppmpmpo/oyyyyympppmyyyympo/ oooooyyyyyoooooyyo/      ooooo     oo");
      for(let x of [65,73])sprite(x,31,Arsenal.outfit.feet?" oaaao/ obbbo/ oyyyo/ obbbo/obbbbbo/obbyybo/oyyyyy o/odddddo/ ooooo":" oaaao/ oaaao/ obbbo/ obbbo/occwcco/occccco/oddddo/ oooo");
      sprite(62,21,"   oaaaaaaaaao/  oarbccccbyrao/ orabbccccbbaro/ oabbccccccbbbo/ oabbccccccbbbo/ ocobccccccbooco/ ooobccccccbooo/    obccccbo/    obbbbbbo/    ooooooo");
      sprite(59,5,"   oo              oo/  orro            orro/  oraro  oooooo  oraro/  oaarooyyyyyyyooraaro/  oabroryrryrrrrrorbao/  obbrrrrrrrrrrrrrrbbo/  oarrrrrrrrrrrrrrrrao/ orrrrrrrrrrrrrrrrrrrro/ orrrrrrrrrrrrrrrrrrrro/ orrryyrrrrrrrrrryyrrro/ oarryyyrrrrrrrryyyrrao/ oaaooowrrrrrrrwoooraa o/ oaoowooarrrrraoowooaao/ oacooooccooooccoooocao/  occcccccdddcccccccco/  obccccccco cccccccbo/   obcccccooocccccbo/    oobbccccccccbboo/      oobbbbbbbboo/        oooooooo");
      costume(paint);
    }
  function render(host,shop,loot,save,choose){
    const el=document.createElement('div')
    el.className='locker';host.append(el)
    let selected=shop?'ammo':'club',message=''
    function draw(){
      const owned=Object.keys(items).filter(id=>shop?items[id][1]:A.qty(id))
      const [name,price,count,desc,slot,armor]=items[selected]
      const equipped=slot&&A.outfit[slot]===selected
      const weapon=A.guns.indexOf(selected),bomb=A.throws.indexOf(selected)
      const action=shop?(armor&&A.qty(selected)&&A.state.hp[selected]<armor?'Починить':'Купить')+' · '+price+' ◈':slot?equipped?'Снять':'Надеть':!choose?'':weapon>=0?'Взять в лапы':bomb>=0?'Выбрать':''
      const wallet=Number(loot['Дублон']||0)
      el.innerHTML=`<div class="doll"><canvas aria-label="Кнопик"></canvas>
        <div class="stats">◆ Защита ${A.protection}　◈ ${wallet}</div>
        ${Object.entries(A.slots).map(([k,label])=>{
          const id=A.outfit[k]
          return '<button data-wear="'+k+'" data-id="'+(id||'')+'" '+(!id||shop?'disabled':'')+'>'+(id?art(id)+items[id][0]:label+' · —')+'</button>'
        }).join('')}</div>
        <div class="stock"><strong>${shop?'ТОВАРЫ':'РЮКЗАК'}　·　${owned.length}</strong><div class="tiles">
        ${owned.map(id=>'<button data-id="'+id+'" aria-label="'+items[id][0]+'" aria-pressed="'+(selected===id)+'">'+art(id)+'<small>'+(shop?items[id][1]+'◈':Object.values(A.outfit).includes(id)||A.guns[A.weapon]===id?'✓':A.qty(id))+'</small></button>').join('')}
        ${'<i></i>'.repeat(Math.max(0,12-owned.length))}</div>
        <div class="inspect"><strong>${name}${shop&&count>1?' ×'+count:''}</strong><br>${desc}
        ${armor&&A.qty(selected)?' · Осталось '+A.state.hp[selected]:''}
        ${weapon===1||weapon===3?' · Заряжено '+A.clips[weapon]:''}
        <div role="status">${message}</div>${action?'<button class="use">'+action+'</button>':''}</div></div>`
      const tmp=document.createElement('canvas');fitting(tmp)
      const canvas=el.querySelector('canvas');canvas.width=64;canvas.height=44
      canvas.getContext('2d').drawImage(tmp,40,0,64,44,0,0,64,44)
      for(const b of el.querySelectorAll('[data-id]'))b.onclick=()=>{
        selected=b.dataset.id;message='';GearKit.sound('tick');draw()
      }
      if(!shop)for(const button of el.querySelectorAll('.tiles button')){
        const id=button.dataset.id,slot=items[id][4]
        if(!slot)continue
        const destination=el.querySelector('[data-wear="'+slot+'"]')
        button.onpointerdown=e=>{
          if(e.button!==0)return
          button.setPointerCapture(e.pointerId)
          let ghost
          button.onpointermove=move=>{
            if(!ghost&&Math.hypot(e.clientX-move.clientX,e.clientY-move.clientY)<8)return
            if(!ghost){
              ghost=document.createElement('div');ghost.className='packGhost';ghost.innerHTML=art(id)
              el.append(ghost);destination.classList.add('receiving')
            }
            ghost.style.left=move.clientX+'px';ghost.style.top=move.clientY+'px'
          }
          button.onpointerup=button.onlostpointercapture=button.onpointercancel=end=>{
            button.onpointermove=button.onpointerup=button.onlostpointercapture=button.onpointercancel=null
            if(!ghost)return
            ghost.remove();destination.classList.remove('receiving')
            const r=destination.getBoundingClientRect()
            if(end.type==='pointerup'&&end.clientX>=r.left&&end.clientX<=r.right&&end.clientY>=r.top&&end.clientY<=r.bottom){
              if(A.outfit[slot]!==id)A.wear(id)
              selected=id;message='';GearKit.sound('open');draw()
            }
          }
        }
      }
      if(action)el.querySelector('.use').onclick=()=>{
        if(shop){
          const cost=A.buy(selected,wallet)
          if(cost){loot['Дублон']=wallet-cost;save();message='В рюкзаке · '+A.qty(selected)}
          else message=wallet<price?'Не хватает дублонов':'Уже есть'
        }else if(slot)A.wear(selected)
        else if(weapon>=0){A.pick(weapon);message='Оружие выбрано'}
        else{choose(bomb);message='Выбрано для броска'}
        GearKit.sound('open');draw()
      }
    }
    draw()
    if(!shop){
      const other=document.createElement('div')
      other.className='stats'
      other.textContent=Object.entries(loot).filter(([id,n])=>n&&id!=='Дублон').map(([id,n])=>id+' ×'+n).join(' · ')
      host.append(other)
      const hint=document.createElement('small')
      hint.className='kitHint'
      hint.textContent=choose?'Перетащи одежду в ячейку или выбери вещь и нажми «Надеть». Лавки — у пирса Ракушек, в Лесном Стане и Кедровом Звоне.':'Оружие пригодится на острове. Одежду можно менять уже сейчас.'
      host.append(hint)
    }
  }
  function world(T,scene,art,floor,sites,cedar,shore,bag){
    const group=new T.Group();scene.add(group)
    const button=document.createElement('button')
    button.id='supply';button.hidden=true;document.getElementById('southBeachHud').append(button)
    const models={}
    for(const type of ['chest','barrel','cache','shop','drop'])models[type]=art(({box,pole})=>{
      const iron=0x3d3040,gold=0xffc457,wood=0xb46737
      if(type==='barrel'){
        pole(wood,0,.48,0,.39,.96,.39)
        for(const y of [.12,.76,.95])pole(iron,0,y,0,.408,.075,.408)
        pole(gold,.14,.98,0,.068,.07,.068)
      }else if(type==='shop'){
        box(wood,0,.48,0,2.4,.95,1.1)
        for(const s of [-1,1])box(iron,s*1.08,1.65,-.38,.118,1.6,.118)
        for(let i=-3;i<=3;i++){
          const color=i%2?0xffdc83:0xc53c43
          box(color,i*.4,2.38,0,.41,.13,1.82);box(color,i*.4,2.23,.86,.41,.27,.11)
          if(i) pole(i%2?gold:0x5cd6aa,i*.23,1.04,.18,.115,.22,.115)
        }
        box(iron,0,.56,.58,.68,.63,.1);pole(gold,0,1.3,0,.32,.11,.32)
        box(gold,0,.56,.65,.32,.32,.1)
      }else{
        box(type==='cache'?0x58694b:wood,0,.36,0,1.18,.69,.76)
        box(iron,0,.48,0,1.22,.095,.8)
        for(const s of [-1,1])box(iron,s*.415,.36,0,.105,.74,.81)
        box(gold,0,.49,.42,.19,.225,.07)
        box(gold,0,.73,0,.34,.037,.24)
      }
    })
    const entries=[]
    function place(id,type,x,z,items,y=floor(x,z),room=false){
      if(A.state.opened[id])return
      const mesh=models[type].clone()
      mesh.position.set(x,y,z);mesh.castShadow=true
      if(type==='drop')mesh.scale.setScalar(.52)
      group.add(mesh);entries.push({id,type,mesh,items,room})
    }
    function near(id,type,[x,z],dx,dz,items){place(id,type,x+dx,z+dz,items)}
    near('quay','shop',sites.port,2,0)
    near('wood','shop',sites.camp,3,0)
    place('north','shop',cedar.X+31,cedar.Z+3,null)
    const stashes=[
      ['beach',7,-4,{ammo:12,cap:1}],['camp',-4,2,{frag:1,ammo:18}],
      ['marsh',3,1,{boots:1,smoke:1}],['sands',-3,1,{steel:1,ammo:24}],
      ['landing',2,2,{gold:1,c4:1}],['port',-3,-2,{ammo:20,fire:1}],
      ['fire',2,-3,{hide:1,ammo:16}],['west',0,-4,{flash:2,ammo:12}],
      ['noon',3,0,{helm:1,ammo:24}],['boat',-1,0,{fire:2,smoke:1}]]
    stashes.forEach(([site,x,z,items],i)=>near(site,['barrel','chest','cache'][i%3],sites[site],x,z,items))
    for(const [i,x] of [1010,1047,1122,1150].entries())place('coast'+i,'barrel',x,shore(x)-6,[{fire:1},{boots:1},{coat:1},{smoke:1}][i])
    place('pass','chest',cedar.X+25,cedar.Z+15,{snow:1,ammo:20})
    place('peak','cache',880,1905,{helm:1,flash:2})
    place('forest','chest',1104,2213,{pistol:1,ammo:17})
    let target,enabled=false,inside=false
    A.drop=enemy=>{
      const p=enemy.p||enemy.root.position
      const loot=enemy.air?{smoke:1}:Math.random()<.22?{frag:1}:{ammo:4+Math.floor(Math.random()*7)}
      const drops=entries.filter(a=>a.type==='drop')
      if(drops.length>=32)remove(drops[0])
      place(null,'drop',p.x,p.z,loot,inside?p.y:floor(p.x,p.z),inside)
    }
    function remove(item){group.remove(item.mesh);entries.splice(entries.indexOf(item),1)}
    function take(){
      if(!enabled||!target||document.querySelector('dialog[open]')||!document.getElementById('southMenu').hidden)return
      if(target.type==='shop')return bag(true)
      if(target.id)A.state.opened[target.id]=true
      A.collect(target.items);GearKit.sound('open')
      remove(target);target=null;button.hidden=true
    }
    button.onclick=take
    addEventListener('keydown',e=>{if(e.code==='KeyF'&&!e.repeat&&!e.altKey&&!e.ctrlKey)take()})
    return (p,on,room)=>{
      inside=!!room;enabled=on;target=null
      let min=Infinity
      for(const entry of entries){
        const q=entry.mesh.position,d=Math.hypot(p.x-q.x,p.z-q.z)
        const shop=entry.type==='shop'
        entry.mesh.visible=entry.room===inside&&d<140
        if(on&&entry.mesh.visible&&Math.abs(q.y-p.y)<3&&d<(shop?4:2.4)&&d<min){target=entry;min=d}
      }
      button.hidden=!target
      if(target){
        const text='F · '+({shop:'Торговать',chest:'Открыть сундук',drop:'Подобрать',barrel:'Осмотреть бочку',cache:'Открыть тайник'})[target.type]
        if(button.textContent!==text)button.textContent=text
      }
    }
  }
  function winter(avatar,mount,pause){
    const layers=[]
    dress(avatar.head,avatar.body,avatar.legs,(parent,id,build)=>{
      const mesh=mount(parent,build)
      layers.push([mesh,id])
    })
    A.changed=()=>{for(const [mesh,id] of layers)mesh.visible=A.outfit[items[id][4]]===id}
    A.changed()
    const portrait=document.getElementById('portrait')
    portrait.setAttribute('role','button');portrait.tabIndex=0
    portrait.setAttribute('aria-label','Рюкзак Кнопика')
    function open(){
      if(document.querySelector('dialog[open]')||document.body.classList.contains('sailing'))return
      pause(true)
      const dialog=document.createElement('dialog')
      dialog.id='folio';dialog.className='satchel'
      dialog.innerHTML='<div class="bar">КНОПИК<button aria-label="Закрыть">×</button></div><div class="pack"></div>'
      document.body.append(dialog)
      dialog.onclose=()=>{dialog.remove();pause(false)}
      dialog.querySelector('button').onclick=()=>dialog.close()
      render(dialog.querySelector('.pack'),false,{},null,null)
      dialog.showModal()
    }
    portrait.onclick=open
    addEventListener('keydown',e=>{
      const dialog=document.getElementById('folio')
      if(dialog){e.stopImmediatePropagation();if(e.code==='KeyI')dialog.close()}
      else if(!e.repeat&&(e.code==='KeyI'||e.target===portrait&&e.key==='Enter'))open()
    },true)
  }
  return {dress,render,world,winter}
})()
