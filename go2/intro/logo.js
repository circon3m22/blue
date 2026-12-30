'use strict';
/* Финал: большая «2» (цифра из меню игры) рассыпается на пиксели и складывается в «2» официального логотипа.
   Буквы, цвета и пропорции логотипа — из title.js игры. Холст 960×540. */
const LOGO = (() => {
  const GLYPH = { K:[17,18,20,24,20,18,17], N:[17,25,21,19,17,17,17], O:[14,17,17,17,17,17,14], P:[30,17,17,30,16,16,16],
    I:[31,4,4,4,4,4,31], G:[14,17,16,23,17,17,14], 2:[14,17,1,6,8,16,31] };
  const TWO = [[33,6,152,55],[20,18,177,44],[8,31,56,48],[153,31,56,97],[31,92,167,47],[19,104,75,51],[8,117,85,102],[8,165,201,54]];
  const FOIL = [['#281754',13],['#812776',9],['#ff6a66',5],['#ffd575',2]];
  const S = 2, LEFT = (960 - 262*S)/2, TOP = 270 - 26*S, U = 1.529;       // U — пикселей на единицу большой «2»
  const PX = x => LEFT + x*S, PY = y => TOP + y*S, NX = n => 480 + (n - 110)*U, NY = n => 270 + (n - 112)*U;
  const cells = (ch, left, pitch) => GLYPH[ch].flatMap((bits, y) => [0,1,2,3,4].filter(x => bits & (16 >> x)).map(x => [left + pitch*x, 9 + 4*y]));
  const R = (c, x, y, w, h, col) => { c.fillStyle = col; const a = Math.round(x), b = Math.round(y); c.fillRect(a, b, Math.round(x + w) - a, Math.round(y + h) - b); };

  // частицы: источник — клетки большой «2», цель — точки маленькой
  const two = cells(2, 224, 5), src = [], dst = [];
  for (let y = 4; y < 224; y += 8) for (let x = 4; x < 224; x += 8)
    if (TWO.some(([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h)) src.push([x, y]);
  for (let y = 9.6; y < 38; y += 1.2) for (let x = 224.6; x < 249; x += 1.2)
    if (two.some(([a, b]) => x >= a && x < a + 5 && y >= b && y < b + 5)) dst.push([x, y]);
  const order = (arr, y0, h, x0, w) => arr.sort((p, q) => Math.floor((p[1]-y0)/h*11) - Math.floor((q[1]-y0)/h*11) || (p[0]-x0)/w - (q[0]-x0)/w);
  order(src, 6, 214, 8, 201); order(dst, 9, 29, 224, 25);
  const PART = src.map((s, i) => ({ s, d: dst[Math.floor(i*dst.length/src.length)], delay: .12*s[1]/224 + .05*rnd(i), sw: rnd(i + 9) - .5 }));

  const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;
  const grad = v => v < .5 ? [255, lerp(238, 195, v*2), lerp(184, 100, v*2)] : [lerp(255, 243, v*2-1), lerp(195, 122, v*2-1), lerp(100, 92, v*2-1)];

  return function draw(c, t) {

    if (t < 10.74) return;
    const morph = seg(t, 10.8, 11.3), box = seg(t, 10.96, 11.22), foil = 1 - smooth(seg(t, 10.74, 10.98));
    // неоновое свечение вокруг плашки и мягкий ореол
    const glow = smooth(seg(t, 11.15, 11.4));
    if (glow > 0) {
      c.save(); c.shadowColor = '#f37a5c'; c.shadowBlur = 34 + 8*Math.sin(t*7);
      c.globalAlpha = glow; R(c, PX(159), PY(6), 96*S, 38*S, '#b8426a'); c.restore();
    }
    if (foil > .02) {
      for (const [col, off] of FOIL) for (const [x, y, w, h] of TWO) { const g = (off + 2.2)*foil;
        R(c, NX(x - g), NY(y - g + off*.7*foil), (w + 2*g)*U, (h + 2*g)*U, col); }
    }
    // жёлтая плашка GO2
    if (box > 0) {
      const k = back(box, 2), cx = PX(207), cy = PY(25);
      const B = (x, y, w, h, col) => R(c, cx + (PX(x) - cx)*k, cy + (PY(y) - cy)*k, w*S*k, h*S*k, col);
      B(162, 0, 90, 50, '#24172f'); B(157, 4, 100, 42, '#24172f');
      B(162, 4, 90, 39, '#e98622'); B(162, 4, 90, 36, '#ffd43f'); B(162, 4, 90, 2, '#fff39a');
      [['G', 0, 11.12], ['O', 1, 11.19]].forEach(([ch, n, at]) => {
        const g = back(seg(t, at, at + .16), 2.4); if (g <= 0) return;
        const ox = 166 + 29*n + 12.5, oy = 23.5;
        for (const [x, y] of cells(ch, 166 + 29*n, 5)) R(c, PX(ox + (x - ox)*g), PY(oy + (y - oy)*g), 5*S*g, 5*S*g, '#281933');
      });
    }
    // большая «2» → маленькая
    if (t < 11.34) {
      for (const p of PART) {
        const u = smooth(seg(t, 10.8 + p.delay, 11.16 + p.delay));
        const size = lerp(8*U + 1, 1.2*S + .9, u), arc = Math.sin(Math.PI*u);
        const x = lerp(NX(p.s[0]), PX(p.d[0]), u) + arc*p.sw*90, y = lerp(NY(p.s[1]), PY(p.d[1]), u) - arc*(30 + p.sw*60);
        R(c, x - size/2, y - size/2, size, size, mix(grad(p.s[1]/224), [40,25,51], smooth(seg(u, .55, 1))*smooth(box*1.6)));
      }
    } else for (const [x, y] of two) R(c, PX(x), PY(y), 5*S, 5*S, '#281933');
    // KNOPIK собирается из пикселей
    const blocks = [];
    for (let i = 0; i < 6; i++) cells('KNOPIK'[i], 5 + 25*i, 4).forEach(([x, y], j) => {
      const r = rnd(i*40 + j), u = seg(t, 10.86 + i*.045 + r*.07, 11.14 + i*.045 + r*.07);
      if (u > 0) { const e = 1 - Math.pow(1 - u, 3);
        blocks.push([x + (1 - e)*(-90 - r*80), y + (1 - e)*(rnd(j + i) - .5)*120, smooth(u*3)]); }
    });
    for (const [e, dy, col] of [[3.5, 3, '#2b1938'], [2.5, 0, '#2b1938'], [0, 0, '#fff3d4']])
      for (const [x, y, k] of blocks) R(c, PX(x - e*k), PY(y - e*k + dy), (5 + 2*e)*S*k, (5 + 2*e)*S*k, col);
    // блик по готовому логотипу
    const g = seg(t, 11.42, 11.82);
    if (g > 0 && g < 1) {
      c.save(); c.globalCompositeOperation = 'source-atop';
      const x = lerp(LEFT - 120, LEFT + 262*S + 80, g); c.fillStyle = 'rgba(255,255,245,.85)';
      for (const [o, w] of [[0, 20], [30, 7]]) { c.beginPath(); c.moveTo(x + o, TOP - 10); c.lineTo(x + o + w, TOP - 10); c.lineTo(x + o + w - 50, TOP + 120); c.lineTo(x + o - 50, TOP + 120); c.fill(); }
      c.restore();
    }
    // искры вокруг
    for (let i = 0; i < 26; i++) {
      const at = 11.22 + rnd(i)*.5, u = seg(t, at, at + .55); if (u <= 0 || u >= 1) continue;
      const a = rnd(i + 3)*6.283, d = 30 + u*(70 + rnd(i + 5)*90), s = u < .5 ? 4 : 2;
      R(c, PX(207) + Math.cos(a)*d*2.1, PY(25) + Math.sin(a)*d*.8, s, s, ['#ffd166', '#fff0cc', '#f37a5c'][i % 3]);
    }
  };
})();
