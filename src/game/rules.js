export const WINNING_SCORE = 13;
export const SOLO_TURNS = 10;
export const MAX_SHOTS = 3;
export const HAND_SIZE = 3;
export const MAX_PLAYERS = 5;
export const MAX_NAME_LENGTH = 12;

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

export const countFace = (dice, face) => dice.filter((die) => faceOf(die) === face).length;

const SHOWCASE = { 'green-0': 0, 'yellow-0': 2, 'red-0': 5 };

export const initialState = {
  phase: 'idle',
  players: [],
  order: [],
  position: 0,
  round: 0,
  tiebreak: false,
  winner: null,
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

export const isOver = (state) => ['won', 'lost'].includes(state.phase);
export const canStart = (state) => state.phase === 'idle' || isOver(state);
export const canDraw = (state) => state.phase === 'rolled';
export const canRoll = (state) => state.phase === 'drawn';
export const canEndTurn = (state) => state.phase === 'rolled';

export const isSolo = (state) => state.players.length === 1;
export const currentIndex = (state) => state.order[state.position];
export const currentPlayer = (state) => state.players[currentIndex(state)];
export const topScore = (state) => Math.max(0, ...state.players.map(({ score }) => score));
export const isFinalRound = (state) =>
  !isSolo(state) && !state.tiebreak && topScore(state) >= WINNING_SCORE;

export const cleanNames = (names) =>
  names
    .slice(0, MAX_PLAYERS)
    .map((name, i) => name.trim().slice(0, MAX_NAME_LENGTH).trim() || `Player ${i + 1}`);

const beginTurn = (state) => ({
  ...state,
  phase: 'clearing',
  brains: 0,
  shots: 0,
  box: ALL_DICE,
  hand: [],
  brainDice: [],
  shotDice: [],
});

const startGame = (state, names) => {
  const players = names
    ? cleanNames(names).map((name) => ({ name, score: 0 }))
    : state.players.map((player) => ({ ...player, score: 0 }));
  if (players.length === 0) return state;
  const first = names ? 0 : (state.winner ?? 0);
  return beginTurn({
    ...state,
    players,
    order: players.map((_, i) => (first + i) % players.length),
    position: 0,
    round: 1,
    tiebreak: false,
    winner: null,
  });
};

const finishRound = (state) => {
  const nextRound = { ...state, position: 0, round: state.round + 1 };
  const best = topScore(state);

  if (isSolo(state)) {
    if (best >= WINNING_SCORE) return { ...state, phase: 'won', winner: 0 };
    if (state.round >= SOLO_TURNS) return { ...state, phase: 'lost' };
    return beginTurn(nextRound);
  }

  if (best < WINNING_SCORE) return beginTurn(nextRound);
  const leaders = state.order.filter((i) => state.players[i].score === best);
  if (leaders.length === 1) return { ...state, phase: 'won', winner: leaders[0] };
  return beginTurn({ ...nextRound, order: leaders, tiebreak: true });
};

const finishTurn = (state, gained) => {
  const scored = {
    ...state,
    players: state.players.map((player, i) =>
      i === currentIndex(state) ? { ...player, score: player.score + gained } : player,
    ),
  };
  if (state.position + 1 < state.order.length) {
    return beginTurn({ ...scored, position: state.position + 1 });
  }
  return finishRound(scored);
};

const setAside = (state) => {
  const pick = (face) => state.hand.filter((die) => faceOf(die) === face);
  const next = {
    ...state,
    phase: 'sorting',
    hand: pick('escape'),
    brainDice: [...state.brainDice, ...pick('brain')],
    shotDice: [...state.shotDice, ...pick('shot')],
  };
  if (next.box.length >= HAND_SIZE) return next;
  return { ...next, box: [...next.box, ...next.brainDice], brainDice: [] };
};

const fillHand = (state, randoms) => {
  const box = [...state.box];
  const drawn = randoms
    .slice(0, HAND_SIZE - state.hand.length)
    .map((r) => box.splice(Math.floor(r * box.length), 1)[0]);
  return { ...state, phase: 'drawing', box, hand: [...state.hand, ...drawn] };
};

const settleRoll = (state) => {
  const shots = state.shots + countFace(state.hand, 'shot');
  return {
    ...state,
    brains: state.brains + countFace(state.hand, 'brain'),
    shots,
    phase: shots >= MAX_SHOTS ? 'busted' : 'rolled',
  };
};

export function reducer(state, action) {
  switch (action.type) {
    case 'start':
      return canStart(state) ? startGame(state, action.names) : state;

    case 'reset':
      return initialState;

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
      return canEndTurn(state) ? finishTurn(state, state.brains) : state;

    case 'advance':
      if (action.from !== state.phase) return state;
      switch (state.phase) {
        case 'clearing':
        case 'sorting':
          return fillHand(state, action.randoms);
        case 'drawing':
          return { ...state, phase: 'drawn' };
        case 'rolling':
          return settleRoll(state);
        case 'busted':
          return finishTurn(state, 0);
        default:
          return state;
      }

    default:
      return state;
  }
}
