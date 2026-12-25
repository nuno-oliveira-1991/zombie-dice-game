const scramble = (value) => {
  let bits = Math.imul(value ^ (value >>> 16), 0x85ebca6b);
  bits = Math.imul(bits ^ (bits >>> 13), 0xc2b2ae35);
  return (bits ^ (bits >>> 16)) >>> 0;
};

export const stir = (seed, ...values) =>
  values.reduce((mixed, value) => scramble((mixed + Math.round(value * 1000)) | 0), seed);

export const mixRandoms = (randoms, seed) =>
  randoms.map((r, i) => (r + stir(seed, i + 1) / 2 ** 32) % 1);
