export type Color = 'green' | 'yellow' | 'red';
export type Face = 'brain' | 'escape' | 'shot';
export type Phase =
  | 'idle'
  | 'clearing'
  | 'sorting'
  | 'drawing'
  | 'drawn'
  | 'rolling'
  | 'rolled'
  | 'busted'
  | 'won';

export interface DieState {
  id: string;
  color: Color;
  faceIndex: number;
}

export interface Player {
  name: string;
  score: number;
  computer: boolean;
}

export interface GameState {
  phase: Phase;
  players: Player[];
  order: number[];
  position: number;
  round: number;
  tiebreak: boolean;
  winner: number | null;
  brains: number;
  shots: number;
  box: DieState[];
  hand: DieState[];
  brainDice: DieState[];
  shotDice: DieState[];
  rollMs: number;
}

export type Action =
  | { type: 'start'; names?: string[] }
  | { type: 'reset' }
  | { type: 'draw' }
  | { type: 'roll'; faces: number[]; ms: number }
  | { type: 'endTurn' }
  | { type: 'advance'; from: Phase; randoms: number[] };

export const WINNING_SCORE = 13;
export const MAX_SHOTS = 3;
export const HAND_SIZE = 3;
export const MAX_PLAYERS = 5;
export const MAX_NAME_LENGTH = 12;
export const COMPUTER_NAME = 'Computer';

export const COLORS: Color[] = ['green', 'yellow', 'red'];

export const FACES: Record<Color, Face[]> = {
  green: ['brain', 'brain', 'brain', 'escape', 'escape', 'shot'],
  yellow: ['brain', 'brain', 'escape', 'escape', 'shot', 'shot'],
  red: ['brain', 'escape', 'escape', 'shot', 'shot', 'shot'],
};

const COUNTS: Record<Color, number> = { green: 6, yellow: 4, red: 3 };

export const ALL_DICE: DieState[] = COLORS.flatMap((color) =>
  Array.from({ length: COUNTS[color] }, (_, i) => ({ id: `${color}-${i}`, color, faceIndex: 0 })),
);

export const faceOf = (die: Pick<DieState, 'color' | 'faceIndex'>) => FACES[die.color][die.faceIndex];

export const countFace = (dice: Pick<DieState, 'color' | 'faceIndex'>[], face: Face) => dice.filter((die) => faceOf(die) === face).length;

const SHOWCASE: Record<string, number> = { 'green-0': 0, 'yellow-0': 2, 'red-0': 5 };

export const initialState: GameState = {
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
  rollMs: 0,
};

export const isOver = (state: GameState) => state.phase === 'won';
export const canStart = (state: GameState) => state.phase === 'idle' || isOver(state);
export const canDraw = (state: GameState) => state.phase === 'rolled';
export const canRoll = (state: GameState) => state.phase === 'drawn';
export const canEndTurn = (state: GameState) => state.phase === 'rolled';

export const currentIndex = (state: GameState) => state.order[state.position];
export const currentPlayer = (state: GameState) => state.players[currentIndex(state)];
export const hasComputer = (state: GameState) => state.players.some(({ computer }) => computer);
export const isComputerTurn = (state: GameState) =>
  state.phase !== 'idle' && !isOver(state) && currentPlayer(state).computer;
export const topScore = (state: GameState) => Math.max(0, ...state.players.map(({ score }) => score));
export const isFinalRound = (state: GameState) => !state.tiebreak && topScore(state) >= WINNING_SCORE;

export const cleanNames = (names: string[]) =>
  names
    .slice(0, MAX_PLAYERS)
    .map((name, i) => name.trim().slice(0, MAX_NAME_LENGTH).trim() || `Player ${i + 1}`);

const seatPlayers = (names: string[]): Player[] => {
  const people = cleanNames(names).map((name) => ({ name, score: 0, computer: false }));
  return people.length === 1
    ? [...people, { name: COMPUTER_NAME, score: 0, computer: true }]
    : people;
};

const beginTurn = (state: GameState): GameState => ({
  ...state,
  phase: 'clearing',
  brains: 0,
  shots: 0,
  box: ALL_DICE,
  hand: [],
  brainDice: [],
  shotDice: [],
});

const startGame = (state: GameState, names?: string[]): GameState => {
  const players = names
    ? seatPlayers(names)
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

const finishRound = (state: GameState): GameState => {
  const nextRound = { ...state, position: 0, round: state.round + 1 };
  const best = topScore(state);

  if (best < WINNING_SCORE) return beginTurn(nextRound);
  const leaders = state.order.filter((i) => state.players[i].score === best);
  if (leaders.length === 1) return { ...state, phase: 'won', winner: leaders[0] };
  return beginTurn({ ...nextRound, order: leaders, tiebreak: true });
};

const finishTurn = (state: GameState, gained: number): GameState => {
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

const setAside = (state: GameState): GameState => {
  const pick = (face: Face) => state.hand.filter((die) => faceOf(die) === face);
  const next: GameState = {
    ...state,
    phase: 'sorting',
    hand: pick('escape'),
    brainDice: [...state.brainDice, ...pick('brain')],
    shotDice: [...state.shotDice, ...pick('shot')],
  };
  if (next.box.length >= HAND_SIZE) return next;
  return { ...next, box: [...next.box, ...next.brainDice], brainDice: [] };
};

const fillHand = (state: GameState, randoms: number[]): GameState => {
  const box = [...state.box];
  const drawn = randoms
    .slice(0, HAND_SIZE - state.hand.length)
    .map((r) => box.splice(Math.floor(r * box.length), 1)[0]);
  return { ...state, phase: 'drawing', box, hand: [...state.hand, ...drawn] };
};

const settleRoll = (state: GameState): GameState => {
  const shots = state.shots + countFace(state.hand, 'shot');
  return {
    ...state,
    brains: state.brains + countFace(state.hand, 'brain'),
    shots,
    phase: shots >= MAX_SHOTS ? 'busted' : 'rolled',
  };
};

export function reducer(state: GameState, action: Action): GameState {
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
        rollMs: action.ms,
        hand: state.hand.map((die, i) => ({ ...die, faceIndex: action.faces[i] })),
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
