import { canDraw, canEndTurn, canRoll, canStart, faceOf } from '../../game/rules';
import style from './controls.module.css';

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function describeRoll(hand) {
  return ['brain', 'escape', 'shot']
    .map((face) => [hand.filter((die) => faceOf(die) === face).length, face])
    .filter(([count]) => count > 0)
    .map(([count, face]) => plural(count, face))
    .join(', ');
}

function describe({ phase, hand, brains, score, turn }) {
  switch (phase) {
    case 'idle':
      return 'Eat 13 brains in 10 turns. Three shots end your turn.';
    case 'drawn':
      return 'Three dice in hand.';
    case 'rolling':
      return 'Rolling dice…';
    case 'rolled':
      return `You rolled ${describeRoll(hand)}.`;
    case 'busted':
      return brains > 0 ? `You have been shot. ${plural(brains, 'brain')} lost.` : 'You have been shot.';
    case 'won':
      return `You ate ${plural(score, 'brain')} in ${plural(turn, 'turn')}.`;
    case 'lost':
      return `You ate ${plural(score, 'brain')}. You needed 13.`;
    default:
      return 'Drawing dice…';
  }
}

const HEADLINES = { won: 'Victory', lost: 'Game over' };

function primaryAction(state) {
  if (canStart(state)) return ['PLAY', 'start'];
  if (canDraw(state) || state.phase === 'sorting') return ['DRAW', 'draw'];
  return ['ROLL', 'roll'];
}

export default function Controls({ ref, state, act, onRules }) {
  const [label, action] = primaryAction(state);
  const ready = canStart(state) || canDraw(state) || canRoll(state);
  const mayEndTurn = canEndTurn(state);
  const headline = HEADLINES[state.phase];

  return (
    <footer ref={ref} className={style.controls}>
      <div role="status" className={style.status}>
        {headline && <h2>{headline}</h2>}
        <p>{describe(state)}</p>
      </div>
      <div className={style.buttons}>
        <button
          type="button"
          className="btn primary"
          aria-disabled={!ready}
          onClick={() => ready && act(action)}
        >
          {label}
        </button>
        {canStart(state) ? (
          <button type="button" className="btn" onClick={onRules}>
            RULES
          </button>
        ) : (
          <button
            type="button"
            className="btn"
            aria-disabled={!mayEndTurn}
            onClick={() => mayEndTurn && act('endTurn')}
          >
            END TURN
          </button>
        )}
      </div>
    </footer>
  );
}
