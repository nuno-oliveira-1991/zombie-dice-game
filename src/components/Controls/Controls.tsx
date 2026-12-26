import { useSyncExternalStore } from 'react';
import type { CSSProperties } from 'react';
import {
  canDraw,
  canEndTurn,
  canRoll,
  countFace,
  currentIndex,
  currentPlayer,
  hasComputer,
  isComputerTurn,
  isFinalRound,
  isOver,
} from '../../game/rules';
import type { DieState, Face, GameState } from '../../game/rules';
import type { Act } from '../../game/useGame';
import type { Grip } from '../../scene/grip';
import { useShakeButton } from './useShakeButton';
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

const DROP_LIMIT = 0.25;

function describeShake(charge: number, draggable: boolean) {
  if (charge === 1) return 'let go for a full throw.';
  if (charge > DROP_LIMIT) return 'let go to throw.';
  if (charge > 0) return 'let go to drop, shake to throw.';
  return draggable ? 'drag the dice or hold SHAKE.' : 'hold SHAKE to shake the dice.';
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function describe(state: GameState, charge: number, draggable: boolean) {
  const { phase, hand, brains, round, winner } = state;
  const { name, score, computer } = isOver(state) ? state.players[winner ?? 0] : currentPlayer(state);
  const alone = hasComputer(state) && !computer;
  const address = alone ? '' : `${name}: `;
  const say = (text: string) => (alone ? capitalize(text) : `${address}${text}`);
  switch (phase) {
    case 'clearing':
      if (computer) return 'It is the computer’s turn.';
      return alone ? 'It is your turn.' : `${name}, it is your turn.`;
    case 'drawn':
      return computer
        ? say('shaking the dice…')
        : `${say(describeShake(charge, draggable))}${describeChase(state)}`;
    case 'rolling':
      return say('rolling dice…');
    case 'rolled':
      return `${address}${describeRoll(hand)}.${describeChase(state)}`;
    case 'busted':
      return brains > 0
        ? `${say('shot three times.')} ${plural(brains, 'brain')} lost.`
        : say('shot three times.');
    case 'won':
      return `${plural(score, 'brain')} eaten in ${plural(round, 'round')}.`;
    default:
      return say('drawing dice…');
  }
}

function headlineOf(state: GameState) {
  if (!isOver(state)) return null;
  const { name, computer } = state.players[state.winner ?? 0];
  return hasComputer(state) && !computer ? 'You win' : `${name} wins`;
}

interface Button {
  label: string;
  action: Parameters<Act>[0] | 'shake';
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
  const human = !isComputerTurn(state);
  return [
    drawing
      ? { label: 'DRAW', action: 'draw', ready: human && canDraw(state) }
      : { label: 'SHAKE', action: 'shake', ready: human && canRoll(state) },
    { label: 'END TURN', action: 'endTurn', ready: human && canEndTurn(state) },
  ];
}

interface ControlsProps {
  state: GameState;
  act: Act;
  grip: Grip;
  onThrow: (seed: number) => void;
  draggable: boolean;
}

export default function Controls({ state, act, grip, onThrow, draggable }: ControlsProps) {
  const charge = useSyncExternalStore(grip.subscribe, () => grip.charge);
  const shakeButton = useShakeButton(grip, canRoll(state) && !isComputerTurn(state), onThrow);
  const headline = headlineOf(state);

  return (
    <footer className={style.controls}>
      <div role="status" className={style.status}>
        {headline && <h2>{headline}</h2>}
        <p>{describe(state, charge, draggable)}</p>
      </div>
      <div className="buttons">
        {buttonsOf(state).map(({ label, action, ready }, i) => (
          <button
            key={i}
            type="button"
            className={[
              'btn',
              i === 0 && 'primary',
              action === 'shake' && style.shake,
            ]
              .filter(Boolean)
              .join(' ')}
            style={action === 'shake' ? ({ '--charge': charge } as CSSProperties) : undefined}
            aria-disabled={!ready}
            autoFocus={i === 0}
            {...(action === 'shake' ? shakeButton : { onClick: () => ready && act(action) })}
          >
            {action === 'shake' && ready && charge > 0 ? 'LET GO' : label}
          </button>
        ))}
      </div>
    </footer>
  );
}
