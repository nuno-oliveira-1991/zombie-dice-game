import { MAX_PLAYERS } from '../../game/rules';

const KEY = 'zombie-dice-players';
const DEFAULT_NAMES = ['', ''];

export function loadNames(): string[] {
  try {
    const names: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    const valid = Array.isArray(names) && names.length > 0 && names.every((n) => typeof n === 'string');
    return valid ? names.slice(0, MAX_PLAYERS) : DEFAULT_NAMES;
  } catch {
    return DEFAULT_NAMES;
  }
}

export function saveNames(names: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(names));
  } catch {
    return;
  }
}
