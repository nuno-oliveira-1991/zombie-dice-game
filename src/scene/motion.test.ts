import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { DIE_RADIUS, DIE_SIZE, faceUp, flatten, restHeight, topSide } from './motion.ts';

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

test('the top side is read from any pose, and flattening keeps it on top', () => {
  for (let side = 0; side < 6; side++) {
    const lean = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 2).normalize(), 0.3);
    const tilted = lean.multiply(faceUp(side, 1.1));
    assert.equal(topSide(tilted).side, side);
    assert.ok(topSide(tilted).upright < 0.98);
    const flat = flatten(tilted);
    assert.equal(topSide(flat).side, side);
    assert.ok(topSide(flat).upright > 1 - 1e-9);
    assert.ok(Math.abs(restHeight(flat) - DIE_SIZE / 2) < 1e-6);
  }
});
