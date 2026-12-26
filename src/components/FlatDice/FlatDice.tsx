import { useSyncExternalStore } from 'react';
import { faceOf } from '../../game/rules';
import type { GameState } from '../../game/rules';
import type { Grip } from '../../scene/grip';
import style from './flat-dice.module.css';

interface FlatDiceProps {
  state: GameState;
  grip: Grip;
}

export default function FlatDice({ state: { phase, hand }, grip }: FlatDiceProps) {
  const held = useSyncExternalStore(grip.subscribe, () => grip.held);
  const hidden = ['drawing', 'drawn', 'rolling'].includes(phase);
  return (
    <div className={held ? `${style.dice} ${style.held}` : style.dice}>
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
