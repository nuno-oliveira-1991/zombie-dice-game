import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { swayPoint } from './grip.ts';
import type { GroundPoint } from './grip.ts';
import { BALL_RADIUS, HOLD_HEIGHT, chooseLayout, holdPoint } from './layout.ts';
import type { Layout } from './layout.ts';
import { DIE_RADIUS, DIE_SIZE, topSide } from './motion.ts';
import { createTable } from './table.ts';
import type { Table } from './table.ts';

const LAYOUTS = [chooseLayout(1280, 800), chooseLayout(390, 844)];
const SLOTS = [0, 1, 2];

const deal = (table: Table, { hover, spacing }: Layout) => {
  SLOTS.forEach((slot) =>
    table.place(
      slot,
      new Vector3((slot - 1) * spacing, hover.y, hover.z),
      new Quaternion().random(),
    ),
  );
  table.rest();
};

const shake = (table: Table, layout: Layout, ms = 800) => {
  for (let time = 0; time < ms; time += 16) {
    table.shake(holdPoint(layout, swayPoint(time)), 0.016);
  }
};

const throwAll = (table: Table, layout: Layout, hand: GroundPoint, strength = 1) => {
  deal(table, layout);
  shake(table, layout);
  return table.toss(hand, strength);
};

const travel = (table: Table, ms: number) => {
  const [here, before, turn] = [new Vector3(), new Vector3(), new Quaternion()];
  let total = 0;
  for (const slot of SLOTS) {
    table.replay(slot, 0, before, turn);
    for (let time = 16; time < ms; time += 16) {
      table.replay(slot, time, here, turn);
      total += here.distanceTo(before);
      before.copy(here);
    }
  }
  return total / SLOTS.length;
};

test('thrown dice stay inside the pit and come to rest flat, on the face that is reported', () => {
  const [position, quaternion] = [new Vector3(), new Quaternion()];
  for (const layout of LAYOUTS) {
    const { pit } = layout;
    const table = createTable(pit);
    for (let i = 0; i < 40; i++) {
      const angle = (i / 40) * 2 * Math.PI;
      const { faces, ms } = throwAll(table, layout, { x: 30 * Math.cos(angle), z: 30 * Math.sin(angle) });
      for (const slot of SLOTS) {
        for (let time = 0; time <= ms; time += 25) {
          table.replay(slot, time, position, quaternion);
          assert.ok(Math.abs(position.x - pit.x) < pit.halfWidth - DIE_SIZE * 0.3);
          assert.ok(Math.abs(position.z - pit.z) < pit.halfDepth - DIE_SIZE * 0.3);
          assert.ok(position.y > DIE_SIZE * 0.3);
        }
        table.replay(slot, Infinity, position, quaternion);
        const { side, upright } = topSide(quaternion);
        assert.equal(side, faces[slot]);
        assert.ok(upright > 1 - 1e-6);
        assert.ok(Math.abs(position.y - DIE_SIZE / 2) < 1e-6);
      }
    }
  }
});

test('the longer the shake, the further the dice go, and a bare shake only drops them', () => {
  for (const layout of LAYOUTS) {
    const table = createTable(layout.pit);
    const average = (strength: number) => {
      let total = 0;
      for (let i = 0; i < 50; i++) {
        const angle = (i / 50) * 2 * Math.PI;
        const hand = { x: 24 * Math.cos(angle), z: 24 * Math.sin(angle) };
        total += travel(table, throwAll(table, layout, hand, strength).ms);
      }
      return total / 50;
    };
    const [drop, soft, hard] = [0.05, 0.5, 1].map(average);
    assert.ok(soft > drop * 1.2 && hard > soft * 1.15, [drop, soft, hard].join(' '));
  }
});

test('dice land on the side they are thrown to', () => {
  const [layout] = LAYOUTS;
  const table = createTable(layout.pit);
  const landing = (x: number) => {
    let total = 0;
    for (let i = 0; i < 60; i++) {
      throwAll(table, layout, { x, z: 0 });
      table.dice.forEach((die) => { total += die.position.x; });
    }
    return total / 180;
  };
  assert.ok(landing(10) > landing(-10) + 1);
});

test('a throw starts exactly where the dice are in the ball', () => {
  const [position, quaternion] = [new Vector3(), new Quaternion()];
  for (const layout of LAYOUTS) {
    const table = createTable(layout.pit);
    deal(table, layout);
    shake(table, layout);
    const held = table.dice.map(({ position: at, quaternion: q }) => ({
      at: new Vector3(at.x, at.y, at.z),
      turn: new Quaternion(q.x, q.y, q.z, q.w),
    }));
    table.toss({ x: 5, z: 5 }, 0.5);
    held.forEach(({ at, turn }, slot) => {
      table.replay(slot, 0, position, quaternion);
      assert.ok(position.distanceTo(at) < 1e-6);
      assert.ok(quaternion.angleTo(turn) < 1e-6);
    });
  }
});

test('every face is as likely, however the dice are thrown', () => {
  const [layout] = LAYOUTS;
  const table = createTable(layout.pit);
  for (const strength of [0, 1]) {
    const counts = Array<number>(6).fill(0);
    for (let i = 0; i < 300; i++) throwAll(table, layout, { x: 5, z: -14 }, strength).faces.forEach((face) => { counts[face]++; });
    const surprise = counts.reduce((sum, count) => sum + (count - 150) ** 2 / 150, 0);
    assert.ok(surprise < 35, `counts ${counts.join(' ')}`);
  }
});

test('shaking tumbles every die and keeps them in the pit', () => {
  for (const layout of LAYOUTS) {
    const table = createTable(layout.pit);
    deal(table, layout);
    const turned = [0, 0, 0];
    const wild = () => (Math.random() - 0.5) * 30;
    for (let i = 0; i < 400; i++) {
      const before = table.dice.map(({ quaternion: q }) => new Quaternion(q.x, q.y, q.z, q.w));
      table.shake(holdPoint(layout, { x: wild(), z: wild() }), i % 9 ? 0.016 : 0.2);
      table.dice.forEach(({ position, quaternion: q }, i) => {
        turned[i] += before[i].angleTo(new Quaternion(q.x, q.y, q.z, q.w));
        assert.ok(Math.abs(position.x - layout.pit.x) < layout.pit.halfWidth);
        assert.ok(Math.abs(position.z - layout.pit.z) < layout.pit.halfDepth);
        assert.ok(position.y > DIE_SIZE * 0.4 && position.y < 5);
      });
    }
    turned.forEach((angle) => assert.ok(angle > Math.PI));
  }
});

const ballOverflow = ({ ball, dice }: Table) => {
  if (!ball) return Infinity;
  const center = new Vector3(ball.center.x, ball.center.y, ball.center.z);
  const corner = DIE_SIZE / 2 - DIE_RADIUS;
  let furthest = 0;
  for (const { position, quaternion: q } of dice) {
    for (let i = 0; i < 8; i++) {
      const point = new Vector3(i & 1 ? corner : -corner, i & 2 ? corner : -corner, i & 4 ? corner : -corner)
        .applyQuaternion(new Quaternion(q.x, q.y, q.z, q.w))
        .add(new Vector3(position.x, position.y, position.z));
      furthest = Math.max(furthest, point.distanceTo(center) + DIE_RADIUS);
    }
  }
  return furthest - ball.radius;
};

test('the dice are caught in the ball and stay in it while it is shaken', () => {
  for (const layout of LAYOUTS) {
    const table = createTable(layout.pit);
    for (let game = 0; game < 10; game++) {
      deal(table, layout);
      for (let time = 0; time < 1500; time += 16) {
        table.shake(holdPoint(layout, swayPoint(time + game * 100)), 0.016);
        assert.ok(ballOverflow(table) < 0.35);
      }
      assert.equal(table.ball?.radius, BALL_RADIUS);
    }
  }
});

test('dice in a ball that is held still fall to its bottom and lie there', () => {
  const [layout] = LAYOUTS;
  const table = createTable(layout.pit);
  deal(table, layout);
  shake(table, layout);
  for (let i = 0; i < 250; i++) table.shake({ x: 0, z: 0.7 }, 0.016);
  assert.ok(ballOverflow(table) < 0.1);
  table.dice.forEach(({ position, velocity }) => {
    assert.ok(position.y < HOLD_HEIGHT);
    assert.ok(velocity.length() < 1);
  });
});

test('waiting for good faces and letting go gently does not help', () => {
  const [layout] = LAYOUTS;
  const table = createTable(layout.pit);
  let kept = 0;
  for (let i = 0; i < 250; i++) {
    deal(table, layout);
    shake(table, layout);
    for (let j = 0; j < 60; j++) table.shake({ x: 0, z: 0.7 }, 0.016);
    const seen = table.dice.map(({ quaternion: q }) => topSide(new Quaternion(q.x, q.y, q.z, q.w)).side);
    kept += table.toss({ x: 0, z: 0 }, 0.1).faces.filter((face, slot) => face === seen[slot]).length;
  }
  assert.ok(Math.abs(kept / 750 - 1 / 6) < 0.065, `kept ${kept / 750}`);
});
