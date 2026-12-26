import { stir } from '../game/shake.ts';

export const SHAKE_TRAVEL = 18;
export const SHAKE_MS = 1400;
const MAX_SPEED = 30;
const FLICK_MS = 90;
const TOSS = { sideways: 0.6, forward: -14 };

export interface GroundPoint {
  x: number;
  z: number;
}

export interface Toss {
  faces: number[];
  ms: number;
}

type Tosser = (hand: GroundPoint, strength: number) => Toss;

interface Sample extends GroundPoint {
  time: number;
}

export interface Grip {
  held: boolean;
  swaying: boolean;
  charge: number;
  point: GroundPoint;
  velocity: GroundPoint | null;
  strength: number;
  seed: number;
  grab: (point: GroundPoint, time: number, reach?: GroundPoint) => void;
  move: (point: GroundPoint, time: number, reach?: GroundPoint) => void;
  release: (time: number) => void;
  cancel: () => void;
  equip: (tosser: Tosser) => () => void;
  toss: () => Toss | null;
  subscribe: (listener: () => void) => () => void;
}

export function createGrip(): Grip {
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  let samples: Sample[] = [];
  let hand: Sample | null = null;
  let tosser: Tosser | null = null;

  const grip: Grip = {
    held: false,
    swaying: false,
    charge: 0,
    point: { x: 0, z: 0 },
    velocity: null,
    strength: 0,
    seed: 0,

    grab(point, time, reach) {
      samples = [];
      hand = null;
      grip.held = true;
      grip.swaying = false;
      grip.charge = 0;
      grip.velocity = null;
      grip.move(point, time, reach);
    },

    move({ x, z }, time, reach = { x, z }) {
      if (hand) {
        const travel = Math.hypot(reach.x - hand.x, reach.z - hand.z) / SHAKE_TRAVEL;
        const elapsed = Math.max(0, time - hand.time) / SHAKE_MS;
        grip.charge = Math.min(1, grip.charge + Math.min(travel, elapsed));
      }
      hand = { ...reach, time };
      grip.point = { x, z };
      grip.seed = stir(grip.seed, x, z, time);
      samples = [...samples.filter((sample) => time - sample.time <= FLICK_MS), { x, z, time }];
      notify();
    },

    release(time) {
      grip.held = false;
      const recent = samples.filter((sample) => time - sample.time <= FLICK_MS);
      const first = recent[0] ?? { ...grip.point, time };
      const seconds = Math.max(time - first.time, 16) / 1000;
      let x = (grip.point.x - first.x) / seconds;
      let z = (grip.point.z - first.z) / seconds;
      if (grip.swaying) {
        x *= TOSS.sideways;
        z = TOSS.forward;
      }
      const limit = Math.min(1, MAX_SPEED / (Math.hypot(x, z) || 1));
      grip.velocity = { x: x * limit, z: z * limit };
      grip.seed = stir(grip.seed, time);
      grip.strength = grip.charge;
      grip.charge = 0;
      notify();
    },

    cancel() {
      grip.held = false;
      grip.velocity = null;
      grip.charge = 0;
      notify();
    },

    equip(next) {
      tosser = next;
      return () => {
        if (tosser === next) tosser = null;
      };
    },

    toss: () => (tosser && grip.velocity ? tosser(grip.velocity, grip.strength) : null),

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return grip;
}

export const swayPoint = (ms: number): GroundPoint => ({
  x: 1.4 * Math.sin(ms * 0.0125),
  z: 0.7 + 0.8 * Math.sin(ms * 0.025 + 0.6),
});
