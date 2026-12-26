import { Body, Box, ContactMaterial, Material, Plane, Vec3, World } from 'cannon-es';
import { Quaternion, Vector3 } from 'three';
import type { GroundPoint, Toss } from './grip.ts';
import { BALL_RADIUS, HOLD_HEIGHT } from './layout.ts';
import type { Pit } from './layout.ts';
import { DIE_RADIUS, DIE_SIZE, faceUp, flatten, restHeight, smooth, topSide } from './motion.ts';

interface Ball {
  center: Vec3;
  velocity: Vec3;
  radius: number;
}

export interface Table {
  dice: Body[];
  ball: Ball | null;
  thrown: boolean;
  lasts: number;
  collect: () => void;
  place: (slot: number, position: Vector3, quaternion: Quaternion) => void;
  shake: (hand: GroundPoint, seconds: number) => void;
  rest: () => void;
  toss: (hand: GroundPoint, strength: number) => Toss;
  replay: (slot: number, ms: number, position: Vector3, quaternion: Quaternion) => void;
}

const SPREAD = 0.9;

const STEP = 1 / 120;
const GRAVITY = 42;
const MAX_THROW = 30;

const HAND_PULL = 30;
const CLOSING_SPEED = 9;
const BALL_BOUNCE = 0.4;
const BALL_FRICTION = 0.25;
const BALL_PASSES = 4;
const DIE_INERTIA = (DIE_SIZE * DIE_SIZE) / 6;
const CORNER = DIE_SIZE / 2 - DIE_RADIUS;
const CORNERS = [-1, 1].flatMap((x) =>
  [-1, 1].flatMap((y) => [-1, 1].map((z) => new Vec3(x * CORNER, y * CORNER, z * CORNER))),
);

const OWN_SHARE = 0.3;
const THROW_SHARE = 0.8;
const LEAST_THROW = 14;
const AIM_SPREAD = 0.6;
const LIFT = { drop: 3, throw: 6 };
const KICK = 7;
const TWIST_STEPS = 0.32 / STEP;

const CALM = 0.12;
const CALM_STEPS = 10;
const FLAT = 0.995;
const GROUNDED = DIE_SIZE * 0.6;
const TIRE_AFTER = 1.6 / STEP;
const NUDGE_EVERY = 1.6 / STEP;
const MAX_STEPS = 6 / STEP;
const FLATTEN_STEPS = 12;

const random = (amount: number) => (Math.random() - 0.5) * 2 * amount;
const toThree = ({ x, y, z, w }: Body['quaternion']) => new Quaternion(x, y, z, w);

const randomSymmetry = () =>
  faceUp(Math.floor(Math.random() * 6), (Math.floor(Math.random() * 4) * Math.PI) / 2);

function createWorld({ x, z, halfWidth, halfDepth }: Pit) {
  const world = new World({ gravity: new Vec3(0, -GRAVITY, 0) });
  const [felt, wall, die] = ['felt', 'wall', 'die'].map((name) => new Material(name));
  const touch = (a: Material, b: Material, friction: number, restitution: number) =>
    world.addContactMaterial(new ContactMaterial(a, b, { friction, restitution }));
  touch(die, felt, 0.1, 0.5);
  touch(die, wall, 0.04, 0.7);
  touch(die, die, 0.08, 0.45);

  const addPlane = (material: Material, position: Vec3, axis: Vec3, angle: number) => {
    const plane = new Body({ type: Body.STATIC, shape: new Plane(), material, position });
    plane.quaternion.setFromAxisAngle(axis, angle);
    world.addBody(plane);
  };
  const [right, up] = [new Vec3(1, 0, 0), new Vec3(0, 1, 0)];
  addPlane(felt, new Vec3(0, 0, 0), right, -Math.PI / 2);
  addPlane(wall, new Vec3(x - halfWidth, 0, 0), up, Math.PI / 2);
  addPlane(wall, new Vec3(x + halfWidth, 0, 0), up, -Math.PI / 2);
  addPlane(wall, new Vec3(0, 0, z - halfDepth), up, 0);
  addPlane(wall, new Vec3(0, 0, z + halfDepth), up, Math.PI);

  const half = DIE_SIZE / 2;
  const dice = [-1, 0, 1].map((side) => {
    const body = new Body({
      mass: 1,
      shape: new Box(new Vec3(half, half, half)),
      material: die,
      position: new Vec3(x + side * SPREAD, HOLD_HEIGHT, z),
      linearDamping: 0.05,
      angularDamping: 0.1,
    });
    world.addBody(body);
    return body;
  });
  return { world, dice };
}

export function createTable(pit: Pit): Table {
  const { world, dice } = createWorld(pit);
  let frames: { position: Vector3; quaternion: Quaternion }[][] = [];

  const clamp = (vector: Vec3, limit: number) => {
    const length = vector.length();
    if (length > limit) vector.scale(limit / length, vector);
  };

  const wrap = (): Ball => {
    const center = new Vec3();
    dice.forEach(({ position }) => center.vadd(position, center));
    center.scale(1 / dice.length, center);
    center.y = HOLD_HEIGHT;
    const reach = dice.map(({ position }) => position.distanceTo(center) + DIE_SIZE);
    return { center, velocity: new Vec3(), radius: Math.max(BALL_RADIUS, ...reach) };
  };

  const carry = ({ center, velocity }: Ball, hand: GroundPoint, dt: number) => {
    const ease = (1 - Math.exp(-HAND_PULL * dt)) / dt;
    velocity.set((hand.x - center.x) * ease, 0, (hand.z - center.z) * ease);
    clamp(velocity, MAX_THROW);
    center.addScaledVector(dt, velocity, center);
  };

  const push = ({ velocity, angularVelocity }: Body, arm: Vec3, direction: Vec3, impulse: number) => {
    velocity.addScaledVector(impulse, direction, velocity);
    angularVelocity.addScaledVector(impulse / DIE_INERTIA, arm.cross(direction), angularVelocity);
  };

  const contain = (die: Body, ball: Ball) => {
    const limit = ball.radius - DIE_RADIUS;
    const deepest = { depth: 0, inward: new Vec3() };
    const touching = CORNERS.map((corner) => {
      const arm = die.quaternion.vmult(corner);
      const inward = ball.center.vsub(die.position).vsub(arm);
      const depth = inward.normalize() - limit;
      if (depth > deepest.depth) Object.assign(deepest, { depth, inward });
      return { arm, inward, depth };
    }).filter(({ depth }) => depth > 0);

    const slip = (arm: Vec3) =>
      die.velocity.vadd(die.angularVelocity.cross(arm)).vsub(ball.velocity);
    const ease = (arm: Vec3, direction: Vec3) => 1 + arm.cross(direction).lengthSquared() / DIE_INERTIA;

    for (let pass = 0; pass < BALL_PASSES; pass++) {
      touching.forEach(({ arm, inward }) => {
        const speed = slip(arm).dot(inward);
        if (speed >= 0) return;
        const bounce = speed < -1 ? BALL_BOUNCE : 0;
        const impulse = (-speed * (1 + bounce)) / ease(arm, inward);
        push(die, arm, inward, impulse);
        const along = slip(arm);
        along.addScaledVector(-along.dot(inward), inward, along);
        const sliding = along.normalize();
        if (sliding < 1e-6) return;
        push(die, arm, along, -Math.min(BALL_FRICTION * impulse, sliding / ease(arm, along)));
      });
    }
    die.position.addScaledVector(deepest.depth * 0.6, deepest.inward, die.position);
  };

  const record = () =>
    frames.push(
      dice.map(({ position: { x, y, z }, quaternion }) => ({
        position: new Vector3(x, y, z),
        quaternion: toThree(quaternion),
      })),
    );

  const table: Table = {
    dice,
    ball: null,
    thrown: false,
    lasts: 0,

    collect() {
      table.thrown = false;
    },

    place(slot, position, quaternion) {
      const body = dice[slot];
      body.position.set(position.x, position.y, position.z);
      body.quaternion.set(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
      body.velocity.setZero();
      body.angularVelocity.setZero();
    },

    shake(hand, seconds) {
      const time = Math.min(seconds, 0.05);
      if (time <= 0) return;
      const ball = (table.ball ??= wrap());
      const count = Math.ceil(time / STEP);
      const dt = time / count;
      for (let i = 0; i < count; i++) {
        carry(ball, hand, dt);
        ball.radius = Math.max(BALL_RADIUS, ball.radius - CLOSING_SPEED * dt);
        dice.forEach((die) => contain(die, ball));
        world.step(dt);
      }
    },

    rest() {
      table.ball = null;
    },

    toss(hand, strength) {
      frames = [];
      table.thrown = true;
      table.ball = null;
      const pace = Math.hypot(hand.x, hand.z);
      const heading = pace > 1 ? Math.atan2(hand.z, hand.x) : random(AIM_SPREAD) - Math.PI / 2;
      const speed = strength * THROW_SHARE * Math.max(pace, LEAST_THROW);
      dice.forEach(({ velocity, angularVelocity }) => {
        velocity.x = velocity.x * strength * OWN_SHARE + speed * Math.cos(heading);
        velocity.z = velocity.z * strength * OWN_SHARE + speed * Math.sin(heading);
        velocity.y = LIFT.drop + (LIFT.throw - LIFT.drop) * strength + random(1);
        clamp(velocity, MAX_THROW);
        angularVelocity.x += velocity.z * 0.4 + random(KICK);
        angularVelocity.y += random(KICK);
        angularVelocity.z += -velocity.x * 0.4 + random(KICK);
      });
      record();

      let calm = 0;
      let nudged = TIRE_AFTER;
      for (let step = 1; step < MAX_STEPS && calm < CALM_STEPS; step++) {
        const tired = step > TIRE_AFTER;
        dice.forEach((die) => {
          die.linearDamping = tired ? 0.6 : 0.05;
          die.angularDamping = tired ? 0.75 : 0.1;
        });
        world.step(STEP);
        record();
        const resting = dice.every(
          (die) => die.velocity.length() < CALM && die.angularVelocity.length() < CALM * 2,
        );
        const leaning = dice.filter(
          (die) =>
            die.position.y > GROUNDED || topSide(toThree(die.quaternion)).upright < FLAT,
        );
        calm = resting && leaning.length === 0 ? calm + 1 : 0;
        if (leaning.length === 0 || !(resting || step - nudged > NUDGE_EVERY)) continue;
        nudged = step;
        leaning.forEach(({ position, velocity, angularVelocity }) => {
          velocity.set((pit.x - position.x) * 1.2 + random(2), 7, (pit.z - position.z) * 1.2 + random(2));
          angularVelocity.set(random(9), random(4), random(9));
        });
      }

      const twists = dice.map(randomSymmetry);
      frames.forEach((frame, step) => {
        const twisted = smooth(Math.min(1, step / TWIST_STEPS));
        frame.forEach(({ position, quaternion }, slot) => {
          quaternion.multiply(new Quaternion().slerp(twists[slot], twisted));
          if (twisted < 1) position.y = Math.max(position.y, restHeight(quaternion));
        });
      });

      const end = frames[frames.length - 1];
      const flat = end.map(({ quaternion }) => flatten(quaternion));
      for (let i = 1; i <= FLATTEN_STEPS; i++) {
        const t = smooth(i / FLATTEN_STEPS);
        frames.push(
          end.map(({ position, quaternion }, slot) => ({
            position: position.clone().setY(position.y + (DIE_SIZE / 2 - position.y) * t),
            quaternion: quaternion.clone().slerp(flat[slot], t),
          })),
        );
      }
      dice.forEach((die) => {
        die.linearDamping = 0.05;
        die.angularDamping = 0.1;
      });
      table.lasts = (frames.length - 1) * STEP * 1000;
      return { faces: end.map(({ quaternion }) => topSide(quaternion).side), ms: table.lasts };
    },

    replay(slot, ms, position, quaternion) {
      if (frames.length === 0) return;
      const at = Math.min(frames.length - 1, Math.max(0, ms / (STEP * 1000)));
      const from = frames[Math.floor(at)][slot];
      const to = frames[Math.ceil(at)][slot];
      position.lerpVectors(from.position, to.position, at % 1);
      quaternion.slerpQuaternions(from.quaternion, to.quaternion, at % 1);
    },
  };
  return table;
}
