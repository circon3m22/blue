// Voluntary conversations at actual doors and with the campaign's existing NPCs.
// Consequences come from the campaign flags, not a second story/save state.
globalThis.ResidentStories=(()=>{
  const rows=[
    {id:'doctor',name:'Доктор Липа',house:'Аптека',role:'keeper',before:'Шторм забрал груз. Мы бережём последние бинты и ждём лекарства с берега.',after:'Черемша привёз все три ящика. Теперь хватает и лекарств, и перевязок; больные больше не ждут у пустых полок.'},
    {id:'mapmaker',name:'Картограф Мая',house:'Картограф',role:'ranger',before:'У каждого мыса свои отметки: скалы меняют вид при отливе. Я наношу и путь туда, и путь обратно.',after:'Теперь, когда знаешь причину шторма, мои старые карты снова больше похожи на море, чем на предупреждение. Спасибо за возвращённый свет.'},
    {id:'ranger',name:'Рыжик',actor:'ranger',after:'Дозор забрал мою рацию, но карта осталась цела. Теперь я снова могу отмечать безопасные лесные тропы, а не только пути отхода.'},
    {id:'keeper',name:'Фонарщик',actor:'keeper',before:'Раньше здесь слышали только крылья птиц и воду под гатью. Сейчас насосы молчат, и нам приходится носить всё по доскам.',after:'Посмотри на насосную: вода ушла из приёмной чаши. Теперь есть сухая площадка для снаряжения, и нам снова не надо лезть в воду каждый раз.'},
    {id:'pilot',name:'Лоцман',port:[5.8,34.4],role:'pilot',after:'Ты вывел меня через склад и сток. Черемша помог добраться до Ракушек. Я снова сверяю глубины и держу карту у пристани: ни один экипаж не должен остаться на рифе.'},
    {id:'smith',name:'Медник',house:'Оружейная',role:'smith',after:'Ты снял кандалы, и лоцман показал дорогу домой. Я восстановил инструмент. Здесь теперь ремонтируют обычные вещи для жителей, а не приспособления короны.'}
  ];
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  function variant(id,p){
    const r=rows.find(q=>q.id===id);if(!r)return null;
    if(id==='ranger'&&p.chapter<=2&&!p.freed)return null;
    if(id==='pilot'&&!p.castle?.end&&!p.castle?.flags?.b4)return null;
    if(id==='smith'&&!p.castle?.end&&!p.castle?.flags?.b6)return null;
    const after=id==='doctor'?p.delivered:id==='keeper'?p.chapter>3:id==='mapmaker'?!!p.castle?.ending?.complete:true;
    return {id:'resident:'+id+':'+(after?'after':'before'),name:r.name,title:r.name,text:after?r.after:r.before,after:!!after};
  }
  function place(harbour,port,floor,row){
    const h=row.house&&harbour.openHomes.find(q=>q.name===row.house);
    if(!h&&!row.port)return null;
    if(row.port){const [x,z]=port(...row.port),y=floor(x,z);return Number.isFinite(y)?{x,y,z,side:1,yaw:0}:null;}
    // Native door transform. NPCs stand to a side rather than on the threshold.
    const [dx,dz]=port(...harbour.town(h,h.door,h.l+.72)),dy=floor(dx,dz);
    for(const side of [1,-1])for(const extra of [1.65,1.25,2.1]){
      const [u,v]=harbour.town(h,h.door+side*extra,h.l+1.25);
      if(harbour.lot(u,v,.30))continue;
      const [x,z]=port(u,v),y=floor(x,z);
      if(!Number.isFinite(y)||!Number.isFinite(dy)||Math.abs(y-dy)>.66)continue;
      return {x,y,z,side,yaw:Math.atan2(dx-x,dz-z)};
    }
    return null;
  }
  function create(T,scene,art,harbour,port,floor,world,progress){
    const group=new T.Group();group.name='Жители Корды · истории и последствия';scene.add(group);group.visible=false;
    const slots=rows.map(row=>({row,anchor:row.actor?null:place(harbour,port,floor,row),actor:null,props:null}));let active=null,dialog=null;
    function props(slot){
      const id=slot.row.id;if(id!=='doctor'&&id!=='pilot'&&id!=='smith')return null;
      const g=new T.Group();slot.actor.add(g);g.position.set(-slot.anchor.side*.73,0,-.55);g.rotation.y=.23;
      if(id==='doctor'){
        const bench=art(({box,pole})=>{box(0x9d7151,0,.39,0,1.03,.095,.51);for(const x of [-.42,.42])for(const z of [-.17,.17])pole(0x63473b,x,.19,z,.06,.36,.06);box(0xeee0bf,0,.445,0,.37,.025,.32)},'Аптека · стол выдачи');g.add(bench);
        const supplies=art(({box,pole})=>{
          for(const [x,z,s] of [[-.27,.02,.56],[.28,.04,.48],[.03,-.21,.34]]){
            box(0xc9894f,x,.45+s*.29,z,s,s*.57,s*.68);box(0x70483b,x,.45+s*.57,z,s*.99,.03,s*.66);box(0xf4e5c4,x,.45+s*.57+.02,z,s*.52,.012,s*.42);box(0xc34a45,x,.45+s*.57+.034,z,s*.34,.01,s*.095);box(0xc34a45,x,.45+s*.57+.034,z,s*.095,.01,s*.30);
          }for(const x of [-.18,.12])pole(0xf5ebca,x,.5,.22,.11,.09,.11,Math.PI/2);
        },'Аптека · доставленные лекарства');g.add(supplies);return {group:g,stock:supplies};
      }
      const restored=art(({box,pole,rod})=>{
        box(0xa58558,0,.36,0,.82,.1,.49);for(const x of [-.31,.31])for(const z of [-.17,.17])pole(0x584938,x,.16,z,.05,.33,.06);
        if(id==='pilot'){
          box(0xdac99a,-.06,.43,0,.57,.03,.35,0,.15);for(let i=0;i<4;i++)rod(0x557882,[-.27,.454,-.12+i*.07],[.15,.454,-.1+i*.054],.009);
          pole(0xc2a75a,.33,.49,.11,.071,.11,.071);pole(0xa7d1ca,.33,.55,.11,.05,.022,.05);
        }else{
          box(0x57616a,.06,.45,0,.32,.14,.23);box(0x7d9094,.06,.54,0,.47,.06,.21);rod(0x8b6649,[-.32,.42,.18],[.25,.42,.15],.027);box(0x4c5860,-.3,.44,.17,.13,.09,.12);
        }
      },id==='pilot'?'Лоцман · вернувшиеся карты':'Медник · вернувшиеся инструменты');g.add(restored);return {group:g};
    }
    function update(p,time,eligible){
      active=null;group.visible=!!eligible;if(!eligible||dialog)return null;
      const state=progress();let nearest=Infinity;
      for(const s of slots){
        const data=variant(s.row.id,state),anchor=s.row.actor?world[s.row.actor]?.position:s.anchor;
        if(!data||!anchor){if(s.actor)s.actor.visible=false;continue}
        const d=distance(p,anchor);
        if(!s.row.actor){
          if(d<48&&!s.actor){s.actor=islandCharacter(art,s.row.role);s.actor.name=s.row.name;s.actor.position.set(anchor.x,anchor.y,anchor.z);s.actor.rotation.y=anchor.yaw;group.add(s.actor);s.props=props(s);}
          if(s.actor){s.actor.visible=d<64;if(s.props?.stock)s.props.stock.visible=data.after;s.actor.pose(time*.9,0);}
        }
        if(d>2.6||Math.abs(p.y-anchor.y)>1.4||d>=nearest)continue;
        const pos=s.row.actor?anchor:new T.Vector3(anchor.x,anchor.y,anchor.z);nearest=d;active={kind:'resident',name:'Поговорить · '+s.row.name,pos,resident:data};
      }
      return active;
    }
    function talk(candidate){
      if(!candidate||candidate!==active||dialog)return false;
      const {id,title,text}=candidate.resident;
      globalThis.StoryJournal?.record({id,title,text,type:'event'});
      dialog=document.createElement('dialog');dialog.id='residentDialogue';const h=document.createElement('h2'),p=document.createElement('p'),b=document.createElement('button');h.textContent=title;p.textContent=text;b.textContent='Продолжить путь';dialog.append(h,p,b);document.body.append(dialog);
      b.onclick=()=>dialog.close();dialog.onclose=()=>{dialog.remove();dialog=null};dialog.showModal();b.focus();return true;
    }
    return {group,update,talk,slots};
  }
  return {create,variant,place,rows};
})();
