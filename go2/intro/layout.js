'use strict';
/* Раскадровка. Каждый объект задаётся так, как выглядит в момент, когда камера «стоит» у своей сцены:
   L(сцена, картинка, d — расстояние до камеры, x/y — позиция на экране −1…1, h — доля высоты кадра). */

const STATION = [-6, -26, -46, -66, -88];       // где камера останавливается (по Z)
const MID = [-16, -36, -56, -77];               // где одна сцена растворяется в следующей
const BGS = ['bg_beach', 'bg_swamp', 'bg_desert', 'bg_castle', 'bg_sky'];

const pathZ = spline([[0,16],[.45,15.6],[1.2,13.2],[1.62,7],[2.02,-3],[2.6,-6.6],[3.2,-9],[3.72,-22],[4.1,-26],[4.62,-28.6],
  [5.14,-43],[5.5,-46],[6.0,-48.6],[6.45,-62],[6.8,-66],[7.12,-70],[7.7,-86.2],[8.25,-87.5],[9.2,-88.6],   // пролёт вперёд
  [9.45,-80],[9.75,-46],[10.02,-10],[10.28,5],[10.55,14.6],[10.85,16],[12,16]]);                       // быстро назад
// Symmetric filter keeps the camera on the soundtrack's timeline.
const camZ = t => (pathZ(t-.12) + 4*pathZ(t-.06) + 6*pathZ(t) + 4*pathZ(t+.06) + pathZ(t+.12))/16;
const dissolve = (z, i) => smooth((MID[i] + 4.5 - z)/9);
const camRoll = spline([[0,0],[1.3,0],[1.8,.06],[2.4,-.02],[3.5,.05],[4.2,-.012],[5,-.055],[5.6,0],[6.5,.045],[7,-.012],[7.7,-.022],[8.4,0],[9.45,.09],[10,-.09],[10.55,0],[12,0]]);
const SHAKES = [[5.30,.5],[5.55,.5],[5.83,1.3],[7.68,1.0],[11.27,.55]];

/* внутри «двойки» мир всегда виден крупно: внутренняя камера движется медленнее внешней */
const inner = z => { const x = z + 6; return x <= 0 ? z : -6 + .22*x + .78*(1 - Math.exp(-x)); };

function camera(t) {
  const z = camZ(t), env = smooth(seg(t, 1.9, 2.5))*(1 - smooth(seg(t, 9.9, 10.4)));
  let x = Math.sin(t*1.9)*.24*env, y = Math.sin(t*2.6 + 1)*.13*env, amp = 0;
  for (const [at, k] of SHAKES) if (t >= at) amp += k*(1 - Math.exp(-(t - at)*56))*Math.exp(-(t - at)*13);
  x += Math.sin(t*56)*amp*.052; y += Math.cos(t*44)*amp*.044;
  const speed = Math.abs(camZ(t + 1/120) - camZ(t - 1/120))*60;
  return { z, zi: inner(z), x, y, roll: camRoll(t), blur: clamp((speed - 16)/620, 0, .17) };
}

function background(t, cam) {
  const z = cam.zi; let i = 0, p = 0;
  while (i < 4) { p = dissolve(z, i); if (p < 1) break; i++; p = 0; }
  const zoom = k => clamp(1.02 + (STATION[k] + 3 - z)*.022, 1, 1.3);
  const j = p > 0 ? i + 1 : i;
  return { a: BGS[i], b: BGS[j], p, za: zoom(i), zb: zoom(j), water: i <= 1 ? 1 : 0, waterB: j <= 1 ? 1 : 0 };
}

/* ---------------- слои ---------------- */
const LAYERS = [];
function L(st, tex, d, x, y, h, o = {}) { LAYERS.push({ st, tex, d, x, y, h, ...o }); }
const A = (fps, off = 0) => ({ anim: fps, off });                        // покадровая анимация (лист 4×2)
const bob = (x, y, f, ph = 0) => ({ bob: [x, y, f, ph] });
const C = { ink: [.075,.05,.14], plum: [.26,.14,.35], berry: [.72,.26,.42], coral: [.95,.48,.36], gold: [1,.82,.4], cream: [1,.94,.8], teal: [.18,.41,.45] };
const tint = (c, k) => ({ tint: C[c], tk: k });
const between = (t, a, b) => t >= a && t < b;

/* 0 — тропики (их видно внутри цифры с самого начала) */
L(0,'sun', 9.8, 0,-.02,1.0, { near: 4.5, nearW: 2.5 });
for (const [tx, x, y, r, h] of [['crown0',-.36,-.04,1.15,.46],['crown0',-.4,-.34,1.8,.42],['crown1',.36,-.04,-1.15,.46],['crown1',.4,-.34,-1.8,.42]])
  L(0, tx, 9.4, x, y, h, { rot: r, sway: .05 });
L(0,'palm0', 8.6, -.86,-.04,1.5, { sway: .025 });
L(0,'palm1', 8.8, .88,-.07,1.45, { sway: .022, flip: true });
L(0,'palm2', 10.5, -.56,-.18,.82, { sway: .02 });
L(0,'palm3', 10.5, .6,-.14,.86, { sway: .02 });
L(0,'bush', 7.8, -.68,-.84,.38);  L(0,'bush', 7.7, .68,-.86,.38, { flip: true });
const duck = (cam) => smooth((-7.6 - cam.zi)/3.6);
L(0,'dog_front', 8, 0,-.33,.8, { ...bob(0,.018,5), shadow: true, near: 2, f: (t, cam) => ({ y: -.33 - duck(cam)*1.5 }) });
L(0,'icon1', 7.9, .17,-.43,.16, { rot: .25, ...bob(0,.02,5), shadow: true, near: 2, f: (t, cam) => ({ y: -.43 - duck(cam)*1.5 }) });
L(0,'chest', 7.5, .28,-.76,.28, { shadow: true });
L(0,'flower_c', 7.4, -.38,-.83,.46);  L(0,'flower_y', 7.3, .46,-.87,.42);
L(0,'flower_y', 7.6, -.86,-.66,.46);  L(0,'flower_c', 7.2, .88,-.64,.52);
L(0,'coin', 7, -.6,.56,.17, { ...bob(0,.03,3), shadow: true });  L(0,'coin', 7, .62,.6,.13, { ...bob(0,.03,3,2), shadow: true });
L(0,'coin', 8.6, -.24,.76,.09, bob(0,.03,3,4));
for (const [x, y, h, i] of [[-.3,.54,.14,0],[.34,.72,.1,3],[.54,.38,.075,5]])
  L(0,'a_bird', 7.5, x, y, h, { ...A(14, i), f: t => ({ x: x + (t - 2)*.09 }) });
L(0,'flower_c', 3.4, 1.05,.56,.62, { rot: -.5 });
L(0,'bush', 3.3, -1.18,-.9,.68, { rot: .4 });
L(0,'crown1', 3.8, -1.08,.92,.56, { rot: 2.4, ...tint('ink', .35) });
L(0,'crown0', 3.6, 1.12,-.86,.56, { rot: -2.2, ...tint('ink', .35) });

/* 1 — болота */
L(1,'mangrove', 11.2, -.3,-.1,.82, tint('teal', .35));  L(1,'mangrove', 11.4, .36,-.06,.74, { flip: true, ...tint('teal', .35) });
L(1,'mangrove', 9.6, -.76,.02,1.58, { shadow: true });  L(1,'mangrove', 9.4, .82,.05,1.62, { flip: true, shadow: true });
L(1,'lantern', 8, -.36,.62,.44, { sway: .07 });  L(1,'lantern', 8.2, .4,.72,.36, { sway: .09 });
L(1,'a_walk', 8.4, -.3,-.4,.66, { ...A(12), shadow: true, ...bob(.012,.012,6) });
L(1,'a_walk', 8.6, .24,-.48,.5, { ...A(12, 3), flip: true, shadow: true });
L(1,'reeds', 7.5, -.2,-.9,.46, { sway: .03 });  L(1,'reeds', 7.6, .56,-.86,.54, { sway: .04, flip: true });  L(1,'reeds', 7.4, -.76,-.84,.6, { sway: .035 });
L(1,'a_bird', 7, .62,.1,.7, { ...A(11), shadow: true, f: t => ({ x: lerp(1.5, .72, back(seg(t, 3.55, 4.3), 1.2)), y: .3 + Math.sin(t*7)*.03 + .24*smooth(seg(t, 4.3, 4.83)) }) });
L(1,'a_swing', 5, -.95,-.55,1.15, { ...A(10), shadow: true, f: t => ({ x: lerp(-1.6, -.9, back(seg(t, 3.7, 4.25))) }) });
L(1,'reeds', 3.5, 1.08,-.72,1.05, { flip: true, ...tint('ink', .5) });
L(1,'lantern', 3.6, -1.02,.68,.72, { sway: .1 });
L(1,'mangrove', 4, 1.3,.18,1.7, tint('ink', .55));

/* 2 — пустыня, схватка */
const KX = t => lerp(-1.0, -.46, smooth(seg(t, 4.75, 5.28)));
const SHOTS = [5.30, 5.55, 5.80];
const recoil = t => SHOTS.reduce((s, a) => s + (t >= a ? Math.max(0, 1 - (t - a)/.12) : 0), 0);
L(2,'rock1', 11, -.22,-.32,.2, { flip: true });
L(2,'flag', 9.6, -.9,.02,1.15, { sway: .035 });  L(2,'flag', 9.6, .92,.02,1.15, { flip: true, sway: .035 });
L(2,'rock1', 9, -.78,-.6,.44, { shadow: true });  L(2,'rock1', 9, .8,-.64,.4, { flip: true, shadow: true });
L(2,'a_walk', 9.6, .74,-.27,.46, { ...A(12, 2), shadow: true });
L(2,'a_swing', 8, .44,-.36,.74, { ...A(12), shadow: true, f: t => { const hit = SHOTS.some(a => between(t, a + .06, a + .12));
  const fall = seg(t, 5.86, 6.24);
  return { x: .44 + recoil(t - .06)*.025 + .25*fall, y: -.36 + .16*Math.sin(Math.PI*fall) - .21*fall*fall,
    rot: -1.52*smooth(fall), frame: fall ? 6 : undefined, tk: hit ? .75 : 0, tint: C.cream }; } });
L(2,'a_dogrun', 8, -.46,-.37,.74, { flip: true, shadow: true, f: t => ({ x: KX(t) - recoil(t)*.02, frame: t < 5.28 ? Math.floor(t*14) % 8 : 0 }), anim: 14 });
L(2,'icon1', 7.9, -.27,-.43,.19, { shadow: true, f: t => ({ x: KX(t) + .19 - recoil(t)*.035, rot: recoil(t)*.35 }) });
for (const a of SHOTS) {
  L(2,'flash', 7.8, -.1,-.39,.24, { f: t => ({ hide: !between(t, a, a + .07), x: KX(t) + .33, h: .24 - (t - a)*1.2 }) });
  L(2,'white', 7.85, 0,-.39,.014, { ar: 10, ...tint('cream', .62), f: t => ({ hide: !between(t, a, a + .09), x: lerp(KX(t) + .36, .36, seg(t, a, a + .09)) }) });
}
L(2,'a_burst', 7.6, .43,-.22,.57, { f: t => ({ hide: !between(t, 5.83, 6.3), frame: Math.floor(seg(t, 5.83, 6.3)*7.99) }), anim: 1 });
L(2,'icon4', 6, 0,.2,.26, { shadow: true, f: t => ({ x: lerp(-.3, .22, seg(t, 4.9, 6.3)), y: .08 + Math.sin(seg(t, 4.9, 6.3)*2.6)*.5, rot: t*7 }) });
L(2,'icon5', 6.6, -.14,.66,.25, { rot: -.3, sway: .25, ...bob(0,.04,4), shadow: true });
L(2,'icon3', 6.2, .84,.62,.22, { rot: .2, sway: .15, ...bob(0,.04,3,1), shadow: true });
L(2,'icon2', 6.6, -.86,.56,.3, { rot: -.5, sway: .2, ...bob(0,.04,3,3), shadow: true });
L(2,'icon7', 7, .58,.74,.15, { rot: .4, sway: .3, shadow: true });
L(2,'icon6', 6.8, -.56,.76,.14, { rot: -.6, sway: .3, shadow: true });
L(2,'icon4', 3.4, -1.0,.34,.46, { spin: 2.4 });
L(2,'icon5', 3.2, 1.08,-.55,.62, { spin: -1.8 });
for (let i = 0; i < 3; i++) L(2,'a_bird', 10, .1 + i*.18, .5 + (i % 2)*.14, .09 - i*.012, { ...A(13, i*2), ...tint('plum', .6), f: t => ({ x: .5 + i*.17 - (t - 5.2)*.22 }) });

/* 3 — арки замка и золотой медальон со скебобами */
L(3,'column', 10, -.86,0,1.7, { shadow: true });  L(3,'column', 10, .86,0,1.7, { flip: true, shadow: true });
L(3,'arch', 8.6, 0,.02,2.1, { shadow: true });
L(3,'medallion', 7, 0,0,1.04, { shadow: true, ...bob(0,.012,3) });
L(3,'a_bird', 6.9, -.245,0,.36, { ...A(9), flip: true, shadow: true, ...bob(.012,.03,4) });
L(3,'a_bird', 6.9, .245,0,.36, { ...A(9, 4), shadow: true, ...bob(.012,.03,4,3) });
L(3,'arch', 5.4, 0,.12,3.15, tint('ink', .28));
for (const [x, y, h, d] of [[-.7,.62,.17,6.2],[.72,.6,.17,6.2],[-.3,.76,.1,9],[.3,.78,.1,9]]) L(3,'coin', d, x, y, h, { ...bob(0,.035,4,x*9), shadow: true });
for (const x of [-.62, .62]) L(3,'a_flame', 7.9, x,-.66,.34, { ...A(16, x > 0 ? 3 : 0) });
L(3,'flag', 3.8, -1.16,-.18,1.65, tint('ink', .3));  L(3,'flag', 3.8, 1.16,-.18,1.65, { flip: true, ...tint('ink', .3) });

/* 4 — главная картина */
L(4,'sun', 16, 0,.14,1.34);
L(4,'king', 12.5, 0,.3,.92, { ...tint('plum', .38), shadow: true, f: t => ({ y: lerp(-.3, .32, back(seg(t, 7.4, 8.35), 1.1)) + Math.sin(t*2.2)*.012 }) });
L(4,'castle', 11, 0,-.36,.52, { shadow: true });
L(4,'flag', 10.4, -.8,-.14,.92, { sway: .03 });  L(4,'flag', 10.4, .8,-.14,.92, { flip: true, sway: .03 });
L(4,'palm2', 9.6, -1.06,-.08,1.36, { sway: .02, ...tint('ink', .42) });  L(4,'palm3', 9.6, 1.06,-.1,1.36, { sway: .02, ...tint('ink', .42) });
L(4,'a_walk', 9, -.74,-.5,.36, { ...A(8), shadow: true });  L(4,'a_walk', 9, .74,-.52,.36, { ...A(8, 4), flip: true, shadow: true });
L(4,'rocks', 8.3, 0,-.92,.54, { shadow: true });
L(4,'rock1', 8.2, -.66,-.88,.38, tint('plum', .5));  L(4,'rock1', 8.2, .7,-.88,.38, { flip: true, ...tint('plum', .5) });
L(4,'a_swing', 8.1, -.45,-.52,.48, { ...A(9), shadow: true });
L(4,'a_walk', 8.1, .45,-.55,.48, { ...A(9, 2), flip: true, shadow: true });
L(4,'dog_front', 7.7, 0,-.43,.66, { shadow: true, ...bob(0,.012,4) });
L(4,'icon1', 7.65, .15,-.44,.15, { rot: .75, shadow: true, ...bob(0,.014,4) });
L(4,'chest', 7.4, -.27,-.83,.22, { shadow: true });
L(4,'icon2', 7.4, .3,-.79,.17, { rot: -.45, shadow: true });
for (const [x, y, h, i] of [[-.63,-.76,.34,0],[.61,-.78,.3,3],[-.17,-.93,.22,5],[.24,-.91,.2,2]]) L(4,'a_flame', 7.5, x, y, h, A(15, i));
L(4,'coin', 7.2, .7,.5,.27, { shadow: true, sway: .08, f: t => ({ h: .27*back(seg(t, 7.95, 8.25), 2.4) }) });
L(4,'coin', 7.4, -.73,.56,.15, { shadow: true, ...bob(0,.03,3,1) });
for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, x = s*(.3 + .11*i), y = .45 + .32*rnd(i);
  L(4,'a_bird', 9.4, x, y, .07 + .035*rnd(i+3), { ...A(12, i), flip: s < 0, ...tint('ink', .65), f: t => ({ x: x + s*(t - 8)*.05, y: y + Math.sin(t*3 + i)*.03 }) }); }
L(4,'bush', 5.5, -1.14,-1.02,.52);  L(4,'bush', 5.5, 1.14,-1.02,.52, { flip: true });
L(4,'flower_c', 5, -.94,-1.0,.34);  L(4,'flower_y', 5, .96,-1.0,.32);

// Sparks drift up from the two braziers. Fade before wrapping.
for (const side of [-1, 1]) for (let i = 0; i < 10; i++) {
  const x = side*.62, seed = i + side*17;
  L(3,'white',7.85,x,-.55,.006 + .006*rnd(seed),{ ...tint('coral', .82), ar: .6,
    f: t => {
      const age = (t*(.68 + .4*rnd(seed+1)) + rnd(seed+2)) % 1;
      return { x: x + (.03 + .055*age)*Math.sin(5*t + seed), y: -.56 + age*.8,
        a: Math.sin(age*Math.PI), rot: .4*Math.cos(5*t + seed) };
    } });
}

/* светлячки, пыль, искры */
for (const [st, n, col, sz, vy] of [[0,26,'gold',.009,.05],[1,44,'gold',.011,.08],[2,34,'cream',.008,.01],[3,26,'coral',.01,.14],[4,56,'gold',.01,.16]])
  for (let i = 0; i < n; i++) { const s = st*101 + i*7, x = rnd(s)*2.2 - 1.1, y = rnd(s+1)*2 - 1;
    L(st,'white', 4 + rnd(s+2)*7, x, y, sz*(.6 + rnd(s+3)), { ...tint(col, .62), part: true,
      f: t => ({ x: x + Math.sin(t*2 + i)*.03 + (st === 2 ? -((t*.35 + rnd(s+4)) % 2.2) + 1.1 : 0),
                 y: ((y + 1 + t*vy*(1 + rnd(s+5))) % 2) - 1, a: .45 + .55*Math.abs(Math.sin(t*3.3 + i*1.7)) }) }); }

/* ---------------- проекция слоёв на экран ---------------- */
let TEX = null;   // задаётся после загрузки картинок
function sprites(t, cam) {
  const out = [], cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
  for (const s of LAYERS) {
    const vis = s.st === 0 ? 1 : dissolve(cam.zi, s.st-1);
    if (vis <= 0) continue;
    const dist = cam.zi - (STATION[s.st] - s.d);
    if (dist < .5) continue;
    const o = s.f ? { ...s, ...s.f(t, cam) } : s;
    if (o.hide || o.h <= 0) continue;
    const tx = TEX[s.tex], hh = s.d*TAN;
    let wx = o.x*hh*ASPECT, wy = o.y*hh;
    // Clear the lens on either side while the patrol is still fully opaque.
    if (s.tex === 'a_walk' || s.tex === 'a_swing') {
      const step = smooth((.94 - dist/s.d)/.61);
      wx += Math.sign(s.x)*step*.43*hh*ASPECT;
    }
    if (s.bob) { wx += Math.sin(t*s.bob[2] + s.bob[3])*s.bob[0]*hh; wy += Math.cos(t*s.bob[2] + s.bob[3])*s.bob[1]*hh; }
    const k = 540/(dist*TAN);
    const sx = (wx - cam.x)*k, sy = (wy - cam.y)*k;
    const atlas = s.anim !== undefined;
    let uv = [0, 0, 1, 1], ar = tx.w/tx.h;
    if (atlas) { const fr = o.frame !== undefined ? o.frame : Math.floor(t*s.anim + (s.off || 0)) % 8;
      uv = [(fr % 4)*.25, .5 - Math.floor(fr/4)*.5, .25, .5]; ar = (tx.w/4)/(tx.h/2); }
    if (s.ar) ar = s.ar;
    if (s.flip) uv = [uv[0] + uv[2], uv[1], -uv[2], uv[3]];
    const half = o.h*hh*k, halfW = half*ar;
    const x = 960 + cr*sx - sr*sy, y = 540 + sr*sx + cr*sy, reach = Math.hypot(half, halfW);
    if (x + reach < 0 || x - reach > 1920 || y + reach < 0 || y - reach > 1080 || half > 6000) continue;
    const rot = (o.rot || 0) + (s.spin || 0)*t + (s.sway ? Math.sin(t*2.3 + s.x*9)*s.sway : 0) + cam.roll;
    out.push({ tex: s.tex, x, y, hw: halfW, hh: half, rot, uv, dist, tint: o.tint || [1,1,1], tk: o.tk || 0,
      a: (o.a === undefined ? 1 : o.a)*vis*smooth((dist - (s.near || .5))/(s.nearW || 1.9)), shadow: s.shadow ? clamp(k/16, 5, 18) : 0 });
  }
  return out.sort((p, q) => q.dist - p.dist);
}

/* ---------------- портал, вспышки ---------------- */
const UNIT = 9/213;   // размер единицы цифры «2» в мире
function portal(t, cam) {
  if (t >= 10.74) return { scale: UNIT, solid: -1, foil: 0, rays: .2*smooth(seg(t, 11.15, 11.45)) };
  if (cam.z <= .15) return null;
  const grow = t < .45 ? .075*back(seg(t, .04, .34), 2.2) : lerp(.075, 1, back(seg(t, .45, 1.12), 1.25));
  const rays = t < 5 ? smooth(seg(t, .22, .46))*(1 - smooth(seg(t, .95, 1.55))) : .55*smooth(seg(t, 10.2, 10.45))*(1 - seg(t, 10.55, 10.74));
  return { scale: UNIT*Math.max(grow, .0001), solid: smooth(seg(t, 10.55, 10.73)), foil: 1, rays };
}
const pulse = (t, at, k, d) => t >= at ? k*Math.exp(-(t - at)*d) : 0;
const flash = t => pulse(t, .46, .5, 13) + pulse(t, 7.68, .32, 12) + pulse(t, 11.27, .22, 13);
const fade = t => smooth(seg(t, 0, .1));

const SCENE = { camera, background, sprites, portal, flash, fade };
