// Small genuine in-world room vignettes. Every original reachable residence
// receives a stable detail beside its own surveyed loot point; no new
// furniture collision, model replaces none of the original furniture.
globalThis.HouseDetails=(()=>{
  const names=[
    [/фрукт|садовая лавка/i,'fruit','В ящике ещё лежат плоды с утреннего рынка.'],
    [/винный|погреб/i,'cellar','На бочке осталась меловая отметка прошлогоднего сбора.'],
    [/почт|переплёт/i,'post','Конверты перевязаны шнуром и прижаты печатью.'],
    [/лодочник|боцман|мастерская саней/i,'frame','Незаконченная деревянная рама ждёт последней поперечины.'],
    [/сетевяз/i,'net','Оборванную ячею уже начали чинить иглой из кости.'],
    [/портн|ткац|красиль|парус/i,'spools','Нити и краски собраны для незаконченной работы.'],
    [/маячн|смотрител|фонар/i,'lantern','На верстаке лежит запасной фонарь для ночной смены.'],
    [/стеклодув/i,'pot','Готовые сосуды остывают рядом с незаконченной работой.'],
    [/навигац|ратуш|картограф/i,'map','На листе отмечен путь от гавани к северным скалам.'],
    [/пекар|кухн|сыровар/i,'bread','Хозяйка готовила провизию на несколько дней.'],
    [/часов|звезд|час|механ/i,'clock','Мастер разобрал механизм, чтобы починить его завтра.'],
    [/гончар|керами/i,'pot','Каждый сосуд немного отличается цветом глазури.'],
    [/спец|трав|аптек|цветоч|сад/i,'herbs','На дощечке аккуратно разложены местные растения.'],
    [/капитан|рыбак|морск|лоцман|порт|лодоч/i,'sea','По зарубкам видно, что лодки часто уходили в шторм.'],
    [/таверн|коф|чай|вин/i,'cups','Посуда ждёт посетителей, хотя хозяина сейчас нет.'],
    [/архив|картограф|читаль|старейшин/i,'map','Карта помнит старые тропы острова.'],
    [/портн|ткац|красиль/i,'spools','Нити и краски собраны для незаконченной работы.'],
    [/ювелир/i,'jewels','Рядом с янтарём лежит образец необработанного камня.'],
    [/художник/i,'paint','На пробной дощечке остались следы свежей краски.'],
    [/пасек/i,'honey','Глиняные крышки помечены цветом луговых цветов.'],
    [/оружейн|кузн|дровосек|пильн|мастер/i,'tools','Мастерская узнаётся по аккуратно сложенным ручным инструментам.'],
    [/гостиниц|постоял|сторож|дом|барак/i,'travel','Небольшой запас вещей оставлен человеком в пути.'],
    [/фонар/i,'lantern','Фонарь здесь берегут даже при дневном свете.'],
  ];
  const themes=['bread','clock','pot','herbs','sea','cups','map','spools','jewels','paint','honey','tools','travel','lantern'];
  const notes={
    bread:'Свежие крошки и узор на деревянной дощечке.',clock:'Небольшая шестерёнка от старого портового механизма.',
    pot:'Посуда сложена по размеру, рядом незавершённый горшок.',herbs:'Травы рассортированы по цвету и высоте.',
    sea:'Маленькая лодка и шнур, напоминающий старый морской узел.',cups:'На подносе стоят чашки и крошечный чайник.',
    map:'Развёрнутый лист отмечает едва заметную старую дорогу.',spools:'Катушки и лоскуты подобраны под цвета улиц.',
    jewels:'На ткани поблёскивают отполированные камни.',paint:'Кисти и палитра ждут нового рисунка.',
    honey:'Маленькие бочонки подписаны знаком луга.',tools:'На подставке остались деревянные рукоятки.',
    travel:'Свернутый дорожный плед и походная кружка.',lantern:'Запасной фонарь подсвечивает порог маленьким огоньком.'
  };
  const hash=s=>[...String(s)].reduce((a,c)=>Math.imul(a^c.charCodeAt(0),16777619)>>>0,2166136261);
  function design(id,label,kind){
    const seed=hash(id),match=names.find(([r])=>r.test(label));
    const regionalThemes={beach:['sea','travel','lantern','cups'],cove:['sea','herbs','pot','lantern','map'],cedar:['spools','tools','honey','clock','travel'],forest:['tools','map','lantern','herbs']};
    const generic=match?.[1]==='travel'&&/дом|барак/i.test(label),options=regionalThemes[kind]||themes;
    const theme=(!generic&&match?.[1])||options[(seed>>>5)%options.length],palette=[0xaf6841,0x557c7b,0x9775a0,0xa18a50,0x87553a,0x599568,0xbd5755,0xa49bc0];
    const regional=kind==='cedar'?'Горный обычай: ':kind==='cove'?'Следы жизни у воды: ':kind==='beach'?'Береговой быт: ':kind==='forest'?'Лесной стан: ':'Ракушки: ';
    return {seed,theme,color:palette[seed%palette.length],title:label,note:label+' · '+regional+((!generic&&match?.[2])||notes[theme])};
  }
  function model(art,d){
    const {theme,color,seed}=d,dark=0x5c4235,oak=0x97683f,pale=0xe6c79a,metal=0xa9b8b2,gold=0xd6ac50;
    return art(({box,pole,bud,rod,cone})=>{
      // Unique painted trays/fabrics, each follows its resident's profession.
      const W=.6+(seed%5)*.045,L=.49+((seed>>>4)%4)*.045;
      box(dark,0,.035,0,W,.07,L);
      box(color,0,.082,0,W-.04,.025,L-.04);
      for(const s of [-1,1])box(pale,s*(W*.5-.065),.098,0,.034,.018,L*.77);
      const jar=(x,z,r,h,c)=>{pole(c,x,.1+h*.5,z,r,h,r);pole(gold,x,.1+h,z,r*1.04,.035,r*1.04)};
      if(theme==='bread'){
        for(let i=0;i<3;i++){bud(0xb87537,-.17+i*.17,.19,.015,.11,.08,.15);for(let j=0;j<2;j++)box(0xe4ba74,-.17+i*.17+.03*j,.252,-.045,.019,.018,.12,0,.6)}
        box(oak,.0,.13,.14,.43,.037,.13);
      }else if(theme==='clock'){
        pole(dark,-.1,.29,0,.15,.4,.14);pole(gold,-.1,.46,0,.14,.035,.14);
        box(pale,-.1,.33,.15,.19,.17,.025);rod(dark,[-.1,.33,.172],[-.045,.386,.172],.012);
        for(let k=0;k<8;k++){const a=k*Math.PI/4;bud(metal,.165+.102*Math.cos(a),.145,.105*Math.sin(a),.036,.025,.036)}
      }else if(theme==='fruit'){
        for(let i=0;i<5;i++)box(oak,-.21+i*.105,.126,.02,.088,.046,.33);
        for(const z of [-.145,.185])box(oak,0,.20,z,.55,.12,.038);
        for(const x of [-.257,.257])box(dark,x,.21,.02,.031,.13,.36);
        for(let i=0;i<8;i++){const x=-.175+.116*(i%4),z=-.053+.131*(i>>2),y=.214+.029*(i%3);
          bud([0xc37d37,0xad4f38,0xc3a648][i%3],x,y,z,.074,.073,.069);
          if(i%3===0)bud(0x648849,x+.027,y+.068,z,.04,.019,.018,0,0,.46);}
      }else if(theme==='cellar'){
        // A little cooper's sampling cask resting on a timber cradle.
        for(const z of [-.145,.145])box(dark,-.075,.152,z,.32,.115,.06);
        pole(oak,-.075,.28,0,.148,.39,.148,Math.PI/2);
        for(const z of [-.139,.139])pole(metal,-.075,.28,z,.155,.026,.155,Math.PI/2);
        box(pale,-.071,.299,.201,.081,.031,.014,0,0,-.16);
        for(let i=0;i<8;i++)bud(i%2?0x70496a:0x68465e,.182+.028*Math.cos(i*2.39),.142+.025*(i%3),-.09+.029*Math.sin(i*2.39),.037,.033,.036);
        bud(0x64834b,.202,.208,-.10,.067,.019,.035);
      }else if(theme==='post'){
        for(let i=0;i<3;i++){const z=-.08+.041*i;box(pale,-.058,.132+i*.028,z,.34,.026,.21,0,.08*i);
          box(0x94684c,-.015,.15+i*.028,z+.021,.015,.007,.21);}
        bud(0xa84642,.003,.218,.019,.037,.012,.028);
        pole(dark,.185,.146,-.067,.056,.065,.056);bud(0xac7945,.185,.221,-.067,.047,.067,.045);
      }else if(theme==='frame'){
        // Curved rails, trestles and real ribs rather than a clock at a boathouse.
        for(const x of [-.17,.17])box(dark,x,.147,0,.049,.097,.28);
        for(let i=0;i<6;i++){const x=-.255+i*.086,w=.061+.075*Math.sin(Math.PI*i/6),v=.061+.075*Math.sin(Math.PI*(i+1)/6);
          for(const d of [-1,1])rod(oak,[x,.224,d*w],[x+.086,.218,d*v],.022);
          rod(pale,[x,.214,w],[x,.214,-w],.016);}
      }else if(theme==='net'){
        for(let i=0;i<=6;i++){const x=(i-3)*.07,z=(i-3)*.045;
          rod(pale,[x,.13,-.145],[x+.04,.139,.135],.009);rod(0xa38458,[-.21,.145,z],[.25,.148,z],.011);}
        for(const x of [-.20,.02,.24])bud(oak,x,.155,-.15,.036,.027,.039);
        rod(pale,[-.06,.165,.11],[.17,.17,.035],.014);
      }else if(theme==='pot'){
        for(let i=0;i<3;i++){const x=-.19+i*.19,h=.11+.06*i,r=.074+.012*i;
          pole(i%2?color:0xaf6946,x,.11+h/2,0,r,h,r);pole(pale,x,.10+h,0,r*1.28,.032,r*1.28);bud(dark,x,.114+h,0,r*.73,.016,r*.73)}
      }else if(theme==='herbs'){
        for(let i=0;i<5;i++){const a=i*2.399,x=.17*Math.cos(a),z=.14*Math.sin(a);
          rod(0x567b3d,[x,.1,z],[x+.035,.31+i*.014,z+.04],.014);bud(i%2?0x738a49:0x4d875a,x+.045,.24,z+.02,.06,.105,.044)}
        jar(.17,-.1,.056,.16,0x8c644a);
      }else if(theme==='sea'){
        box(oak,-.035,.145,0,.40,.10,.155);bud(0x68423a,-.06,.22,0,.19,.06,.095);
        pole(dark,-.05,.34,0,.021,.40,.021);box(pale,.046,.34,0,.16,.17,.028,0,0,-.17);
        for(let i=0;i<12;i++){const a=i*Math.PI/6;rod(0xd3a06b,[.18+.064*Math.cos(a),.135,.12+.064*Math.sin(a)],[.18+.064*Math.cos(a+Math.PI/6),.135,.12+.064*Math.sin(a+Math.PI/6)],.012)}
      }else if(theme==='cups'){
        for(let s of [-1,1]){jar(.18*s,.1,.057,.12,s<0?color:pale);bud(dark,.18*s,.23,.1,.045,.009,.045)}
        bud(color,0,.22,-.065,.12,.12,.10);rod(dark,[.07,.23,-.065],[.2,.27,-.065],.032);bud(dark,0,.34,-.065,.035,.03,.035);
      }else if(theme==='map'){
        box(pale,-.08,.12,0,.37,.025,.31,0,.06);
        for(let i=0;i<4;i++)rod(i===1?color:0x6a885b,[-.22+i*.035,.138,-.11],[.02+i*.012,.138,.07-i*.02],.011);
        rod(dark,[-.24,.15,-.15],[-.24,.15,.15],.018);pole(gold,.18,.13,-.09,.075,.035,.075);
        rod(0xab433d,[.18,.16,-.15],[.18,.16,-.04],.01);
      }else if(theme==='spools'){
        for(let i=0;i<4;i++){const x=-.21+i*.14,c=[color,0xe4c57c,0x526d87,0xb96c5a][i];pole(c,x,.17,0,.051,.14,.051);pole(oak,x,.105,0,.065,.028,.065);pole(oak,x,.245,0,.065,.028,.065)}
        rod(metal,[-.13,.14,.14],[.17,.145,.12],.013);
      }else if(theme==='jewels'){
        for(let i=0;i<6;i++){const a=i*2.4;bud([0xdec366,0x75b4b2,0xb6a6cf][i%3],.19*Math.cos(a),.15+.015*(i%2),.14*Math.sin(a),.056,.058,.045,0,a,.26)}
        bud(0xc89351,.19,.18,-.15,.095,.075,.09);
      }else if(theme==='paint'){
        bud(oak,-.07,.13,.02,.22,.025,.14);
        for(let i=0;i<5;i++){const a=i*1.2;bud([0xb34b40,0x77874e,0x847eaa,0xe4bf57,color][i],-.07+.13*Math.cos(a),.163,.02+.09*Math.sin(a),.044,.021,.041)}
        for(let i=0;i<2;i++){rod(dark,[.05,.13,-.17+i*.08],[.26,.28,-.04+i*.08],.012);bud(0xb39263,.264,.284,-.04+i*.08,.025,.035,.025)}
      }else if(theme==='honey'){
        for(let i=0;i<3;i++){const x=-.18+i*.18,h=.12+i*.045;jar(x,0,.07,h,[color,0xd18e43,0xe1b255][i]);box(pale,x,.18,.07,.07,.05,.01)}
      }else if(theme==='tools'){
        rod(dark,[-.19,.13,-.10],[.15,.13,.12],.025);box(metal,.15,.16,.12,.15,.095,.08,0,.63);
        rod(oak,[-.16,.14,.13],[.15,.18,-.085],.022);bud(metal,-.16,.14,.13,.069,.032,.065);
        for(let i=0;i<3;i++)box(0x705038,.17-i*.06,.135,-.14,.043,.05,.12,0,.1*i);
      }else if(theme==='lantern'){
        box(dark,0,.14,0,.21,.08,.18);box(0xf6c264,0,.29,0,.14,.22,.14);
        for(const x of [-.08,.08])for(const z of [-.08,.08])pole(metal,x,.28,z,.018,.24,.018);
        cone(dark,0,.43,0,.14,.11,.14);rod(dark,[-.04,.49,0],[.04,.49,0],.021);
      }else{
        pole(color,-.1,.19,0,.11,.18,.11,Math.PI/2);for(let s of [-1,1])box(pale,-.1+s*.08,.18,0,.025,.15,.23);
        jar(.16,.06,.069,.12,metal);box(dark,-.08,.14,-.17,.25,.07,.08);
      }
      const x=-W*.36,z=L*.34,detail=seed%6;
      if(detail===0){bud(pale,x,.14,z,.045,.047,.058);box(dark,x,.145,z+.046,.05,.024,.016)}
      if(detail===1){rod(dark,[x-.06,.14,z-.04],[x+.07,.159,z+.045],.014);bud(metal,x+.07,.164,z+.045,.03,.021,.029)}
      if(detail===2){for(let j=0;j<3;j++)bud(j%2?gold:color,x+.028*j,.13+.017*j,z-.035*j,.023,.022,.023)}
      if(detail===3){for(let j=0;j<3;j++)box(j%2?pale:color,x,.13+j*.025,z,.09-.01*j,.023,.075-j*.009)}
      if(detail===4){pole(dark,x,.15,z,.042,.08,.042);pole(pale,x,.195,z,.053,.025,.053)}
      if(detail===5){bud(oak,x,.13,z,.075,.026,.057);bud(color,x,.16,z,.046,.017,.041)}
    },'Дом · '+d.title);
  }
  const placeID=id=>id.startsWith('house-loot-v1:port:')?'home'+id.split(':').at(-1):'house:'+id;
  function create(T,scene,art,book,notify){
    const root=new T.Group();scene.add(root);let active=null,visual;
    function update(spot,p,t,enabled){
      if(!spot?.detail||!enabled){root.visible=false;return}
      if(active!==spot.id){
        if(visual){visual.removeFromParent();visual.geometry?.dispose?.()}
        active=spot.id;const d=design(spot.id,spot.detail.label,spot.detail.kind);
        visual=model(art,d);
        root.userData.detail=d;root.add(visual);
        root.position.set(spot.detail.x,spot.detail.y,spot.detail.z);
        root.rotation.y=(d.seed%8)*Math.PI/4;
      }
      root.visible=true;
      const d=root.userData.detail,id='detail:'+spot.id;
      // Let the player approach the small vignette rather than auto-discover
      // every nearby roof. The original household reward is unchanged.
      if(p&&Math.hypot(p.x-root.position.x,p.z-root.position.z)<1.55&&Math.abs(p.y-root.position.y)<.8){
        book.mark(placeID(spot.id));
        if(!book.has(id)){book.mark(id);notify(d.note)}
      }
    }
    return {update,root}
  }
  return {design,model,create,placeID};
})();
