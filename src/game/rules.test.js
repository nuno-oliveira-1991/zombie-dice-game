import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_DICE, FACES, MAX_TURNS, faceOf, initialState, reducer } from './rules.js';

const zeros = [0, 0, 0];
const advance = (state, randoms = zeros) =>
  reducer(state, { type: 'advance', from: state.phase, randoms });

const startGame = () => advance(advance(reducer(initialState, { type: 'start' })));
const roll = (state, randoms) => advance(reducer(state, { type: 'roll', randoms }));
const drawAgain = (state) => advance(advance(reducer(state, { type: 'draw' })));
const endTurn = (state) => reducer(state, { type: 'endTurn' });
const toNextHand = (state) => advance(advance(state));

const diceInPlay = (s) => [...s.box, ...s.hand, ...s.brainDice, ...s.shotDice];
const assertAllDicePresent = (state) =>
  assert.deepEqual(
    diceInPlay(state).map((d) => d.id).sort(),
    ALL_DICE.map((d) => d.id).sort(),
  );

const BRAINS = zeros;
const SHOTS = [0.99, 0.99, 0.99];
const ESCAPES = [0.6, 0.6, 0.6];

test('the box holds 6 green, 4 yellow and 3 red dice with six faces each', () => {
  const count = (color) => ALL_DICE.filter((d) => d.color === color).length;
  assert.deepEqual([count('green'), count('yellow'), count('red')], [6, 4, 3]);
  Object.values(FACES).forEach((faces) => assert.equal(faces.length, 6));
});

test('starting a game deals three dice on turn 1', () => {
  const state = startGame();
  assert.equal(state.phase, 'drawn');
  assert.equal(state.turn, 1);
  assert.equal(state.hand.length, 3);
  assert.equal(state.box.length, 10);
});

test('brains only score when the turn is ended', () => {
  const rolled = roll(startGame(), BRAINS);
  assert.equal(rolled.brains, 3);
  assert.equal(rolled.score, 0);
  const next = endTurn(rolled);
  assert.equal(next.score, 3);
  assert.equal(next.brains, 0);
  assert.equal(next.turn, 2);
});

test('three shots lose the brains of that turn', () => {
  const state = roll(drawAgain(roll(startGame(), BRAINS)), SHOTS);
  assert.equal(state.phase, 'busted');
  assert.equal(endTurn(state), state);
  const next = advance(state);
  assert.equal(next.score, 0);
  assert.equal(next.turn, 2);
});

test('escapes go back into the box, brains and shots stay out', () => {
  const escaped = reducer(roll(startGame(), ESCAPES), { type: 'draw' });
  assert.equal(escaped.box.length, 13);
  const mixed = reducer(roll(startGame(), [0, 0.6, 0.99]), { type: 'draw' });
  assert.equal(mixed.box.length, 11);
  assert.equal(faceOf(mixed.brainDice[0]), 'brain');
  assert.equal(faceOf(mixed.shotDice[0]), 'shot');
});

test('reaching 13 brains wins, and the next game starts clean on turn 1', () => {
  let state = startGame();
  for (let i = 0; i < 4; i++) state = toNextHand(endTurn(roll(state, BRAINS)));
  assert.equal(state.score, 12);
  state = endTurn(roll(state, BRAINS));
  assert.equal(state.phase, 'won');
  const again = reducer(state, { type: 'start' });
  assert.equal(again.turn, 1);
  assert.equal(again.score, 0);
  assertAllDicePresent(again);
});

test('the game is lost after ten turns without 13 brains', () => {
  let state = startGame();
  for (let i = 1; i < MAX_TURNS; i++) state = toNextHand(endTurn(roll(state, ESCAPES)));
  assert.equal(state.turn, MAX_TURNS);
  assert.equal(endTurn(roll(state, ESCAPES)).phase, 'lost');
});

test('an almost empty box is refilled with the brain dice', () => {
  let state = startGame();
  for (let i = 0; i < 3; i++) state = drawAgain(roll(state, BRAINS));
  assert.equal(state.box.length, 1);
  const { brains } = roll(state, BRAINS);
  const refilled = drawAgain(roll(state, BRAINS));
  assert.equal(refilled.hand.length, 3);
  assert.equal(refilled.brains, brains);
  assertAllDicePresent(refilled);
});

test('clicks and stale timers in the wrong phase do nothing', () => {
  const state = startGame();
  assert.equal(endTurn(state), state);
  assert.equal(reducer(state, { type: 'draw' }), state);
  assert.equal(reducer(state, { type: 'advance', from: 'rolling', randoms: zeros }), state);
});

test('no dice are lost or duplicated in random play', () => {
  const randoms = () => [Math.random(), Math.random(), Math.random()];
  let state = initialState;
  for (let i = 0; i < 20000; i++) {
    const type = ['start', 'draw', 'roll', 'endTurn', 'advance'][Math.floor(Math.random() * 5)];
    state = reducer(state, { type, from: state.phase, randoms: randoms() });
    assertAllDicePresent(state);
    assert.ok(state.turn <= MAX_TURNS);
  }
});
