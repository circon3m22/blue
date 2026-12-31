'use strict';
/* Движок заставки KNOPIK GO 2. WebGL2 без сторонних библиотек.
   Кадр: фон → 3D-слои коллажа → портал «2» → размытие движения → палитра 960×540 → свечение, зерно, логотип. */
// The palette and logo are authored at 960 x 540. Supersample only
// when the viewport can display the extra detail.
const scale = Math.min(parent.innerWidth, parent.innerHeight * 16/9) > 960 ? 2 : 1;
const W = 960 * scale, H = 540 * scale, AW = 960, AH = 540, TAN = Math.tan(25*Math.PI/180), ASPECT = W/H, FPS = 60, DURATION = 12;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a)*t;
const smooth = x => { x = clamp(x); return x*x*(3 - 2*x); };
const seg = (t, a, b) => clamp((t - a)/(b - a));
const back = (t, k = 1.7) => { t = clamp(t) - 1; return t*t*((k + 1)*t + k) + 1; };
const rnd = i => { const v = Math.sin(i*127.1 + 311.7)*43758.5453; return v - Math.floor(v); };

/* монотонный кубический сплайн по ключам [t, v] — камера без рывков и «перелётов» */
function spline(keys) {
  const n = keys.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((keys[i+1][1] - keys[i][1])/(keys[i+1][0] - keys[i][0]));
  m[0] = d[0]; m[n-1] = d[n-2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i-1]*d[i] <= 0 ? 0 : 2/(1/d[i-1] + 1/d[i]);
  return t => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n-1][0]) return keys[n-1][1];
    let i = 0; while (t > keys[i+1][0]) i++;
    const h = keys[i+1][0] - keys[i][0], u = (t - keys[i][0])/h, u2 = u*u, u3 = u2*u;
    return keys[i][1]*(2*u3 - 3*u2 + 1) + m[i]*h*(u3 - 2*u2 + u) + keys[i+1][1]*(-2*u3 + 3*u2) + m[i+1]*h*(u3 - u2);
  };
}

const QUAD_VS = `#version 300 es
in vec2 a; uniform vec2 uC, uHalf; uniform float uRot; uniform vec4 uUV; out vec2 uv;
void main(){ vec2 p = a*uHalf; float c = cos(uRot), s = sin(uRot); p = vec2(c*p.x - s*p.y, s*p.x + c*p.y) + uC;
  uv = uUV.xy + (a*.5 + .5)*uUV.zw; gl_Position = vec4(p/vec2(960.,540.) - 1., 0., 1.); }`;
const FULL_VS = `#version 300 es
in vec2 a; out vec2 uv; void main(){ uv = a*.5 + .5; gl_Position = vec4(a, 0., 1.); }`;
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; in vec2 uv; out vec4 o;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }`;

const FS = {
quad: `uniform sampler2D uTex; uniform vec3 uTint; uniform float uTk, uAlpha;
void main(){ vec4 c = texture(uTex, uv); if(c.a < .004) discard;
  vec3 r = c.rgb/c.a; float l = dot(r, vec3(.3,.59,.11));
  r = mix(r, uTint*(.45 + l*1.15), uTk); o = vec4(r*c.a, c.a)*uAlpha; }`,

bg: `uniform sampler2D uA, uB; uniform float uProg, uZoomA, uZoomB, uTime, uWaterA, uWaterB; uniform vec2 uOff;
vec3 pick(sampler2D t, float z, float water){ vec2 q = (uv - .5)/z + .5 + uOff;
  if(water > 0. && q.y < .46) q.x += sin(q.y*190. + uTime*3.1)*.0022*(.46 - q.y)*3.;
  return texture(t, clamp(q, .001, .999)).rgb; }
void main(){ vec2 b = floor(uv*vec2(80.,45.)); vec2 q = b*24./vec2(1920.,1080.) - .5;
  vec3 c = pick(uA, uZoomA, uWaterA);
  if(uProg > 0.){
    float edge = uProg*1.24 - .16 - length(q*vec2(1.78,1.))*.62 - hash(b)*.28;
    c = mix(c, pick(uB, uZoomB, uWaterB), smoothstep(-.15,.15,edge));
    c = mix(c, vec3(1.,.82,.4), .13*(1.-smoothstep(0.,.11,abs(edge))));
  }
  o = vec4(c, 1.); }`,

portal: `uniform vec3 uCam; uniform vec2 uCenter; uniform float uRoll, uScale, uSolid, uFoil, uRays, uTime;
const vec4 R[8] = vec4[8](vec4(33,6,152,55),vec4(20,18,177,44),vec4(8,31,56,48),vec4(153,31,56,97),
  vec4(31,92,167,47),vec4(19,104,75,51),vec4(8,117,85,102),vec4(8,165,201,54));
float two(vec2 n){ float d = 1e9; for(int i = 0; i < 8; i++){ vec2 h = R[i].zw*.5; vec2 q = abs(n - R[i].xy - h) - h;
  d = min(d, length(max(q, 0.)) + min(max(q.x, q.y), 0.)); } return d; }
void main(){ vec2 ndc = uv*2. - 1.; vec2 dir = ndc*vec2(${(ASPECT*TAN).toFixed(6)}, ${TAN.toFixed(6)});
  float c = cos(-uRoll), s = sin(-uRoll); dir = vec2(c*dir.x - s*dir.y, s*dir.x + c*dir.y);
  vec2 P = uCam.xy + dir*uCam.z; vec2 n = (P - uCenter)/uScale*vec2(1.,-1.) + vec2(110.,112.);
  float d = two(n);
  vec3 gold = mix(vec3(1.,.93,.72), vec3(.95,.48,.36), clamp(n.y/224., 0., 1.));
  if(d <= 0. && uSolid > -.5){ if(uSolid <= 0.) discard; o = vec4(gold*uSolid, uSolid); return; }
  vec2 m = (uv - .5)*vec2(1.7778,1.); float r = length(m), an = atan(m.y, m.x);
  vec3 col = vec3(.074,.051,.141) + vec3(.16,.07,.2)*exp(-r*r*9.)*uFoil;
  if(uRays > 0.){ float k = sin(an*9. + uTime*1.3) + sin(an*14. - uTime*2.1) + sin(an*5. + 2.);
    float beam = smoothstep(.6, 2.2, k)*exp(-r*2.4)*smoothstep(.015, .09, r);
    vec3 rc = sin(an*2. + 1.) > .2 ? vec3(1.,.72,.34) : (sin(an*3.) > 0. ? vec3(.95,.45,.4) : vec3(.6,.24,.5));
    col = mix(col, rc, clamp(beam*uRays*1.5, 0., .9)); }
  if(uFoil > 0.){
    if(two(n - vec2(0., 9.1*uFoil)) < 15.2*uFoil) col = vec3(.157,.09,.329);
    if(two(n - vec2(0., 6.3*uFoil)) < 11.2*uFoil) col = vec3(.506,.153,.463);
    if(two(n - vec2(0., 3.5*uFoil)) < 7.2*uFoil) col = vec3(1.,.416,.4);
    if(two(n - vec2(0., 1.4*uFoil)) < 3.8*uFoil) col = vec3(1.,.835,.459);
    if(d < 1.1*uFoil) col = vec3(.11,.06,.2); }
  o = vec4(col, 1.); }`,

blur: `uniform sampler2D uTex; uniform float uS;
void main(){ if(uS < .002){ o = texture(uTex, uv); return; }
  vec3 c = vec3(0.); float j = hash(gl_FragCoord.xy);
  for(int i = 0; i < 14; i++){ float k = (float(i) + j)/14. - .5; c += texture(uTex, (uv - .5)*(1. + k*uS) + .5).rgb; }
  o = vec4(c/14., 1.); }`,

pal: `uniform sampler2D uTex; uniform sampler3D uLUT; uniform vec3 uPal[24];
void main(){ vec3 c = texture(uTex, uv).rgb; ivec3 q = ivec3(clamp(c*47. + .5, 0., 47.));
  vec4 e = texelFetch(uLUT, ivec3(q.b, q.g, q.r), 0); float t = clamp((e.b - .5)*1.45 + .5, 0., 1.);
  int bay[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
  ivec2 p = ivec2(gl_FragCoord.xy); float th = (float(bay[(p.y % 4)*4 + (p.x % 4)]) + .5)/16.;
  o = vec4(uPal[int((t > th ? e.g : e.r)*255. + .5)], 1.); }`,

bright: `uniform sampler2D uTex;
void main(){ vec3 c = texture(uTex, uv).rgb; o = vec4(c*clamp((dot(c, vec3(.3,.59,.11)) - .66)/.34, 0., 1.), 1.); }`,

gauss: `uniform sampler2D uTex; uniform vec2 uDir;
void main(){ vec3 c = vec3(0.); float w[5] = float[5](.227,.195,.122,.054,.016);
  for(int i = -4; i <= 4; i++) c += texture(uTex, uv + uDir*float(i)*1.6).rgb*w[abs(i)];
  o = vec4(c, 1.); }`,

out: `uniform sampler2D uArt, uBloom, uOver; uniform float uFrame, uFlash, uFade;
void main(){ vec3 c = texture(uArt, uv).rgb; vec4 l = texture(uOver, uv); c = l.rgb + c*(1. - l.a);
  vec3 g = texture(uBloom, uv).rgb*.62; c = c + g*(1. - c);
  vec2 q = uv*2. - 1.; c *= 1. - .26*pow(clamp((length(q) - .62)/.75, 0., 1.), 1.6);
  c = mix(c, vec3(1.,.94,.8), uFlash);
  c += (hash(floor(uv*vec2(960.,540.)) + mod(uFrame, 61.)*17.3) - .5)*.028;
  o = vec4(c*uFade, 1.); }`
};

async function createEngine(canvas, ASSETS) {
  canvas.width=W; canvas.height=H;
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error('Нужен браузер с WebGL2');
  const prog = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + src);
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const loc = {};
    return { p, u: n => (n in loc ? loc[n] : (loc[n] = gl.getUniformLocation(p, n))) };
  };
  const P = { quad: prog(QUAD_VS, HEAD + FS.quad) };
  for (const k of ['bg', 'portal', 'blur', 'pal', 'bright', 'gauss', 'out']) P[k] = prog(FULL_VS, HEAD + FS[k]);
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const texture = (src, mip = true, filter = gl.LINEAR) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const tex = {};
  const images=Object.entries(ASSETS.images);
  // Forty-six authored textures decode to more than 100 MiB. Upload a
  // bounded group immediately, release its source image, then load the next.
  // onload is sufficient for texImage2D and avoids Image.decode() promises
  // that can remain pending indefinitely in a staged/invisible mobile frame.
  let next=0;
  async function upload(){
    while(next<images.length){
      const [k,url]=images[next++];
      const im=await new Promise((resolve,reject)=>{
        const image=new Image();
        const timer=setTimeout(()=>failed(Error('Intro image timeout: '+url)),25000);
        const done=()=>{clearTimeout(timer);image.onload=image.onerror=null;resolve(image)};
        const failed=error=>{clearTimeout(timer);image.onload=image.onerror=null;reject(error)};
        image.onload=done;image.onerror=()=>failed(Error('Missing intro image: '+url));
        image.src=url;
        if(image.complete&&image.naturalWidth)done();
      });
      if(gl.isContextLost())throw Error('Intro graphics context lost');
      tex[k]={t:texture(im,!k.startsWith('icon'),k.startsWith('icon')?gl.NEAREST:gl.LINEAR),w:im.naturalWidth,h:im.naturalHeight};
      // Drop the decoded CPU image reference after the synchronous upload.
      im.removeAttribute('src');
    }
  }
  await Promise.all(Array.from({length:4},upload));
  const lut = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_3D, lut);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB8, 48, 48, 48, 0, gl.RGB, gl.UNSIGNED_BYTE, ASSETS.lut);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const pal = new Float32Array(ASSETS.palette.flatMap(h => [1, 3, 5].map(i => parseInt(h.slice(i, i+2), 16)/255)));

  const target = (w, h, filter) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, filter);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  };
  const fbScene = target(W, H, gl.LINEAR), fbBlur = target(W, H, gl.LINEAR), fbArt = target(AW, AH, gl.NEAREST),
        fbA = target(240, 135, gl.LINEAR), fbB = target(240, 135, gl.LINEAR);
  const overlay = document.createElement('canvas'); overlay.width = AW; overlay.height = AH;
  const octx = overlay.getContext('2d');
  const overTex = texture(overlay, false, gl.NEAREST);

  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const use = (p, fb) => {
    gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, fb ? fb.f : null);
    gl.viewport(0, 0, fb ? fb.w : W, fb ? fb.h : H);
  };
  const draw = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  function quad(name, cx, cy, hw, hh, rot, uvr, tint, tk, alpha) {
    const q = P.quad;
    bind(0, tex[name].t);
    gl.uniform2f(q.u('uC'), cx, cy); gl.uniform2f(q.u('uHalf'), hw, hh); gl.uniform1f(q.u('uRot'), rot);
    gl.uniform4f(q.u('uUV'), uvr[0], uvr[1], uvr[2], uvr[3]);
    gl.uniform3f(q.u('uTint'), tint[0], tint[1], tint[2]); gl.uniform1f(q.u('uTk'), tk); gl.uniform1f(q.u('uAlpha'), alpha);
    draw();
  }

  /* SC — описание сцены из layout.js */
  // Back-pressure for slower GPUs. Drop stale frames instead of queuing
  // a string of full-screen passes long after their musical cue.
  let pending;
  function render(t, SC, logo) {
    if (pending) {
      if (gl.clientWaitSync(pending, 0, 0) === gl.TIMEOUT_EXPIRED) return;
      gl.deleteSync(pending);
    }
    const cam = SC.camera(t);
    const frame = Math.round(t*FPS);
    // фон
    use(P.bg, fbScene); gl.disable(gl.BLEND);
    const bg = SC.background(t, cam);
    bind(0, tex[bg.a].t); bind(1, tex[bg.b].t);
    gl.uniform1i(P.bg.u('uA'), 0); gl.uniform1i(P.bg.u('uB'), 1);
    gl.uniform1f(P.bg.u('uProg'), bg.p); gl.uniform1f(P.bg.u('uZoomA'), bg.za); gl.uniform1f(P.bg.u('uZoomB'), bg.zb);
    gl.uniform1f(P.bg.u('uTime'), t); gl.uniform1f(P.bg.u('uWaterA'), bg.water); gl.uniform1f(P.bg.u('uWaterB'), bg.waterB);
    gl.uniform2f(P.bg.u('uOff'), cam.x*.004, cam.y*.004);
    draw();
    // слои коллажа, от дальних к ближним
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(P.quad.p); gl.uniform1i(P.quad.u('uTex'), 0);
    for (const s of SC.sprites(t, cam)) {
      if (s.add) gl.blendFunc(gl.ONE, gl.ONE);
      if (s.shadow) quad(s.tex, s.x + s.shadow, s.y - s.shadow*1.4, s.hw, s.hh, s.rot, s.uv, [.075,.05,.14], 1, s.a*.34);
      quad(s.tex, s.x, s.y, s.hw, s.hh, s.rot, s.uv, s.tint, s.tk, s.a);
      if (s.add) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    // портал-«двойка»
    const po = SC.portal(t, cam);
    if (po) {
      use(P.portal, fbScene);
      gl.uniform3f(P.portal.u('uCam'), cam.x, cam.y, cam.z); gl.uniform2f(P.portal.u('uCenter'), 0, 0);
      gl.uniform1f(P.portal.u('uRoll'), cam.roll); gl.uniform1f(P.portal.u('uScale'), po.scale);
      gl.uniform1f(P.portal.u('uSolid'), po.solid); gl.uniform1f(P.portal.u('uFoil'), po.foil);
      gl.uniform1f(P.portal.u('uRays'), po.rays); gl.uniform1f(P.portal.u('uTime'), t);
      draw();
    }
    gl.disable(gl.BLEND);
    use(P.blur, fbBlur); bind(0, fbScene.t); gl.uniform1i(P.blur.u('uTex'), 0); gl.uniform1f(P.blur.u('uS'), cam.blur); draw();
    use(P.pal, fbArt); bind(0, fbBlur.t); gl.uniform1i(P.pal.u('uTex'), 0); gl.uniform1i(P.pal.u('uLUT'), 3);
    gl.uniform3fv(P.pal.u('uPal[0]'), pal); draw();
    use(P.bright, fbA); bind(0, fbArt.t); gl.uniform1i(P.bright.u('uTex'), 0); draw();
    use(P.gauss, fbB); bind(0, fbA.t); gl.uniform1i(P.gauss.u('uTex'), 0); gl.uniform2f(P.gauss.u('uDir'), 1/240, 0); draw();
    use(P.gauss, fbA); bind(0, fbB.t); gl.uniform2f(P.gauss.u('uDir'), 0, 1/135); draw();
    // логотип рисуется 2D-холстом поверх палитры: цвета остаются оригинальными
    octx.clearRect(0, 0, AW, AH); logo(octx, t);
    bind(2, overTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, overlay);
    use(P.out, null); bind(0, fbArt.t); bind(1, fbA.t);
    gl.uniform1i(P.out.u('uArt'), 0); gl.uniform1i(P.out.u('uBloom'), 1); gl.uniform1i(P.out.u('uOver'), 2);
    gl.uniform1f(P.out.u('uFrame'), frame); gl.uniform1f(P.out.u('uFlash'), SC.flash(t)); gl.uniform1f(P.out.u('uFade'), SC.fade(t));
    draw();
    pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  }
  // Commit the actual first frame before the parent starts the soundtrack.
  // A bounded fence check avoids starting BLUE only to discover deferred
  // shader compilation / texture uploads at the collage cut.
  async function prime(SC,logo){
    render(0,SC,logo);
    const deadline=performance.now()+15000;
    while(pending){
      const state=gl.clientWaitSync(pending,0,0);
      if(state===gl.ALREADY_SIGNALED||state===gl.CONDITION_SATISFIED){
        gl.deleteSync(pending);pending=null;break;
      }
      if(state===gl.WAIT_FAILED||gl.isContextLost()||performance.now()>deadline)
        throw Error('Intro first frame did not render');
      await new Promise(resolve=>setTimeout(resolve,16));
    }
    const error=gl.getError();
    if(error!==gl.NO_ERROR)throw Error('Intro graphics error '+error);
  }
  return { render, tex, prime };
}
