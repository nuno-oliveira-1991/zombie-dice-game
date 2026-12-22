export const WINNING_SCORE = 13;
export const MAX_TURNS = 10;
export const MAX_SHOTS = 3;
export const HAND_SIZE = 3;

export const FACES = {
  green: ['brain', 'brain', 'brain', 'escape', 'escape', 'shot'],
  yellow: ['brain', 'brain', 'escape', 'escape', 'shot', 'shot'],
  red: ['brain', 'escape', 'escape', 'shot', 'shot', 'shot'],
};

const COUNTS = { green: 6, yellow: 4, red: 3 };

export const ALL_DICE = Object.entries(COUNTS).flatMap(([color, count]) =>
  Array.from({ length: count }, (_, i) => ({ id: `${color}-${i}`, color, faceIndex: 0 })),
);

export const faceOf = (die) => FACES[die.color][die.faceIndex];

const countFace = (dice, face) => dice.filter((die) => faceOf(die) === face).length;

const SHOWCASE = { 'green-0': 0, 'yellow-0': 2, 'red-0': 5 };

export const initialState = {
  phase: 'idle',
  turn: 0,
  score: 0,
  brains: 0,
  shots: 0,
  box: ALL_DICE.filter((die) => !(die.id in SHOWCASE)),
  hand: ALL_DICE.filter((die) => die.id in SHOWCASE).map((die) => ({
    ...die,
    faceIndex: SHOWCASE[die.id],
  })),
  brainDice: [],
  shotDice: [],
};

export const canStart = (state) => ['idle', 'won', 'lost'].includes(state.phase);
export const canDraw = (state) => state.phase === 'rolled';
export const canRoll = (state) => state.phase === 'drawn';
export const canEndTurn = (state) => state.phase === 'rolled';

const nextTurn = (state, score) => ({
  ...state,
  phase: 'clearing',
  turn: state.turn + 1,
  score,
  brains: 0,
  shots: 0,
  box: ALL_DICE,
  hand: [],
  brainDice: [],
  shotDice: [],
});

const finishTurn = (state, score) => {
  if (score >= WINNING_SCORE) return { ...state, phase: 'won', score };
  if (state.turn >= MAX_TURNS) return { ...state, phase: 'lost', score };
  return nextTurn(state, score);
};

const setAside = (state) => {
  const next = {
    ...state,
    phase: 'sorting',
    hand: [],
    box: [...state.box, ...state.hand.filter((die) => faceOf(die) === 'escape')],
    brainDice: [...state.brainDice, ...state.hand.filter((die) => faceOf(die) === 'brain')],
    shotDice: [...state.shotDice, ...state.hand.filter((die) => faceOf(die) === 'shot')],
  };
  if (next.box.length >= HAND_SIZE) return next;
  return { ...next, box: [...next.box, ...next.brainDice], brainDice: [] };
};

const drawHand = (state, randoms) => {
  const box = [...state.box];
  const hand = randoms.map((r) => box.splice(Math.floor(r * box.length), 1)[0]);
  return { ...state, phase: 'drawing', box, hand };
};

export function reducer(state, action) {
  switch (action.type) {
    case 'start':
      return canStart(state) ? nextTurn({ ...state, turn: 0 }, 0) : state;

    case 'draw':
      return canDraw(state) ? setAside(state) : state;

    case 'roll':
      if (!canRoll(state)) return state;
      return {
        ...state,
        phase: 'rolling',
        hand: state.hand.map((die, i) => ({
          ...die,
          faceIndex: Math.floor(action.randoms[i] * 6),
        })),
      };

    case 'endTurn':
      return canEndTurn(state) ? finishTurn(state, state.score + state.brains) : state;

    case 'advance':
      if (action.from !== state.phase) return state;
      switch (state.phase) {
        case 'clearing':
        case 'sorting':
          return drawHand(state, action.randoms);
        case 'drawing':
          return { ...state, phase: 'drawn' };
        case 'rolling': {
          const shots = state.shots + countFace(state.hand, 'shot');
          return {
            ...state,
            brains: state.brains + countFace(state.hand, 'brain'),
            shots,
            phase: shots >= MAX_SHOTS ? 'busted' : 'rolled',
          };
        }
        case 'busted':
          return finishTurn(state, state.score);
        default:
          return state;
      }

    default:
      return state;
  }
}
