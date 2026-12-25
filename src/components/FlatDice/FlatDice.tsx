import { faceOf } from '../../game/rules';
import type { GameState } from '../../game/rules';
import style from './flat-dice.module.css';

export default function FlatDice({ state: { phase, hand } }: { state: GameState }) {
  const hidden = ['drawing', 'drawn', 'rolling'].includes(phase);
  return (
    <div className={style.dice}>
      {hand.map((die) =>
        hidden ? (
          <span key={die.id} className={`${style.die} ${style[die.color]}`} />
        ) : (
          <img
            key={die.id}
            className={style.die}
            src={`/images/die-image-${faceOf(die)}-${die.color}.jpg`}
            alt={`${die.color} die: ${faceOf(die)}`}
          />
        ),
      )}
    </div>
  );
}
