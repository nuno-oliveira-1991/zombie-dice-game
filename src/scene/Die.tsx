import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Material, Mesh } from 'three';
import type { DieState } from '../game/rules';
import type { Grip, GroundPoint } from './grip';
import type { Layout } from './layout';
import { HOLD_HEIGHT, holdPoint, landingShift, pilePosition, rebound, slotPosition } from './layout';
import { clamp01, createRoll, faceUp, restHeight, rollPose, smooth } from './motion';
import type { Roll } from './motion';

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
  roll: Roll | null;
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
}

const ASIDE_SCALE = 0.8;
const PILE_SCALE = 0.42;
const HOVER_AXIS = new Vector3(0.45, 1, 0.25).normalize();

const jitter = (amount: number) => (Math.random() - 0.5) * 2 * amount;

function targetPose(place: Place, slot: number, faceIndex: number, layout: Layout): Pose {
  const { cup, hover, rest, spacing } = layout;
  const x = (slot - 1) * spacing;
  switch (place) {
    case 'cup':
      return {
        position: new Vector3(...pilePosition(cup, slot, PILE_SCALE)),
        quaternion: faceUp(Math.floor(Math.random() * 6), jitter(3)),
        scale: PILE_SCALE,
      };
    case 'hover':
      return { position: new Vector3(x, hover.y, hover.z), quaternion: new Quaternion(), scale: 1 };
    case 'table':
      return {
        position: new Vector3(x + jitter(0.12), 0.5, rest.z + jitter(0.4)),
        quaternion: faceUp(faceIndex, jitter(0.35)),
        scale: 1,
      };
    default: {
      const spot = slotPosition(layout[place], slot);
      return {
        position: new Vector3(spot.x, ASIDE_SCALE * (0.5 + spot.layer), spot.z),
        quaternion: faceUp(faceIndex, jitter(0.08)),
        scale: ASIDE_SCALE,
      };
    }
  }
}

const TIMING: Record<Kind, { duration: number; stagger: number }> = {
  roll: { duration: 1450, stagger: 90 },
  deal: { duration: 580, stagger: 70 },
  move: { duration: 420, stagger: 25 },
  settle: { duration: 300, stagger: 0 },
};

const THROW_MS = 1370;
const RETURN_MS = 300;

const HOLD = [
  { x: -0.75, y: 0, z: 0.25, grip: 15 },
  { x: 0, y: 0.35, z: -0.75, grip: 12 },
  { x: 0.75, y: 0, z: 0.25, grip: 19 },
];

const hoverSpin = new Quaternion();
const tumble = new Quaternion();
const tumbleAxis = new Vector3();
const before = new Vector3();
const goal = new Vector3();

function carry(
  { position, quaternion, scale }: Mesh,
  slot: number,
  point: GroundPoint,
  delta: number,
  still: boolean,
) {
  const spot = HOLD[slot];
  before.copy(position);
  goal.set(point.x + spot.x, HOLD_HEIGHT + spot.y, point.z + spot.z);
  position.lerp(goal, 1 - Math.exp(-spot.grip * delta));
  scale.setScalar(1);
  if (still) return;
  before.subVectors(position, before);
  tumbleAxis.set(before.z, before.length() * (slot - 1) * 0.6, -before.x);
  const angle = tumbleAxis.length() * 1.8;
  if (angle < 1e-5) return;
  quaternion.premultiply(tumble.setFromAxisAngle(tumbleAxis.normalize(), angle));
}

export default function Die({ die, place, slot, layout, geometry, materials, still, grip }: DieProps) {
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
    let kind: Kind = 'move';
    if (place === 'hover') kind = 'deal';
    else if (previous?.place === 'hover' && place === 'table') kind = 'roll';
    else if (previous?.place === place) kind = 'settle';
    const thrown = kind === 'roll' && !still ? grip.velocity : null;
    if (thrown) {
      const shift = landingShift(thrown);
      to.position.x += shift.x;
      to.position.z += shift.z;
    }
    const { duration, stagger } = thrown
      ? { duration: THROW_MS + slot * 70, stagger: 0 }
      : TIMING[kind];
    const launch = thrown && {
      x: (thrown.x * duration) / 1000,
      z: (thrown.z * duration) / 1000,
    };
    motion.current = {
      place,
      fromPlace: previous?.place,
      kind,
      from,
      to,
      start: performance.now() + stagger * Math.min(slot, 3),
      duration: previous?.shown && !still ? duration : 0,
      roll:
        kind === 'roll'
          ? createRoll(from.position, from.quaternion, to.position, to.quaternion, launch)
          : null,
      shown: previous?.shown ?? false,
      held: false,
    };
  }, [place, slot, faceIndex, layout, still, grip]);

  useFrame((_, delta) => {
    if (!mesh.current || !motion.current) return;
    const { position, quaternion, scale } = mesh.current;
    if (place === 'hover' && grip.held) {
      carry(mesh.current, slot, holdPoint(layout, grip.point), delta, still);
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
    const { kind, fromPlace, from, to, start, duration, roll } = motion.current;
    const now = performance.now();
    motion.current.shown = true;
    const t = duration === 0 ? 1 : clamp01((now - start) / duration);
    const eased = smooth(t);

    if (place === 'hover') {
      hoverSpin.setFromAxisAngle(HOVER_AXIS, still ? slot : now * 0.0011 + slot * 2.1);
    }

    if (roll) {
      rollPose(t, roll, position, quaternion);
      if (roll.thrown) rebound(position, layout);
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
  });

  return <mesh ref={mesh} geometry={geometry} material={materials} castShadow receiveShadow />;
}
