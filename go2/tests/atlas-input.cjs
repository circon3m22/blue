const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const {test}=require('node:test')
const html=fs.readFileSync(require.resolve('../index.html'),'utf8')
const atlas=html.slice(html.indexOf('    function atlas(){'),html.indexOf('    addEventListener("resize"',html.indexOf('    function atlas(){')))
function extract(start,end){const from=atlas.indexOf(start),to=atlas.indexOf(end,from);assert(from>=0&&to>from);return atlas.slice(from,to)}
function fixture(mission=false,castle=false){
  const context=vm.createContext({})
  vm.runInContext(`
    const W=360,H=416,X=0,Y=0,rx=x=>x/3,ry=x=>x/3;
    const points=[['Пляж',6,6,'beach'],['Тайный замок',75,75,'castle'],['Рейд',300,450,'raid',false,[306,456]],['Взято',350,450,'raided'],['Припасы',400,450,'cacheRaid'],['Мост',9,9,'bridge',false,[12,12],true]];
    const houses=[{id:'port-0',x:20,z:20,door:[21,23],name:'Дом',group:'Ракушки'},{id:'cedar-0',x:9,z:9,door:[11,10],name:'Кузня',group:'Кедровый Звон'},{id:'cove-0',x:40,z:40,door:[40,43],name:'Скрытый дом',group:'Тихая Заводь'},{id:'port-1',x:20,z:20,door:null,name:'Руины',group:'Ракушки'}],IslandAtlas={houseHit:(pins,x,y)=>pins.find(p=>p[0]===x&&p[1]===y)?.[2]};
    const openAt=(x,z)=>[6,9,20].includes(x),where={x:100,z:100};
    let destination=[48,51],saves=0,draws=0,save=()=>saves++,redraw=()=>draws++;
    let cx=2,cy=2,scale=3,zoom=4,atlasKey;
    function constrain(){}function zoomAt(){}
    const rescue={inMission:${mission},objectiveText:()=>''},keep={active:${castle}},guide={hidden:false};
    class Element{constructor(){this.children=[];this.options=[];this.value='';this.style={}}setAttribute(){}add(e){this.options.push(e)}append(e){this.children.push(e);if(e.value!==undefined&&e.text!==undefined)this.options.push(e);else this.options.push(...e.options)}}
    class Option{constructor(text,value){this.text=text;this.value=value}}
    const document={createElement:()=>new Element()},panel=new Element(),canvas={width:600,height:400,setPointerCapture(){},setAttribute(){}};
    const help=new Element(),fingers=new Map();let tap=null;
    const housePins=[],placeHits=[],labels=[];
  `+extract('      const available=i=>','      const clouds=')+
     extract('      const locked=','      canvas.focus()')+
     extract('      canvas.onpointerup=','      redraw();\n    }')+`
    const snap=()=>({pin:destination,saves,draws,text:help.textContent,hidden:guide.hidden});
    const click=(x=300,y=200)=>{tap={};fingers.set(1,{});canvas.onpointerup({pointerId:1,type:'pointerup',x,y})};
    const choose=value=>{list.value=value;list.onchange()};
    const key=k=>atlasKey({target:canvas,key:k});
  `,context)
  const get=code=>JSON.parse(JSON.stringify(vm.runInContext(code,context)))
  return {get,run:code=>vm.runInContext(code,context)}
}
test('named choices include every discovered or public raid, detailed bridge and discovered house; no fog leak',()=>{
 const {get}=fixture();assert.deepEqual(get('list.options.map(x=>x.text)'),['Места на карте','Пляж','Рейд','Взято','Припасы','Мост','Дом','Кузня','Снять метку'])
 assert.deepEqual(get("choices.get('point-2')"),[306,456]);assert.deepEqual(get("choices.get('house-port-0')"),[21,23]);assert.deepEqual(get("choices.get('house-cedar-0')"),[11,10])
})
for(const [name,mission,castle] of [['active mission',true,false],['active castle',false,true]])test(name+' rejects pointer, Enter, Delete, list set and clear without writes',()=>{
 const {get,run}=fixture(mission,castle),before=get('snap()');
 for(const code of ['click()','key("Enter")','key("Delete")','choose("point-2")','choose("house-port-0")','choose("clear")']){
  run(code);const result=get('snap()');assert.deepEqual(result.pin,before.pin);assert.equal(result.saves,0);assert.match(result.text,/недоступны/)
 }
})
test('outside an active quest pointer, keyboard, named entrance and clear persist normally',()=>{
 const {get,run}=fixture();run('click()');assert.deepEqual(get('snap().pin'),[6,6]);assert.equal(get('snap().saves'),1)
 run('cx=20;cy=30;key("Enter")');assert.deepEqual(get('snap().pin'),[60,90]);assert.equal(get('snap().saves'),2)
 run('choose("point-2")');assert.deepEqual(get('snap().pin'),[306,456]);assert.equal(get('snap().saves'),3)
 run('choose("house-port-0")');assert.deepEqual(get('snap().pin'),[21,23]);assert.equal(get('snap().saves'),4)
 run('key("Delete")');assert.equal(get('snap().pin'),null);assert.equal(get('snap().hidden'),true)
 run('choose("point-2");choose("clear")');assert.equal(get('snap().pin'),null);assert.equal(get('snap().saves'),7)
})
