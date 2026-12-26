import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseMove, nextRollOdds } from './computer.ts';
import { ALL_DICE, initialState, isComputerTurn, reducer } from './rules.ts';
import type { Color, GameState } from './rules.ts';

const pick = (color: Color, count: number, faceIndex = 0) =>
  ALL_DICE.filter((die) => die.color === color)
    .slice(0, count)
    .map((die) => ({ ...die, faceIndex }));

const FOOTPRINTS: Record<Color, number> = { green: 3, yellow: 2, red: 1 };

const rolled = (changes: Partial<GameState>, scores = [0, 0]): GameState => ({
  ...initialState,
  phase: 'rolled',
  players: scores.map((score, i) => ({ name: `Player ${i + 1}`, score, computer: i === 1 })),
  order: [0, 1],
  position: 1,
  round: 3,
  box: ALL_DICE.slice(3),
  hand: pick('green', 3, FOOTPRINTS.green),
  ...changes,
});

const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9);

test('the odds of the next roll are exact', () => {
  const twoShots = nextRollOdds(rolled({ shots: 2 }));
  near(twoShots.bust, 1 - (5 / 6) ** 3);
  const fresh = nextRollOdds(rolled({ hand: pick('red', 3, FOOTPRINTS.red) }));
  near(fresh.bust, 1 / 8);
  near(fresh.gain, 1 - (5 / 6) ** 3);
});

test('the computer goes on while there is nothing to lose', () => {
  assert.equal(chooseMove(rolled({ shots: 2, brains: 0, hand: pick('red', 3, 1) })), 'draw');
});

test('the computer banks its brains when the next roll is too dangerous', () => {
  assert.equal(chooseMove(rolled({ shots: 2, brains: 5, hand: pick('red', 3, 1) })), 'endTurn');
  assert.equal(chooseMove(rolled({ shots: 0, brains: 2 })), 'draw');
});

test('the computer never gives up the final round while behind, and stops once ahead', () => {
  const danger = { shots: 2, brains: 5, hand: pick('red', 3, 1) };
  assert.equal(chooseMove(rolled(danger, [14, 8])), 'draw');
  assert.equal(chooseMove(rolled(danger, [13, 8])), 'endTurn');
  assert.equal(chooseMove(rolled({ shots: 0, brains: 1 }, [13, 13])), 'endTurn');
  assert.equal(chooseMove(rolled({ shots: 0, brains: 1 }, [14, 13])), 'draw');
});

test('games between a cautious player and the computer always finish', () => {
  const randoms = () => [Math.random(), Math.random(), Math.random()];
  for (let game = 0; game < 40; game++) {
    let state = reducer(initialState, { type: 'start', names: ['Ana'] });
    let steps = 0;
    while (state.phase !== 'won') {
      assert.ok(steps++ < 5000);
      if (state.phase === 'drawn') state = reducer(state, { type: 'roll', faces: randoms().map((r) => Math.floor(r * 6)), ms: 0 });
      else if (state.phase === 'rolled') {
        const move = isComputerTurn(state) ? chooseMove(state) : 'endTurn';
        state = reducer(state, { type: move });
      } else state = reducer(state, { type: 'advance', from: state.phase, randoms: randoms() });
    }
  }
});
