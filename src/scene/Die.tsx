import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Material, Mesh } from 'three';
import type { DieState } from '../game/rules';
import type { Grip, GroundPoint } from './grip';
import type { Layout } from './layout';
import { holdPoint, pilePosition, slotPosition } from './layout';
import { DIE_SIZE, clamp01, faceUp, restHeight, smooth } from './motion';
import type { Table } from './table';

export type Place = 'cup' | 'hover' | 'table' | 'brains' | 'shots';
type Kind = 'roll' | 'deal' | 'move' | 'settle';

interface Pose {
  position: Vector3;
  quaternion: Quaternion;
  scale: number;
}

interface Motion {
  place: Place;
  fromPlace?: Place;
  kind: Kind;
  from: Pose;
  to: Pose;
  start: number;
  duration: number;
  layout: Layout;
  faceIndex: number;
  shown: boolean;
  held: boolean;
}

interface DieProps {
  die: DieState;
  place: Place;
  slot: number;
  layout: Layout;
  geometry: BufferGeometry;
  materials: Material[];
  still: boolean;
  grip: Grip;
  table: Table;
}

const ASIDE_SCALE = 0.76;
const PILE_SIZE = 0.42;
const HOVER_AXIS = new Vector3(0.45, 1, 0.25).normalize();

const jitter = (amount: number) => (Math.random() - 0.5) * 2 * amount;

function targetPose(place: Place, slot: number, faceIndex: number, layout: Layout): Pose {
  const { cup, hover, pit, spacing } = layout;
  const x = (slot - 1) * spacing;
  switch (place) {
    case 'cup':
      return {
        position: new Vector3(...pilePosition(cup, slot, PILE_SIZE)),
        quaternion: faceUp(Math.floor(Math.random() * 6), jitter(3)),
        scale: PILE_SIZE / DIE_SIZE,
      };
    case 'hover':
      return { position: new Vector3(x, hover.y, hover.z), quaternion: new Quaternion().random(), scale: 1 };
    case 'table':
      return {
        position: new Vector3(x + jitter(0.12), DIE_SIZE / 2, pit.z + jitter(0.4)),
        quaternion: faceUp(faceIndex, jitter(0.35)),
        scale: 1,
      };
    default: {
      const spot = slotPosition(layout[place], slot);
      const size = layout[place].cell * ASIDE_SCALE;
      return {
        position: new Vector3(spot.x, size * (0.5 + spot.layer), spot.z),
        quaternion: faceUp(faceIndex, jitter(0.08)),
        scale: size / DIE_SIZE,
      };
    }
  }
}

const TIMING: Record<Exclude<Kind, 'roll'>, { duration: number; stagger: number }> = {
  deal: { duration: 580, stagger: 70 },
  move: { duration: 420, stagger: 25 },
  settle: { duration: 300, stagger: 0 },
};

const RETURN_MS = 300;

const hoverSpin = new Quaternion();
const goal = new Vector3();

function follow(
  { position, scale }: Mesh,
  slot: number,
  point: GroundPoint,
  height: number,
  delta: number,
) {
  goal.set(point.x + (slot - 1) * 0.95, height, point.z);
  position.lerp(goal, 1 - Math.exp(-15 * delta));
  scale.setScalar(1);
}

export default function Die({
  die,
  place,
  slot,
  layout,
  geometry,
  materials,
  still,
  grip,
  table,
}: DieProps) {
  const mesh = useRef<Mesh>(null);
  const motion = useRef<Motion>(null);
  const { faceIndex } = die;

  useLayoutEffect(() => {
    if (!mesh.current) return;
    const { position, quaternion, scale } = mesh.current;
    const previous = motion.current;
    const to = targetPose(place, slot, faceIndex, layout);
    const from = {
      position: position.clone(),
      quaternion: quaternion.clone(),
      scale: scale.x,
    };
    const landed = previous?.place === 'table' && place === 'table';
    if (landed && previous.layout === layout && previous.faceIndex === faceIndex) return;
    const base = { place, fromPlace: previous?.place, layout, faceIndex, from, to, held: false };
    const shown = previous?.shown ?? false;

    if (previous?.place === 'hover' && place === 'table' && table.thrown) {
      table.replay(slot, Infinity, to.position, to.quaternion);
      const start = performance.now();
      motion.current = { ...base, kind: 'roll', start, duration: still ? 0 : table.lasts, shown };
      return;
    }
    if (place === 'hover') table.collect();
    let kind: Exclude<Kind, 'roll'> = 'move';
    if (place === 'hover') kind = 'deal';
    else if (previous?.place === place) kind = 'settle';
    const { duration, stagger } = TIMING[kind];
    motion.current = {
      ...base,
      kind,
      start: performance.now() + stagger * Math.min(slot, 3),
      duration: shown && !still ? duration : 0,
      shown,
    };
  }, [place, slot, faceIndex, layout, still, table]);

  useFrame((_, delta) => {
    if (!mesh.current || !motion.current) return;
    const { position, quaternion, scale } = mesh.current;
    if (place === 'hover' && table.thrown) return;
    if (place === 'hover' && grip.held && !(still && grip.swaying)) {
      if (still) {
        follow(mesh.current, slot, holdPoint(layout, grip.point), layout.hover.y, delta);
        table.place(slot, position, quaternion);
      } else {
        const { position: at, quaternion: turn } = table.dice[slot];
        position.set(at.x, at.y, at.z);
        quaternion.set(turn.x, turn.y, turn.z, turn.w);
        scale.setScalar(1);
      }
      motion.current.held = true;
      return;
    }
    if (motion.current.held) {
      Object.assign(motion.current, {
        held: false,
        kind: 'settle',
        from: { position: position.clone(), quaternion: quaternion.clone(), scale: scale.x },
        start: performance.now(),
        duration: still ? 0 : RETURN_MS,
      });
    }
    const { kind, fromPlace, from, to, start, duration } = motion.current;
    const now = performance.now();
    motion.current.shown = true;
    const t = duration === 0 ? 1 : clamp01((now - start) / duration);
    const eased = smooth(t);

    if (place === 'hover') {
      hoverSpin.setFromAxisAngle(HOVER_AXIS, still ? 0 : now * 0.0011).multiply(to.quaternion);
    }

    if (kind === 'roll' && t < 1) {
      table.replay(slot, now - start, position, quaternion);
      scale.setScalar(1);
      return;
    }
    if (kind === 'roll') {
      position.copy(to.position);
      quaternion.copy(to.quaternion);
    } else {
      const arc = 4 * eased * (1 - eased);
      position.lerpVectors(from.position, to.position, eased);
      const crossesRim = fromPlace === 'cup' || place === 'cup';
      if (kind !== 'settle') position.y += arc * (crossesRim ? 1.9 : 0.5);
      quaternion.slerpQuaternions(from.quaternion, place === 'hover' ? hoverSpin : to.quaternion, eased);
      if (place === 'hover' && !still) position.y += Math.sin(now * 0.002 + slot) * 0.06 * eased;
    }

    const size = from.scale + (to.scale - from.scale) * eased;
    scale.setScalar(size);
    if (kind !== 'roll' && place !== 'cup' && place !== 'hover') {
      position.y = Math.max(position.y, restHeight(quaternion) * size);
    }
    if (place === 'hover') table.place(slot, position, quaternion);
  });

  return <mesh ref={mesh} geometry={geometry} material={materials} castShadow receiveShadow />;
}
