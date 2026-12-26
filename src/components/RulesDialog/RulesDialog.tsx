import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import {
  ALL_DICE,
  COLORS,
  FACES,
  MAX_PLAYERS,
  WINNING_SCORE,
  countFace,
} from '../../game/rules';
import type { Color, Face } from '../../game/rules';
import style from './rules-dialog.module.css';

const FACE_COLUMNS: [Face, string][] = [
  ['brain', 'Brains'],
  ['escape', 'Footprints'],
  ['shot', 'Shots'],
];

const LINKS = {
  game: 'https://www.sjgames.com/dice/zombiedice/',
  rules: 'https://www.sjgames.com/dice/zombiedice/img/ZDRules_English.pdf',
  publisher: 'https://www.sjgames.com/',
};

const countColor = (color: Color) => ALL_DICE.filter((die) => die.color === color).length;
const facesOf = (color: Color) => FACES[color].map((_, faceIndex) => ({ color, faceIndex }));

function Link({ to, children }: { to: keyof typeof LINKS; children: ReactNode }) {
  return (
    <a href={LINKS[to]} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

interface RulesDialogProps {
  open: boolean;
  onClose: () => void;
  onQuit: (() => void) | null;
}

export default function RulesDialog({ open, onClose, onQuit }: RulesDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!dialog.current) return;
    if (!open) {
      dialog.current.close();
      return;
    }
    dialog.current.showModal();
    title.current?.focus();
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
          Draw three dice from the bucket without choosing, then shake them: drag them around, or
          hold SHAKE. Then let go: a bare shake drops them, and the fuller the meter, the harder
          they are thrown into the pit. Every face is as likely, however you throw.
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
        The original is for two or more players. This version takes up to {MAX_PLAYERS}, and if you
        play alone, the computer is your opponent. It follows the same rules, with the same odds.
      </p>

      <h3>The dice</h3>
      <table>
        <thead>
          <tr>
            <th scope="col">Dice</th>
            {FACE_COLUMNS.map(([face, label]) => (
              <th key={face} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {COLORS.map((color) => (
            <tr key={color}>
              <th scope="row" className={style[color]}>
                {countColor(color)} {color}
              </th>
              {FACE_COLUMNS.map(([face]) => (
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
