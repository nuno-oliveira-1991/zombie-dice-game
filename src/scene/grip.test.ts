import test from 'node:test';
import assert from 'node:assert/strict';
import { createGrip } from './grip.ts';

const drag = (points: [number, number, number][]) => {
  const grip = createGrip();
  points.forEach(([x, z, time], i) => grip[i === 0 ? 'grab' : 'move']({ x, z }, time));
  return grip;
};

test('a tap does not throw the dice', () => {
  const grip = drag([[0, 0, 0], [0.1, 0, 20]]);
  assert.equal(grip.release(40), false);
  assert.equal(grip.held, false);
  assert.equal(grip.velocity, null);
});

test('a flick throws in its direction, up to a top speed', () => {
  const soft = drag([[0, 2, 0], [0, 1.5, 100], [0, 1.3, 150], [0, 1.1, 180]]);
  assert.equal(soft.release(180), true);
  assert.ok(soft.velocity);
  assert.ok(soft.velocity.z < 0 && soft.velocity.z > -9);
  const hard = drag([[0, 2, 0], [5, -3, 20]]);
  assert.equal(hard.release(20), true);
  assert.ok(hard.velocity);
  assert.ok(Math.abs(Math.hypot(hard.velocity.x, hard.velocity.z) - 9) < 1e-9);
  assert.ok(hard.velocity.x > 0 && hard.velocity.z < 0);
});

test('stopping before letting go drops the dice', () => {
  const grip = drag([[0, 0, 0], [2, 0, 50], [-2, 0, 100]]);
  assert.equal(grip.release(600), true);
  assert.ok(grip.velocity);
  assert.equal(Math.hypot(grip.velocity.x, grip.velocity.z), 0);
});

test('cancelling forgets the throw', () => {
  const grip = drag([[0, 0, 0], [2, 0, 50]]);
  grip.release(60);
  grip.cancel();
  assert.equal(grip.velocity, null);
});
