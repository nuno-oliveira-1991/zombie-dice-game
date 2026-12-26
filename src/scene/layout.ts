import type { GroundPoint } from './grip.ts';

export interface ZoneLayout extends GroundPoint {
  label: string;
  cols: number;
  rows: number;
  cell: number;
  labelHeight: number;
  width: number;
  depth: number;
}

export interface Pit extends GroundPoint {
  halfWidth: number;
  halfDepth: number;
}

export interface Layout {
  elevation: number;
  cup: GroundPoint;
  spacing: number;
  hover: { y: number; z: number };
  pit: Pit;
  brains: ZoneLayout;
  shots: ZoneLayout;
}

type Point = [number, number, number];

const PAD = 0.14;

export const WALL = { height: 0.65, thickness: 0.36 };
export const BALL_RADIUS = 1.75;
export const HOLD_HEIGHT = BALL_RADIUS + 0.05;

const zone = (
  label: string,
  x: number,
  front: number,
  cols: number,
  rows: number,
  cell: number,
): ZoneLayout => {
  const labelHeight = cell * 0.95;
  const depth = rows * cell + PAD * 2 + labelHeight;
  return { label, x, z: front - depth / 2, cols, rows, cell, labelHeight, width: cols * cell + PAD * 2, depth };
};

const WIDE: Layout = {
  elevation: 56,
  cup: { x: 0, z: -3.7 },
  spacing: 1.8,
  hover: { y: 0.95, z: 1 },
  pit: { x: 0, z: 0.7, halfWidth: 4.6, halfDepth: 2.5 },
  brains: zone('BRAINS', -3.4, -2.7, 5, 2, 0.74),
  shots: zone('SHOTS', 4.14, -2.7, 3, 2, 0.74),
};

const TALL: Layout = {
  elevation: 66,
  cup: { x: 0, z: -3.6 },
  spacing: 1.75,
  hover: { y: 0.95, z: 2 },
  pit: { x: 0, z: 1.6, halfWidth: 3, halfDepth: 3.3 },
  brains: zone('BRAINS', -2.3, -2.55, 3, 4, 0.6),
  shots: zone('SHOTS', 2.3, -2.55, 3, 2, 0.6),
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const HAND_ROOM = 1.5;

export const holdPoint = ({ pit }: Layout, { x, z }: GroundPoint): GroundPoint => ({
  x: clamp(x, pit.x - pit.halfWidth + HAND_ROOM, pit.x + pit.halfWidth - HAND_ROOM),
  z: clamp(z, pit.z - pit.halfDepth + HAND_ROOM, pit.z + pit.halfDepth - HAND_ROOM),
});

export const chooseLayout = (width: number, height: number) => (width / height > 1.05 ? WIDE : TALL);

export function slotPosition(
  { x, z, cols, rows, cell, width, depth, labelHeight }: ZoneLayout,
  slot: number,
) {
  const index = slot % (cols * rows);
  return {
    x: x - width / 2 + PAD + cell * ((index % cols) + 0.5),
    z: z - depth / 2 + PAD + labelHeight + cell * (Math.floor(index / cols) + 0.5),
    layer: Math.floor(slot / (cols * rows)),
  };
}

export function pilePosition({ x, z }: GroundPoint, slot: number, size: number): Point {
  const layer = Math.floor(slot / 6);
  const around = slot % 6;
  const angle = around * ((2 * Math.PI) / 5) + layer * 0.6;
  const radius = around === 0 ? 0 : 0.52;
  return [x + Math.cos(angle) * radius, 0.06 + size * (layer + 0.6), z + Math.sin(angle) * radius];
}

export const framePoints = ({ brains, shots, cup, pit }: Layout): Point[] => [
  ...[brains, shots].flatMap(({ x, z, width, depth }) =>
    [-1, 1].map((side): Point => [x + (side * width) / 2, 0, z - depth / 2]),
  ),
  [cup.x, 1.5, cup.z - 1.1],
  ...[-1, 1].flatMap((sx) =>
    [-1, 1].map((sz): Point => [
      pit.x + sx * (pit.halfWidth + WALL.thickness),
      WALL.height,
      pit.z + sz * (pit.halfDepth + WALL.thickness),
    ]),
  ),
];
