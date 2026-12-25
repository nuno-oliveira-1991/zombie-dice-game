import {
  WINNING_SCORE,
  canDraw,
  canEndTurn,
  canRoll,
  countFace,
  currentIndex,
  currentPlayer,
  isFinalRound,
  isOver,
  isSolo,
} from '../../game/rules';
import type { DieState, Face, GameState } from '../../game/rules';
import type { Act } from '../../game/useGame';
import style from './controls.module.css';

const FACE_WORDS: [Face, string][] = [
  ['brain', 'brain'],
  ['escape', 'footprint'],
  ['shot', 'shot'],
];

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

const describeRoll = (hand: DieState[]) =>
  FACE_WORDS.map(([face, word]) => ({ count: countFace(hand, face), word }))
    .filter(({ count }) => count > 0)
    .map(({ count, word }) => plural(count, word))
    .join(', ');

function describeChase(state: GameState) {
  if (!isFinalRound(state) && !state.tiebreak) return '';
  const rivals = state.order.filter((i) => i !== currentIndex(state));
  const best = Math.max(...rivals.map((i) => state.players[i].score));
  const missing = best - currentPlayer(state).score - state.brains;
  if (missing > 0) return ` ${plural(missing, 'more brain')} to tie.`;
  return missing === 0 ? ' Tied for the lead.' : ' In the lead.';
}

function describe(state: GameState, throwable: boolean) {
  const { phase, hand, brains, round, winner } = state;
  const { name, score } = isOver(state) ? state.players[winner ?? 0] : currentPlayer(state);
  const address = isSolo(state) ? '' : `${name}: `;
  switch (phase) {
    case 'clearing':
      return isSolo(state) ? 'Next turn…' : `${name}, it is your turn.`;
    case 'drawn':
      return throwable
        ? `${address}drag to shake, let go to throw.${describeChase(state)}`
        : `${address}three dice in hand.${describeChase(state)}`;
    case 'rolling':
      return `${address}rolling dice…`;
    case 'rolled':
      return `${address}${describeRoll(hand)}.${describeChase(state)}`;
    case 'busted':
      return brains > 0
        ? `${address}shot three times. ${plural(brains, 'brain')} lost.`
        : `${address}shot three times.`;
    case 'won':
      return isSolo(state)
        ? `You ate ${plural(score, 'brain')} in ${plural(round, 'turn')}.`
        : `${plural(score, 'brain')} eaten in ${plural(round, 'round')}.`;
    case 'lost':
      return `You ate ${plural(score, 'brain')}. You needed ${WINNING_SCORE}.`;
    default:
      return `${address}drawing dice…`;
  }
}

function headlineOf(state: GameState) {
  if (state.phase === 'lost') return 'Game over';
  if (state.phase !== 'won') return null;
  return isSolo(state) ? 'Victory' : `${state.players[state.winner ?? 0].name} wins`;
}

interface Button {
  label: string;
  action: Parameters<Act>[0];
  ready: boolean;
}

function buttonsOf(state: GameState): Button[] {
  if (isOver(state)) {
    return [
      { label: 'PLAY AGAIN', action: 'start', ready: true },
      { label: 'NEW PLAYERS', action: 'reset', ready: true },
    ];
  }
  const drawing = canDraw(state) || state.phase === 'sorting';
  return [
    drawing
      ? { label: 'DRAW', action: 'draw', ready: canDraw(state) }
      : { label: 'ROLL', action: 'roll', ready: canRoll(state) },
    { label: 'END TURN', action: 'endTurn', ready: canEndTurn(state) },
  ];
}

interface ControlsProps {
  state: GameState;
  act: Act;
  throwable: boolean;
}

export default function Controls({ state, act, throwable }: ControlsProps) {
  const headline = headlineOf(state);

  return (
    <footer className={style.controls}>
      <div role="status" className={style.status}>
        {headline && <h2>{headline}</h2>}
        <p>{describe(state, throwable)}</p>
      </div>
      <div className="buttons">
        {buttonsOf(state).map(({ label, action, ready }, i) => (
          <button
            key={i}
            type="button"
            className={i === 0 ? 'btn primary' : 'btn'}
            aria-disabled={!ready}
            autoFocus={i === 0}
            onClick={() => ready && act(action)}
          >
            {label}
          </button>
        ))}
      </div>
    </footer>
  );
}
