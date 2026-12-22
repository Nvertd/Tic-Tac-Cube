// Rules only: no screens, no network. Marks are 0 (X) and 1 (O).
// A cell's index is layer * n * n + row * n + column, all counted from 0, with
// layer 0 at the bottom. People see them counted from 1: "3-1-2".
export const PLAYERS = 2;
export const SIZES = [4, 5];

export const cellAt = (n, l, r, c) => l * n * n + r * n + c;
export const placeOf = (n, i) => [Math.floor(i / (n * n)), Math.floor(i / n) % n, i % n];
export const spot = (n, i) => placeOf(n, i).map(x => x + 1).join('-');

// Every full-length straight line: 76 on a 4 cube, 109 on a 5 cube.
const made = {};
export function linesOf(n) {
  if (made[n]) return made[n];
  const lines = [], all = [...Array(n).keys()];
  for (const d of all3([-1, 0, 1])) {
    if ((d.find(x => x !== 0) ?? -1) < 0) continue; // skip the standstill, and each line's reverse
    // A full line starts at the edge it moves away from; still coordinates can be anything.
    for (const s of all3(all)) {
      if (d.every((v, k) => v === 0 || s[k] === (v > 0 ? 0 : n - 1))) lines.push(all.map(i => cellAt(n, ...s.map((x, k) => x + d[k] * i))));
    }
  }
  return made[n] = lines;
}
const all3 = xs => xs.flatMap(a => xs.flatMap(b => xs.map(c => [a, b, c])));

export function newGame(ids, first = 0, no = 1, { size = 4, gravity = true } = {}) {
  return {
    no, size, gravity, seats: ids, turn: first, phase: 'play',
    cells: Array(size ** 3).fill(null),
    moves: 0, swapped: false, last: null, winner: null, line: null,
  };
}

// Where a piece ends up when this cell is chosen: the cell itself, or with gravity the
// lowest empty cell below it. Null when the cell is taken.
export function landing(g, i) {
  if (!Number.isInteger(i) || i < 0 || i >= g.cells.length || g.cells[i] !== null) return null;
  if (g.gravity) for (const step = g.size ** 2; i >= step && g.cells[i - step] === null;) i -= step;
  return i;
}

// The second player may take over the very first piece instead of replying.
export const canSwap = g => g.phase === 'play' && g.moves === 1 && !g.swapped;

const mine = (g, id) => g.phase === 'play' && g.seats[g.turn] === id;

// play and swap return false, changing nothing, when the move is not allowed.
export function play(g, id, cell) {
  const i = mine(g, id) ? landing(g, cell) : null;
  if (i === null) return false;
  g.cells[i] = g.turn;
  g.last = i;
  g.moves++;
  const lines = linesOf(g.size);
  g.line = lines.find(l => l.every(x => g.cells[x] === g.turn)) ?? null;
  if (g.line) g.winner = g.turn;
  // Over early once every line holds both players' pieces.
  if (g.line || lines.every(l => l.some(x => g.cells[x] === 0) && l.some(x => g.cells[x] === 1))) g.phase = 'over';
  else g.turn = 1 - g.turn;
  return true;
}
export function swap(g, id) {
  if (!mine(g, id) || !canSwap(g)) return false;
  g.cells[g.last] = g.turn;
  g.swapped = true;
  g.turn = 1 - g.turn;
  return true;
}
