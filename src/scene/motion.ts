import { Matrix4, Quaternion, Vector3 } from 'three';
import type { GroundPoint } from './grip.ts';

export interface Roll {
  from: Vector3;
  fromQuaternion: Quaternion;
  to: Vector3;
  toQuaternion: Quaternion;
  push: Vector3;
  thrown: boolean;
  axis: Vector3;
  angle: number;
  drop: number;
}

type Triple = [number, number, number];

export const DIE_SIZE = 1;
export const DIE_RADIUS = 0.13;

const SIDE_VECTORS: [Triple, Triple][] = [
  [[1, 0, 0], [0, 1, 0]],
  [[-1, 0, 0], [0, 1, 0]],
  [[0, 1, 0], [0, 0, -1]],
  [[0, -1, 0], [0, 0, 1]],
  [[0, 0, 1], [0, 1, 0]],
  [[0, 0, -1], [0, 1, 0]],
];

const SIDES = SIDE_VECTORS.map(([normal, up]) => ({
  normal: new Vector3(...normal),
  up: new Vector3(...up),
}));

const Y_AXIS = new Vector3(0, 1, 0);

const basis = (normal: Vector3, up: Vector3) =>
  new Matrix4().makeBasis(new Vector3().crossVectors(up, normal), up, normal);

const FACE_UP = SIDES.map(({ normal, up }) =>
  new Quaternion().setFromRotationMatrix(
    basis(Y_AXIS, new Vector3(0, 0, -1)).multiply(basis(normal, up).transpose()),
  ),
);

export const faceUp = (faceIndex: number, yaw = 0) =>
  new Quaternion().setFromAxisAngle(Y_AXIS, yaw).multiply(FACE_UP[faceIndex]);

export function restHeight({ x, y, z, w }: Quaternion) {
  const spread =
    Math.abs(2 * (x * y + w * z)) + Math.abs(1 - 2 * (x * x + z * z)) + Math.abs(2 * (y * z - w * x));
  return (DIE_SIZE / 2 - DIE_RADIUS) * spread + DIE_RADIUS;
}

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const smooth = (t: number) => t * t * (3 - 2 * t);

const BOUNCES = [
  { from: 0.27, to: 0.54, height: 0.85 },
  { from: 0.54, to: 0.72, height: 0.25 },
];

function bounceHeight(t: number, drop: number) {
  const first = BOUNCES[0].from;
  if (t < first) {
    const s = t / first;
    return drop * (1 - s * s) + 1.4 * s * (1 - s);
  }
  const hop = BOUNCES.find(({ to }) => t < to);
  if (!hop) return 0;
  const s = (t - hop.from) / (hop.to - hop.from);
  return hop.height * 4 * s * (1 - s);
}

const LAUNCH = 1.7;

export function createRoll(
  from: Vector3,
  fromQuaternion: Quaternion,
  to: Vector3,
  toQuaternion: Quaternion,
  thrown: GroundPoint | null = null,
): Roll {
  const path = new Vector3(to.x - from.x, 0, to.z - from.z);
  const push = new Vector3();
  const travel = path.clone();
  if (thrown) {
    push.set(thrown.x, 0, thrown.z).addScaledVector(path, -LAUNCH);
    travel.x += thrown.x * 0.25;
    travel.z += thrown.z * 0.25;
  }
  if (travel.lengthSq() < 1e-6) travel.set(0, 0, -1);
  travel.normalize();
  return {
    from,
    fromQuaternion,
    to,
    toQuaternion,
    push,
    thrown: Boolean(thrown),
    axis: new Vector3().crossVectors(Y_AXIS, travel),
    angle: 11 + Math.random() * 3 + push.length() * 0.2,
    drop: from.y - restHeight(fromQuaternion),
  };
}

const spin = new Quaternion();

export function rollPose(t: number, roll: Roll, position: Vector3, quaternion: Quaternion) {
  const left = 1 - t;
  const remaining = 0.3 * left + 0.7 * left * left;
  spin.setFromAxisAngle(roll.axis, -remaining * roll.angle);
  quaternion.copy(spin).multiply(roll.toQuaternion);
  if (t < 0.22) {
    spin.copy(roll.fromQuaternion).slerp(quaternion, smooth(t / 0.22));
    quaternion.copy(spin);
  }
  position.lerpVectors(roll.to, roll.from, remaining).addScaledVector(roll.push, t * left * left);
  position.y = restHeight(quaternion) + bounceHeight(t, roll.drop);
}
