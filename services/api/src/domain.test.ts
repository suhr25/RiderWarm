import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coordinates, haversine, nearbyCells, text } from './domain';
test('distance and adjacent-cell queries include a shelter across a geohash boundary', () => {
  const p = { lat: 28.6139, lng: 77.209 },
    q = { lat: 28.62, lng: 77.22 };
  assert.equal(haversine(p, p), 0);
  assert.ok(haversine(p, q) > 1200 && haversine(p, q) < 1300);
  assert.equal(new Set(nearbyCells(p.lat, p.lng)).size, 9);
  assert.ok(nearbyCells(p.lat, p.lng).some((cell) => nearbyCells(q.lat, q.lng).includes(cell)));
});
test('invalid coordinates cannot produce broad or malformed database queries', () => {
  for (const p of [
    [NaN, 77],
    [28, Infinity],
    [0, 0],
    [91, 181],
    ['28', 77],
  ])
    assert.throws(() => coordinates(p[0], p[1]));
  assert.deepEqual(coordinates(28.6139, 77.209), { lat: 28.6139, lng: 77.209 });
});
test('user text is bounded, Hindi is preserved, and control characters are rejected', () => {
  assert.equal(text(' चाय की दुकान ', 'name', 120, true), 'चाय की दुकान');
  assert.throws(() => text('', 'name', 120, true));
  assert.throws(() => text('a'.repeat(281), 'comment', 280));
  assert.throws(() => text('bad\u0000input', 'name', 120));
});
