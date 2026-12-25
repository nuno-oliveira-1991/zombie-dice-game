import test from 'node:test';
import assert from 'node:assert/strict';
import { mixRandoms, stir } from './shake.ts';

test('a different shake changes the roll', () => {
  const randoms = [0.1, 0.5, 0.9];
  const one = mixRandoms(randoms, stir(0, 1.2, 3.4, 100));
  const other = mixRandoms(randoms, stir(0, 1.2, 3.401, 100));
  assert.notDeepEqual(one, other);
  assert.deepEqual(one, mixRandoms(randoms, stir(0, 1.2, 3.4, 100)));
});

test('no shake can favour a face', () => {
  const steps = 6000;
  for (const seed of [0, 1, stir(0, -2, 5, 1234), 2 ** 32 - 1]) {
    const counts = [0, 1, 2].map(() => Array<number>(6).fill(0));
    for (let i = 0; i < steps; i++) {
      const r = (i + 0.5) / steps;
      mixRandoms([r, r, r], seed).forEach((mixed, die) => {
        assert.ok(mixed >= 0 && mixed < 1);
        counts[die][Math.floor(mixed * 6)]++;
      });
    }
    counts.flat().forEach((count) => assert.ok(Math.abs(count - steps / 6) <= 1));
  }
});
