// The Black Tide. All payouts include the stake. Settle once, before animating.
const RedAce=(()=>{
  const bets=[1,3,5],sectors=[0,2,0,0,3,0,2,0,2,0,0,2]
  const gold='#ffda83',cream='#fff0ce',pink='#ff7286',aqua='#81ffcf'
  const names=['Три рифа','Фортуна','Две кости','Найди туза']
  const rules=['Пара ×1   Три ×5','По стрелке','×2   7 проигрыш','Туз ×3']
  function roll(id,choice,random=Math.random){
    const pick=n=>Math.floor(random()*n)
    if(id===0){
      const values=[pick(4),pick(4),pick(4)]
      return {values,pay:[0,5,1,0][new Set(values).size]}
    }
    if(id===1){const n=pick(12);return {values:[n],pay:sectors[n]}}
    if(id===2){
      const a=1+pick(6),b=1+pick(6)
      return {values:[a,b],pay:(choice===0?a+b<7:a+b>7)?2:0}
    }
    const ace=pick(4)
    return {values:[ace],pay:choice===ace?3:0}
  }
  function settle(wallet,save,id,choice,bet,random){
    const before=wallet.Дублон??0
    if(!bets.includes(bet)||!Number.isSafeInteger(before)||before<bet)return null
    const result=roll(id,choice,random)
    const after=before+bet*(result.pay-1)
    if(!Number.isSafeInteger(after))throw Error('Баланс')
    wallet.Дублон=after
    try{save()}catch(error){wallet.Дублон=before;throw error}
    return result
  }
  function build(T){
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.05,60)
    const {sin,cos,PI}=Math,tau=PI*2
    const ink=0x181020,wood=0x522635,red=0xb72745,brass=0xc68846,green=0x136458
    const materials=new Map(),cube=new T.BoxGeometry(),plane=new T.PlaneGeometry()
    const hit=[],stations=[],lamps=[]
    function add(parent,obj,x,y,z){parent.add(obj);obj.position.set(x,y,z);return obj}
    const group=(parent,x=0,y=0,z=0)=>add(parent,new T.Group(),x,y,z)
    function box(root,c,x,y,z,w,h,d,lit=false){
      const key=c+(lit?0x1000000:0)
      if(!materials.has(key))materials.set(key,lit?new T.MeshBasicMaterial({color:c,toneMapped:false}):new T.MeshStandardMaterial({color:c,roughness:.65,metalness:c===brass?.4:.05}))
      const o=add(root,new T.Mesh(cube,materials.get(key)),x,y,z)
      o.scale.set(w,h,d);return o
    }
    function button(o,id,action){o.userData={id,action};hit.push(o);return o}
    // Every inscription is a texture on the cabinet, including its balance display.
    function plate(parent,x,y,z,w,h,str,fg=cream,bg='#251426'){
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
      canvas.width=Math.ceil(w*150);canvas.height=Math.ceil(h*150)
      const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
      map.magFilter=T.NearestFilter
      const o=add(parent,new T.Mesh(plane,new T.MeshBasicMaterial({map,toneMapped:false})),x,y,z)
      o.scale.set(w,h,1)
      o.write=(text,color=fg,base=bg)=>{
        const W=canvas.width,H=canvas.height
        ctx.fillStyle=base;ctx.fillRect(0,0,W,H)
        ctx.textAlign='center';ctx.textBaseline='middle'
        ctx.font=Math.floor(H*.63)+'px Tiny, monospace'
        ctx.fillStyle=color;ctx.fillText(text,W/2,H*.53,W*.94)
        map.needsUpdate=true
      }
      o.write(str);return o
    }
    // Local +Z points out of each panel, whether vertical or on a felt table.
    const barrel=new T.CylinderGeometry(1,1,1,24).rotateX(PI/2)
    const sphere=new T.SphereGeometry(1,20,12)
    function metal(root,c,x,y,z,r,d,lit=false){
      const o=box(root,c,x,y,z,r,r,d,lit);o.geometry=barrel;return o
    }
    function ball(root,c,x,y,z,r,lit=false){
      const o=box(root,c,x,y,z,r,r,r,lit);o.geometry=sphere;return o
    }
    function art(parent,x,y,z,w,h,paint,lit=true){
      const canvas=document.createElement('canvas')
      canvas.width=Math.round(w*220);canvas.height=Math.round(h*220)
      const ctx=canvas.getContext('2d')
      ctx.scale(canvas.width/100,canvas.height/100);paint(ctx)
      const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
      const type=lit?T.MeshBasicMaterial:T.MeshLambertMaterial
      const m=add(parent,new T.Mesh(plane,new type({map,transparent:true,depthWrite:false,toneMapped:false})),x,y,z)
      m.scale.set(w,h,1);return m
    }
    function aura(root,x,y,z,w,h,tint,strength=.5){
      const glow=art(root,x,y,z,w,h,ctx=>{
        const g=ctx.createRadialGradient(50,50,0,50,50,50)
        g.addColorStop(0,tint);g.addColorStop(.45,tint+'57');g.addColorStop(1,tint+'00')
        ctx.fillStyle=g;ctx.fillRect(0,0,100,100)
      })
      glow.material.blending=T.AdditiveBlending;glow.material.opacity=strength
      return glow
    }
    function type(ctx,s,x,y,n,color,font='Tiny,monospace'){
      ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.font='bold '+n+'px '+font;ctx.fillText(s,x,y,93)
    }
    const black=0x100c19,bronze=0x743c26,gilt=0xffc674
    function arrow(parent,x,y,z,angle,scale,color){
      const shape=new T.Shape()
      shape.moveTo(-.5,.4);shape.lineTo(.5,.4);shape.lineTo(0,-.55);shape.closePath()
      const o=box(parent,color,x,y,z,scale,scale,1,true)
      o.geometry=new T.ExtrudeGeometry(shape,{depth:.025,bevelEnabled:false})
      o.rotation.z=angle;return o
    }
    function target(parent,id,action,x,y,z,w,h){
      const proxy=button(box(parent,ink,x,y,z,w,h,.12),id,action)
      proxy.visible=false;return proxy
    }
    function enamel(root,x,y,z,r,color,word){
      metal(root,black,x,y-.036,z,r+.045,.07)
      metal(root,brass,x,y,z+.035,r+.02,.08)
      metal(root,black,x,y,z+.085,r,.035)
      const key=group(root,x,y,z+.106)
      metal(key,color,0,0,.03,r*.91,.09)
      metal(key,color,0,0,.079,r*.82,.018,true)
      art(key,0,0,.09,r*1.52,r*1.52,ctx=>{
        ctx.strokeStyle='#ffffff88';ctx.lineWidth=4
        ctx.beginPath();ctx.arc(50,50,49,3.8,5.5);ctx.stroke()
        type(ctx,word,50,52,word.length>2?38:61,cream)
      })
      return key
    }
    function instrument(root,x,y,w,label){
      box(root,bronze,x,y,.482,w+.07,.362,.105)
      box(root,black,x,y,.542,w+.03,.329,.046)
      const o=plate(root,x,y,.57,w,.298,'',aqua,'#081619')
      const ctx=o.material.map.image.getContext('2d')
      const W=ctx.canvas.width,H=ctx.canvas.height
      o.write=(text,color=aqua)=>{
        ctx.fillStyle='#061116';ctx.fillRect(0,0,W,H)
        ctx.textAlign='center';ctx.textBaseline='middle'
        ctx.font='14px Tiny,monospace';ctx.fillStyle='#b9aa89'
        ctx.fillText(label,W/2,9,W*.95)
        ctx.font='24px Tiny,monospace';ctx.fillStyle=ctx.shadowColor=color;ctx.shadowBlur=6
        ctx.fillText(text,W/2,30,W*.94);ctx.shadowBlur=0
        ctx.fillStyle='#05091333';for(let i=0;i<H;i+=3)ctx.fillRect(0,i,W,1)
        o.material.map.needsUpdate=true
      }
      return o
    }
    function consoleDeck(a){
      const {id,root}=a
      // Bakelite face, bevelled display glasses and a sloping stake selector.
      box(root,bronze,0,.73,.32,3.05,1.42,.23)
      box(root,0x211c29,0,.75,.45,2.96,1.35,.067)
      a.bank=instrument(root,-1.02,1.26,.815,'ДУБЛОНЫ')
      a.stake=instrument(root,-.289,1.26,.49,'СТАВКА')
      a.info=instrument(root,.735,1.26,1.34,id===1?'ФОРТУНА':'ВЫПЛАТА')
      a.info.write(rules[id])
      const shelf=group(root,0,.834,.53)
      shelf.rotation.x=-.37
      box(shelf,black,0,0,0,2.93,.48,.23)
      box(shelf,0x522733,0,0,.099,2.9,.452,.076)
      const colors=[0x147f7a,0x963343,0x654191]
      a.chips=bets.map((bet,i)=>{
        const x=(i-1)*.52
        metal(shelf,black,x,-.02,.16,.222,.034)
        const ring=metal(shelf,0xffd865,x,0,.183,.212,.025,true)
        const cap=group(shelf,x,0,.197)
        metal(cap,colors[i],0,0,.032,.184,.078)
        art(cap,0,0,.073,.363,.363,ctx=>{
          ctx.strokeStyle=cream;ctx.lineWidth=4
          ctx.beginPath();ctx.arc(50,50,33,0,tau);ctx.stroke()
          ctx.translate(50,50)
          for(let j=0;j<8;j++){ctx.fillStyle=cream;ctx.fillRect(-6,-49,12,11);ctx.rotate(PI/4)}
          type(ctx,bet,0,2,52,cream)
        })
        target(shelf,id,'stake'+i,x,0,.28,.478,.44)
        return {cap,ring}
      })
      for(const side of [-1,1]){
        for(let i=0;i<6;i++)box(shelf,black,side*(.91+i*.079),0,.15,.046,.263,.034)
        metal(shelf,brass,side*1.39,0,.158,.031,.011)
        box(root,brass,side*1.214,.32,.49,.43,.439,.052)
        box(root,black,side*1.214,.32,.535,.331,.358,.04)
        for(let j=0;j<4;j++)box(root,0x775042,side*1.214,.19+j*.08,.569,.28,.024,.016)
      }
      box(root,black,0,.34,.503,1.872,.48,.056)
      box(root,bronze,0,.488,.54,.91,.112,.046)
      box(root,black,0,.48,.576,.81,.065,.028)
      box(root,brass,0,.115,.712,1.947,.064,.525)
      box(root,bronze,0,.16,.967,1.952,.107,.041)
      box(root,gilt,0,.212,.967,1.955,.018,.055)
      for(const s of [-1,1])box(root,brass,s*.952,.216,.702,.058,.19,.542)
      a.back=enamel(root,-1.255,3.16,.452,.171,0x993640,'←')
      target(root,id,'back',-1.255,3.16,.676,.48,.49)
    }
    function reels(a){
      const {root}=a
      box(root,black,0,2.182,.374,2.58,1.26,.19)
      for(let j=-1;j<=1;j++){
        const drum=group(root,j*.782,2.169,.336);a.parts.push(drum)
        for(let k=0;k<8;k++){
          const angle=k*PI/4
          const tile=art(drum,0,-.574*sin(angle),.574*cos(angle),.737,.482,ctx=>{
            const g=ctx.createLinearGradient(0,0,100,0)
            g.addColorStop(0,'#c7a779');g.addColorStop(.12,'#ffecbb');g.addColorStop(.76,'#fffada');g.addColorStop(1,'#bda57d')
            ctx.fillStyle=g;ctx.fillRect(0,0,100,100)
            ctx.scale(.68,1)
            const mark=['♦','7','♣','★'][k%4],color=['#df2747','#dc4128','#117665','#e29712'][k%4]
            type(ctx,mark,75,58,87,'#52182c','serif')
            type(ctx,mark,73,52,87,color,'serif')
          })
          tile.rotation.x=angle
        }
      }
      for(const side of [-1,1]){
        box(root,brass,side*1.183,2.169,.704,.058,1.27,.433)
        box(root,brass,side*.388,2.169,.901,.047,1.21,.068)
        for(const y of [1.579,2.761]){
          box(root,bronze,0,y,.76,2.47,.113,.442)
          box(root,gilt,0,y,.987,2.44,.026,.008,true)
        }
        arrow(root,side*1.235,2.17,1.007,side===1?-PI/2:PI/2,.196,0xff5245)
      }
      // The handle pivots around a real side-mounted shaft.
      const lever=a.lever=group(root,1.435,1.82,.74)
      metal(root,brass,1.435,1.82,.552,.177,.48)
      box(lever,gilt,0,.354,0,.074,.71,.084)
      ball(lever,0xd91329,0,.777,0,.169)
      ball(lever,0xffdac4,-.052,.851,.127,.036,true)
      a.tip=arrow(root,1.435,2.923,.78,0,.154,0xffde74)
      target(root,0,0,1.43,2.363,.986,.52,.985)
      target(root,0,0,0,2.16,1,2.35,1.12)
    }
    function fortune(a){
      const {root}=a
      const y=2.302
      metal(root,bronze,0,y,.384,.959,.22)
      metal(root,gilt,0,y,.503,.921,.062)
      const wheel=group(root,0,y,.548);a.parts.push(wheel)
      metal(wheel,ink,0,0,0,.881,.067)
      art(wheel,0,0,.04,1.73,1.73,ctx=>{
        ctx.translate(50,50)
        for(const n of sectors){
          ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,49,-7*PI/12,-5*PI/12);ctx.closePath()
          ctx.fillStyle=n===3?'#ed9e26':n?'#117763':'#a3213a';ctx.fill()
          ctx.strokeStyle='#ffcb77';ctx.lineWidth=.67;ctx.stroke()
          type(ctx,n,0,-34,15,cream)
          ctx.rotate(PI/6)
        }
      })
      for(let j=0;j<12;j++){
        const angle=(j+.5)*PI/6
        metal(wheel,gilt,.824*sin(angle),.824*cos(angle),.092,.038,.112)
      }
      for(const [color,z,r] of [[brass,.097,.225],[ink,.144,.171],[gilt,.181,.108]])metal(wheel,color,0,0,z,r,.092)
      a.pointer=group(root,0,3.234,.756)
      arrow(a.pointer,0,-.127,0,0,.242,0xffe6a3)
      metal(a.pointer,red,0,0,.035,.086,.055)
      target(root,1,0,0,y,.85,1.8,1.87)
      for(const side of [-1,1]){
        for(let j=0;j<3;j++)arrow(root,side*1.17,1.88+j*.294,.447,side<0?PI/2:-PI/2,.145,0xf5bd58)
      }
    }
    scene.background=new T.Color(0x140e1b)
    scene.add(new T.HemisphereLight(0xffdfcb,0x966886,1.52))
    add(scene,new T.DirectionalLight(0xffe6c6,1.6),2,6,5)
    box(scene,ink,0,2,-1.35,21,7,.3)
    for(let i=0;i<14;i++)for(let j=-9;j<=9;j++)
      box(scene,[0x622b32,0x542837,0x71333a,0x442438][(i*7+j*j)%4],j*1.1+(i%2)*.55,i*.39,-1.15,1.07,.364,.13)
    for(let i=-12;i<=12;i++)box(scene,i%2?0x361c2a:0x492635,i*.78,-.086,3,.77,.15,9)
    box(scene,0x761b36,0,.012,2,14,.028,2.9)
    for(const z of [.66,3.32])box(scene,brass,0,.03,z,14,.01,.05)
    for(let i=-13;i<=13;i++)box(scene,0xa45643,i*.5,.034,3.1,.16,.012,.16).rotation.y=.785
    // A woven runner, with the feet of each cabinet shading the pile.
    for(let i=-5;i<=5;i++){
      const rug=art(scene,i*1.25,.032,1.81,1.25,2.24,ctx=>{
        ctx.scale(1,.56)
        ctx.strokeStyle='#e99c534a';ctx.lineWidth=1.5
        for(let j=0;j<2;j++){
          ctx.save();ctx.translate(50,45+j*89);ctx.rotate(PI/4)
          for(const d of [29,23,9])ctx.strokeRect(-d,-d,2*d,2*d)
          ctx.restore()
        }
      })
      rug.rotation.x=-PI/2
    }
    for(let i=0;i<4;i++){
      const shadow=art(scene,(i-1.5)*3.48,.044,i<2?.68:1.75,4.96,i<2?2.54:4.34,ctx=>{
        const g=ctx.createRadialGradient(50,50,12,50,50,50)
        g.addColorStop(0,'#0e0511ee');g.addColorStop(1,'#0e051100')
        ctx.fillStyle=g;ctx.fillRect(0,0,100,100)
      })
      shadow.rotation.x=-PI/2
    }
    for(const y of [3.94,4.14,4.85])box(scene,brass,0,y,-.8,19,.085,.12)
    for(const side of [-1,1]){
      box(scene,wood,side*7.61,2.3,1,.4,5,5)
      for(let i=0;i<7;i++)box(scene,i%2?0x882044:0x550f32,side*(7.24+i*.15),2.27,-.44+.15*cos(i*3),.2,4.6,.38)
      for(let i=0;i<4;i++)box(scene,brass,side*7.13,1.54+i*.07,-.12,.8,.04,.055)
    }
    for(let i=-2;i<=2;i++){
      if(i===0)continue
      const x=i*3.48
      box(scene,wood,x,2.35,-.73,.19,4.7,.3)
      box(scene,brass,x,4.55,.1,.036,1.42,.036)
      for(let j=0;j<4;j++)box(scene,j===2?brass:green,x,3.96-j*.084,.1,.24+j*.18,.092,.32+j*.15)
      aura(scene,x,3.473,.568,2.32,1.72,'#ff9b39',.46)
      lamps.push(box(scene,0xffc270,x,3.58,.1,.42,.14,.42,true))
      if(i%2)add(scene,new T.PointLight(i<0?0xff5634:0x31ffdb,12,7,1.65),x,3.47,1.3)
    }
    box(scene,brass,0,4.1,-.38,5.84,.85,.14)
    plate(scene,0,4.1,-.3,5.72,.74,'♦  ЧЁРНЫЙ ПРИЛИВ  ♦',pink,'#2c1022')
    const leave=group(scene,5.25,4.14,-.38)
    button(plate(leave,0,0,.06,2.6,.62,'↑  НАВЕРХ',gold,'#36182a'),-1,'back')
    box(leave,brass,0,0,0,2.68,.7,.08)
    function felt(a){
      const {id,root}=a
      // Raised walnut bumpers and stitched baize.
      art(root,0,2.38,.354,2.845,1.90,ctx=>{
        ctx.fillStyle=id===2?'#15554c':'#284368';ctx.fillRect(0,0,100,100)
        for(let i=0;i<10000;i++){
          ctx.fillStyle=i%2?'#f7f4ce14':'#06092412'
          ctx.fillRect((i*73.71)%100,(i*i*1.643)%100,.25,.35)
        }
        ctx.strokeStyle='#e4c57f';ctx.lineWidth=.28
        for(const x of [3,4.3])ctx.strokeRect(x,x,100-2*x,100-2*x)
        ctx.beginPath();ctx.ellipse(50,54,38,29,0,0,tau);ctx.stroke()
        type(ctx,'♦   '+names[id].toUpperCase()+'   ♦',50,14,10,'#ffdea4')
      },false)
      for(const side of [-1,1]){
        box(root,wood,side*1.43,2.39,.38,.16,2,.19)
        box(root,brass,side*1.35,2.39,.46,.017,1.99,.052)
        for(let j=0;j<6;j++)metal(root,gilt,side*1.434,1.55+j*.33,.477,.026,.015)
      }
      if(id===2){
        a.pads=[]
        for(const side of [-1,1]){
          const die=group(root,side*.469,2.482,.668);a.parts.push(die)
          box(die,0xffe6bc,0,0,0,.603,.603,.603)
          for(let n=1;n<=6;n++){
            const face=group(die)
            if(n<=4)face.rotation.y=(n-1)*PI/2
            else face.rotation.x=(n===5?1:-1)*PI/2
            const pips=n%2?[[0,0]]:[]
            if(n>1)pips.push([-1,1],[1,-1])
            if(n>3)pips.push([-1,-1],[1,1])
            if(n===6)pips.push([-1,0],[1,0])
            for(const [x,y] of pips)metal(face,n===1?red:ink,x*.161,y*.161,.305,n===1?.069:.043,.012)
          }
          a.pads.push(enamel(root,side*.53,1.806,.417,.263,side<0?0xc43342:0x107971,side<0?'2–6':'8–12'))
          target(root,id,side<0?0:1,side*.53,1.806,.687,.75,.55)
        }
      }else{
        for(let j=0;j<4;j++){
          const card=group(root,(j-1.5)*.636,2.253,.402);a.parts.push(card)
          card.rotation.z=(1.5-j)*.064
          button(box(card,0xecc88a,0,0,0,.58,.963,.039),id,j)
          art(card,0,0,.021,.556,.936,c=>{
            c.fillStyle='#ffedcd';c.fillRect(0,0,100,100)
            c.fillStyle='#871935';c.fillRect(4,3,92,94)
            c.strokeStyle='#ffaf69';c.lineWidth=.8
            for(let u=0;u<2;u++){
              c.beginPath()
              for(let i=-100;i<100;i+=12){c.moveTo(i,0);c.lineTo(i+100,100)}
              c.stroke();c.translate(100,0);c.scale(-1,1)
            }
            c.fillStyle='#711430';c.beginPath();c.arc(50,50,24,0,tau);c.fill()
            type(c,'♦',50,50,34,gold,'serif')
          })
          const face=plate(card,0,0,-.021,.557,.94,'',pink,'#fff0cf')
          face.rotation.y=PI;card.face=face
        }
      }
    }
    const sparks=group(scene)
    const tokens=Array.from({length:25},()=>{
      const coin=group(sparks)
      metal(coin,0xffac20,0,0,0,.089,.034,true)
      for(const d of [-1,1]){
        metal(coin,0xb55a12,0,0,.019*d,.068,.007,true)
        box(coin,0xffe080,0,0,.026*d,.068,.068,.012,true).rotation.z=PI/4
      }
      coin.visible=false;return coin
    })
    for(let id=0;id<4;id++){
      const root=group(scene,(id-1.5)*3.48),paint=[0x98253b,0x134951,green,0x702e5e][id]
      const a={root,id,parts:[],bulbs:[]};stations.push(a)
      if(id>=2){
        root.position.set(root.position.x,.473,2.39)
        root.rotation.x=-1.145
        for(const side of [-1,1]){
          box(scene,wood,root.position.x+side*1.25,.42,1.75,.22,.85,.23)
          box(scene,brass,root.position.x+side*1.25,.13,1.75,.26,.12,.27)
        }
        box(scene,wood,root.position.x,2.55,-.77,3.18,.16,.58)
        for(let j=0;j<9;j++){
          const x=root.position.x-1.28+j*.32,h=.36+.14*(1+sin(j*3.74))
          box(scene,j%3?green:red,x,2.63+h/2,-.68,.21,h,.22)
          box(scene,brass,x,2.68+h,-.68,.102,.15,.11)
          box(scene,0xf5c778,x,2.81,-.56,.158,.17,.02)
        }
      }
      box(root,ink,0,1.67,-.26,3.01,3.33,1)
      box(root,paint,0,1.67,.18,2.98,3.26,.28)
      if(id<2){
        for(let i=0;i<4;i++){
          const color=i%2?paint:bronze
          box(root,color,0,3.32+i*.06,.144,3.08-.32*i,.085,.68)
        }
        for(const side of [-1,1]){
          box(root,brass,side*1.494,1.64,.29,.076,3.29,.125)
          box(root,bronze,side*1.407,2.271,.353,.114,1.67,.108)
          for(let i=0;i<10;i++){
            const light=ball(root,0xffdf8b,side*1.407,1.568+i*.16,.425,.048,true)
            light.off=materials.get(bronze);light.on=light.material
            a.bulbs.push(light)
          }
        }
        aura(root,0,2.62,.36,3.12,2.1,id?'#19dbc8':'#ff6238',.22)
        box(root,brass,0,3.125,.36,id?1.95:2.17,.415,.105)
        if(!id)plate(root,0,3.127,.428,2.084,.35,'★  ТРИ РИФА  ★',cream,'#871533')
        for(const y of [.07,1.467,3.348])box(root,brass,0,y,.31,3.048,.052,.23)
      }
      consoleDeck(a)
      if(id===0)reels(a)
      else if(id===1)fortune(a)
      else felt(a)
      target(root,id,'focus',0,1.71,.56,3.22,3.38)
    }
    // Batch the brickwork, trim, bottles and cabinets. Keep the moving parts
    // and the independent picking volumes out of the static instance buffers.
    for(const parent of [scene,...stations.map(a=>a.root)]){
      const batches=new Map()
      for(const obj of parent.children){
        if(obj.geometry!==cube||!obj.visible||lamps.includes(obj))continue
        if(!batches.has(obj.material))batches.set(obj.material,[])
        batches.get(obj.material).push(obj)
      }
      for(const [material,objects] of batches){
        if(objects.length<3)continue
        const batch=new T.InstancedMesh(cube,material,objects.length)
        objects.forEach((obj,i)=>{obj.updateMatrix();batch.setMatrixAt(i,obj.matrix);parent.remove(obj)})
        parent.add(batch)
      }
    }
    scene.add(camera)
    const vignette=art(camera,0,0,-.08,1,.6,ctx=>{
      const g=ctx.createRadialGradient(50,50,16,50,50,54)
      g.addColorStop(0,'#0c051400');g.addColorStop(.52,'#0c05144d');g.addColorStop(1,'#0c0514eb')
      ctx.fillStyle=g;ctx.fillRect(0,0,100,100)
    })
    vignette.material.map.magFilter=T.LinearFilter
    vignette.renderOrder=10
    return {scene,camera,hit,stations,lamps,leave,tokens,sparks,vignette}
  }
  function open(T,renderer,wallet,save,finish,sound){
    const {scene,camera,hit,stations,lamps,leave,tokens,sparks,vignette}=build(T)
    const surface=document.createElement('div')
    surface.style.cssText='position:fixed;inset:0;z-index:3400;touch-action:none;cursor:pointer;background:#100b19;outline:none'
    surface.tabIndex=0;surface.setAttribute('aria-label','Чёрный прилив. 1–4 — выбор, плюс и минус — ставка, Escape — назад')
    document.body.classList.add('landing');document.body.append(surface);surface.focus()
    const ray=new T.Raycaster(),pointer=new T.Vector2(),eye=new T.Vector3(),aim=new T.Vector3()
    let selected=-1,zoom=0,bet=0,round=null,age=0,closing=false,fade=1,depart=false
    const {sin,cos}=Math,tau=Math.PI*2,ease=u=>u*u*(3-2*u)
    let payout=null,pressed=-1,pressTime=0,redeal=0
    const coins=()=>wallet.Дублон||0
    function update(){
      for(const a of stations){
        a.stake.write(bets[bet],gold)
        a.chips.forEach(({ring},i)=>ring.visible=i===bet)
        a.bank.write(coins())
        a.back.visible=a.id===selected
      }
    }
    function play(choice){
      const a=stations[selected],id=a.id
      if(!Number.isInteger(choice)||choice<0||choice>=[1,1,2,4][id])return
      let result
      try{result=settle(wallet,save,id,choice,bets[bet])}
      catch{a.info.write('Ставка отменена',pink);return}
      if(!result){a.info.write('Не хватает дублонов',pink);return}
      round={...result,choice,time:0,duration:[2.15,2.4,1.56,1.4][id],start:a.parts.map(o=>o.rotation.clone())}
      payout=null
      tokens.forEach(o=>o.visible=false)
      a.bank.write(coins()-bets[bet]*result.pay)
      a.info.write(id===2?(choice?'Сумма 8 – 12':'Сумма 2 – 6'):'•  •  •',gold)
      sound('action4',.85)
    }
    function animate(a,dt){
      const r=round
      r.time+=dt
      if(a.lever)a.lever.rotation.x=1.85*Math.sin(Math.PI*Math.min(1,r.time/.6))
      if(a.pads)a.pads[r.choice].position.z=.523-.085*Math.sin(Math.PI*Math.min(1,r.time/.32))
      const t=Math.min(1,r.time/r.duration),u=1-(1-t)**3
      a.parts.forEach((o,j)=>{
        const start=r.start[j],v=r.values[j]
        if(a.id===0){
          const q=Math.min(1,r.time/(1.35+.4*j))
          const end=Math.floor(start.x/tau-2)*tau-v*tau/8
          o.rotation.x=start.x+(end-start.x)*(1-(1-q)**3)
          if(q===1&&!o.stopped){sound('action4',.85+j*.13);o.stopped=true}
          if(q<1)o.stopped=false
        }else if(a.id===1){
          const end=(Math.ceil(start.z/tau)+3+r.values[0]/12)*tau
          const before=Math.floor(o.rotation.z*12/tau+.5)
          o.rotation.z=start.z+(end-start.z)*u
          const sector=o.rotation.z*12/tau
          if(before!==Math.floor(sector+.5)&&r.time>(r.lastTick||0)+.105){
            sound('action4',1.45);r.lastTick=r.time
          }
          a.pointer.rotation.z=.49*Math.pow(Math.sin(Math.PI*sector),6)
        }else if(a.id===2){
          const X=v<5?0:v===5?-tau/4:tau/4,Y=v<5?-(v-1)*tau/4:0
          o.rotation.set(start.x+(X+tau*2-start.x)*u,start.y+(Y+(j?1:-1)*tau-start.y)*u,0)
          if(t===1)o.rotation.set(X,Y,0)
          const bounce=Math.abs(Math.sin(t*Math.PI*3))*(1-t)
          o.position.z=.668+.74*bounce
          o.position.y=2.482+.2*Math.sin(t*tau+j*Math.PI)*(1-t)
          o.position.x=(j?1:-1)*(.469+.22*bounce)
        }else{
          if(t<.2)o.rotation.y=start.y*(1-ease(t*5))
          else{
            if(!o.dealt){
              o.face.write(j===r.values[0]?'A♦':'♣',j===r.values[0]?'#c22649':'#27213b','#fff0cf')
              o.dealt=true
            }
            o.rotation.y=Math.PI*ease(Math.max(0,Math.min(1,(t-.34-j*.07)/.43)))
          }
          o.position.z=.402+.349*Math.abs(Math.sin(o.rotation.y))+(j===r.choice?.14:0)*Math.sin(t*Math.PI)
          o.position.y=2.253+(j===r.choice?.09:0)*Math.sin(t*Math.PI)
        }
      })
      if(t<1)return
      if(a.id===3)redeal=1.95
      const delta=(r.pay-1)*bets[bet]
      const message=delta>0?'Выигрыш  +'+delta:delta===0?'Возврат ставки':'Проигрыш  −'+bets[bet]
      a.info.write((a.id===2?r.values[0]+r.values[1]+'   •   ':'')+message,delta>0?aqua:delta===0?gold:pink)
      sound(delta>0?'signal':'action4',delta>0?1.18:.64)
      round=null
      if(r.pay){
        payout={count:r.pay*bets[bet],elapsed:0,landed:0}
        a.root.add(sparks)
      }else update()
    }
    function action(id,cmd){
      if(round||payout&&payout.landed<payout.count||fade>0||closing||depart||window.go2CloudPaused||window.go2Portrait)return
      if(cmd==='back'){
        if(selected<0)depart=true
        else{
          closing=true;payout=null
          tokens.forEach(o=>o.visible=false)
        }
        return
      }
      if(selected<0){
        if(!stations[id])return
        selected=id;leave.visible=false;update();sound('action4',1)
        return
      }
      if(id!==selected||zoom<1||redeal>0&&typeof cmd!=='string')return
      if(typeof cmd==='string'){
        bet=cmd.startsWith('stake')?Number(cmd.at(-1)):(bet+(cmd==='plus'?1:2))%3
        pressed=bet;pressTime=.22;update()
        stations[id].info.write(rules[id]);sound('action4',1.14)
      }else play(cmd)
    }
    function keydown(e){
      if(e.ctrlKey||e.metaKey||e.altKey)return
      e.preventDefault();e.stopImmediatePropagation()
      if(e.repeat)return
      const n=Number(e.key)-1
      if(e.code==='Escape')action(selected,'back')
      else if(n>=0&&n<4)selected<0?action(n,'focus'):action(selected,n)
      else if(selected>=0){
        if(['KeyE','Enter','Space'].includes(e.code)&&selected<2)action(selected,0)
        if(['Equal','NumpadAdd','ArrowRight'].includes(e.code))action(selected,'plus')
        if(['Minus','NumpadSubtract','ArrowLeft'].includes(e.code))action(selected,'minus')
      }
    }
    window.addEventListener('keydown',keydown,true)
    surface.onpointerdown=e=>{
      e.stopPropagation();e.preventDefault()
      if(e.button||!e.isPrimary)return
      const rect=renderer.domElement.getBoundingClientRect()
      pointer.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height)
      ray.setFromCamera(pointer,camera)
      const candidates=hit.filter(({userData:d})=>selected<0?d.action==='focus'||d.id===-1:d.id===selected&&d.action!=='focus')
      const pick=ray.intersectObjects(candidates,false)[0]?.object.userData
      if(pick)action(pick.id,pick.action)
    }
    function dispose(){
      window.removeEventListener('keydown',keydown,true);surface.remove();document.body.classList.remove('landing')
      const assets=new Set()
      scene.traverse(o=>{if(o.isInstancedMesh)assets.add(o);if(o.isMesh){assets.add(o.geometry);assets.add(o.material);if(o.material.map)assets.add(o.material.map)}})
      for(const asset of assets)asset.dispose()
      finish()
    }
    update()
    return {cellar:true,tick(dt){
      age+=dt
      fade=Math.min(1,Math.max(0,fade+(depart?1:-1)*dt*3))
      if(depart&&fade===1){dispose();return}
      surface.style.backgroundColor='rgba(16,11,25,'+fade+')'
      for(const station of stations){
        station.bulbs.forEach((light,i)=>{
          const on=(i+Math.floor(age*(round?15:5)))%5!==0
          light.material=on?light.on:light.off
        })
        if(station.tip)station.tip.position.y=2.918+.043*sin(age*6)
      }
      const a=stations[selected]
      if(a){
        pressTime=Math.max(0,pressTime-dt)
        a.chips.forEach(({cap},i)=>cap.position.z=.197-(i===pressed?.065*sin(pressTime/.22*Math.PI):0))
        if(payout){
          payout.elapsed+=dt
          let landed=0
          for(let i=0;i<payout.count;i++){
            const t=payout.elapsed-i*.043,coin=tokens[i]
            coin.visible=t>=0
            if(!coin.visible)continue
            const floor=.228+.038*Math.floor(i/9)
            const impact=Math.sqrt(2*(.483-floor)/6.7)
            const bounce=Math.min(.206,Math.max(0,t-impact))
            const y=t<impact?.483-3.35*t*t:floor+3.35*bounce*(.206-bounce)
            const u=Math.min(1,t/(impact+.206))
            const x=(i*5%9-4)*.179
            coin.position.set(x*(.33+.67*u),y,.624+.19*u+.041*sin(i*7))
            coin.rotation.set(u*Math.PI*2.5,0,i*3+t*(1-u)*7)
            if(t>=impact)landed++
          }
          if(landed!==payout.landed){
            payout.landed=landed
            a.bank.write(coins()-payout.count+landed)
            if(landed%3===1)sound('action4',1.37)
          }
        }
        zoom=Math.min(1,Math.max(0,zoom+(closing?-1:1)*dt*1.35))
        if(redeal>0){
          redeal=closing?0:Math.max(0,redeal-dt)
          a.parts.forEach((card,j)=>{
            const t=1-Math.min(1,redeal/.9)
            const flip=ease(Math.min(1,t*3))
            const stack=Math.sin(Math.PI*ease(Math.max(0,(t-.32)/.68)))
            card.rotation.y=Math.PI*(1-flip)
            card.position.x=(j-1.5)*.636*(1-.98*stack)
            card.position.z=.402+.349*sin(flip*Math.PI)+stack*j*.056
            card.dealt=false
          })
          if(!redeal)a.info.write(rules[a.id])
        }
        if(closing&&!zoom){closing=false;selected=-1;leave.visible=true;a.info.write(rules[a.id]);update()}
        if(round)animate(a,dt)
      }
      const aspect=renderer.domElement.clientWidth/renderer.domElement.clientHeight||1
      if(aspect!==camera.aspect){camera.aspect=aspect;camera.updateProjectionMatrix()}
      const u=ease(zoom),x=(a?.root.position.x||0)*u
      vignette.scale.set(.062*aspect,.082,1)
      const lens=vignette.material.map
      lens.repeat.x=1+u*Math.max(0,aspect/1.28-1);lens.offset.x=(1-lens.repeat.x)*.5
      vignette.material.opacity=.35+.55*u
      const distance=Math.max(8.87,22.64/aspect)
      const tilt=a?-a.root.rotation.x:0
      const y=(a?.root.position.y||0)+1.73*cos(tilt)+.52*sin(tilt)
      const z=(a?.root.position.z||0)-1.73*sin(tilt)+.52*cos(tilt)
      const close=Math.max(5.15,5.45/aspect)
      eye.set(x+(a?.id===0?.58:-.38)*u,4.24+(y+close*sin(tilt+.119)-4.24)*u,distance+(z+close*cos(tilt+.119)-distance)*u)
      aim.set(x,2.08+(y-2.08)*u,.56+(z-.56)*u)
      camera.position.copy(eye);camera.lookAt(aim)
      lamps.forEach((lamp,i)=>lamp.scale.y=.139+.012*Math.sin(age*3+i))
      renderer.setRenderTarget(null);renderer.clear();renderer.render(scene,camera)
    }}
  }
  return {open,build,settle,roll}
})()
