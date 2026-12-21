import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const dataSource = new URL('../games/irbis-game/hard.js', import.meta.url);
const timelineSource = new URL('../games/irbis-game/timeline.js', import.meta.url);
const window = {};
// This authored motion is a single straight segment. A minimal SVG adapter
// lets the real timeline evaluate the unchanged track at start/end/hold.
const document = { createElementNS() {
  let coordinates;
  return {
    setAttribute(name, value) {
      assert.equal(name, 'd');
      assert.match(value, /^M -?[\d.]+ -?[\d.]+ L -?[\d.]+ -?[\d.]+$/);
      coordinates = value.match(/-?[\d.]+/g).map(Number);
    },
    getTotalLength() {
      const [x0, y0, x1, y1] = coordinates;
      return Math.hypot(x1-x0, y1-y0);
    },
    getPointAtLength(distance) {
      const [x0, y0, x1, y1] = coordinates;
      const t = distance / this.getTotalLength();
      return { x: x0+(x1-x0)*t, y: y0+(y1-y0)*t };
    }
  };
} };
for (const source of [dataSource, timelineSource]) vm.runInNewContext(readFileSync(source, 'utf8'), {window, document});

test('HARD 21: the authored orange switch completes and holds the visible crossing', () => {
  const data = window.IRBIS_HARD_DATA;
  const level = data.slides.find(s => s.seq === 54);
  const item = id => level.shapes.find(s => s.id === id);
  const left = item('12'), right = item('15'), bridge = item('56'), button = item('4100');
  assert.equal(bridge.hit, 'rect');
  assert(bridge.coversHover && !bridge.hover && !bridge.click);
  assert(button.trigger && !button.hidden && !button.hover);
  const [effect] = level.interactive[button.id];
  assert.equal(effect.id, bridge.id);
  assert.equal(effect.type, 'animMotion');
  assert.equal(effect.duration, 2000);
  assert(effect.hold);
  assert.equal(level.effects.filter(e => e.id === bridge.id).length, 0);

  const [w, h, a, b, c, d, x, y] = bridge.geom.rect;
  assert.deepEqual([a,b,c,d], [1,0,0,1]);
  const {evaluate} = window.IrbisTimeline;
  const rest = evaluate(bridge, [], 7000);
  const track = [{effect, at: 100}];
  const finish = evaluate(bridge, track, 2100);
  const held = evaluate(bridge, track, 7000);
  assert.equal(rest.x, 0);
  assert.equal(finish.x, held.x);
  assert.equal(finish.y, held.y);
  const ellipseEdge = (g, fy, side) => g.cx + side * g.w/2 * Math.sqrt(1-(2*(fy-g.cy)/g.h)**2);
  for (const fraction of [.15,.50,.85]) {
    const row = y + h*fraction;
    assert(x > ellipseEdge(left.geom, row, 1)+8, 'remain separated before using the switch');
    const movedRow = row+held.y;
    assert(x+held.x+8 < ellipseEdge(left.geom, movedRow, 1), 'triggered bridge overlaps the left island');
    assert(x+held.x+w-8 > ellipseEdge(right.geom, movedRow, -1), 'triggered bridge still meets the right island');
  }
  const paint = data.graphics[bridge.art].svg.match(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/);
  assert(paint);
  const [px,py,pw,ph] = paint.slice(1).map(Number);
  for (const [one,two] of [[px,x],[py,y],[px+pw,x+w],[py+ph,y+h]]) assert(Math.abs(one-two)<1, 'visible art matches hit geometry');
  assert.equal(item('2').hover.dest, 'previous');
  assert.equal(item('61').click.dest, 56);
});
