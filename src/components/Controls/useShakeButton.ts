import { useCallback, useEffect, useRef } from 'react';
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react';
import { autoShake, sway } from '../../game/autoShake';
import type { Grip } from '../../scene/grip';

const CLICK_SHAKE_MS = 900;

const isPress = (key: string) => key === ' ' || key === 'Enter';

export function useShakeButton(grip: Grip, ready: boolean, onThrow: (seed: number) => void) {
  const stop = useRef<(() => void) | null>(null);

  const drop = useCallback(() => {
    if (!stop.current) return;
    stop.current();
    stop.current = null;
    grip.cancel();
  }, [grip]);

  useEffect(() => (ready ? drop : undefined), [ready, drop]);

  const hold = () => {
    if (ready && !grip.held) stop.current = sway(grip);
  };
  const letGo = (time: number) => {
    if (!stop.current) return;
    stop.current();
    stop.current = null;
    grip.release(time);
    onThrow(grip.seed);
  };
  const shakeAlone = () => {
    if (!ready || grip.held) return;
    stop.current = autoShake(grip, CLICK_SHAKE_MS, (seed) => {
      stop.current = null;
      onThrow(seed);
    });
  };

  return {
    onPointerDown(event: PointerEvent<HTMLButtonElement>) {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      hold();
    },
    onPointerUp: (event: PointerEvent) => letGo(event.timeStamp),
    onPointerCancel: drop,
    onLostPointerCapture: drop,
    onBlur: drop,
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
    onKeyDown(event: KeyboardEvent) {
      if (!isPress(event.key)) return;
      event.preventDefault();
      if (!event.repeat) hold();
    },
    onKeyUp(event: KeyboardEvent) {
      if (!isPress(event.key)) return;
      event.preventDefault();
      letGo(event.timeStamp);
    },
    onClick(event: MouseEvent) {
      if (event.detail === 0) shakeAlone();
    },
  };
}
