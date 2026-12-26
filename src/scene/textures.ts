import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import type { Texture } from 'three';
import type { Color } from '../game/rules';
import type { ZoneLayout } from './layout';

type Pen = CanvasRenderingContext2D;

export const DIE_COLORS: Record<Color, { body: string; symbol: string }> = {
  green: { body: '#07150a', symbol: '#35f04a' },
  yellow: { body: '#191503', symbol: '#ffd51f' },
  red: { body: '#1c0605', symbol: '#ff3a2b' },
};

function createCanvas(width: number, height = width): [HTMLCanvasElement, Pen] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D is not available');
  return [canvas, ctx];
}

function toTexture(canvas: HTMLCanvasElement): Texture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function createFaceTexture(image: HTMLImageElement, color: Color) {
  const [canvas, ctx] = createCanvas(512);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, 512, 512);
  const pixels = ctx.getImageData(0, 0, 512, 512);
  const body = channels(DIE_COLORS[color].body);
  const symbol = channels(DIE_COLORS[color].symbol);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const mask = pixels.data[i + 1] / 255;
    for (let c = 0; c < 3; c++) {
      pixels.data[i + c] = body[c] + (symbol[c] - body[c]) * mask;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return toTexture(canvas);
}

export function createAsphaltTexture(repeat: number) {
  const size = 1024;
  const [canvas, ctx] = createCanvas(size);
  ctx.fillStyle = '#6a6b69';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 26000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 0.8 + Math.random() ** 3 * 4;
    const light = 60 + Math.random() * 95;
    ctx.fillStyle = `rgba(${light}, ${light}, ${light - 4}, 0.55)`;
    for (const dx of x < 6 ? [0, size] : x > size - 6 ? [0, -size] : [0]) {
      for (const dy of y < 6 ? [0, size] : y > size - 6 ? [0, -size] : [0]) {
        ctx.beginPath();
        ctx.ellipse(x + dx, y + dy, r, r * (0.6 + Math.random() * 0.4), Math.random() * 3, 0, 7);
        ctx.fill();
      }
    }
  }
  const texture = toTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  return texture;
}

function wearOff(ctx: Pen, width: number, height: number, amount: number) {
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < width * height * amount; i++) {
    ctx.fillStyle = `rgba(0, 0, 0, ${0.3 + Math.random() * 0.7})`;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 0.5 + Math.random() ** 6 * 4, 0, 7);
    ctx.fill();
  }
}

export function createZoneTexture(
  { label, cols, rows, cell, labelHeight, width, depth }: ZoneLayout,
  color: string,
) {
  const scale = 200;
  const [canvas, ctx] = createCanvas(Math.round(width * scale), Math.round(depth * scale));
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${labelHeight * 0.9}px "Saira Stencil One"`;
  ctx.fillText(label, width / 2, labelHeight / 2 + 0.05, width - 0.1);

  const left = (width - cols * cell) / 2;
  const top = depth - left - rows * cell;
  ctx.lineWidth = 0.045;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      ctx.strokeRect(left + col * cell + 0.04, top + row * cell + 0.04, cell - 0.08, cell - 0.08);
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  wearOff(ctx, canvas.width, canvas.height, 0.014);
  return toTexture(canvas);
}

export function createRoadLineTexture() {
  const [canvas, ctx] = createCanvas(2048, 64);
  ctx.fillStyle = '#d9a520';
  ctx.fillRect(0, 4, 2048, 20);
  ctx.fillRect(0, 40, 2048, 20);
  wearOff(ctx, 2048, 64, 0.03);
  return toTexture(canvas);
}

export function createHazardTexture(length: number) {
  const height = 64;
  const width = Math.round(length * 180);
  const [canvas, ctx] = createCanvas(width, height);
  ctx.fillStyle = '#d9a520';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#1b1c1a';
  for (let x = -height; x < width; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, height);
    ctx.lineTo(x + height, 0);
    ctx.lineTo(x + height + 64, 0);
    ctx.lineTo(x + 64, height);
    ctx.fill();
  }
  wearOff(ctx, width, height, 0.02);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#77756c';
  ctx.fillRect(0, 0, width, height);
  return toTexture(canvas);
}

export function createFeltTexture() {
  const size = 512;
  const [canvas, ctx] = createCanvas(size);
  ctx.fillStyle = '#7d827c';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    const light = 95 + Math.random() * 60;
    ctx.fillStyle = `rgba(${light}, ${light}, ${light}, 0.35)`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 3, 1);
  }
  return toTexture(canvas);
}
