const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),T=require('three');
const context=vm.createContext({});vm.runInContext(fs.readFileSync(__dirname+'/../house-loot.js','utf8')+';globalThis.H=HouseLoot;'+fs.readFileSync(__dirname+'/../house-details.js','utf8'),context);
const H=context.H,D=context.HouseDetails;
function art(fn){const check=(...args)=>{assert.ok(args.flat().every(Number.isFinite))};fn({box:check,bud:check,rod:check,pole:check,cone:check});return new T.Group()}
test('all 73 reachable house IDs have stable, profession-aware native 3D vignettes without changing reward tables',()=>{
 const seeds=new Set(),themes=new Set(),counts={};let n=0;
 const named=['Пекарня','Дом часовщика','Гончарная','Лавка специй','Дом капитана','Сыроварня','Таверна','Архив','Винный погреб','Дом портного','Картограф','Гостиница','Цветочная','Аптека','Читальня','Фруктовая','Ювелир','Художник','Кофейня','Пасека','Оружейная','Морской музей'];
 for(const [kind,rows] of Object.entries(H.table))for(let i=0;i<rows.length;i++){
  const q=H.reward(kind,i);if(!q)continue;
  const label=kind==='port'?named[i%named.length]:['Дом рыбака','Горная кузня','Красильня','Береговой дом'][i%4];
  const d=D.design(q.id,label,kind);assert.ok(d.note.includes(label));const previous=JSON.stringify(d);
  assert.equal(JSON.stringify(D.design(q.id,label,kind)),previous);assert.ok(!seeds.has(d.seed));seeds.add(d.seed);themes.add(d.theme);
  assert.ok(D.model(art,d).isObject3D);counts[kind]=(counts[kind]||0)+1;n++;
 }
 assert.equal(n,73);assert.deepEqual(counts,{port:46,cove:7,cedar:10,forest:3,beach:7});assert.ok(themes.size>=12);
});
test('inspection only near the correct live ground-floor spot, unique once, hides outside',()=>{
 const seen=new Set(),notes=[],book={has:id=>seen.has(id),mark:id=>seen.add(id)};
 const h=D.create(T,new T.Scene(),art,book,note=>notes.push(note));
 const spot={id:'house-loot-v1:cove:0',detail:{x:1,y:2,z:5,label:'Дом рыбака',kind:'cove'}};
 h.update(spot,new T.Vector3(1,8,5),0,true);assert.equal(seen.size,0);
 h.update(spot,new T.Vector3(1,2,5),1,true);h.update(spot,new T.Vector3(1,2,5),2,true);
 assert.equal(notes.length,1);assert.ok(seen.has('house:house-loot-v1:cove:0'));
 h.update(null,new T.Vector3(1,2,5),3,true);assert.equal(h.root.visible,false);
});
test('actual port house labels distinguish tailor, post, fruit, vintner and boatwright, even if they contain «порт»/«дом»/«морская»',()=>{
 const expected={'Дом портного':'spools','Фруктовая':'fruit','Морская почта':'post','Винный погреб':'cellar','Дом сетевяза':'net','Дом старого боцмана':'frame','Мастерская саней':'frame','Маячная мастерская':'lantern','Школа навигации':'map','Дом стеклодува':'pot','Мастерская парусов':'spools'};
 for(const [label,theme] of Object.entries(expected)){
  const d=D.design('house-loot-v1:port:42',label,'port');assert.equal(d.theme,theme,label);assert.ok(D.model(art,d).isObject3D);assert.ok(d.note.includes(label));
 }
});
