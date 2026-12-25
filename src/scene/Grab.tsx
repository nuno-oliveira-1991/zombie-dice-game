import { useEffect, useEffectEvent } from 'react';
import { useThree } from '@react-three/fiber';
import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import type { Grip } from './grip';

const UP = new Vector3(0, 1, 0);

interface GrabProps {
  grip: Grip;
  ready: boolean;
  height: number;
  onThrow: (seed: number) => void;
}

export default function Grab({ grip, ready, height, onThrow }: GrabProps) {
  const canvas = useThree((three) => three.gl.domElement);
  const get = useThree((three) => three.get);
  const throwDice = useEffectEvent(onThrow);

  useEffect(() => {
    if (!ready) return undefined;
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    const plane = new Plane(UP, -height);
    const raycaster = new Raycaster();
    const pointer = new Vector2();
    const hit = new Vector3();
    let active: number | null = null;

    const locate = ({ clientX, clientY }: PointerEvent) => {
      const { left, top, width, height: tall } = canvas.getBoundingClientRect();
      pointer.set(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / tall) * 2);
      raycaster.setFromCamera(pointer, get().camera);
      raycaster.ray.intersectPlane(plane, hit);
      return hit;
    };

    const onDown = (event: PointerEvent) => {
      if (active !== null || event.button !== 0) return;
      event.preventDefault();
      active = event.pointerId;
      canvas.setPointerCapture(active);
      grip.grab(locate(event), event.timeStamp);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerId === active) grip.move(locate(event), event.timeStamp);
    };
    const onUp = (event: PointerEvent) => {
      if (event.pointerId !== active) return;
      active = null;
      if (grip.release(event.timeStamp)) throwDice(grip.seed);
    };
    const onCancel = (event: PointerEvent) => {
      if (event.pointerId !== active) return;
      active = null;
      grip.cancel();
    };

    canvas.addEventListener('pointerdown', onDown, options);
    canvas.addEventListener('pointermove', onMove, options);
    canvas.addEventListener('pointerup', onUp, options);
    canvas.addEventListener('pointercancel', onCancel, options);
    canvas.addEventListener('lostpointercapture', onCancel, options);

    return () => {
      listeners.abort();
      grip.cancel();
    };
  }, [canvas, get, grip, height, ready]);

  return null;
}
