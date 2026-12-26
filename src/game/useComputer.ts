import { useEffect } from 'react';
import type { Grip } from '../scene/grip';
import { autoShake } from './autoShake';
import { chooseMove } from './computer';
import { isComputerTurn } from './rules';
import type { GameState } from './rules';
import type { Act } from './useGame';

const THINK_MS = 1300;
const SHAKE_MS = { least: 600, extra: 1000 };

export function useComputer(
  state: GameState,
  act: Act,
  throwDice: (seed: number) => void,
  grip: Grip,
) {
  useEffect(() => {
    if (!isComputerTurn(state)) return undefined;
    if (state.phase === 'drawn') {
      return autoShake(grip, SHAKE_MS.least + Math.random() * SHAKE_MS.extra, throwDice);
    }
    if (state.phase !== 'rolled') return undefined;
    const timer = setTimeout(() => act(chooseMove(state)), THINK_MS);
    return () => clearTimeout(timer);
  }, [state, act, throwDice, grip]);
}
