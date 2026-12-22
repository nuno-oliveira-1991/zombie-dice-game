import { useEffect, useRef } from 'react';
import { ALL_DICE, FACES } from '../../game/rules';
import style from './rules-dialog.module.css';

const count = (list, test) => list.filter(test).length;

export default function RulesDialog({ open, onClose }) {
  const dialog = useRef(null);

  useEffect(() => {
    if (open) dialog.current.showModal();
    else dialog.current.close();
  }, [open]);

  return (
    <dialog ref={dialog} className={style.dialog} onClose={onClose} aria-labelledby="rules-title">
      <h2 id="rules-title">Rules</h2>
      <p>
        You are a hungry zombie looking for brains. Eat 13 of them within 10 turns to win.
      </p>
      <ol>
        <li>Draw three dice from the bucket and roll them.</li>
        <li>Brains and shots are set aside. Escapes go back in the bucket.</li>
        <li>Draw and roll again as often as you dare, or end your turn to score your brains.</li>
        <li>Three shots end your turn, and you lose the brains you collected in it.</li>
      </ol>
      <table>
        <thead>
          <tr>
            <th scope="col">Dice</th>
            <th scope="col">Brains</th>
            <th scope="col">Escapes</th>
            <th scope="col">Shots</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(FACES).map(([color, faces]) => (
            <tr key={color}>
              <th scope="row" className={style[color]}>
                {count(ALL_DICE, (die) => die.color === color)} {color}
              </th>
              {['brain', 'escape', 'shot'].map((face) => (
                <td key={face}>{count(faces, (f) => f === face)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="btn primary" onClick={onClose}>
        GOT IT
      </button>
    </dialog>
  );
}
