import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Quaternion, Vector3 } from 'three';
import { pilePosition, slotPosition } from './layout';
import { clamp01, createRoll, faceUp, restHeight, rollPose, smooth } from './motion';

const ASIDE_SCALE = 0.8;
const PILE_SCALE = 0.42;
const HOVER_AXIS = new Vector3(0.45, 1, 0.25).normalize();

const jitter = (amount) => (Math.random() - 0.5) * 2 * amount;

function targetPose(place, slot, faceIndex, layout) {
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

const TIMING = {
  roll: { duration: 1450, stagger: 90 },
  deal: { duration: 580, stagger: 70 },
  move: { duration: 420, stagger: 25 },
  settle: { duration: 300, stagger: 0 },
};

const hoverSpin = new Quaternion();

export default function Die({ die, place, slot, layout, geometry, materials, still }) {
  const mesh = useRef(null);
  const motion = useRef(null);
  const { faceIndex } = die;

  useLayoutEffect(() => {
    const { position, quaternion, scale } = mesh.current;
    const previous = motion.current;
    const to = targetPose(place, slot, faceIndex, layout);
    const from = {
      position: position.clone(),
      quaternion: quaternion.clone(),
      scale: scale.x,
    };
    let kind = 'move';
    if (place === 'hover') kind = 'deal';
    else if (previous?.place === 'hover' && place === 'table') kind = 'roll';
    else if (previous?.place === place) kind = 'settle';
    const { duration, stagger } = TIMING[kind];
    motion.current = {
      place,
      fromPlace: previous?.place,
      kind,
      from,
      to,
      start: performance.now() + stagger * Math.min(slot, 3),
      duration: previous?.shown && !still ? duration : 0,
      roll:
        kind === 'roll' &&
        createRoll(from.position, from.quaternion, to.position, to.quaternion),
    };
  }, [place, slot, faceIndex, layout, still]);

  useFrame(() => {
    const { position, quaternion, scale } = mesh.current;
    const { kind, fromPlace, from, to, start, duration, roll } = motion.current;
    const now = performance.now();
    motion.current.shown = true;
    const t = duration === 0 ? 1 : clamp01((now - start) / duration);
    const eased = smooth(t);

    if (place === 'hover') {
      hoverSpin.setFromAxisAngle(HOVER_AXIS, still ? slot : now * 0.0011 + slot * 2.1);
    }

    if (kind === 'roll') {
      rollPose(t, roll, position, quaternion);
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
