import { FACES, HAND_SIZE, MAX_SHOTS, currentIndex, currentPlayer, isFinalRound, reducer } from './rules.ts';
import type { DieState, Face, GameState } from './rules.ts';

interface Odds {
  bust: number;
  gain: number;
  brains: number;
}

const chance = ({ color }: DieState, face: Face) =>
  FACES[color].filter((side) => side === face).length / FACES[color].length;

const drawsFrom = (box: DieState[], count: number): DieState[][] =>
  count === 0
    ? [[]]
    : box.flatMap((die, i) => drawsFrom(box.slice(i + 1), count - 1).map((rest) => [die, ...rest]));

function addRoll(odds: Odds, dice: DieState[], shotsLeft: number, weight: number, brains = 0) {
  if (shotsLeft <= 0) {
    odds.bust += weight;
    return;
  }
  if (dice.length === 0) {
    if (brains > 0) odds.gain += weight;
    odds.brains += weight * brains;
    return;
  }
  const [die, ...rest] = dice;
  addRoll(odds, rest, shotsLeft, weight * chance(die, 'brain'), brains + 1);
  addRoll(odds, rest, shotsLeft, weight * chance(die, 'escape'), brains);
  addRoll(odds, rest, shotsLeft - 1, weight * chance(die, 'shot'), brains);
}

export function nextRollOdds(state: GameState): Odds {
  const { hand, box, shots } = reducer(state, { type: 'draw' });
  const draws = drawsFrom(box, HAND_SIZE - hand.length);
  const odds = { bust: 0, gain: 0, brains: 0 };
  draws.forEach((drawn) => addRoll(odds, [...hand, ...drawn], MAX_SHOTS - shots, 1 / draws.length));
  return odds;
}

export function chooseMove(state: GameState): 'draw' | 'endTurn' {
  const { bust, gain, brains } = nextRollOdds(state);
  const rivals = state.order.filter((i) => i !== currentIndex(state));
  const best = Math.max(...rivals.map((i) => state.players[i].score));
  const lead = currentPlayer(state).score + state.brains - best;
  const isLast = state.position === state.order.length - 1;

  if (isLast && (isFinalRound(state) || state.tiebreak)) {
    if (lead !== 0) return lead < 0 ? 'draw' : 'endTurn';
    return gain > bust ? 'draw' : 'endTurn';
  }
  return brains > bust * state.brains ? 'draw' : 'endTurn';
}
