import { useCallback, useEffect, useReducer } from 'react';
import { initialState, reducer } from './rules';
import { mixRandoms } from './shake';

export const PHASE_MS = {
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
    if (!(phase in PHASE_MS)) return undefined;
    const timer = setTimeout(
      () => dispatch({ type: 'advance', from: phase, randoms: randoms() }),
      PHASE_MS[phase],
    );
    return () => clearTimeout(timer);
  }, [phase]);

  const act = useCallback((type, payload) => dispatch({ ...payload, type, randoms: randoms() }), []);
  const throwDice = useCallback(
    (seed) => dispatch({ type: 'roll', randoms: mixRandoms(randoms(), seed) }),
    [],
  );
  return [state, act, throwDice];
}
