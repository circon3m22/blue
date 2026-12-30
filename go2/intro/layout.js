'use strict';
/* Один непрерывный пролёт по коридору: пляж → болото → пустыня → дорога к замку → тронный зал.
   Мир общий: одно небо, одна земля, замок на горизонте. Координаты — настоящие, мировые. */
const GY = -3;                                   // высота земли
const FOG = [.93, .45, .44];                     // цвет дымки у горизонта
const smoother = u => { u = clamp(u); return u*u*u*(u*(u*6 - 15) + 10); };
const C = { ink: [.075,.05,.14], plum: [.26,.14,.35], gold: [1,.82,.4], cream: [1,.94,.8], coral: [.95,.48,.36], teal: [.18,.41,.45], berry: [.72,.26,.42] };

/* ---------------- камера: профиль скорости без рывков ---------------- */
const Z_END = -108, T_END = 8.15, BACK = [8.25, 10.68];
const CAM = (() => {
  const N = 996, dt = T_END/N;
  const make = V => { const keys = [[0,.5],[.9,1.6],[1.35,4],[2.7,V],[6.2,V],[7.55,4],[T_END,0]];
    const v = t => { let i = 0; while (i < keys.length - 2 && t > keys[i+1][0]) i++;
      const [a, p] = keys[i], [b, q] = keys[i+1]; return lerp(p, q, smooth((t - a)/(b - a))); };
    const d = [0]; for (let i = 1; i <= N; i++) d.push(d[i-1] + v((i - .5)*dt)*dt); return d; };
  const d0 = make(0)[N], d1 = make(1)[N], tab = make((16 - Z_END - d0)/(d1 - d0));
  const fwd = t => { const u = clamp(t/dt, 0, N), i = Math.min(N - 1, Math.floor(u)); return 16 - lerp(tab[i], tab[i+1], u - i); };
  const z = t => t <= BACK[0] ? fwd(Math.min(t, T_END)) : lerp(Z_END, 16, smoother(seg(t, BACK[0], BACK[1])));
  const when = q => { for (let i = 0; i <= N; i++) if (16 - tab[i] <= q) return i*dt; return T_END; };
  return { z, when };
})();

/* внутри «двойки» внутренняя камера движется медленнее — мир сразу виден крупно */
const inner = z => { const x = z + 6; return x <= 0 ? z : -6 + .22*x + .78*(1 - Math.exp(-x)); };

function camera(t) {
  t = clamp(t, 0, 12);
  const z = CAM.z(t);
  const env = smooth(seg(t, 2.1, 3.4))*(1 - smooth(seg(t, 6.6, 7.9))) + .5*smooth(seg(t, 8.5, 9.2))*(1 - smooth(seg(t, 9.8, 10.5)));
  const x = .75*Math.sin(t*1.25 - 1.2)*env, y = .22*Math.sin(t*1.7 + .4)*env;
  const speed = Math.abs(CAM.z(t + 1/120) - CAM.z(Math.max(0, t - 1/120)))*60;
  return { t, z, zi: inner(z), x, y, roll: .022*Math.sin(t*1.1)*env, speed, tan: TAN, blur: clamp((speed - 28)/1100, 0, .055) };
}

/* ---------------- объекты мира ---------------- */
const LAYERS = [];
/* O(картинка, x, y центра, z, высота) */
function O(tex, x, y, z, H, o = {}) { const s = { id: LAYERS.length, tex, x, y, z, H, ...o }; LAYERS.push(s); return s; }
/* G(…) — объект, стоящий на земле */
function G(tex, x, z, H, o = {}) { return O(tex, x, GY + H/2 - (o.sink || 0), z, H, o); }
const A = (fps, off = 0) => ({ anim: fps, off });

/* стены коридора: идут без разрывов, соседние локации перемешиваются на стыках */
const biome = z => z > -20 ? 0 : z > -40 ? 1 : z > -58 ? 2 : z > -76 ? 5 : z > -92 ? 3 : 4;   // 5 — снежный перевал
let k = 0;
for (let z = -.5; z > -118; z -= 2.3) for (const s of [-1, 1]) {
  k++; const r = i => rnd(k*13 + i), q = () => ({ flip: s > 0 });
  const zz = z - r(1)*1.4, b = biome(zz + (r(2) - .5)*7), x = s*(6 + r(3)*1.4), far = s*(10 + r(4)*5);
  if (b === 0) {
    G(['palm0','palm1','palm2','palm3'][k % 4], x + s*.6, zz, 8 + r(5)*3, { ...q(), sway: .025 });
    G(['bush','flower_c','flower_y','bush'][(k*3) % 4], s*(4 + r(6)), zz - .9, 1.5 + r(7), q());
    G(['palm2','palm3','palm0'][k % 3], far, zz - 1, 7 + r(8)*4, q());
  } else if (b === 1) {
    if (k % 3 !== 0) G('mangrove', x + s*.8, zz, 7.5 + r(5)*2.5, q());
    G('reeds', s*(4.2 + r(6)), zz - .7, 2 + r(7)*1.2, { ...q(), sway: .04 });
    G('mangrove', far, zz - 1.2, 7 + r(8)*3, { flip: s < 0 });
    if (k % 4 === 1) O('lantern', s*4.2, 1.7, zz - .4, 2.6, { sway: .1 });
  } else if (b === 2) {
    G('rock1', s*(4.6 + r(5)*1.6), zz, 1.3 + r(6)*1.9, q());
    if (k % 3 === 0) G('flag', s*(5.6 + r(7)), zz - .5, 6.2, { ...q(), sway: .035 });
    G('rock1', far, zz - 1, 3 + r(8)*3.5, q());
    if (k % 3 === 1) G('bush', s*(6.5 + r(9)*2), zz - 1, 1.6, q());
  } else if (b === 5) {                                   // перевал: снежные ели, валуны и пики стеной
    G(k % 2 ? 'snow_pine' : 'snow_pine2', x + s*.3, zz, 6.5 + r(5)*3.5, q());
    G('snow_rock', s*(4.4 + r(6)*1.2), zz - .9, 1 + r(7)*1.3, q());
    if (k % 3 === 0) G(k % 2 ? 'snow_peak' : 'snow_peak2', s*(12.5 + r(8)*5), zz - 2, 13 + r(9)*7, { ...q(), fog: .7 });
    G('snow_pine', far - s*.5, zz - 1.4, 8 + r(10)*4, { flip: s < 0 });
  } else if (b === 3) {
    if (k % 2 === 0) { G('column', x, zz, 8.6, q()); O('a_flame', x - s*.75, 1.1, zz + .1, 1.2, A(16, k)); }
    else G('flag', s*(6.4 + r(5)), zz, 6.6, { ...q(), sway: .035 });
    G('bush', s*(4.6 + r(6)), zz - .8, 1.2 + r(7)*.6, q());
    G('palm3', far, zz - 1, 8 + r(8)*3, q());
  } else {
    G('column', s*5.9, zz, 9.6, q()); O('a_flame', s*5.1, .7, zz + .1, 1.3, A(16, k + 3));
    if (k % 2) O('flag', s*7.6, 1.2, zz - .9, 7, { ...q(), sway: .03 });
    G('column', s*10.5, zz - 1.4, 11, { flip: s < 0 });
  }
}

/* арки и медальон стоят поперёк пути — камера проходит сквозь них */
G('arch', 0, -75.5, 11.5, { fog: .6 });
G('arch', 0, -83.5, 11.5, { fog: .6 });
O('medallion', 0, .25, -88, 7.4);
O('a_bird', -2.15, .1, -88.1, 2.2, { ...A(12), flip: true });
O('a_bird', 2.15, .1, -88.1, 2.2, A(12, 4));
G('arch', 0, -93, 12.5);

/* пляж: монеты, сундук, птицы */
G('chest', 3.5, -13, 1.7);
for (const [x, y, z, i] of [[-3.3,1.4,-9,0],[3.4,1.9,-14,1],[-2.9,2.2,-19,2]]) O('coin', x, y, z, 1.05, { sway: .25, f: t => ({ y: y + Math.sin(t*4 + i*2)*.18 }) });
for (const [x, y, z, i] of [[-2.6,1.7,-13,0],[2.2,2.6,-17,3],[.7,2.2,-24,5]]) O('a_bird', x, y, z, .95, { ...A(14, i), f: t => ({ z: z - Math.max(0, t - 1.6)*2.4 }) });

/* болото: Сахуры на мостках и скебоб, пересекающий путь */
G('a_walk', -3.5, -26, 3.2, A(11));  G('a_walk', 3.6, -30.5, 3.2, { ...A(11, 3), flip: true });  G('a_walk', -3.7, -36, 3.1, A(11, 5));
const tBird = CAM.when(-20);
O('a_bird', 7, 1.2, -32, 3, { ...A(14), f: t => ({ x: lerp(8, -8, seg(t, tBird, tBird + 1.9)), y: 1.3 + Math.sin(t*4)*.3 }) });

/* пустыня: перестрелка на ходу и летящее оружие */
const SHOTS = [CAM.when(-35.5), CAM.when(-38.5), CAM.when(-41.5)], tHit = SHOTS[2] + .05;
G('a_swing', 2.9, -52, 3.5, { ...A(12), f: t => ({ tk: SHOTS.some(a => t >= a + .05 && t < a + .11) ? .7 : 0, tint: C.cream }) });
G('a_walk', -3.6, -49, 3.1, A(11, 2));
O('a_burst', 2.9, -.9, -51.8, 4.2, { near: 1, f: t => ({ hide: t < tHit || t > tHit + .5 || t > BACK[0], frame: Math.floor(seg(t, tHit, tHit + .5)*7.99) }), anim: 1 });
for (const [tex, x, y, z, H, spin] of [['icon4',-3.1,1.3,-43,1.1,1.6],['icon5',3.3,1.8,-46,1.3,-1.2],['icon3',-3.4,2.1,-50,1.1,.5],['icon2',3.5,.6,-41,1.5,.7],['icon7',-2.6,2.7,-55,.9,1.4],['icon6',2.5,2.6,-56,.9,-1.6]])
  O(tex, x, y, z, H, { spin });

/* тронный зал: стража вдоль ковра */
for (let i = 0; i < 4; i++) for (const s of [-1, 1]) G(i % 2 ? 'a_swing' : 'a_walk', s*(3.6 + (i % 2)*.2), -97.5 - i*4.4, 3.2, { ...A(9, i*2 + s), flip: s > 0 });

/* финал: Кнопик и стража перед королём; замок и закат за его спиной */
G('king', 0, -126, 9.2, { fog: .3 });
G('rocks', 0, -122, 2.4);
for (const s of [-1, 1]) {
  G('a_swing', s*2.5, -117.2, 3.1, { ...A(9, s + 1), flip: s > 0 });
  G('a_walk', s*4.3, -119, 2.9, { ...A(9, s + 4), flip: s > 0 });
  G('column', s*6.6, -122, 11, { flip: s > 0 });
  G('flag', s*5, -124, 8, { flip: s > 0, sway: .03 });
  G('palm0', s*9.2, -121, 10, { flip: s > 0 });
  O('a_flame', s*3.6, GY + .75, -116.2, 1.5, A(16, s + 2));
  O('a_flame', s*1.6, GY + .5, -114.6, 1, A(16, s + 5));
  G('flower_c', s*3.3, -114.2, 1.2, { flip: s > 0 });
  O('coin', s*3.9, 1.9, -118, 1.25, { sway: .2 });
}
G('chest', -1.9, -115, 1.15);
G('castle', 0, -160, 27, { far: true, fog: .45 });

/* Кнопик не бежит, а стоит в трёх местах: у входа, в перестрелке и перед королём.
   only(d) — виден только вблизи, чтобы вдали не маячил второй Кнопик */
const only = (z, far) => cam => smooth((far - (cam.zi - z))/6);
const stand = (x, z, far) => { const v = far ? only(z, far) : () => 1;
  G('dog_gun', x, z, 2.75, { f: (t, cam) => ({ a: v(cam), y: GY + 1.37 + Math.sin(t*5 + z)*.035 }) }); };
stand(-1.8, -9);                                   // у входа — его видно внутри «двойки»
stand(0, -115.5, 30);                               // финал — перед королём

/* перестрелка в пустыне: стоит слева и стреляет в Сахура */
const KD = { x: -2.6, z: -48 }, seen = only(KD.z, 22);
const kick_ = t => SHOTS.reduce((s, a) => s + (t >= a ? Math.max(0, 1 - (t - a)/.12) : 0), 0);
G('dog_side_gun', KD.x, KD.z, 2.75, { flip: true, f: (t, cam) => ({ a: seen(cam), x: KD.x - kick_(t)*.16, rot: kick_(t)*.07 }) });
for (const a of SHOTS) O('flash', KD.x + 1.05, GY + 1.17, KD.z + .2, 1.0, { near: 1, f: (t, cam) => ({ hide: t < a || t > a + .08, a: seen(cam), H: 1.0 - (t - a)*5 }) });

/* перевал: стая скебобов срывается с дороги, идёт снег */
for (let i = 0; i < 7; i++) { const x = (rnd(i + 90) - .5)*5, z = -66 - rnd(i + 95)*5, s_ = x < 0 ? -1 : 1;
  O('a_bird', x, GY + .9, z, 1.6, { ...A(15, i), flip: s_ < 0, f: (t, cam) => { const u = smooth((24 - (cam.zi - z))/14);
    return { x: x + s_*u*(1.6 + rnd(i)*3), y: GY + .9 + u*(2.2 + rnd(i + 3)*2.6) }; } }); }
for (let i = 0; i < 170; i++) {
  const x = (rnd(i*7 + 3) - .5)*16, z = -54 - rnd(i*7 + 4)*26, sp = 1.3 + rnd(i*7 + 5)*1.6, y0 = rnd(i*7 + 6)*9;
  O('white', x, 0, z, .05 + rnd(i*7 + 8)*.08, { part: true, tint: C.cream, tk: .65,
    f: t => ({ x: x + Math.sin(t*2 + i)*.35, y: GY + ((y0 - t*sp) % 9 + 9) % 9, a: .85 }) });
}

/* пыльца и искры вдоль всего пути */
for (let i = 0; i < 260; i++) {
  const x = (rnd(i*5) - .5)*13, y = GY + .4 + rnd(i*5+1)*6, z = 4 - rnd(i*5+2)*122;
  O('white', x, y, z, .035 + rnd(i*5+3)*.05, { part: true, tint: i % 3 ? C.gold : C.cream, tk: .65,
    f: t => ({ x: x + Math.sin(t*1.8 + i)*.25, y: y + Math.sin(t*1.3 + i*2)*.3, a: .4 + .5*Math.abs(Math.sin(t*3 + i)) }) });
}

/* ---------------- проекция на экран ---------------- */
let TEX = null;
function sprites(t, cam) {
  t = cam.t;
  const out = [], cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
  for (const s of LAYERS) {
    let o = s;
    if (s.f) o = { ...s, ...s.f(t, cam) };
    if (o.hide || o.H <= 0) continue;
    const dist = cam.zi - o.z;
    if (dist < .5 || (!s.far && dist > 70)) continue;
    const k = 540/(dist*cam.tan), sx = (o.x - cam.x)*k, sy = (o.y - cam.y)*k;
    const tx = TEX[s.tex];
    let uv = [0, 0, 1, 1], ar = tx.w/tx.h;
    if (s.anim !== undefined) { const fr = o.frame !== undefined ? o.frame : Math.floor(t*s.anim + (s.off || 0)) % 8;
      uv = [(fr % 4)*.25, .5 - Math.floor(fr/4)*.5, .25, .5]; ar = (tx.w/4)/(tx.h/2); }
    if (o.flip) uv = [uv[0] + uv[2], uv[1], -uv[2], uv[3]];
    const half = o.H/2*k, halfW = half*ar;
    const x = 960 + cr*sx - sr*sy, y = 540 + sr*sx + cr*sy, reach = Math.hypot(half, halfW) + 60;
    if (x + reach < 0 || x - reach > 1920 || y + reach < 0 || y - reach > 1080 || half > 3600) continue;
    const rot = (o.rot || 0) + (s.spin || 0)*t + (s.sway ? Math.sin(t*2.4 + s.z)*s.sway : 0) + cam.roll;
    // воздушная перспектива: даль тонет в цвете неба, ничего не появляется внезапно
    let tk = o.tk || 0, col = o.tint || [1,1,1];
    const haze = smooth((dist - 13)/48)*(s.fog ?? .88);
    if (!o.tk && haze > .01) { tk = haze; col = FOG; }
    const coc = s.part ? 0 : clamp((4.6 - dist)/3.8)*30 + (s.far ? 0 : clamp((dist - 24)/40)*4);
    out.push({ id: s.id, part: s.part, tex: s.tex, x, y, hw: halfW, hh: half, rot, uv, dist, tint: col, tk, coc,
      a: (o.a === undefined ? 1 : o.a)*(s.far ? 1 : smooth((70 - dist)/14))*smooth((dist - (s.near || .5))/1.7),
      shadow: 0 });
  }
  return out.sort((p, q) => q.dist - p.dist);
}

/* ---------------- боке, портал, вспышки ---------------- */
function bokeh(t) {
  const out = [], logo = smooth(seg(t, 10.8, 11.3)), world = smooth(seg(t, 2.2, 3))*(1 - smooth(seg(t, 9.6, 10.2)));
  const cols = [C.gold, C.coral, C.cream, C.berry];
  for (let i = 0; i < 16 && world > 0; i++)
    out.push({ x: ((rnd(i+7)*2100 - 100) + Math.sin(t*.7 + i)*70), y: (rnd(i+31)*1200 + t*(25 + rnd(i)*40)) % 1200 - 60, r: 10 + rnd(i+3)**2*34, col: cols[i % 3], a: .11*world });
  if (logo > 0) for (let i = 0; i < 22; i++)
    out.push({ x: rnd(i+40)*1920 + Math.sin(t*.9 + i)*40, y: (rnd(i+80)*1080 + t*(14 + rnd(i)*30)) % 1180 - 50, r: 8 + rnd(i+9)**2*40, col: cols[i % 4], a: .15*logo });
  return out;
}
const leak = () => [0, 0];
const UNIT = 9/213;
function portal(t, cam) {
  if (t >= 10.74) return { scale: UNIT, solid: -1, foil: 0, rays: .18*smooth(seg(t, 11.15, 11.45)) };
  if (cam.z <= .15) return null;
  const grow = t < .42 ? .075*back(seg(t, .03, .32), 2.2) : lerp(.075, 1, back(seg(t, .42, 1.1), 1.2));
  const rays = t < 5 ? smooth(seg(t, .2, .45))*(1 - smooth(seg(t, .9, 1.5))) : .5*smooth(seg(t, 10.2, 10.45))*(1 - seg(t, 10.55, 10.74));
  return { scale: UNIT*Math.max(grow, .0001), solid: smooth(seg(t, 10.54, 10.73)), foil: 1, rays };
}
const pulse = (t, at, k, d) => t >= at ? k*Math.exp(-(t - at)*d) : 0;
const flash = t => pulse(t, .44, .28, 9) + pulse(t, 11.27, .14, 10);
const fade = t => smooth(seg(t, 0, .12));

const SCENE = { camera, sprites, portal, flash, fade, bokeh, leak };
