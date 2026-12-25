import { useEffect, useRef } from 'react';
import {
  ALL_DICE,
  FACES,
  MAX_PLAYERS,
  SOLO_TURNS,
  WINNING_SCORE,
  countFace,
} from '../../game/rules';
import style from './rules-dialog.module.css';

const FACE_COLUMNS = { brain: 'Brains', escape: 'Footprints', shot: 'Shots' };

const LINKS = {
  game: 'https://www.sjgames.com/dice/zombiedice/',
  rules: 'https://www.sjgames.com/dice/zombiedice/img/ZDRules_English.pdf',
  publisher: 'https://www.sjgames.com/',
};

const countColor = (color) => ALL_DICE.filter((die) => die.color === color).length;
const facesOf = (color) => FACES[color].map((_, faceIndex) => ({ color, faceIndex }));

function Link({ to, children }) {
  return (
    <a href={LINKS[to]} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

export default function RulesDialog({ open, onClose, onQuit }) {
  const dialog = useRef(null);
  const title = useRef(null);

  useEffect(() => {
    if (!open) {
      dialog.current.close();
      return;
    }
    dialog.current.showModal();
    title.current.focus();
    dialog.current.scrollTop = 0;
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className={style.dialog}
      onClose={onClose}
      closedby="any"
      aria-labelledby="rules-title"
    >
      <h2 id="rules-title" ref={title} tabIndex={-1}>Rules</h2>
      <p>
        You are a zombie and every die is a victim. Collect {WINNING_SCORE} brains before the other
        zombies do.
      </p>
      <ol>
        <li>
          Draw three dice from the bucket without choosing, then roll them: drag to shake them and
          let go to throw, or press ROLL. Your throw changes the result, but never the odds.
        </li>
        <li>
          <strong>Brains</strong> are set aside to score. <strong>Shots</strong> are set aside
          against you. <strong>Footprints</strong> are victims who got away: they stay in your hand.
        </li>
        <li>
          End your turn to bank your brains, or go on: footprints are rolled again, with new dice to
          make three. Once you draw, you have to roll.
        </li>
        <li>The third shot ends your turn, and its brains are lost.</li>
        <li>
          With fewer than three dice in the bucket, your brain dice go back in. The brains still
          count.
        </li>
      </ol>

      <h3>Winning</h3>
      <p>
        When a player banks {WINNING_SCORE} or more, the round is played to its end, so everybody has
        had the same number of turns. The most brains win. Tied leaders play extra rounds until one is
        ahead. The winner starts the next game.
      </p>
      <p>
        The original is for two or more players. This version takes up to {MAX_PLAYERS}, and adds a
        solo challenge: {WINNING_SCORE} brains in {SOLO_TURNS} turns.
      </p>

      <h3>The dice</h3>
      <table>
        <thead>
          <tr>
            <th scope="col">Dice</th>
            {Object.entries(FACE_COLUMNS).map(([face, label]) => (
              <th key={face} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Object.keys(FACES).map((color) => (
            <tr key={color}>
              <th scope="row" className={style[color]}>
                {countColor(color)} {color}
              </th>
              {Object.keys(FACE_COLUMNS).map((face) => (
                <td key={face}>{countFace(facesOf(color), face)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <h3>Credits and disclaimer</h3>
      <p>
        <Link to="game">
          <strong>Zombie Dice</strong>
        </Link>
        ™ was designed by Steve Jackson, illustrated by Alex Fernandez and published by{' '}
        <Link to="publisher">Steve Jackson Games</Link>. Read the{' '}
        <Link to="rules">official rules</Link>, and buy the real dice if you like the game.
      </p>
      <p>
        This is an unofficial fan project, made for educational purposes only and not for profit. The
        game is not mine and I hold no rights to it. Zombie Dice is a trademark of Steve Jackson
        Games, and its rules and art are copyrighted by Steve Jackson Games. All rights are reserved
        by them. They have not approved or endorsed this project.
      </p>

      <div className="buttons">
        <button type="button" className="btn primary" onClick={onClose}>
          GOT IT
        </button>
        {onQuit && (
          <button type="button" className="btn" onClick={onQuit}>
            QUIT GAME
          </button>
        )}
      </div>
    </dialog>
  );
}
