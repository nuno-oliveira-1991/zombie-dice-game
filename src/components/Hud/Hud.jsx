import { MAX_SHOTS, MAX_TURNS, WINNING_SCORE } from '../../game/rules';
import style from './hud.module.css';

const COLORS = ['green', 'yellow', 'red'];

function Stat({ label, value, of, tone }) {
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

export default function Hud({ ref, state }) {
  const { phase, turn, score, brains, shots, box } = state;

  if (phase === 'idle') {
    return (
      <header ref={ref} className={style.title}>
        <h1>Zombie Dice</h1>
      </header>
    );
  }

  return (
    <header ref={ref} className={style.hud}>
      <h1 className={style.hidden}>Zombie Dice</h1>
      <dl className={style.stats}>
        <Stat label="Score" value={score} of={WINNING_SCORE} />
        <Stat label="Turn" value={turn} of={MAX_TURNS} />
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
