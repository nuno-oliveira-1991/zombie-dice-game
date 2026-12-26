import { swayPoint } from '../scene/grip';
import type { Grip } from '../scene/grip';

export function sway(grip: Grip, onFrame?: (elapsed: number) => void) {
  const start = performance.now();
  grip.grab(swayPoint(0), start);
  grip.swaying = true;
  let frame = requestAnimationFrame(function next(now) {
    frame = requestAnimationFrame(next);
    const elapsed = Math.max(0, now - start);
    grip.move(swayPoint(elapsed), start + elapsed);
    onFrame?.(elapsed);
  });
  return () => cancelAnimationFrame(frame);
}

export function autoShake(grip: Grip, duration: number, onThrow: (seed: number) => void) {
  let done = false;
  const stop = sway(grip, (elapsed) => {
    if (elapsed < duration) return;
    done = true;
    stop();
    grip.release(performance.now());
    onThrow(grip.seed);
  });
  return () => {
    if (done) return;
    stop();
    grip.cancel();
  };
}
