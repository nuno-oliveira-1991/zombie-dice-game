import {
  COLORS,
  MAX_SHOTS,
  SOLO_TURNS,
  WINNING_SCORE,
  currentIndex,
  isFinalRound,
  isOver,
  isSolo,
} from '../../game/rules';
import type { GameState } from '../../game/rules';
import style from './hud.module.css';

interface StatProps {
  label: string;
  value: number;
  of?: number | false;
  tone?: 'green' | 'red';
}

function Stat({ label, value, of, tone }: StatProps) {
  return (
    <div className={style.stat}>
      <dt>{label}</dt>
      <dd className={tone && style[tone]}>
        {value}
        {of && <small>/{of}</small>}
      </dd>
    </div>
  );
}

function Players({ state }: { state: GameState }) {
  const active = isOver(state) ? state.winner : currentIndex(state);
  return (
    <ol className={style.players}>
      {state.players.map(({ name, score }, i) => (
        <li
          key={i}
          aria-current={i === active ? 'true' : undefined}
          className={state.order.includes(i) ? undefined : style.out}
        >
          <span className={style.name}>{name}</span>
          <span className={style.score}>
            {score}
            {isSolo(state) && <small>/{WINNING_SCORE}</small>}
          </span>
        </li>
      ))}
    </ol>
  );
}

function roundLabel(state: GameState) {
  if (isSolo(state)) return 'Turn';
  if (state.tiebreak) return 'Tiebreaker';
  return isFinalRound(state) ? 'Final round' : 'Round';
}

interface HudProps {
  state: GameState;
  onRules: () => void;
}

export default function Hud({ state, onRules }: HudProps) {
  const { phase, round, brains, shots, box } = state;

  if (phase === 'idle') {
    return (
      <header className={style.title}>
        <h1>Zombie Dice</h1>
      </header>
    );
  }

  return (
    <header className={style.hud}>
      <h1 className={style.hidden}>Zombie Dice</h1>
      <div className={style.top}>
        <Players state={state} />
        <button type="button" className={style.info} onClick={onRules} aria-label="Rules and info">
          i
        </button>
      </div>
      <dl className={style.stats}>
        <Stat label={roundLabel(state)} value={round} of={isSolo(state) && SOLO_TURNS} />
        <Stat label="Brains" value={brains} tone="green" />
        <Stat label="Shots" value={shots} of={MAX_SHOTS} tone="red" />
        <div className={`${style.stat} ${style.box}`}>
          <dt>In the bucket</dt>
          <dd>
            {COLORS.map((color) => (
              <span key={color} className={style.count}>
                <i className={style[`${color}Die`]} aria-hidden="true" />
                <span className={style.hidden}>{color}</span>
                {box.filter((die) => die.color === color).length}
              </span>
            ))}
          </dd>
        </div>
      </dl>
    </header>
  );
}
