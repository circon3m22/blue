// Last Light. The world owns the checkpoint; this director only decides when the cut is invisible.
const LastLight=(()=>{
  const MOVE=1.98, END=4.64, clamp=x=>Math.max(0,Math.min(1,x));
  const ease=(a,b,t)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)};
  function envelope(t){
    const fall=ease(0,.62,t),wake=ease(2.12,END,t),newBank=t>=MOVE;
    return {ink:fall*(1-ease(1.72,2.24,t)),dark:ease(1.38,1.87,t)*(1-ease(2.25,2.87,t)),
      title:ease(.19,.62,t)*(1-ease(1.36,1.8,t)),gold:ease(2.12,2.7,t)*(1-ease(2.82,4.24,t)),
      lens:newBank?1-wake:ease(0,1.89,t),wake,newBank,
      bars:ease(.08,.78,t)*(1-ease(3.43,4.57,t)),hud:ease(4.05,END,t)};
  }
  let t=0,busy=false,moved=false,revive,overlay,label,shade,slats,reduce=false,setup,onEnd,onMove;
  function block(e){
    if(!busy||globalThis.goatBoot?.contextLost||e.target?.closest?.('#goatBoot,#turnDevice'))return;
    if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();
  }
  // Own both the title's capture listeners and a held touch until the last frame.
  for(const name of ['keydown','keyup','pointerdown','pointermove','pointerup','click','dblclick','wheel','touchstart','touchend','contextmenu'])
    addEventListener(name,block,{capture:true,passive:false});
  function dom(){
    if(overlay)return;
    overlay=document.createElement('div');overlay.id='lastLight';overlay.hidden=true;
    shade=document.createElement('div');shade.className='ll-night';
    slats=document.createElement('div');slats.className='ll-bars';
    label=document.createElement('div');label.className='ll-title';label.setAttribute('role','status');
    const word=document.createElement('strong');word.textContent='МЕРТВ';label.append(word);
    overlay.append(shade,slats,label);document.body.append(overlay);
  }
  function begin(next){
    if(busy)return false;
    dom();busy=true;moved=false;t=0;revive=next;reduce=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false;
    if(typeof KordaScore!=='undefined')KordaScore.death(true);
    setup?.();overlay.hidden=false;document.body.classList.add('last-light');paint(envelope(t));return true;
  }
  function paint(e){
    uniforms.llInk.value=e.ink;uniforms.llGlow.value=e.gold;
    const s=overlay.style;
    s.setProperty('--ll-wash',e.ink.toFixed(3));s.setProperty('--lip',e.bars.toFixed(3));s.setProperty('--word',e.title.toFixed(3));s.setProperty('--black',e.dark.toFixed(3));
    document.body.style.setProperty('--ll-hud',e.hud.toFixed(3));
  }
  function advance(dt){
    if(!busy)return;
    t=Math.min(END,t+Math.max(0,Math.min(.24,dt||0)));
    paint(envelope(t));
    if(!moved&&t>=MOVE){moved=true;const original=revive;revive=null;original();onMove?.();}
    if(t>=END){busy=false;overlay.hidden=true;document.body.classList.remove('last-light');
      document.body.style.removeProperty('--ll-hud');releasePlate();
      if(typeof KordaScore!=='undefined')KordaScore.death(false);
      onEnd?.();}
  }
  // One texture fetch per pixel, no readback and no second world render. Copy only the
  // framebuffer the player actually sees (works with the game's fallback rendering too).
  // Oversized buffers use the lightweight optical overlay without allocating a texture.
  const uniforms={llInk:{value:0},llGlow:{value:0}};
  const grade=`uniform float llInk,llGlow;
    vec3 lastLightInk(vec3 original,vec2 uv0){
      if(llInk+llGlow<.001)return original;
      vec2 p=(uv0-.5)*vec2(1.24,1.);float rim=smoothstep(.15,.80,length(p));
      float paper=fract(dot(mod(floor(gl_FragCoord.xy/2.),4.),vec2(.3125,.6875)))-.5;
      float ray=exp(-4.2*abs(p.x+.72*p.y+.23))*(.48+.52*uv0.y);
                float luma=dot(original,vec3(.23,.66,.11));
          vec3 dye=mix(vec3(.081,.022,.087),vec3(.62,.095,.173),smoothstep(.0,.54,luma));
          dye=mix(dye,vec3(.97,.365,.261),smoothstep(.38,.86,luma));
          dye=mix(dye,vec3(1.,.80,.62),smoothstep(.78,1.,luma));
          vec3 c=mix(original,dye*(1.-.56*rim)+paper*.012,llInk);
          c+=llGlow*(.14+.41*ray)*(1.-c)*vec3(1.,.61,.26);
return c; }`;
  let pass=null,disabled=false;
  function releasePlate(){if(pass?.plate){pass.plate.dispose();pass.plate=null;pass.uniforms.plate.value=null}}
  function glass(T,r,e,overlayOnly){
    if(e.ink+e.gold<=.001||r.getContext().isContextLost())return;
    if(!pass){
      const props={...uniforms,plate:{value:null},capture:{value:0},ink:{value:0},glow:{value:0}},scene=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1);
      const mat=new T.ShaderMaterial({name:'Last Light / garnet print',transparent:true,depthTest:false,depthWrite:false,toneMapped:false,uniforms:props,
        vertexShader:'varying vec2 uv0; void main(){uv0=uv; gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:`${grade}
        varying vec2 uv0;uniform sampler2D plate;uniform float capture,ink,glow;
        void main(){vec2 p=(uv0-.5)*vec2(1.24,1.); float rim=smoothstep(.15,.80,length(p));
          float paper=fract(dot(mod(floor(gl_FragCoord.xy/2.),4.),vec2(.3125,.6875)))-.5;
          float ray=exp(-4.2*abs(p.x+.72*p.y+.23))*(.48+.52*uv0.y);
          if(capture<.5){float a=ink*(.38+.45*rim),b=glow*(.10+.26*ray);
            vec3 tint=mix(vec3(.84,.102,.127),vec3(.132,.016,.095),rim);
            gl_FragColor=vec4((tint*a+vec3(.99,.74,.43)*b)/max(.0001,a+b),a+b);return;}
          vec3 original=texture2D(plate,uv0).rgb;
          gl_FragColor=vec4(lastLightInk(original,uv0),1.);}`});
      const screen=new T.Mesh(new T.PlaneGeometry(2,2),mat);screen.frustumCulled=false;scene.add(screen);pass={uniforms:props,scene,eye,plate:null};
    }
    const u=pass.uniforms,gl=r.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    const clear=r.autoClear,rt=r.getRenderTarget();
    try{
      r.setRenderTarget(null);r.autoClear=false;
      if(pass.plate&&(pass.plate.image.width!==w||pass.plate.image.height!==h))releasePlate();
      u.capture.value=0;
      if(!overlayOnly&&w>0&&h>0&&w*h<=8388608){
        pass.plate??=new T.FramebufferTexture(w,h);r.copyFramebufferToTexture(pass.plate);u.plate.value=pass.plate;u.capture.value=1;
      }
      u.ink.value=e.ink;u.glow.value=e.gold;r.render(pass.scene,pass.eye);
    }finally{r.autoClear=clear;r.setRenderTarget(rt)}
  }
  function draw(T,r,camera,actor,render){
    if(!busy){render(camera);return}
    const e=envelope(t),p=camera.position,q=camera.quaternion,zoom=camera.zoom,px=p.x,py=p.y,pz=p.z,qx=q.x,qy=q.y,qz=q.z,qw=q.w;
    const ax=actor?.rotation.x,az=actor?.rotation.z;
    try{
      // Stay on the collision-tested viewing ray. Using the real gameplay lens
      // retains the castle's occlusion mode, pixel pass, and the player's zoom.
      const amount=e.lens*(reduce?.14:1);
      camera.zoom=zoom*(1+(e.newBank?.24:.12)*amount);camera.updateProjectionMatrix();
      camera.translateZ(-(e.newBank?.56:.19)*amount);camera.rotateZ((e.newBank?-.018:.036)*amount);camera.updateMatrixWorld();
      if(actor){actor.rotation.z+=(e.newBank?-.13:.39)*e.lens;actor.rotation.x+=.12*e.lens;actor.updateMatrixWorld()}
      const method=render(camera);
      if(method!=='graded'&&!disabled){
        try{glass(T,r,e,method==='optical')}catch(error){
          // Keep the checkpoint and input clock alive on a resource-starved driver.
          disabled=true;overlay.classList.add('ll-backup');releasePlate();console.warn('Last Light optical fallback:',error);
        }
      }
    }finally{
      p.set(px,py,pz);q.set(qx,qy,qz,qw);camera.zoom=zoom;camera.updateProjectionMatrix();camera.updateMatrixWorld();
      if(actor){actor.rotation.x=ax;actor.rotation.z=az;actor.updateMatrixWorld()}
    }
  }
  return {begin,advance,draw,uniforms,grade,bind(start,end,afterReset){setup=start;onEnd=end;onMove=afterReset},get active(){return busy},get elapsed(){return t}};
})();
