import { Matrix4, Quaternion, Vector3 } from 'three';

type Triple = [number, number, number];

export const DIE_SIZE = 0.75;
export const DIE_RADIUS = 0.1;

const SIDE_VECTORS: [Triple, Triple][] = [
  [[1, 0, 0], [0, 1, 0]],
  [[-1, 0, 0], [0, 1, 0]],
  [[0, 1, 0], [0, 0, -1]],
  [[0, -1, 0], [0, 0, 1]],
  [[0, 0, 1], [0, 1, 0]],
  [[0, 0, -1], [0, 1, 0]],
];

const SIDES = SIDE_VECTORS.map(([side, up]) => ({
  normal: new Vector3(...side),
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

const normal = new Vector3();

export function topSide(quaternion: Quaternion) {
  const heights = SIDES.map((side) => normal.copy(side.normal).applyQuaternion(quaternion).y);
  const upright = Math.max(...heights);
  return { side: heights.indexOf(upright), upright };
}

export function flatten(quaternion: Quaternion) {
  normal.copy(SIDES[topSide(quaternion).side].normal).applyQuaternion(quaternion);
  return new Quaternion().setFromUnitVectors(normal, Y_AXIS).multiply(quaternion);
}

export function restHeight({ x, y, z, w }: Quaternion) {
  const spread =
    Math.abs(2 * (x * y + w * z)) + Math.abs(1 - 2 * (x * x + z * z)) + Math.abs(2 * (y * z - w * x));
  return (DIE_SIZE / 2 - DIE_RADIUS) * spread + DIE_RADIUS;
}

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const smooth = (t: number) => t * t * (3 - 2 * t);
