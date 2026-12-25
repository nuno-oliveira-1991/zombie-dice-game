import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { DIE_RADIUS, DIE_SIZE, createRoll, faceUp, restHeight, rollPose } from './motion.ts';

const geometry = new RoundedBoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE, 4, DIE_RADIUS);
const { position, uv } = geometry.attributes;

const vertices = (group: { start: number; count: number }) =>
  Array.from({ length: group.count }, (_, k) => {
    const i = group.start + k;
    return { p: new Vector3().fromBufferAttribute(position, i), u: uv.getX(i), v: uv.getY(i) };
  });

test('each face index turns that side up, with its picture upright and not mirrored', () => {
  assert.equal(geometry.groups.length, 6);
  geometry.groups.forEach((group, side) => {
    const q = faceUp(side);
    for (const { p, u, v } of vertices(group)) {
      p.applyQuaternion(q);
      if (p.y < DIE_SIZE / 2 - 1e-6) continue;
      if (Math.abs(p.x) > 0.05) assert.equal(Math.sign(u - 0.5), Math.sign(p.x), `side ${side} u`);
      if (Math.abs(p.z) > 0.05) assert.equal(Math.sign(v - 0.5), -Math.sign(p.z), `side ${side} v`);
    }
    const top = Math.max(...vertices(group).map(({ p }) => p.applyQuaternion(q).y));
    assert.ok(Math.abs(top - DIE_SIZE / 2) < 1e-6);
  });
});

test('a rolling die never sinks into the street and ends in its final pose', () => {
  const p = new Vector3();
  const q = new Quaternion();
  for (let side = 0; side < 6; side++) {
    const target = faceUp(side, 0.2);
    const from = new Vector3(0.3, 1.9, 2.3);
    const roll = createRoll(from, new Quaternion().random(), new Vector3(0, 0.5, -0.6), target);
    rollPose(0, roll, p, q);
    assert.ok(p.distanceTo(from) < 1e-6);
    for (let t = 0; t <= 1; t += 0.01) {
      rollPose(t, roll, p, q);
      assert.ok(p.y >= restHeight(q) - 1e-9);
    }
    rollPose(1, roll, p, q);
    assert.ok(q.angleTo(target) < 1e-6);
    assert.ok(Math.abs(p.y - 0.5) < 1e-6);
  }
});

test('a thrown die leaves the hand at the speed of the throw and still ends in its final pose', () => {
  const target = faceUp(4, 0.1);
  const from = new Vector3(0, 2.2, 1);
  const p = new Vector3();
  const q = new Quaternion();
  for (const { to, launch } of [
    { to: new Vector3(0.4, 0.5, -1), launch: { x: 5, z: -10 } },
    { to: new Vector3(0, 0.5, 1), launch: { x: 0, z: 0 } },
  ]) {
    const roll = createRoll(from, new Quaternion().random(), to, target, launch);
    rollPose(1e-5, roll, p, q);
    assert.ok(Math.abs((p.x - from.x) / 1e-5 - launch.x) < 0.01);
    assert.ok(Math.abs((p.z - from.z) / 1e-5 - launch.z) < 0.01);
    for (let t = 0; t <= 1; t += 0.01) {
      rollPose(t, roll, p, q);
      assert.ok(Math.abs(q.length() - 1) < 1e-6);
      assert.ok(p.y >= restHeight(q) - 1e-9);
    }
    rollPose(1, roll, p, q);
    assert.ok(p.distanceTo(to) < 1e-6);
    assert.ok(q.angleTo(target) < 1e-6);
  }
});
