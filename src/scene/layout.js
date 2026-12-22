const CELL = 1.12;
const LABEL = 0.95;
const PAD = 0.22;

const zone = (label, x, z, cols, rows) => ({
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

const WIDE = {
  elevation: 56,
  cup: { x: 0, z: -4 },
  spacing: 1.8,
  hover: { y: 1.8, z: 2.2 },
  rest: { z: -0.4 },
  brains: zone('BRAINS', -5.2, -0.5, 3, 5),
  shots: zone('SHOTS', 5.2, -0.5, 2, 3),
};

const TALL = {
  elevation: 66,
  cup: { x: 1.9, z: -4.3 },
  spacing: 1.75,
  hover: { y: 1.6, z: 2 },
  rest: { z: -0.4 },
  brains: zone('BRAINS', 0, 4.4, 5, 3),
  shots: zone('SHOTS', -1.2, -4.1, 3, 1),
};

export const chooseLayout = (width, height) => (width / height > 1.05 ? WIDE : TALL);

export function slotPosition({ x, z, cols, rows, cell, width, depth, labelHeight }, slot) {
  const index = slot % (cols * rows);
  return {
    x: x - width / 2 + PAD + cell * ((index % cols) + 0.5),
    z: z - depth / 2 + PAD + labelHeight + cell * (Math.floor(index / cols) + 0.5),
    layer: Math.floor(slot / (cols * rows)),
  };
}

export function pilePosition({ x, z }, slot, size) {
  const layer = Math.floor(slot / 6);
  const around = slot % 6;
  const angle = around * ((2 * Math.PI) / 5) + layer * 0.6;
  const radius = around === 0 ? 0 : 0.52;
  return [x + Math.cos(angle) * radius, 0.06 + size * (layer + 0.6), z + Math.sin(angle) * radius];
}

export const framePoints = ({ brains, shots, cup, hover, spacing }) => [
  ...[brains, shots].flatMap(({ x, z, width, depth }) =>
    [-1, 1].flatMap((sx) => [-1, 1].map((sz) => [x + (sx * width) / 2, 0, z + (sz * depth) / 2])),
  ),
  [cup.x - 1.1, 1.5, cup.z - 1.1],
  [cup.x + 1.1, 1.5, cup.z - 1.1],
  [-spacing - 0.8, 1, hover.z + 0.8],
  [spacing + 0.8, 1, hover.z + 0.8],
];
