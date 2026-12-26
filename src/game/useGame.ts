import { useCallback, useEffect, useReducer } from 'react';
import { initialState, reducer } from './rules';
import type { Phase } from './rules';
import { mixRandoms } from './shake';

type Move = 'start' | 'reset' | 'draw' | 'endTurn';
export type Act = (type: Move, names?: string[]) => void;

const PHASE_MS: Partial<Record<Phase, number>> = {
  clearing: 550,
  sorting: 550,
  drawing: 750,
  busted: 1900,
};

export const FLAT_ROLL_MS = 1700;

const randoms = () => [Math.random(), Math.random(), Math.random()];

export const randomFaces = (seed: number) =>
  mixRandoms(randoms(), seed).map((r) => Math.floor(r * 6));

export function useGame() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { phase, rollMs } = state;

  useEffect(() => {
    const delay = phase === 'rolling' ? rollMs : PHASE_MS[phase];
    if (delay === undefined) return undefined;
    const timer = setTimeout(
      () => dispatch({ type: 'advance', from: phase, randoms: randoms() }),
      delay,
    );
    return () => clearTimeout(timer);
  }, [phase, rollMs]);

  const act = useCallback<Act>((type, names) => dispatch({ type, names }), []);
  const roll = useCallback((faces: number[], ms: number) => dispatch({ type: 'roll', faces, ms }), []);
  return [state, act, roll] as const;
}
