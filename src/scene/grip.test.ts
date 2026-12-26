import test from 'node:test';
import assert from 'node:assert/strict';
import { SHAKE_MS, createGrip, swayPoint } from './grip.ts';
import type { Grip } from './grip.ts';

const drag = (points: [number, number, number][], grip = createGrip()) => {
  points.forEach(([x, z, time], i) => grip[i === 0 ? 'grab' : 'move']({ x, z }, time));
  return grip;
};

const shake = (grip: Grip = createGrip(), strokes = 20) =>
  drag(
    Array.from({ length: strokes }, (_, i): [number, number, number] => [i % 2 ? 1.5 : -1.5, 2, i * 100]),
    grip,
  );

test('the strength of a throw grows with the shake', () => {
  const tap = drag([[0, 0, 0], [0.1, 0, 20]]);
  tap.release(40);
  assert.equal(tap.held, false);
  assert.ok(tap.velocity);
  assert.ok(tap.strength < 0.05);
  const some = shake(createGrip(), 6);
  some.release(500);
  assert.ok(some.strength > 0.2 && some.strength < 0.6);
  const full = shake();
  full.release(1900);
  assert.equal(full.strength, 1);
});

test('holding the dice without moving them adds no strength', () => {
  const grip = drag([[0, 0, 0], [0, 0, 5000]]);
  assert.equal(grip.charge, 0);
});

test('one long swipe past the edge counts only as far as the dice can follow', () => {
  const grip = createGrip();
  grip.grab({ x: 0, z: 0 }, 0, { x: 0, z: 0 });
  grip.move({ x: 40, z: 0 }, 2000, { x: 1.8, z: 0 });
  assert.ok(grip.charge < 0.5);
});

test('every shake starts from zero', () => {
  const grip = shake(createGrip(), 6);
  grip.release(500);
  assert.equal(grip.charge, 0);
  grip.grab({ x: 0, z: 0 }, 900);
  assert.equal(grip.charge, 0);
});

test('a shaken flick throws in its direction, up to a top speed', () => {
  const soft = shake();
  [[2, 2000], [1.5, 2100], [1.3, 2150], [1.1, 2180]].forEach(([z, time]) => soft.move({ x: 0, z }, time));
  soft.release(2180);
  assert.ok(soft.velocity);
  assert.ok(soft.velocity.z < 0 && soft.velocity.z > -10);
  const hard = shake();
  hard.move({ x: 0, z: 2 }, 2200);
  hard.move({ x: 5, z: -3 }, 2220);
  hard.release(2220);
  assert.ok(hard.velocity);
  assert.ok(Math.abs(Math.hypot(hard.velocity.x, hard.velocity.z) - 30) < 1e-9);
  assert.ok(hard.velocity.x > 0 && hard.velocity.z < 0);
});

test('stopping before letting go drops the dice', () => {
  const grip = shake();
  grip.release(3000);
  assert.ok(grip.velocity);
  assert.equal(Math.hypot(grip.velocity.x, grip.velocity.z), 0);
});

test('holding the button shakes the dice fully and throws them forward', () => {
  const grip = createGrip();
  grip.grab(swayPoint(0), 0);
  grip.swaying = true;
  let ms = 0;
  while (grip.charge < 1 && ms < 5000) grip.move(swayPoint((ms += 16)), ms);
  assert.ok(ms >= SHAKE_MS && ms < SHAKE_MS * 1.5);
  grip.release(ms);
  assert.ok(grip.velocity && grip.velocity.z < 0);
});

test('cancelling forgets the shake', () => {
  const grip = shake();
  grip.cancel();
  assert.equal(grip.charge, 0);
  assert.equal(grip.held, false);
  assert.equal(grip.velocity, null);
});

test('listeners hear about the shake until they leave', () => {
  const grip = createGrip();
  let calls = 0;
  const leave = grip.subscribe(() => { calls += 1; });
  shake(grip, 3);
  assert.equal(calls, 3);
  leave();
  grip.cancel();
  assert.equal(calls, 3);
});

test('the table decides the result of a throw, when there is one', () => {
  const grip = shake();
  grip.release(1000);
  assert.equal(grip.toss(), null);
  const leave = grip.equip((hand) => ({ faces: [1, 2, 3], ms: hand.x }));
  assert.deepEqual(grip.toss()?.faces, [1, 2, 3]);
  leave();
  assert.equal(grip.toss(), null);
});
