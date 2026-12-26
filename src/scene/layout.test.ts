import test from 'node:test';
import assert from 'node:assert/strict';
import { WALL, chooseLayout, holdPoint, slotPosition } from './layout.ts';

const LAYOUTS = [chooseLayout(1280, 800), chooseLayout(390, 844)];
const BUCKET_RADIUS = 1.1;

test('the scoring areas sit on each side of the bucket, clear of it and not hidden by the pit', () => {
  for (const { brains, shots, cup, pit, elevation } of LAYOUTS) {
    assert.ok(brains.x + brains.width / 2 <= cup.x - BUCKET_RADIUS);
    assert.ok(shots.x - shots.width / 2 >= cup.x + BUCKET_RADIUS);
    const back = pit.z - pit.halfDepth - WALL.thickness;
    assert.ok(cup.z + BUCKET_RADIUS <= back);
    const hidden = WALL.height / Math.tan((elevation * Math.PI) / 180);
    [brains, shots].forEach(({ z, depth }) => assert.ok(z + depth / 2 <= back - hidden));
  }
});

test('every die that can be set aside has a spot of its own', () => {
  for (const { brains, shots } of LAYOUTS) {
    assert.equal(slotPosition(brains, 9).layer, 0);
    assert.equal(slotPosition(shots, 1).layer, 0);
  }
});

test('the hand never leaves the pit', () => {
  for (const layout of LAYOUTS) {
    const { pit } = layout;
    for (const [x, z] of [[-99, -99], [99, 99], [-99, 99], [99, -99]]) {
      const hand = holdPoint(layout, { x, z });
      assert.ok(Math.abs(hand.x - pit.x) < pit.halfWidth - 1);
      assert.ok(Math.abs(hand.z - pit.z) < pit.halfDepth - 1);
    }
  }
});
