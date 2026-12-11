'use strict';
/* One browser wallet per BLUE account. Game-specific claims prevent repeat farming. */
(() => {
  const valid = value => Number.isSafeInteger(value) && value >= 0;
  function create(userId,home,gameId='launcher'){
    const key='blue:aura:v1:'+userId;
    const read=()=>{
      try{
        const data=JSON.parse(localStorage.getItem(key)||'{}');
        return {balance:valid(data.balance)?data.balance:0,goImported:data.goImported===true,
          claims:data.claims&&typeof data.claims==='object'&&!Array.isArray(data.claims)?data.claims:{}};
      }catch{return {balance:0,goImported:false,claims:{}};}
    };
    const emit=(balance,delta=0)=>window.dispatchEvent(new CustomEvent('blue:aura',{detail:{userId,balance,delta}}));
    function write(data,delta=0,notify=false){
      try{localStorage.setItem(key,JSON.stringify(data));}catch{return null;}
      emit(data.balance,delta);
      if(notify&&delta>0&&gameId!=='launcher')celebrate();
      return data.balance;
    }
    function change(delta){
      if(!Number.isSafeInteger(delta))return null;
      const data=read(),next=data.balance+delta;
      if(!valid(next))return null;
      if(!delta)return data.balance;
      data.balance=next;
      return write(data,delta,true);
    }
    function importGo(amount){
      const data=read();
      if(data.goImported)return data.balance;
      if(!valid(amount)||!valid(data.balance+amount))return data.balance;
      data.goImported=true;data.balance+=amount;
      return write(data)||0;
    }
    function claim(levelKey,amount,limit=1){
      if(!valid(amount)||!amount||!Number.isSafeInteger(limit)||limit<1)return 0;
      const data=read(),claimKey=gameId+':'+String(levelKey);
      const n=valid(data.claims[claimKey])?data.claims[claimKey]:0;
      if(n>=limit||!valid(data.balance+amount))return 0;
      data.claims[claimKey]=n+1;data.balance+=amount;
      return write(data,amount,true)===null?0:amount;
    }
    return {balance:()=>read().balance,change,importGo,claim};
  }
  // One short bottom-edge effect, independent of the awarded amount.
  const REWARD_DURATION=2000;
  let rewardPending=false,rewardActive=false;
  function celebrate(){
    if(rewardPending||rewardActive)return;
    rewardPending=true;
    setTimeout(()=>{
      rewardPending=false;
      if(rewardActive||!document.body||document.hidden)return;
      showReward();
    },60);
  }
  const FRAGMENT="precision mediump float;\n\nfloat hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\nfloat noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);\nreturn mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),\nmix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}\nfloat fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*noise(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}\n\nuniform vec2 uSize;\nuniform float uTime;\nvarying vec2 vUv;\nvec3 palette(float s) {\n  s=clamp(s,0.,1.);\n  vec3 pink=vec3(1.,.10,.47),red=vec3(1.,.045,.16);\n  vec3 orange=vec3(1.,.43,.045),gold=vec3(1.,.91,.37);\n  if(s<.33)return mix(pink,red,s/.33);\n  if(s<.68)return mix(red,orange,(s-.33)/.35);\n  return mix(orange,gold,(s-.68)/.32);\n}\nfloat plasma(vec2 p,float t){\n  float n=fbm(vec3(p*vec2(1.3,1.8),t*.36));\n  return .5+.5*sin(p.x*3.1+p.y*5.2+n*5.8-t*1.35);\n}\nvoid main(){\n  vec2 uv=vUv;\n  float t=uTime;\n  float aspect=uSize.x/max(uSize.y,1.);\n  vec2 p=vec2(uv.x*min(aspect,6.),uv.y);\n  float surge=sin(clamp(t/2.,0.,1.)*3.14159265);\n  float turbulence=fbm(vec3(p.x*.62,p.y*1.6,t*.36));\n  float wave=.13+.075*sin(p.x*2.7-t*1.8)+.065*sin(p.x*5.1+t*1.4);\n  float edge=uv.y-wave-(turbulence-.5)*.24;\n  vec2 lens=vec2(\n    fbm(vec3(p*1.9+vec2(.016,0.),t*.52))-fbm(vec3(p*1.9-vec2(.016,0.),t*.52)),\n    fbm(vec3(p*1.9+vec2(0.,.016),t*.52))-fbm(vec3(p*1.9-vec2(0.,.016),t*.52))\n  )*11.;\n  vec3 normal=normalize(vec3(lens*.65,1.));\n  vec3 ray=vec3(0.,0.,-1.);\n  vec2 warp=lens*.12+vec2(turbulence*.2,-t*.07);\n  // Wavelength-dependent refraction through the procedural plasma surface.\n  float r=plasma(p+warp+refract(ray,normal,1./1.32).xy*.26,t);\n  float g=plasma(p+warp+refract(ray,normal,1./1.36).xy*.26,t);\n  float b=plasma(p+warp+refract(ray,normal,1./1.40).xy*.26,t);\n  vec3 col=vec3(palette(r).r,palette(g).g,palette(b).b);\n  float detail=fbm(vec3(p*vec2(2.5,4.0)+lens*.4,t*.65));\n  float vein=pow(max(0.,1.-abs(sin((detail+edge*.9)*11.))),9.);\n  float rim=exp(-abs(edge)*28.);\n  col=mix(col,vec3(1.,.91,.60),clamp(vein*.25+rim*.27,0.,.52));\n  float core=exp(-max(edge,0.)*6.8);\n  float glow=exp(-max(uv.y,0.)*3.7);\n  float falloff=1.-smoothstep(.35,1.,uv.y);\n  float alpha=falloff*clamp(core*.68+glow*.34+rim*.20,0.,.96);\n  alpha*=.83+.17*surge;\n  gl_FragColor=vec4(clamp(col,0.,1.),alpha);\n}";
  const VERTEX='attribute vec2 aPosition;varying vec2 vUv;void main(){vUv=aPosition*.5+.5;gl_Position=vec4(aPosition,0.,1.);}';
  function makePlasma(canvas){
    let gl;
    const cleanup=()=>{try{gl?.getExtension('WEBGL_lose_context')?.loseContext();}catch{}};
    try{
      gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
      if(!gl)return null;
      const shader=(type,source)=>{
        const sh=gl.createShader(type);
        gl.shaderSource(sh,source);gl.compileShader(sh);
        if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error('AURA shader compilation failed');
        return sh;
      };
      const program=gl.createProgram(),vertex=shader(gl.VERTEX_SHADER,VERTEX),fragment=shader(gl.FRAGMENT_SHADER,FRAGMENT);
      gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('AURA shader link failed');
      gl.useProgram(program);gl.deleteShader(vertex);gl.deleteShader(fragment);
      const vertices=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
      const position=gl.getAttribLocation(program,'aPosition');
      gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
      const size=gl.getUniformLocation(program,'uSize'),time=gl.getUniformLocation(program,'uTime');
      return {
        draw(seconds){
          if(gl.isContextLost())return false;
          const width=Math.max(2,Math.min(900,Math.round(canvas.clientWidth*.65)));
          const height=Math.max(2,Math.min(220,Math.round(canvas.clientHeight*.65)));
          if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
          gl.viewport(0,0,width,height);gl.uniform2f(size,width,height);gl.uniform1f(time,seconds);
          gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return true;
        },
        dispose(){gl.deleteBuffer(vertices);gl.deleteProgram(program);cleanup();}
      };
    }catch{cleanup();return null;}
  }
  function showReward(){
    rewardActive=true;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const style=document.createElement('style');
    style.textContent=`
      .blue-aura-edge,.blue-aura-edge::backdrop{background:transparent!important;border:0!important;box-shadow:none!important;outline:0!important;pointer-events:none!important}
      .blue-aura-edge-canvas{position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none}
      .blue-aura-edge-fallback{position:absolute;inset:0;pointer-events:none;overflow:hidden;mask-image:linear-gradient(to top,#000 0%,#000b 20%,#0003 58%,transparent 100%);-webkit-mask-image:linear-gradient(to top,#000 0%,#000b 20%,#0003 58%,transparent 100%)}
      .blue-aura-edge-fallback::before{content:'';position:absolute;inset:0 -16% -16%;background:radial-gradient(ellipse at 18% 100%,#ff8b38,transparent 58%),radial-gradient(ellipse at 67% 85%,#ff2b76,transparent 63%),radial-gradient(ellipse at 95% 100%,#ffed76,transparent 57%),linear-gradient(112deg,#ff407f,#ff3828,#ffc13c,#ff267e);filter:blur(18px);background-size:140% 100%;animation:blue-aura-flow 2s ease-out both}
      @keyframes blue-aura-flow{from{transform:translateX(-5%) scaleY(.85);background-position:0 100%}to{transform:translateX(5%) scaleY(1.08);background-position:100% 100%}}
      @media(prefers-reduced-motion:reduce){.blue-aura-edge-fallback::before{animation:none}}
    `;
    document.head.append(style);
    const overlay=document.createElement('div');
    overlay.className='blue-aura-edge';overlay.setAttribute('popover','manual');overlay.setAttribute('aria-hidden','true');
    overlay.style.cssText='position:fixed;inset:auto 0 0 0;width:100%;height:min(32vh,270px);max-width:none;max-height:none;z-index:2147483647;margin:0;padding:0;overflow:hidden;pointer-events:none;opacity:0;display:block;box-sizing:border-box';
    const fallback=document.createElement('div');fallback.className='blue-aura-edge-fallback';
    const canvas=document.createElement('canvas');canvas.className='blue-aura-edge-canvas';
    overlay.append(fallback,canvas);
    (document.fullscreenElement||document.body).append(overlay);
    try{overlay.showPopover();}catch{overlay.removeAttribute('popover');}
    let plasma=null;
    if(!reduced)plasma=makePlasma(canvas);
    const useFallback=()=>{canvas.style.display='none';fallback.style.display='block';};
    if(plasma){fallback.style.display='none';if(!plasma.draw(0))useFallback();}else useFallback();
    let raf=0,timer=0,finished=false;
    const start=performance.now();
    const envelope=[
      {opacity:0,offset:0},
      {opacity:1,offset:.20},
      {opacity:.88,offset:.48},
      {opacity:.48,offset:.72},
      {opacity:0,offset:1}
    ];
    const animation=overlay.animate?.(envelope,{duration:REWARD_DURATION,easing:'linear',fill:'both'});
    const finish=()=>{
      if(finished)return;finished=true;
      clearTimeout(timer);cancelAnimationFrame(raf);
      animation?.cancel();plasma?.dispose();overlay.remove();style.remove();rewardActive=false;
    };
    let last=-100;
    const tick=now=>{
      if(finished)return;
      const elapsed=now-start;
      if(elapsed>=REWARD_DURATION){finish();return;}
      if(!animation){
        const p=elapsed/REWARD_DURATION;
        overlay.style.opacity=String(p<.20?p/.20:Math.max(0,(1-p)/.8));
      }
      if(plasma&&elapsed-last>=32){
        last=elapsed;
        if(!plasma.draw(elapsed/1000)){plasma.dispose();plasma=null;useFallback();}
      }
      raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
    timer=setTimeout(finish,REWARD_DURATION);
  }
  window.BlueAura={create};
})();
