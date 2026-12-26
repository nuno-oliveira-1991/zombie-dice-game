import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { MAX_NAME_LENGTH, MAX_PLAYERS, WINNING_SCORE } from '../../game/rules';
import { loadNames, saveNames } from './savedNames';
import style from './setup.module.css';

const toFields = (names: string[]) => names.map((name, id) => ({ id, name }));

interface SetupProps {
  onStart: (names: string[]) => void;
  onRules: () => void;
}

export default function Setup({ onStart, onRules }: SetupProps) {
  const [fields, setFields] = useState(() => toFields(loadNames()));
  const [added, setAdded] = useState<number | null>(null);

  const rename = (id: number, name: string) =>
    setFields(fields.map((field) => (field.id === id ? { ...field, name } : field)));

  const remove = (id: number) => setFields(fields.filter((field) => field.id !== id));

  const add = () => {
    const id = Math.max(...fields.map((field) => field.id)) + 1;
    setFields([...fields, { id, name: '' }]);
    setAdded(id);
  };

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const names = fields.map(({ name }) => name.trim());
    saveNames(names);
    onStart(names);
  };

  return (
    <form className={style.setup} onSubmit={submit}>
      <fieldset className={style.players}>
        <legend>Who is playing?</legend>
        {fields.map(({ id, name }, i) => (
          <div key={id} className={style.player}>
            <input
              value={name}
              onChange={(event) => rename(id, event.target.value)}
              placeholder={`Player ${i + 1}`}
              aria-label={`Name of player ${i + 1}`}
              maxLength={MAX_NAME_LENGTH}
              autoComplete="off"
              autoFocus={id === added}
              enterKeyHint="go"
            />
            {fields.length > 1 && (
              <button type="button" onClick={() => remove(id)} aria-label={`Remove player ${i + 1}`}>
                ×
              </button>
            )}
          </div>
        ))}
        {fields.length < MAX_PLAYERS && (
          <button type="button" className={style.add} onClick={add}>
            + Add player
          </button>
        )}
      </fieldset>
      <p>
        {fields.length === 1
          ? `You play against the computer. Reaching ${WINNING_SCORE} brains starts the final round.`
          : `Take turns on this device. Reaching ${WINNING_SCORE} brains starts the final round.`}
      </p>
      <div className="buttons">
        <button type="submit" className="btn primary">
          PLAY
        </button>
        <button type="button" className="btn" onClick={onRules}>
          RULES & INFO
        </button>
      </div>
      <small>Unofficial educational fan project. Zombie Dice™ belongs to Steve Jackson Games.</small>
    </form>
  );
}
