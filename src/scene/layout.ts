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

export interface Layout {
  elevation: number;
  cup: GroundPoint;
  spacing: number;
  hover: { y: number; z: number };
  rest: { z: number };
  brains: ZoneLayout;
  shots: ZoneLayout;
}

type Point = [number, number, number];

const CELL = 1.12;
const LABEL = 0.95;
const PAD = 0.22;

const zone = (label: string, x: number, z: number, cols: number, rows: number): ZoneLayout => ({
  label,
  x,
  z,
  cols,
  rows,
  cell: CELL,
  labelHeight: LABEL,
  width: cols * CELL + PAD * 2,
  depth: rows * CELL + PAD * 2 + LABEL,
});

const WIDE: Layout = {
  elevation: 56,
  cup: { x: 0, z: -4 },
  spacing: 1.8,
  hover: { y: 1.8, z: 2.2 },
  rest: { z: -0.4 },
  brains: zone('BRAINS', -5.2, -0.5, 3, 5),
  shots: zone('SHOTS', 5.2, -0.5, 2, 3),
};

const TALL: Layout = {
  elevation: 66,
  cup: { x: 1.9, z: -4.3 },
  spacing: 1.75,
  hover: { y: 1.6, z: 2 },
  rest: { z: -0.4 },
  brains: zone('BRAINS', 0, 4.4, 5, 3),
  shots: zone('SHOTS', -1.2, -4.1, 3, 1),
};

export const HOLD_HEIGHT = 2.2;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const holdPoint = ({ hover }: Layout, { x, z }: GroundPoint): GroundPoint => ({
  x: clamp(x, -1.8, 1.8),
  z: clamp(z, -1.4, hover.z + 0.2),
});

export const landingShift = ({ x, z }: GroundPoint): GroundPoint => ({
  x: clamp(x * 0.06, -0.5, 0.5),
  z: clamp(z * 0.1, -0.9, 0.9),
});

const REBOUND = 0.5;

const fold = (value: number, min: number, max: number) => {
  if (value < min) return min + (min - value) * REBOUND;
  return value > max ? max - (value - max) * REBOUND : value;
};

export function rebound(position: GroundPoint, { cup }: Layout) {
  position.x = fold(position.x, -2.7, 2.7);
  position.z = fold(position.z, cup.z + 1.7, 2.7);
}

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

export const framePoints = ({ brains, shots, cup, hover, spacing }: Layout): Point[] => [
  ...[brains, shots].flatMap(({ x, z, width, depth }) =>
    [-1, 1].flatMap((sx) => [-1, 1].map((sz): Point => [x + (sx * width) / 2, 0, z + (sz * depth) / 2])),
  ),
  [cup.x - 1.1, 1.5, cup.z - 1.1],
  [cup.x + 1.1, 1.5, cup.z - 1.1],
  [-spacing - 0.8, 1, hover.z + 0.8],
  [spacing + 0.8, 1, hover.z + 0.8],
];
