import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { chooseLayout, holdPoint, landingShift, rebound } from './layout.js';
import { createRoll, faceUp, rollPose } from './motion.js';

test('the hardest throws stay clear of the bucket and of the dice set aside', () => {
  const position = new Vector3();
  const quaternion = new Quaternion();
  for (const layout of [chooseLayout(1280, 800), chooseLayout(390, 844)]) {
    for (let step = 0; step < 32; step++) {
      const angle = (step / 32) * 2 * Math.PI;
      const thrown = { x: Math.cos(angle) * 9, z: Math.sin(angle) * 9 };
      const shift = landingShift(thrown);
      for (const [x, z] of [[-9, -9], [-9, 9], [9, -9], [9, 9], [0, 0]]) {
        const hold = holdPoint(layout, { x, z });
        for (const [slot, dx, dz] of [[0, -0.75, 0.25], [1, 0, -0.75], [2, 0.75, 0.25]]) {
          const from = new Vector3(hold.x + dx, 2.2, hold.z + dz);
          const to = new Vector3(
            (slot - 1) * layout.spacing + shift.x,
            0.5,
            layout.rest.z + shift.z,
          );
          const launch = { x: thrown.x * 1.51, z: thrown.z * 1.51 };
          const roll = createRoll(from, new Quaternion(), to, faceUp(slot), launch);
          for (let t = 0; t <= 1; t += 0.02) {
            rollPose(t, roll, position, quaternion);
            const free = position.clone();
            rebound(position, layout);
            assert.ok(Math.abs(position.x) <= 2.7);
            assert.ok(position.z >= layout.cup.z + 1.7 && position.z <= 2.7);
            if (t === 0) assert.ok(position.distanceTo(free) < 1e-9);
          }
          rollPose(1, roll, position, quaternion);
          rebound(position, layout);
          assert.ok(position.distanceTo(to) < 1e-6);
        }
      }
    }
  }
});
