// Hand-pixelled equipment. Coordinates are on a 40 × 40 grid, including
// the keyline. Merge runs by paint so HUD and picker reuse the same SVG.
const GearKit=(()=>{
  const ink='1c142d',shade='363153',iron='546289',steel='93aaca',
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
    // The daylight edge always faces up and left. Keep the silhouettes legible
    // both in the wheel and in the much smaller equipment slots.
    const plum='352740',deep='263045',blue='466086',sky='82b8d5',glint='dcf6ef',
      brass='d58933',lemon='ffe178',wine='8c3441',coral='ff7044',jade='42988e',foam='8bf1c4'
    const stud=(x,y)=>{box(ink,x,y,3,3);box(gold,x,y,2,2);box(white,x,y,1,1)}
    function rim(x,y,w,h,body,shadow,shine){
      plate(shadow,x,y,w,h);plate(body,x,y,w-2,h-2)
      box(shine,x+2,y,w-5,2);box(shine,x,y+2,2,h-5);box(white,x+2,y,3,1)
    }
    function strap(x,y,w){
      box(ink,x,y,w,5);box(wood,x,y+1,w,3);box('e78448',x+1,y+1,w-3,1)
      box(brass,17,y-1,6,6);box(lemon,17,y-1,5,4);box(plum,18,y+1,3,2)
    }
    const design=typeof Arsenal!=='undefined'&&Arsenal.collection?.[id]
    if(design){
      const [,,slot,c,a]=design
      if(slot==='head'){
        if(id!=='neon')oval(c,19,19,12,9)
        rim(6,18,27,6,c,ink,a)
        if(id==='summit'){
          oval(a,19,8,4,4);for(let x=12;x<=27;x+=4)box(a,x,12,1,6)
          rim(5,22,29,6,a,ink,c)
        }else if(id==='aviator'){
          for(const x of [12,25]){
            box(c,x-4,20,7,10);oval(brass,x,18,6,6);oval(a,x,18,4,4);box(white,x-2,15,2,3)
          }
        }else if(id==='skipper'){
          oval(c,19,12,14,6);oval(a,23,24,11,3);box(gold,18,15,5,6)
        }else if(id==='canyon'){
          oval(c,20,24,17,4);box(a,8,18,23,4);line(red,11,19,7,8,3)
        }else if(id==='neon'){
          oval(a,24,25,12,4);oval(c,24,24,11,3)
        }else{oval(c,20,23,16,5);box(a,6,24,28,2)}
      }else if(slot==='body'){
        for(const x of [4,27])rim(x,9,10,14,id==='varsity'?a:c,ink,a)
        rim(10,8,21,26,c,ink,a);box(a,11,29,18,2);box(ink,16,7,8,4)
        if(id==='regatta')line(a,10,14,26,24,4)
        else if(id==='glacier')for(let j=14;j<30;j+=5)box(a,11,j,17,2)
        else if(id==='trek')for(const x of [12,21])for(const y of [14,22])rim(x,y,7,7,a,ink,white)
        else if(id==='officer')for(const x of [15,22])for(const y of [13,19,25])stud(x,y)
        else if(id==='street'){oval(a,20,9,9,5);oval(c,20,10,6,3);box(a,14,22,11,5)}
        else if(id==='palmprint')for(const x of [13,21])for(const y of [13,22]){box(a,x+2,y,2,6);box(a,x,y+1,6,2)}
        else if(id==='varsity'){box(a,20,14,2,9);for(const y of [14,21])line(a,22,18,25,y,2)}
        else if(id==='ember'){line(steel,14,28,23,10,2);line(a,12,10,18,18,3)}
        else for(const x of [12,25])line(a,x,12,19,27,3)
      }else{
        const y=id==='tide'?8:id==='alpine'?12:17
        rim(7,y,14,29-y,c,ink,a);rim(7,22,26,10,c,ink,a);box(id==='dash'?white:ink,7,30,24,2)
        if(id==='alpine')for(let i=0;i<4;i++)box(ink,8+i*6,31,4,3)
        if(id==='court'||id==='dash')for(const x of [11,16])line(a,x,27,x+4,22,2)
        if(id==='deck')for(const x of [16,24])oval(a,x,21,4,2)
        if(id==='tide')box(a,9,14,10,3)
      }
    }else if(id===0){
      for(const [x,y] of [[7,17],[14,10],[24,9],[32,15]]){
        oval('923e36',x,y,4,6);oval('ef893d',x,y-1,4,5)
        oval('ffcc74',x-1,y-2,3,3);box(white,x-2,y-4,2,2)
      }
      oval(wine,20,28,12,8);oval('ed8133',19,27,11,8)
      oval('ffbf55',19,24,9,6);oval('ffbf55',14,28,5,4);oval('ffbf55',24,28,5,4)
      line('ffe8ac',13,24,18,20,2);box(white,15,22,3,2)
    }else if(id==='carbine'||id==='twin'){
      const long=id==='carbine'
      line(ink,12,18,6,26,8);line(wood,12,18,6,26,6)
      line('dc8855',11,18,5,26,2)
      rim(8,14,22,9,iron,deep,light)
      if(long){
        rim(13,8,13,5,steel,deep,light);box(ink,17,12,4,3);box(foam,25,9,2,3)
        rim(27,15,12,4,iron,deep,steel);rim(16,21,6,8,iron,deep,steel)
        rim(22,18,9,5,wood,plum,gold)
      }else{
        for(const y of [12,18])rim(15,y,21,6,steel,deep,light)
        rim(14,22,15,5,wood,plum,brass);box(brass,23,12,3,11)
      }
      stud(10,17)
    }else if(id==='beret'){
      oval(wine,18,18,15,9);oval('b84860',17,16,14,7)
      plate(plum,7,23,26,6);box(wine,15,6,4,4);line('ea7b78',6,16,13,11,2)
      oval(gold,26,19,4,4);stud(25,18)
    }else if(id==='revolver'||id==='volley'){
      const heavy=id==='revolver'
      line(ink,14,17,7,30,9);line(wood,14,18,8,30,6)
      line('ed9954',12,18,6,29,2);stud(8,26)
      plate(ink,9,13,13,12);box(steel,14,17,6,6);box(ink,15,17,4,5)
      plate(ink,8,10,30,9)
      box(sky,10,11,26,3);box(white,10,11,24,1);box(iron,10,14,26,2)
      if(heavy){
        line(steel,7,10,11,14,3);box(gold,21,15,14,2)
        cylinder(10,10,14,11,brass,plum,lemon)
        for(let i=0;i<3;i++)box(wood,13+i*3,14,2,5)
        stud(33,8)
      }else{
        box(ink,19,17,19,6);box(steel,21,17,17,2);box(blue,21,19,15,2)
        box(brass,23,10,3,12);box(lemon,23,10,2,4)
        for(let i=0;i<3;i++)box(ink,35,11+i*4,2,3)
        plate(wood,15,19,13,5);box('df8354',15,19,12,2)
        box(coral,32,8,2,2)
      }
    }else if(id===1||id===3){
      const auto=id===3
      // Walnut grip, blued slide, brass cartridge and painted sights.
      line(ink,12,15,8,27,9);line('784039',13,17,9,28,6)
      line('c16a40',12,17,8,28,5);line('ffbb68',12,19,9,28,1)
      for(let j=0;j<3;j++)line(wood,11-j,23+j*3,14-j,21+j*3)
      plate(plum,15,17,11,9);box(ink,18,18,6,6);line(steel,20,18,19,21,2)
      plate(deep,7,10,auto?23:28,10)
      if(auto){
        line(iron,3,16,10,12,2);line(blue,3,20,11,16,2)
        box(ink,2,12,3,12);box(steel,2,13,2,8)
        line(deep,18,22,18,33,5);box(iron,19,24,3,10);box(sky,19,25,1,8)
        box(ink,17,34,8,2);box(brass,18,34,6,1)
        box(plum,30,11,7,7);box(steel,30,12,7,2);box(ink,35,11,2,7)
        for(let i=0;i<4;i++){box(wood,23+2*i,17,2,5);box('ee9052',23+i*2,17,1,4)}
      }
      const w=auto?23:28
      plate(blue,7,9,w,8);box(sky,8,10,w-2,3);box(glint,8,9,w-3,1)
      box(white,10,9,6,1);box(ink,16,11,8,4);box(brass,17,12,5,2);box(white,18,12,3,1)
      box(steel,8,7,4,2);box(coral,5+w,7,2,2)
      for(let i=0;i<3;i++)line(deep,10+i*2,12,9+i*2,15)
      for(let i=0;i<(auto?2:4);i++)box(deep,25+i*2,13,1,3)
      box(ink,7,32,9,3);box(steel,7,32,7,1);stud(11,26)
    }else if(id===2){
      line('643441',5,31,29,7,6);line(wood,5,31,29,7,4)
      line('69383a',15,18,29,4,8);line('b75b35',15,18,29,4,6)
      line('f69845',16,17,29,4,4);line('ffe583',16,17,29,4,2)
      line('853738',24,17,33,8);line('ffbd55',25,11,30,6)
      for(const i of [0,8]){
        line(plum,17+i,16-i,23+i,22-i,3);line(sky,17+i,16-i,23+i,22-i,2)
        line(white,17+i,16-i,19+i,18-i);stud(21+i,20-i)
      }
      for(let i=0;i<5;i++)line(i%2?wine:coral,6+i*2,30-i*2,10+i*2,34-i*2,2)
      line(brass,4,30,9,35,3);line(lemon,4,30,9,35)
    }else if(id===4||id===6||id===7){
      const frag=id===4,flash=id===7
      if(frag){
        oval('303a38',18,24,11,12)
        for(const [y,x,w] of [[12,13,11],[17,10,17],[22,8,21],[27,9,19],[32,13,11]]){
          box('596736',x,y,w,4);box('95ac46',x,y,w-3,3);box('d5dd68',x+1,y,w-6,1)
          for(const k of [14,21])if(k>x&&k<x+w-1)box('354132',k,y,1,4)
        }
      }else{
        cylinder(9,12,19,23,flash?'819693':'adced9',flash?'394e60':blue,flash?'c3d6c3':glint)
        for(const y of [11,33])rim(8,y,21,4,iron,deep,steel)
        if(flash){
          for(const y of [16,28])for(let x=12;x<26;x+=4)box(deep,x,y,2,3)
          box(wine,10,20,17,7);box(red,10,20,14,6);box(coral,12,20,2,6)
          line(white,19,19,16,23,2);line(lemon,20,22,17,26,2)
          box(lemon,33,2,2,7);box(white,31,4,6,2)
        }else{
          box('284581',10,19,17,9);box('387ed4',10,19,14,8);box('6be3ee',12,19,2,8)
          box(glint,16,23,7,2);box(glint,18,21,3,3)
          for(const [x,y,w] of [[26,9,2],[29,6,3],[32,4,3]])oval('d2c4ac',x,y,w,w-1)
        }
      }
      fuse(frag?'90a053':blue)
      oval(ink,26,11,5,5);oval(steel,26,11,4,4);oval(ink,26,11,3,3);box(white,24,8,4,1)
      box(gold,14,7,4,2)
    }else if(id===5){
      rim(8,18,17,19,'449598','24516a',foam)
      plate('da502c',11,23,12,12);box('ff9229',11,23,9,9);box(lemon,12,23,9,2)
      line(jade,9,19,14,14,4);line('2f6d79',16,14,21,19,4)
      box(jade,13,10,7,10);box(glint,14,11,2,7);box(white,10,20,2,10)
      box(plum,12,8,9,4);box(foam,12,8,8,2);line(wood,15,6,22,3,4)
      line('f9d689',15,6,22,3,2);line('e3994c',23,4,28,12,3)
      line(white,22,4,27,12)
      oval(red,30,14,5,6);line(red,30,4,33,14,2)
      line(coral,26,9,29,16,3);line('ff9624',34,10,30,16,2)
      oval(gold,30,15,3,4);oval(white,30,16,1,2)
      strap(9,27,15)
    }else if(id===8){
      for(const x of [6,20])rim(x,6,14,29,'c38046','794436','ffcf75')
      for(const y of [11,27]){box(plum,5,y,30,5);box(iron,6,y+1,27,2)}
      line(red,10,23,8,20,2);box(red,8,9,2,12);box(red,9,9,6,2)
      line(sky,25,22,30,17,2);box(sky,30,12,2,7)
      plate(ink,12,14,16,17);box(blue,13,15,13,14);box(ink,14,16,11,5)
      box('82bf78',15,17,9,3);box('eaff97',16,17,4,1)
      for(let i=0;i<9;i++)box(i===8?red:light,15+i%3*3,22+Math.floor(i/3)*3,2,1)
      stud(26,7);box(red,28,7,3,3)
    }else if(id==='hemp'){
      for(let i=-3;i<=3;i++){
        const a=i*.415,r=26-Math.abs(i)*3
        line('344c37',20,30,20+Math.sin(a)*r,30-Math.cos(a)*r,5)
        line(i%2?'77a54a':'b1cc54',20,29,20+Math.sin(a)*r,29-Math.cos(a)*r,3)
      }
      box('97ab48',19,28,3,9)
    }else if(typeof id==='string'&&id.startsWith('game_')){
      const species=id.slice(5)
      const palettes={crab:['c85f40','f7aa67'],purple:['765086','d09bcf'],squirrel:['b25f35','ffc085'],
        coati:['b76232','ffe6bc'],dartfrog:['167de2','ffcd28'],rabbit:['baaa99','f6dec0'],hedgehog:['795841','d4af7d'],iguana:['63864a','d9b64f'],
        lizard:['ac8149','e9c78e'],toad:['60734d','a4a968'],worm:['88576b','cca28a']}
      const [c,hi]=palettes[species]||[iron,light]
      if(species==='crab'||species==='purple'){
        for(const x of [6,28])for(const y of [20,24,28])line(c,x,y,x+(x===6?-4:7),y+3,2)
        oval(ink,20,23,13,9);oval(c,20,22,12,8);box(hi,13,17,12,2)
        for(const x of [6,32]){
          const r=species==='purple'&&x===6?6:4
          oval(c,x,14,r,r);box(hi,x-r,9,3,5);box(hi,x+1,8,2,4)
        }
        if(species==='purple')for(const x of [14,20,26])box(hi,x,12,2,4)
      }else if(species==='worm'){
        for(let i=0;i<13;i++){
          const a=i*.38,x=Math.round(20+(14-i*.4)*Math.cos(a)),y=Math.round(21+10*Math.sin(a))
          oval(ink,x,y,5,5);oval(i%2?c:hi,x,y-1,4,4)
        }
        box(hi,31,17,5,2)
      }else if(species==='toad'||species==='dartfrog'){
        oval(ink,19,24,12,8);oval(c,18,23,11,7);oval(hi,27,21,8,5)
        oval(c,29,17,4,4);box(ink,29,16,3,1);oval(c,10,26,6,6);line(hi,9,27,15,28,2)
        for(const [x,y] of [[11,19],[15,17],[21,18]])box(hi,x,y,2,2)
      }else if(species==='lizard'||species==='iguana'){
        line(c,14,24,7,30,4);line(c,7,30,3,24,3);line(hi,3,24,5,19,2)
        oval(ink,20,23,10,6);oval(c,20,22,9,5);oval(c,29,19,7,5);box(hi,30,21,6,2)
        box(ink,28,17,3,1);for(const x of [14,23])line(c,x,25,x+4,30,3)
        if(species==='iguana')for(const x of [14,18,22,26])line(hi,x,18,x-2,12,2)
        else for(const x of [14,18,22])box(hi,x,19,2,3)
      }else{
        oval(ink,19,23,11,8);oval(c,19,22,10,7);oval(c,27,21,6,6)
        oval(hi,30,24,6,3);box(ink,34,21,3,2);box(ink,28,20,3,1);line(hi,16,28,22,29,2)
        if(species==='hedgehog'){
          for(let k=0;k<8;k++){const x=8+k*2,y=15+Math.abs(k-4);line(k%2?hi:ink,x,y+3,x-3,y-4,2)}
        }else if(species==='coati'){
          for(let j=0;j<7;j++)box(j%2?ink:hi,5+Math.round(j*.68),5+j*3,5,3)
          box(ink,25,18,8,3);box(hi,26,17,5,1)
        }else if(species==='rabbit'){
          line(c,26,17,12,9,5);line('d79c97',23,15,14,10,2);line(hi,28,15,20,6,3);oval(hi,8,25,4,4)
        }else{
          oval(c,9,18,6,10);oval(c,12,11,6,5);box(hi,11,7,6,3);box(c,23,12,3,7)
        }
      }
    }else if(id==='carcass'){
      line(white,22,18,31,9,6);oval(white,31,7,4,4);oval(white,35,11,3,4)
      oval('652434',16,24,12,11);oval('aa3544',16,22,12,10)
      oval('ed705c',16,22,9,8);oval('883243',14,24,6,6)
      line('ffcc97',10,17,17,15,2);box('ffe3b5',16,21,4,4)
    }else if(id==='apple'||id==='berry'){
      line(wood,18,16,24,5,3);oval('356745',14,8,7,4);box('9cd051',9,6,9,2)
      if(id==='apple'){
        for(const x of [14,25]){
          oval(ink,x,23,11,13);oval('91412e',x,23,9,11);oval('db672d',x,21,9,9)
        }
        box('ffce73',8,16,6,3);box('70382b',23,20,10,9);box('442731',27,18,5,6)
        box('9aa139',19,26,6,5);box('463036',13,29,4,3)
      }else for(const [x,y] of [[11,20],[28,19],[20,28]]){
        oval(ink,x,y,9,9);oval('991539',x,y,7,7);oval('ec244a',x,y-2,6,5)
        box('ffb8a8',x-4,y-5,4,3);box('66173c',x+2,y,3,2)
      }
    }else if(id==='tea'){
      plate(ink,13,2,14,9);box('ecff9d',15,3,10,3);box('6ba21f',15,6,10,2)
      box('abf34b',16,9,8,7);plate(ink,9,13,22,25)
      rim(11,14,18,22,'95ed16','3e990f','eeff90')
      box('d9ff65',13,17,3,15);box(white,14,11,3,4)
      plate('183127',10,20,20,11)
      line('e4ff56',22,17,17,25,3);box('e4ff56',17,24,7,2)
      line('e4ff56',23,25,18,32,3)
    }else if(id==='ammo'){
      for(const [x,y] of [[4,11],[16,5],[28,11]]){
        oval('ba602f',x+3,y+6,3,6);box('ffab52',x+2,y+2,2,7)
        rim(x-1,y+8,9,24-y,brass,wood,lemon)
        box(ink,x-1,31,9,2);box(gold,x-1,33,9,2)
      }
    }else if(id==='cap'||id==='helm'){
      const cap=id==='cap',hi=cap?'83a387':'b6beba',base=cap?'53776a':'6b757d',low=cap?'314d40':'35424c'
      oval(low,20,19,14,12);oval(base,19,18,12,10)
      plate(low,6,17,28,10);box(base,7,17,22,6)
      line(hi,9,16,15,10,2);box(hi,14,9,8,2)
      if(cap){
        box('246064',19,8,2,14);box(gold,17,6,5,2)
        rim(3,23,28,7,jade,low,hi)
      }else{
        for(const x of [6,29]){rim(x,21,5,10,base,low,hi);stud(x,28)}
        rim(5,20,30,6,iron,deep,light)
        box(light,18,8,4,13);box(white,18,8,1,11)
      }
      stud(17,17);box(brass,16,18,6,2);box(lemon,18,16,2,6)
    }else if(id==='boots'||id==='snow'){
      const snow=id==='snow'
      for(const [x,y] of [[15,6],[4,11]]){
        rim(x+7,y,12,18,snow?wood:jade,deep,snow?gold:foam)
        rim(x,y+12,19,10,snow?brass:jade,deep,snow?lemon:foam)
        box(plum,x,y+20,19,3);box(steel,x,y+20,16,1)
        for(let k=0;k<3;k++)box(lemon,x+7,y+4+k*3,6,1)
        if(snow){
          box(brass,x-2,y+23,23,2);line(lemon,x-2,y+21,x+1,y+24,2)
          for(let k=0;k<3;k++)box(wood,x+5+5*k,y+21,2,4)
        }
      }
    }else{
      const [base,low,hi]={stripe:['ebe6ce','2a476d','ffffff'],slicker:['e6a530','905129','ffd965'],coat:['ae4d35','6c312b','d07e52'],hide:['945838','523327','cf9661'],
        steel:['75818b','394652','bdc7c7'],gold:['a0854c','55422f','d6b475']}[id]
      const coat=id==='coat'||id==='slicker'
      rim(9,9,22,25,base,low,hi)
      for(const x of [4,26]){
        rim(x,8,10,coat?19:10,base,low,hi)
        box(low,x,15,9,2);stud(x+2,11)
      }
      box(ink,15,8,10,5);box(ink,17,12,6,3)
      for(const s of [-1,1]){
        line(hi,14+(s+1)*5,8,19,15,2)
        line(low,11+(s+1)*8,19,19,22,2)
      }
      if(id==='steel')for(let j=0;j<3;j++)for(let k=0;k<5;k++)box(light,12+3*k+j%2,18+j*3,2,2)
      if(id==='gold')for(const y of [16,20,24]){
        line(low,11,y,19,y+3,2);line(hi,19,y+3,28,y,2)
      }
      if(id==='hide'){line(wood,11,13,26,25,4);stud(17,18);stud(22,22)}
      if(id==='slicker'){rim(11,5,18,8,base,low,hi);box(low,15,8,10,5)}
      if(id==='stripe'){
        for(let y=16;y<33;y+=4)box(low,10,y,20,2)
        for(const d of [-1,1])line(red,19+d*6,10,19,18,2)
      }else if(coat){box(ink,19,15,2,17);for(const y of [18,22,26,30])box(lemon,20,y,2,2)}
      else strap(9,26,22)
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
    if(cue==='drink'){
      hit(220,95,.1,.17)
      for(let j=0;j<4;j++)hit(245+j*53,610+j*97,.135,.09,.08+j*.065,'sine')
      hit(410,1440,.52,.085,.23)
    }
    if(cue==='open'){hit(170,580,.13,.23);hit(740,1240,.09,.08,.04)}
    if(cue==='tick')hit(680+index*95,340,.055,.12)
    if(cue==='cancel')hit(370,114,.11,.14)
    if(cue==='pick'){hit(420,122,.105,.23);hit(1200,880,.09,.13,.037)}
    if(cue==='arm'){hit(870,870,.09,.14);hit(1170,1170,.09,.14,.12)}
    if(cue==='flash'){hit(1290,140,.19,.3,0,'sawtooth');hit(2040,1870,.68,.054,.03,'sine')}
  }
  // Particles inherit a world position at emission, never the camera transform.
  function vitalityTrail(T,scene){
    let sparks,last=0
    const pose=new T.Object3D(),seeds=[]
    return (p,left)=>{
      if(!left){if(sparks)sparks.visible=false;last=0;return}
      if(!sparks){
        sparks=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({fog:false}),26)
        sparks.frustumCulled=false
        for(let i=0;i<26;i++){
          sparks.setColorAt(i,new T.Color(i%3?0xb5ff21:0xf2ffb3))
          seeds.push({origin:new T.Vector3(),cycle:-1})
        }
        scene.add(sparks)
      }
      const age=20-left
      if(!last||left>last){
        if(age<1)sound('drink')
        for(const seed of seeds)seed.cycle=-1
      }
      sparks.visible=true;last=left
      let count=0
      for(let i=0;i<seeds.length;i++){
        const initial=i>=8,phase=initial?age*1.1-i*.012:age*1.42+i/8
        if(phase<0||initial&&phase>=1)continue
        const cycle=Math.floor(phase),u=phase-cycle,seed=seeds[i]
        if(cycle!==seed.cycle){seed.origin.copy(p);seed.cycle=cycle}
        const angle=i*2.4+cycle*1.8,r=initial?.28+u*1.16:.42+u*.16
        const size=(initial?.079:.046)*Math.sin(Math.PI*u)*Math.min(1,left*3,age*6)
        pose.position.copy(seed.origin)
        pose.position.x+=Math.cos(angle)*r;pose.position.z+=Math.sin(angle)*r
        pose.position.y+=.14+(initial?2.45*u-1.42*u*u:1.55*u)
        pose.rotation.set(u*4,angle,u*3);pose.scale.set(size,size*1.42,size)
        pose.updateMatrix();sparks.setMatrixAt(count++,pose.matrix)
      }
      sparks.count=count;sparks.instanceMatrix.needsUpdate=true
    }
  }
  return {icon,sound,vitalityTrail,bind(context,master){ctx=context;bus=master}}
})()
