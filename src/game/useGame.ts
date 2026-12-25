import { useCallback, useEffect, useReducer } from 'react';
import { initialState, reducer } from './rules';
import type { Phase } from './rules';
import { mixRandoms } from './shake';

type Move = 'start' | 'reset' | 'draw' | 'roll' | 'endTurn';
export type Act = (type: Move, names?: string[]) => void;

const PHASE_MS: Partial<Record<Phase, number>> = {
  clearing: 550,
  sorting: 550,
  drawing: 750,
  rolling: 1700,
  busted: 1900,
};

const randoms = () => [Math.random(), Math.random(), Math.random()];

export function useGame() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { phase } = state;

  useEffect(() => {
    const delay = PHASE_MS[phase];
    if (delay === undefined) return undefined;
    const timer = setTimeout(
      () => dispatch({ type: 'advance', from: phase, randoms: randoms() }),
      delay,
    );
    return () => clearTimeout(timer);
  }, [phase]);

  const act = useCallback<Act>(
    (type, names) => dispatch({ type, names, randoms: randoms() }),
    [],
  );
  const throwDice = useCallback(
    (seed: number) => dispatch({ type: 'roll', randoms: mixRandoms(randoms(), seed) }),
    [],
  );
  return [state, act, throwDice] as const;
}
