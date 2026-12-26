// Korda island practicals. Source lights follow authored settlement groups; local looks
// follow the viewer, not a cutscene clock. No per-light shadows, billboards or extra passes.
(function (global) {
  'use strict';
  const live = new WeakMap();
  const look = {
    forest:{exposure:.868,contrast:1.041,saturation:1.025,bloom:.15,
      fogDensity:.0060,fogMax:.365,fogBase:16,fogFalloff:.058,shafts:.245,fogTint:0x9dabaa,
      keyColor:0xffd69f,keyIntensity:3.18,hemiSky:0xb1d1d2,hemiGround:0x74816c,
      hemiIntensity:.99,rimColor:0xffdf9a,rimIntensity:.67},
    meadow:{exposure:.88,contrast:1.037,saturation:1.025,bloom:.155,
      fogDensity:.0031,fogMax:.285,fogBase:14,fogFalloff:.046,shafts:.145,fogTint:0xc2cbba,
      keyColor:0xffdda1,keyIntensity:3.16,hemiSky:0xb5d0ed,hemiGround:0xa99a68,
      hemiIntensity:1.05,rimColor:0xffdda4,rimIntensity:.57},
    wreck:{exposure:.822,contrast:1.052,saturation:1.045,bloom:.145,
      fogDensity:.00165,fogMax:.23,fogBase:.4,fogFalloff:.044,shafts:.09,fogTint:0xc5c2b9,
      keyColor:0xffc48b,keyIntensity:3.07,hemiSky:0x96bfd7,hemiGround:0x867b73,
      hemiIntensity:1.06,rimColor:0xffcf8a,rimIntensity:.69},
    camp: {skyDusk:.60,exposure:.84,contrast:1.045,saturation:1.015,bloom:.21,
      fogDensity:.0057,fogMax:.40,fogBase:20,fogFalloff:.061,shafts:.21,fogTint:0x9b9ab2,
      keyColor:0xffbd88,keyIntensity:2.20,hemiSky:0xabc4ed,hemiGround:0x986c60,
      hemiIntensity:1.04,rimColor:0xffc288,rimIntensity:.67},
    castle: {skyDusk:.68,exposure:.87,contrast:1.043,saturation:1.025,bloom:.18,
      fogDensity:.0041,fogMax:.34,fogBase:35,fogFalloff:.048,shafts:.18,fogTint:0xc2a6ae,
      keyColor:0xffc18c,keyIntensity:2.92,hemiSky:0xafc4e7,hemiGround:0xa27b70,
      hemiIntensity:1.01,rimColor:0xffcf8d,rimIntensity:.70},
    beacon:{skyDusk:.46,exposure:.85,contrast:1.040,saturation:1.025,bloom:.19,
      fogDensity:.0026,fogMax:.29,fogBase:6,fogFalloff:.039,shafts:.115,fogTint:0xdbb6af,
      keyColor:0xffce98,keyIntensity:3.04,hemiSky:0xadcff0,hemiGround:0x939698,
      hemiIntensity:1.13,rimColor:0xffdcab,rimIntensity:.64}
  };
  const scalar = ['skyDusk','exposure','contrast','saturation','bloom','fogDensity','fogMax','fogBase','fogFalloff','shafts',
                  'keyIntensity','hemiIntensity','rimIntensity'];
  const color = ['keyColor','hemiSky','hemiGround','rimColor','fogTint'];
  function fade(a,b,n) {
    const t=Math.max(0,Math.min(1,(n-a)/(b-a)));return 1-t*t*(3-2*t);
  }
  function hexLerp(a,b,t){
    const R=(a>>16)&255,G=(a>>8)&255,B=a&255;
    return (Math.round(R+(((b>>16)&255)-R)*t)<<16)|
      (Math.round(G+(((b>>8)&255)-G)*t)<<8)|Math.round(B+((b&255)-B)*t);
  }

  function create(T,scene,opt={}) {
    if(live.has(scene))return live.get(scene);
    const hearth=scene.userData.kordaLandHearth={x:0,y:0,z:0,w:0};
    const group = new T.Group();group.name='Korda / practical lights';group.visible=false;
    const point=(owner,x,y,z)=>owner.localToWorld(new T.Vector3(x,y,z));
    const find=name=>scene.getObjectByName(name);
    const sources=[],zones=[],slots=[],desired=[],chosen=new Set();
    function area(tag,root,inner,outer,nearHeight,farHeight){
      const center=point(root,0,0,0);
      const zone={tag,center,inner,outer,nearHeight,farHeight};zones.push(zone);return zone;
    }
    function source(tag,owner,x,y,z,tint,power,range,importance,outer,zone){
      const s={tag,p:point(owner,x,y,z),tint,power,range,importance,outer,zone,weight:0,rank:0};
      sources.push(s);return s;
    }
    // Broad grades are deliberately separate from fixture bounds: no point-light
    // loop in the woods or at sea. Use the native Wilds.heart ellipse; meadow and
    // wreck follow the authored landmark objects in the scene graph.
    const areas=[];
    function gradeArea(tag,x,y,z,rx,rz,inner,outer,h){
      areas.push({tag,x,y,z,ix:1/rx,iz:1/rz,inner,outer,h});
    }
    gradeArea('forest',1126,23,2223,166,124,.24,1.05,89);
    const mill=find('Старая мельница'),wreck=find('Пасть · разбитая каравелла');
    if(mill){const p=point(mill,0,0,0);gradeArea('meadow',p.x,p.y,p.z+20,74,39,.33,1.04,79);}
    if(wreck){const p=point(wreck,0,0,0);gradeArea('wreck',p.x,p.y,p.z,1,1,34,98,93);}
    let fire=null;
    const coals=find('Угли'),wall=find('Громовой двор'),lens=find('Линза Френеля');
    if(coals&&coals.parent){
      const lodge=coals.parent,zone=area('camp',lodge,21,79,28,95);
      fire=source('hearth',coals,0,.92,0,0xff963a,83,17,5.1,74,zone);
      // Each house front has a pair of existing iron-bound lamps at +/-1.37
      // and the amber front windows. One light serves the lamp/window cluster.
      const doors=[['Дом следопыта',4],['Ночлег лесорубов',3.5],['Мастерская',3.5]];
      for(const [name,halfDepth] of doors){
        const house=lodge.getObjectByName(name);if(!house)continue;
        for(const side of [-1,1]) source('lantern',house,side*1.37,2.34,halfDepth+.83,
            0xffc579,18,8.5,.84,49,zone);
      }
    }
    if(wall&&wall.parent){
      const keep=wall.parent,zone=area('castle',keep,42,110,35,112);
      for(const side of [-1,1]) {
        // The tall, gold-coloured openings are part of the gate's round towers.
        source('gate slit',wall,side*(5-2.36*.3827),7.35,24+2.36*.9239,
          0xffbb69,32,12.5,1.22,74,zone);
      }
      const halls=[['Тронный зал',8,7],['Пиршественная',5,5],['Арсенал',5,5]];
      for(const [name,halfWidth,halfDepth] of halls){
        const hall=keep.getObjectByName(name);if(!hall)continue;
        for(const side of [-1,1])source('hall window',hall,side*(halfWidth+1.26)/2,1.75,halfDepth+.63,
            0xffc16c,24,10.5,1.02,59,zone);
      }
    }
    if(lens&&lens.parent){
      const zone=area('beacon',lens.parent,96,156,56,141);
      // Derive vertical centre from the existing Fresnel glass rather than
      // duplicating the height or the island's survey-to-world transform.
      if(!lens.geometry.boundingBox)lens.geometry.computeBoundingBox();
      const box=lens.geometry.boundingBox, y=(box.min.y+box.max.y)*.5;
      source('Fresnel lens',lens,0,y,0,0xffda84,138,20,1.4,147,zone);
    }
    const cap=Math.max(0,Math.min(3,Math.floor(opt.budget??2)));
    for(let i=0;i<cap;i++){
      const light=new T.PointLight(0xffcc88,0,1,2);
      light.name='Practical '+(i+1);light.layers.enable(1);light.layers.enable(2);
      light.castShadow=false;group.add(light);slots.push({light,src:null});
    }
    scene.add(group);
    let enabled=false,wasNear=false;
    function weight(z,p) {
      return fade(z.inner,z.outer,Math.hypot(p.x-z.center.x,p.z-z.center.z))*
        fade(z.nearHeight,z.farHeight,Math.abs((p.y??z.center.y)-z.center.y));
    }
    function mixLook(out,L,t){
      for(const k of scalar)if(Number.isFinite(out[k])&&Number.isFinite(L[k]))out[k]+=(L[k]-out[k])*t;
      for(const k of color)if(Number.isInteger(out[k]))out[k]=hexLerp(out[k],L[k],t);
    }
    function sample(p,out) {
      if(!p||!out)return out;
      for(const a of areas){
        const d=Math.hypot((p.x-a.x)*a.ix,(p.z-a.z)*a.iz);
        const t=fade(a.inner,a.outer,d)*fade(a.h*.35,a.h,Math.abs((p.y??a.y)-a.y));
        if(t>0)mixLook(out,look[a.tag],t);
      }
      // Settlement-specific keys take precedence over the underlying woodland.
      for(const z of zones){const t=weight(z,p);if(t>0)mixLook(out,look[z.tag],t);}
      return out;
    }
    function clear(){
      for(const slot of slots){slot.src=null;slot.light.intensity=0;}
      group.visible=false;wasNear=false;hearth.w=0;
    }
    function setEnabled(flag){
      flag=!!flag;if(flag===enabled)return;
      enabled=flag;if(!flag)clear();
    }
    function update(camera,time=0,dt=1/60,viewer) {
      if(!enabled)return;
      const p=viewer||camera?.position;if(!p)return;
      let near=0;
      for(const zone of zones) near=Math.max(near,weight(zone,p));
      if(!near){if(wasNear)clear();return;}
      desired.length=0;chosen.clear();
      // Rank only a small, static registry. Hysteresis prevents tied windows from
      // switching on a sub-pixel move; active slots fade through zero before moving.
      for(const s of sources){
        const dx=s.p.x-p.x,dy=s.p.y-(p.y??s.p.y),dz=s.p.z-p.z;
        const d2=dx*dx+dy*dy+dz*dz;
        s.weight=fade(.46*s.outer,s.outer,Math.sqrt(d2));
        if(s.weight<=0)continue;
        let current=false;for(let i=0;i<slots.length;i++)if(slots[i].src===s){current=true;break;}
        s.rank=s.importance*s.weight*(current?1.19:1)/(24+d2*.10);
        let at=desired.length;while(at&&desired[at-1].rank<s.rank)at--;
        if(at>=cap)continue;
        const n=Math.min(desired.length,cap-1);
        for(let i=n;i>at;i--)desired[i]=desired[i-1];desired[at]=s;
      }
      // Match selected sources to their previous slots first.
      for(const slot of slots) if(slot.src&&desired.includes(slot.src))chosen.add(slot.src);
      const seconds=Number.isFinite(dt)&&dt>0?Math.min(dt,.25):1/60;
      const rise=wasNear?1-Math.exp(-seconds*12):1;
      const dim=Math.exp(-seconds*22);
      const flicker=1+.040*Math.sin(time*9)+.024*Math.sin(time*19);
      let lit=false;
      for(const slot of slots){
        const light=slot.light;
        if(slot.src&&!desired.includes(slot.src)){
          light.intensity*=dim;
          if(light.intensity>.18){lit=true;continue;}
          light.intensity=0;slot.src=null;
        }
        if(!slot.src){
          for(let i=0;i<desired.length;i++) if(!chosen.has(desired[i])){
            slot.src=desired[i];chosen.add(slot.src);
            light.position.copy(slot.src.p);light.color.setHex(slot.src.tint);
            light.distance=slot.src.range;break;
          }
        }
        if(!slot.src)continue;
        const s=slot.src,target=s.power*s.weight*(s===fire?flicker:1);
        light.intensity+=(target-light.intensity)*rise;lit=lit||light.intensity>.015;
      }
      if(fire){
        const h=hearth;
        h.x=fire.p.x;h.y=fire.p.y;h.z=fire.p.z;
        h.w=fire.weight*flicker;
      }
      group.visible=lit;wasNear=true;
    }
    function dispose(){
      clear();for(const slot of slots)slot.light.dispose();scene.remove(group);delete scene.userData.kordaLandHearth;live.delete(scene);
    }
    const api={setEnabled,update,sample,dispose};live.set(scene,api);return api;
  }
  global.KordaPracticals={create};
  global.KordaLiveLook={sample(ctx,out){return live.get(ctx.scene)?.sample(ctx.viewer||ctx.camera?.position,out)||out;}};
})(globalThis);
