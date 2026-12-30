'use strict';
/* Движок заставки KNOPIK GO 2. WebGL2 без сторонних библиотек.
   Кадр: фон → 3D-слои коллажа → портал «2» → размытие движения → палитра 960×540 → свечение, зерно, логотип. */
const W = 1920, H = 1080, AW = 960, AH = 540, TAN = Math.tan(25*Math.PI/180), ASPECT = W/H, FPS = 60, DURATION = 12;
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
in vec2 a; uniform vec4 uBox; out vec2 uv;
void main(){ uv = mix(uBox.xy, uBox.zw, a*.5 + .5); gl_Position = vec4(uv/vec2(960.,540.) - 1., 0., 1.); }`;
const DISC_VS = `#version 300 es
in vec2 a; uniform vec2 uC, uHalf; uniform float uRot; out vec2 uv;
void main(){ uv = a*uHalf; float c = cos(uRot), s = sin(uRot);
  gl_Position = vec4((vec2(c*uv.x - s*uv.y, s*uv.x + c*uv.y) + uC)/vec2(960.,540.) - 1., 0., 1.); }`;
const FULL_VS = `#version 300 es
in vec2 a; out vec2 uv; void main(){ uv = a*.5 + .5; gl_Position = vec4(a, 0., 1.); }`;
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; in vec2 uv; out vec4 o;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }`;

const FS = {
quad: `uniform sampler2D uTex; uniform vec3 uTint; uniform float uTk, uAlpha, uCoc, uLod; uniform int uN;
uniform vec4 uA0, uA1, uUV; uniform vec2 uR;
void main(){ vec4 acc = vec4(0.); float j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
  for(int k = 0; k < uN; k++){
    float t = uN == 1 ? .5 : (float(k) + j)/float(uN);
    vec4 A = mix(uA0, uA1, t); float r = mix(uR.x, uR.y, t); vec2 p = uv - A.xy;
    if(uCoc > 0.){ float an = float(k)*2.39996 + j*6.283; p += vec2(cos(an), sin(an))*sqrt((float(k) + .5)/float(uN))*uCoc; }
    float c = cos(-r), s = sin(-r); vec2 q = vec2(c*p.x - s*p.y, s*p.x + c*p.y)/A.zw;
    if(abs(q.x) <= 1. && abs(q.y) <= 1.) acc += textureLod(uTex, uUV.xy + (q*.5 + .5)*uUV.zw, uLod);
  }
  acc /= float(uN); if(acc.a < .004) discard;
  vec3 rgb = acc.rgb/acc.a; float l = dot(rgb, vec3(.3,.59,.11));
  rgb = mix(rgb, uTint*(.45 + l*1.15), uTk); o = vec4(rgb*acc.a, acc.a)*uAlpha; }`,

bokeh: `uniform vec3 uTint; uniform float uAlpha, uLen, uRad;
void main(){ vec2 p = uv; p.x = max(abs(p.x) - uLen, 0.); float d = length(p)/uRad; if(d > 1.) discard;
  float a = smoothstep(1., .8, d)*(.55 + .45*smoothstep(.5, .88, d))*uAlpha; o = vec4(uTint*a, a); }`,

sky: `uniform sampler2D uSky; uniform float uRoll, uTime; uniform vec3 uFog;
float n1(float x){ float i = floor(x), f = fract(x); return mix(hash(vec2(i,1.)), hash(vec2(i+1.,1.)), f*f*(3.-2.*f)); }
void main(){ vec2 q = (uv*2. - 1.)*vec2(1.77778, 1.); float c = cos(-uRoll), s = sin(-uRoll); q = vec2(c*q.x - s*q.y, s*q.x + c*q.y);
  float h = max(q.y, 0.);
  vec3 col = texture(uSky, vec2(q.x*.25 + .5 + uTime*.004, .03 + h*.95)).rgb;
  col = mix(uFog, col, smoothstep(0., .2, h));
  float r = length(q - vec2(0., .2));                                   // закатное солнце с прорезями
  if(r < .42 && !(q.y < .2 && fract(q.y*17.) < clamp((.2 - q.y)*2.2, 0., .6))) col = mix(vec3(1.,.93,.68), vec3(.99,.55,.36), clamp((.55 - q.y)*1.5, 0., 1.));
  col += vec3(1.,.6,.35)*exp(-max(r - .42, 0.)*5.)*.22;
  float m = .045 + n1(q.x*3.1 + 7.)*.13 + n1(q.x*9.3)*.035;              // дальние горы
  if(q.y < m*smoothstep(.1, .7, abs(q.x))) col = mix(vec3(.54,.2,.42), uFog, .38 + .5*(1. - clamp(q.y/.18, 0., 1.)));
  o = vec4(col, 1.); }`,

ground: `uniform sampler2D uTex; uniform vec3 uCam, uFog; uniform float uRoll, uTime, uTan, uGY;
void main(){ vec2 d = (uv*2. - 1.)*vec2(uTan*1.77778, uTan); float c = cos(-uRoll), s = sin(-uRoll); d = vec2(c*d.x - s*d.y, s*d.x + c*d.y);
  float dy = min(d.y, -.0015); float t = (uGY - uCam.y)/dy; vec2 P = vec2(uCam.x + d.x*t, uCam.z - t);
  vec3 col = texture(uTex, vec2((P.x + 24.)/48., (P.y + 170.)/190.)).rgb;
  if(P.y < -19. && P.y > -39. && abs(P.x) > 3.6) col += vec3(.2,.3,.24)*step(.9, sin(P.x*2.3 + uTime*1.6)*sin(P.y*3.1 + uTime*2.2));
  float f = smoothstep(9., 62., t); col = mix(col, uFog, f*.94);
  if(d.y >= -.0015) discard; o = vec4(col, 1.); }`,

portal: `uniform vec3 uCam; uniform vec2 uCenter; uniform float uRoll, uScale, uSolid, uFoil, uRays, uTime, uTan;
const vec4 R[8] = vec4[8](vec4(33,6,152,55),vec4(20,18,177,44),vec4(8,31,56,48),vec4(153,31,56,97),
  vec4(31,92,167,47),vec4(19,104,75,51),vec4(8,117,85,102),vec4(8,165,201,54));
float two(vec2 n){ float d = 1e9; for(int i = 0; i < 8; i++){ vec2 h = R[i].zw*.5; vec2 q = abs(n - R[i].xy - h) - h;
  d = min(d, length(max(q, 0.)) + min(max(q.x, q.y), 0.)); } return d; }
void main(){ vec2 ndc = uv*2. - 1.; vec2 dir = ndc*vec2(uTan*1.77778, uTan);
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

out: `uniform sampler2D uArt, uBloom, uOver, uBok; uniform float uFrame, uFlash, uFade; uniform vec2 uLeak;
void main(){ vec3 c = texture(uArt, uv).rgb; vec4 l = texture(uOver, uv); c = l.rgb + c*(1. - l.a);
  vec3 g = texture(uBloom, uv).rgb*.66; c = c + g*(1. - c);
  vec3 bk = min(texture(uBok, uv).rgb, vec3(.85)); c = c + bk*(1. - c);
  if(uLeak.y > .001){ float d = (uv.x + (uv.y - .5)*.35 - uLeak.x); vec3 lc = mix(vec3(.95,.38,.42), vec3(1.,.8,.45), uv.y);
    c = c + lc*uLeak.y*exp(-d*d*7.)*(1. - c); }
  vec2 q = uv*2. - 1.; c *= 1. - .26*pow(clamp((length(q) - .62)/.75, 0., 1.), 1.6);
  c = mix(c, vec3(1.,.94,.8), uFlash);
  c += (hash(floor(gl_FragCoord.xy/2.) + mod(uFrame, 61.)*17.3) - .5)*.028;
  o = vec4(c*uFade, 1.); }`
};

async function createEngine(canvas, ASSETS) {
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
  const P = { quad: prog(QUAD_VS, HEAD + FS.quad), bokeh: prog(DISC_VS, HEAD + FS.bokeh) };
  for (const k of ['sky', 'ground', 'portal', 'blur', 'pal', 'bright', 'gauss', 'out']) P[k] = prog(FULL_VS, HEAD + FS[k]);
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
  await Promise.all(Object.entries(ASSETS.images).map(async ([k, url]) => {
    const im = new Image(); im.src = url; await im.decode();
    tex[k] = { t: texture(im, !k.startsWith('icon'), k.startsWith('icon') ? gl.NEAREST : gl.LINEAR), w: im.width, h: im.height };
  }));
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
        fbA = target(240, 135, gl.LINEAR), fbB = target(240, 135, gl.LINEAR), fbBok = target(480, 270, gl.LINEAR);
  const overlay = document.createElement('canvas'); overlay.width = AW; overlay.height = AH;
  const octx = overlay.getContext('2d');
  const overTex = texture(overlay, false, gl.NEAREST);

  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const use = (p, fb) => {
    gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, fb ? fb.f : null);
    gl.viewport(0, 0, fb ? fb.w : W, fb ? fb.h : H);
  };
  const draw = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  /* a — спрайт в момент кадра, p и n — в начале и конце «выдержки затвора» */
  function quad(a, p, n, off, tint, tk, alpha) {
    const q = P.quad, T = tex[a.tex];
    const A0 = [p.x + off, p.y - off*1.4, p.hw, p.hh], A1 = [n.x + off, n.y - off*1.4, n.hw, n.hh];
    const motion = Math.hypot(n.x - p.x, n.y - p.y) + Math.abs(n.hh - p.hh) + Math.abs(n.hw - p.hw) + Math.abs(n.rot - p.rot)*a.hh;
    const coc = a.coc, N = motion < 2.5 && coc < 2 ? 1 : (motion + coc > 36 ? 12 : 8);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [A, r] of [[A0, p.rot], [A1, n.rot]]) {
      const c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r)), ex = c*A[2] + s*A[3] + coc + 2, ey = s*A[2] + c*A[3] + coc + 2;
      x0 = Math.min(x0, A[0] - ex); x1 = Math.max(x1, A[0] + ex); y0 = Math.min(y0, A[1] - ey); y1 = Math.max(y1, A[1] + ey);
    }
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(H, y1);
    if (x1 <= x0 || y1 <= y0) return;
    const tpp = Math.max(T.w*Math.abs(a.uv[2])/(2*a.hw), T.h*Math.abs(a.uv[3])/(2*a.hh));
    const foot = Math.max(1, coc*.5, N > 1 ? motion/N : 0);
    bind(0, T.t);
    gl.uniform4f(q.u('uBox'), x0, y0, x1, y1); gl.uniform4fv(q.u('uA0'), A0); gl.uniform4fv(q.u('uA1'), A1);
    gl.uniform2f(q.u('uR'), p.rot, n.rot); gl.uniform4fv(q.u('uUV'), a.uv);
    gl.uniform1i(q.u('uN'), N); gl.uniform1f(q.u('uCoc'), N > 1 ? coc : 0); gl.uniform1f(q.u('uLod'), Math.max(0, Math.log2(tpp*foot)));
    gl.uniform3f(q.u('uTint'), tint[0], tint[1], tint[2]); gl.uniform1f(q.u('uTk'), tk); gl.uniform1f(q.u('uAlpha'), alpha);
    draw();
  }

  const SHUTTER = 1/40;
  /* SC — описание сцены из layout.js */
  function render(t, SC, logo) {
    const cam = SC.camera(t), t0 = Math.max(0, t - SHUTTER/2), t1 = t + SHUTTER/2;
    const frame = Math.round(t*FPS);
    use(P.sky, fbScene); gl.disable(gl.BLEND); bind(0, tex.bg_sky.t);
    gl.uniform1i(P.sky.u('uSky'), 0); gl.uniform1f(P.sky.u('uRoll'), cam.roll); gl.uniform1f(P.sky.u('uTime'), t); gl.uniform3fv(P.sky.u('uFog'), FOG); draw();
    use(P.ground, fbScene); bind(0, tex.ground.t); gl.uniform1i(P.ground.u('uTex'), 0);
    gl.uniform3f(P.ground.u('uCam'), cam.x, cam.y, cam.zi); gl.uniform3fv(P.ground.u('uFog'), FOG); gl.uniform1f(P.ground.u('uRoll'), cam.roll);
    gl.uniform1f(P.ground.u('uTime'), t); gl.uniform1f(P.ground.u('uTan'), cam.tan); gl.uniform1f(P.ground.u('uGY'), GY); draw();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(P.quad.p); gl.uniform1i(P.quad.u('uTex'), 0);
    const before = new Map(SC.sprites(t0, SC.camera(t0)).map(s => [s.id, s]));
    const after = new Map(SC.sprites(t1, SC.camera(t1)).map(s => [s.id, s]));
    for (const s of SC.sprites(t, cam)) {
      let p = before.get(s.id) || s, n = after.get(s.id) || s;
      if (s.part && Math.hypot(n.x - p.x, n.y - p.y) > 260) p = n = s;     // частица перескочила через край
      if (s.shadow && s.coc < 4 && Math.hypot(n.x - p.x, n.y - p.y) < 14) quad(s, p, n, s.shadow, [.075,.05,.14], 1, s.a*.34);
      quad(s, p, n, 0, s.tint, s.tk, s.a);
    }
    const po = SC.portal(t, cam);
    if (po) {
      use(P.portal, fbScene);
      gl.uniform3f(P.portal.u('uCam'), cam.x, cam.y, cam.z); gl.uniform2f(P.portal.u('uCenter'), 0, 0);
      gl.uniform1f(P.portal.u('uRoll'), cam.roll); gl.uniform1f(P.portal.u('uScale'), po.scale); gl.uniform1f(P.portal.u('uTan'), cam.tan);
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
    // боке рисуется после палитры — мягким, «оптическим», поверх пиксельной картинки
    use(P.bokeh, fbBok); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (const b of SC.bokeh(t, cam)) {
      gl.uniform2f(P.bokeh.u('uC'), b.x, b.y); gl.uniform2f(P.bokeh.u('uHalf'), b.r + (b.len || 0), b.r); gl.uniform1f(P.bokeh.u('uRot'), b.rot || 0);
      gl.uniform1f(P.bokeh.u('uLen'), b.len || 0); gl.uniform1f(P.bokeh.u('uRad'), b.r);
      gl.uniform3f(P.bokeh.u('uTint'), b.col[0], b.col[1], b.col[2]); gl.uniform1f(P.bokeh.u('uAlpha'), b.a); draw();
    }
    gl.disable(gl.BLEND);
    octx.clearRect(0, 0, AW, AH); logo(octx, t);
    bind(2, overTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, overlay);
    use(P.out, null); bind(0, fbArt.t); bind(1, fbA.t); bind(4, fbBok.t);
    gl.uniform1i(P.out.u('uArt'), 0); gl.uniform1i(P.out.u('uBloom'), 1); gl.uniform1i(P.out.u('uOver'), 2); gl.uniform1i(P.out.u('uBok'), 4);
    const leak = SC.leak(t, cam); gl.uniform2f(P.out.u('uLeak'), leak[0], leak[1]);
    gl.uniform1f(P.out.u('uFrame'), frame); gl.uniform1f(P.out.u('uFlash'), SC.flash(t)); gl.uniform1f(P.out.u('uFade'), SC.fade(t));
    draw();
  }
  return { render, tex };
}
