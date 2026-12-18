import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const spec = JSON.parse(readFileSync(new URL('../docs/campaign-route.json', import.meta.url), 'utf8'));
const idPattern = /^[a-z][a-z0-9_-]*$/;
const byId = (rows) => new Map(rows.map(row => [row.id, row]));
const chapters = byId(spec.chapters);
const districts = byId(spec.island.districts);
const adjacent = new Map([...districts.keys()].map(id => [id, []]));
for (const { from, to } of spec.island.links) {
  adjacent.get(from)?.push(to);
  adjacent.get(to)?.push(from);
}
const isPoint = (value) => Array.isArray(value) && value.length === 2 &&
  value.every(Number.isFinite) &&
  value[0] >= 0 && value[0] < spec.island.width &&
  value[1] >= 0 && value[1] < spec.island.height;

test('the route is a 60-minute design target, not a measured runtime', () => {
  assert.equal(spec.schema, 1);
  assert.equal(spec.status, 'design');
  assert.equal(spec.targetMinutes, 60);
  assert.equal(spec.chapters.reduce((sum, chapter) => sum + chapter.minutes, 0), spec.targetMinutes);
  assert.equal(chapters.size, spec.chapters.length);
  assert.equal(spec.chapters[0].kind, 'prologue');
  assert.equal(spec.chapters.at(-1).kind, 'epilogue');
  assert.equal(spec.chapters.filter(chapter => chapter.kind === 'prologue').length, 1);
});

test('main story has a reachable ending and references real district anchors', () => {
  const available = new Set();
  for (const chapter of spec.chapters) {
    assert.match(chapter.id, idPattern);
    assert.ok(chapter.title.trim());
    assert.ok(Number.isInteger(chapter.minutes) && chapter.minutes > 0);
    assert.ok(['prologue', 'open', 'instance', 'epilogue'].includes(chapter.kind));
    assert.ok(chapter.requires.every(key => available.has(key)), chapter.id);
    assert.equal(new Set(chapter.requires).size, chapter.requires.length);
    assert.ok(available.size === 0 || chapter.requires.length > 0);
    if (chapter.kind === 'prologue') assert.equal(chapter.district, null);
    else assert.ok(districts.has(chapter.district), chapter.id);
    assert.ok(chapter.route.every(id => districts.has(id)), chapter.id);
    for (let i=1;i<chapter.route.length;i++) {
      assert.ok(adjacent.get(chapter.route[i-1]).includes(chapter.route[i]), chapter.id);
    }
    if (chapter.approaches) {
      assert.equal(chapter.approaches.length, 2);
      assert.equal(new Set(chapter.approaches.map(approach => approach.id)).size, 2);
      for (const approach of chapter.approaches) {
        assert.match(approach.id, idPattern);
        assert.ok(isPoint(approach.anchor));
        assert.equal(approach.next, spec.chapters.at(-1).id);
      }
    }
    if (chapter.kind === 'instance') {
      assert.ok(isPoint(chapter.entry), chapter.id);
      assert.ok(isPoint(chapter.exit), chapter.id);
      assert.notDeepEqual(chapter.entry, chapter.exit);
    }
    available.add(chapter.id);
  }
  const requiredByEnding = new Set([spec.chapters.at(-1).id]);
  for (const id of requiredByEnding) {
    for (const requirement of chapters.get(id).requires) requiredByEnding.add(requirement);
  }
  assert.deepEqual(requiredByEnding, new Set(chapters.keys()));
  const instances = spec.chapters.filter(c => c.kind === 'instance');
  assert.ok(instances.length >= 3);
  assert.equal(new Set(instances.map(c => c.entry.join(','))).size, instances.length);
  assert.ok(spec.chapters.filter(c => c.kind === 'open').length >= 2);
});

test('the open island has a loop independent of closed mission interiors', () => {
  assert.ok(spec.island.width >= 6000 && spec.island.height >= 4000);
  assert.ok(districts.size >= 7);
  assert.equal(districts.size, spec.island.districts.length);
  for (const row of districts.values()) {
    assert.match(row.id, idPattern);
    assert.ok(row.name.trim());
    assert.ok(isPoint(row.anchor), row.id);
  }
  assert.ok(districts.has(spec.island.arrival));
  assert.ok(districts.has(spec.island.cityExit));
  assert.notEqual(spec.island.arrival, spec.island.cityExit);
  assert.ok(isPoint(spec.island.cityExitAnchor));
  assert.equal(new Set([...districts.values()].map(row => row.anchor.join(','))).size, districts.size);
  const edges = new Set();
  for (const link of spec.island.links) {
    assert.ok(districts.has(link.from) && districts.has(link.to) && link.from !== link.to);
    const key = [link.from, link.to].sort().join('/');
    assert.ok(!edges.has(key), key);
    if (link.unlocksAfter) assert.ok(chapters.has(link.unlocksAfter), link.unlocksAfter);
    edges.add(key);
  }
  const visited = new Set([spec.island.arrival]);
  for (const id of visited) for (const next of adjacent.get(id)) visited.add(next);
  assert.deepEqual(visited, new Set(districts.keys()));
  assert.ok(edges.size >= districts.size, 'The outside network must offer at least one alternate route.');
});

test('the screenplay timing and titles match the route manifest', () => {
  const screenplay = readFileSync(new URL('../docs/campaign.md', import.meta.url), 'utf8');
  let minute = 0;
  const stamp = (value) => String(value).padStart(2, '0');
  for (const chapter of spec.chapters) {
    const prefix = '### ' + stamp(minute) + '–' + stamp(minute + chapter.minutes) + ' · ';
    assert.ok(screenplay.includes(prefix + chapter.title), chapter.id);
    assert.ok(screenplay.includes('`' + chapter.id + '`'), chapter.id);
    minute += chapter.minutes;
  }
});
