import { stir } from '../game/shake.ts';

const MIN_TRAVEL = 0.8;
const MAX_SPEED = 9;
const FLICK_MS = 90;

export interface GroundPoint {
  x: number;
  z: number;
}

interface Sample extends GroundPoint {
  time: number;
}

export interface Grip {
  held: boolean;
  point: GroundPoint;
  velocity: GroundPoint | null;
  seed: number;
  grab: (point: GroundPoint, time: number) => void;
  move: (point: GroundPoint, time: number) => void;
  release: (time: number) => boolean;
  cancel: () => void;
}

export function createGrip(): Grip {
  let samples: Sample[] = [];
  let travel = 0;

  const grip: Grip = {
    held: false,
    point: { x: 0, z: 0 },
    velocity: null,
    seed: 0,

    grab(point, time) {
      samples = [];
      travel = 0;
      grip.held = true;
      grip.velocity = null;
      grip.seed = 0;
      grip.move(point, time);
    },

    move({ x, z }, time) {
      if (samples.length > 0) travel += Math.hypot(x - grip.point.x, z - grip.point.z);
      grip.point = { x, z };
      grip.seed = stir(grip.seed, x, z, time);
      samples = [...samples.filter((sample) => time - sample.time <= FLICK_MS), { x, z, time }];
    },

    release(time) {
      grip.held = false;
      if (travel < MIN_TRAVEL) return false;
      const recent = samples.filter((sample) => time - sample.time <= FLICK_MS);
      const first = recent[0] ?? { ...grip.point, time };
      const seconds = Math.max(time - first.time, 16) / 1000;
      const x = (grip.point.x - first.x) / seconds;
      const z = (grip.point.z - first.z) / seconds;
      const limit = Math.min(1, MAX_SPEED / (Math.hypot(x, z) || 1));
      grip.velocity = { x: x * limit, z: z * limit };
      grip.seed = stir(grip.seed, time);
      return true;
    },

    cancel() {
      grip.held = false;
      grip.velocity = null;
    },
  };
  return grip;
}
