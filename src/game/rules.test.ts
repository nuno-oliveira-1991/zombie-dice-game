import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_DICE,
  FACES,
  MAX_PLAYERS,
  cleanNames,
  currentPlayer,
  faceOf,
  initialState,
  isComputerTurn,
  isFinalRound,
  reducer,
} from './rules.ts';
import type { Action, Color, GameState } from './rules.ts';

const toFaces = (randoms: number[]) => randoms.map((r) => Math.floor(r * 6));
const BRAINS = [0, 0, 0];
const SHOTS = [0.99, 0.99, 0.99];
const ESCAPES = [0.6, 0.6, 0.6];

const advance = (state: GameState, randoms = BRAINS) =>
  reducer(state, { type: 'advance', from: state.phase, randoms });
const toHand = (state: GameState) => advance(advance(state));
const start = (...names: string[]) => toHand(reducer(initialState, { type: 'start', names }));
const roll = (state: GameState, randoms: number[]) => 
  advance(reducer(state, { type: 'roll', faces: toFaces(randoms), ms: 0 }));
const draw = (state: GameState) => reducer(state, { type: 'draw' });
const drawAgain = (state: GameState) => toHand(draw(state));
const endTurn = (state: GameState) => reducer(state, { type: 'endTurn' });
const scores = (state: GameState) => state.players.map(({ score }) => score);

const withScores = (state: GameState, values: number[]) => ({
  ...state,
  players: state.players.map((player, i) => ({ ...player, score: values[i] })),
});

const takeTurn = (state: GameState, randoms: number[]) => {
  const next = endTurn(roll(state, randoms));
  return next.phase === 'clearing' ? toHand(next) : next;
};

const assertAllDicePresent = (state: GameState) =>
  assert.deepEqual(
    [...state.box, ...state.hand, ...state.brainDice, ...state.shotDice].map((d) => d.id).sort(),
    ALL_DICE.map((d) => d.id).sort(),
  );

test('the box holds 6 green, 4 yellow and 3 red dice with six faces each', () => {
  const count = (color: Color) => ALL_DICE.filter((d) => d.color === color).length;
  assert.deepEqual([count('green'), count('yellow'), count('red')], [6, 4, 3]);
  Object.values(FACES).forEach((faces) => assert.equal(faces.length, 6));
});

test('names are trimmed, shortened, given a default and limited to the player maximum', () => {
  assert.deepEqual(cleanNames(['  Ana ', '', 'A very long zombie name']), [
    'Ana',
    'Player 2',
    'A very long',
  ]);
  assert.equal(cleanNames(Array<string>(9).fill('')).length, MAX_PLAYERS);
});

test('a game needs at least one player', () => {
  assert.equal(reducer(initialState, { type: 'start', names: [] }), initialState);
  assert.equal(reducer(initialState, { type: 'start' }), initialState);
});

test('starting a game deals three dice to the first player', () => {
  const state = start('Ana', 'Rui');
  assert.equal(state.phase, 'drawn');
  assert.equal(state.round, 1);
  assert.equal(currentPlayer(state).name, 'Ana');
  assert.equal(state.hand.length, 3);
  assert.equal(state.box.length, 10);
});

test('ending a turn banks the brains and passes the dice to the next player', () => {
  const rolled = roll(start('Ana', 'Rui'), BRAINS);
  assert.equal(rolled.brains, 3);
  assert.deepEqual(scores(rolled), [0, 0]);
  const next = endTurn(rolled);
  assert.deepEqual(scores(next), [3, 0]);
  assert.equal(next.brains, 0);
  assert.equal(next.round, 1);
  assert.equal(currentPlayer(next).name, 'Rui');
  const later = takeTurn(toHand(next), ESCAPES);
  assert.equal(later.round, 2);
  assert.equal(currentPlayer(later).name, 'Ana');
});

test('three shots end the turn without scoring', () => {
  const state = roll(drawAgain(roll(start('Ana', 'Rui'), BRAINS)), SHOTS);
  assert.equal(state.phase, 'busted');
  assert.equal(endTurn(state), state);
  const next = advance(state);
  assert.deepEqual(scores(next), [0, 0]);
  assert.equal(currentPlayer(next).name, 'Rui');
});

test('footprints stay in the hand and are rolled again', () => {
  const rolled = roll(start('Ana'), [0, 0.6, 0.99]);
  const runner = rolled.hand[1];
  const sorted = draw(rolled);
  assert.deepEqual(sorted.hand, [runner]);
  assert.equal(sorted.box.length, 10);
  assert.equal(faceOf(sorted.brainDice[0]), 'brain');
  assert.equal(faceOf(sorted.shotDice[0]), 'shot');
  const next = toHand(sorted);
  assert.equal(next.hand.length, 3);
  assert.equal(next.hand[0].id, runner.id);
  assert.equal(next.box.length, 8);
});

test('three footprints are rolled again without drawing new dice', () => {
  const rolled = roll(start('Ana'), ESCAPES);
  const next = drawAgain(rolled);
  assert.deepEqual(next.hand, rolled.hand);
  assert.equal(next.box.length, 10);
});

test('an almost empty box is refilled with the brain dice', () => {
  let state = start('Ana');
  for (let i = 0; i < 3; i++) state = drawAgain(roll(state, BRAINS));
  assert.equal(state.box.length, 1);
  const rolled = roll(state, BRAINS);
  const refilled = drawAgain(rolled);
  assert.equal(refilled.hand.length, 3);
  assert.equal(refilled.brains, rolled.brains);
  assertAllDicePresent(refilled);
});

test('the round is finished after a player reaches 13, and the most brains win', () => {
  let state = withScores(start('Ana', 'Rui', 'Eva'), [5, 12, 11]);
  state = takeTurn(state, ESCAPES);
  assert.equal(isFinalRound(state), false);
  state = takeTurn(state, [0, 0.6, 0.6]);
  assert.equal(isFinalRound(state), true);
  assert.equal(currentPlayer(state).name, 'Eva');
  state = takeTurn(state, BRAINS);
  assert.equal(state.phase, 'won');
  assert.equal(state.winner, 2);
  assert.deepEqual(scores(state), [5, 13, 14]);
});

test('only the tied leaders play tiebreaker rounds, until one is ahead', () => {
  let state = withScores(start('Ana', 'Rui', 'Eva'), [10, 4, 10]);
  state = takeTurn(state, BRAINS);
  state = takeTurn(state, BRAINS);
  state = takeTurn(state, BRAINS);
  assert.equal(state.tiebreak, true);
  assert.deepEqual(state.order, [0, 2]);
  state = takeTurn(state, BRAINS);
  assert.equal(currentPlayer(state).name, 'Eva');
  state = takeTurn(state, BRAINS);
  assert.equal(state.tiebreak, true);
  assert.equal(state.phase, 'drawn');
  state = takeTurn(state, BRAINS);
  state = takeTurn(state, ESCAPES);
  assert.equal(state.phase, 'won');
  assert.equal(state.winner, 0);
});

test('the winner starts the rematch with everybody back at zero', () => {
  let state = withScores(start('Ana', 'Rui', 'Eva'), [0, 12, 0]);
  state = takeTurn(state, ESCAPES);
  state = takeTurn(state, BRAINS);
  state = takeTurn(state, ESCAPES);
  assert.equal(state.winner, 1);
  const again = reducer(state, { type: 'start' });
  assert.deepEqual(scores(again), [0, 0, 0]);
  assert.deepEqual(again.order, [1, 2, 0]);
  assert.equal(again.round, 1);
  assert.equal(again.winner, null);
  assertAllDicePresent(again);
});

test('a single player plays against the computer', () => {
  let state = start('Ana');
  assert.deepEqual(
    state.players.map(({ name, computer }) => [name, computer]),
    [['Ana', false], ['Computer', true]],
  );
  assert.equal(isComputerTurn(state), false);
  state = takeTurn(withScores(state, [10, 11]), BRAINS);
  assert.equal(isComputerTurn(state), true);
  assert.equal(isFinalRound(state), true);
  state = takeTurn(state, BRAINS);
  assert.equal(state.phase, 'won');
  assert.equal(state.winner, 1);
  assert.equal(isComputerTurn(state), false);
  const again = reducer(state, { type: 'start' });
  assert.equal(isComputerTurn(again), true);
});

test('there is no computer when people play together', () => {
  assert.ok(start('Ana', 'Rui').players.every(({ computer }) => !computer));
});

test('clicks and stale timers in the wrong phase do nothing', () => {
  const state = start('Ana');
  assert.equal(endTurn(state), state);
  assert.equal(draw(state), state);
  assert.equal(reducer(state, { type: 'start', names: ['Rui'] }), state);
  assert.equal(reducer(state, { type: 'advance', from: 'rolling', randoms: BRAINS }), state);
  assert.equal(reducer(state, { type: 'reset' }), initialState);
});

test('no dice are lost and every hand is full in random play', () => {
  const types: Action['type'][] = ['start', 'draw', 'draw', 'roll', 'roll', 'endTurn', 'advance', 'advance'];
  let finished = 0;
  for (let count = 1; count <= MAX_PLAYERS; count++) {
    let state = reducer(initialState, { type: 'start', names: Array<string>(count).fill('') });
    for (let i = 0; i < 20000; i++) {
      const type = types[Math.floor(Math.random() * types.length)];
      const before = state.phase;
      const randoms = [Math.random(), Math.random(), Math.random()];
      state = reducer(state, { type, from: state.phase, randoms, faces: toFaces(randoms), ms: 0 });
      if (state.phase === 'won' && before !== 'won') finished += 1;
      if (state.phase === 'drawn') assert.equal(state.hand.length, 3);
      assertAllDicePresent(state);
    }
  }
  assert.ok(finished > 0);
});
