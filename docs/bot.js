// The bot. It runs in a background worker in the host's browser, and as a plain
// function in the tests. It has no imports, so the worker needs only this file.
//
// It plays one strong way at every level. Lower levels do not make random moves:
// they see less. Lines through several layers are easy to overlook, they look fewer
// moves ahead, and they settle for a move that is nearly as good.
export const LEVELS = [
  // see: the chance to notice a line, by how many directions it runs in (straight,
  //   diagonal, corner to corner), with flat: the bonus for staying inside one layer
  // urgent: how much of the rest is noticed once a line is one piece from done
  // depth: moves looked ahead; force: length of forced attacks it can plan
  // loose: how much worse a move may be and still be chosen
  { see: [.9, .45, .25], flat: .15, urgent: .35, depth: 1, force: 0, loose: 9 },
  { see: [.97, .68, .45], flat: .12, urgent: .55, depth: 2, force: 0, loose: 6 },
  { see: [1, .85, .7], flat: .08, urgent: .7, depth: 3, force: 2, loose: 3 },
  { see: [1, .97, .92], flat: .03, urgent: .85, depth: 4, force: 5, loose: 1 },
  { see: [1, 1, 1], flat: 0, urgent: 1, depth: 30, force: 14, loose: 0 },
];
const WIN = 1e6;
const WORTH = { 4: [0, 1, 5, 24, 0], 5: [0, 1, 4, 14, 50, 0] };

// The same inputs always give the same number from 0 to 1, so a line that was
// overlooked stays overlooked for a while, and reloading changes nothing.
function chance(...parts) {
  let h = 2166136261;
  for (const p of parts) { h = Math.imul(h ^ p, 16777619); h ^= h >>> 13; }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// style: above 1 prefers its own lines, below 1 prefers blocking.
// Returns { cell } or { swap: true }, with hard: from 0 (obvious) to 1 (a close call).
export function think({ game, lines, level, seed = 1, style = 1, ms = 1200 }) {
  const { size: n, gravity, cells, moves, last, swapped } = game, skill = LEVELS[level - 1], best = level === LEVELS.length;
  const me = game.turn, up = n * n, luck = (...x) => chance(seed, game.no, ...x), lean = best ? 1 : style;
  const reach = Array(n ** 3).fill(0); // how many lines run through each cell
  for (const l of lines) for (const i of l) reach[i]++;
  const start = cells.flatMap((x, i) => (x === null && (!gravity || i < up || cells[i - up] !== null) ? [i] : []));

  // ---- The first two turns, where the swap rule matters ----
  const top = Math.max(...start.map(i => reach[i]), last === null ? 0 : reach[last]);
  if (!moves && level >= 4) { // a strong first piece would only be taken over
    const low = Math.min(...start.map(i => reach[i])), mild = start.filter(i => reach[i] === low);
    return { cell: mild[Math.floor(luck(1) * mild.length)], hard: .4 };
  }
  if (moves === 1 && !swapped && luck(2) < [.2, .4, .75, 1, 1][level - 1] && reach[last] > top * .6) return { swap: true, hard: .7 };

  // ---- What the bot notices ----
  const seen = best ? lines : lines.filter((l, k) => {
    const step = [Math.floor(l[1] / up) - Math.floor(l[0] / up), Math.floor(l[1] / n) % n - Math.floor(l[0] / n) % n, l[1] % n - l[0] % n];
    const mine = l.filter(i => cells[i] === me).length, theirs = l.filter(i => cells[i] === 1 - me).length, most = Math.max(mine, theirs);
    let p = skill.see[step.filter(Boolean).length - 1] + (step[0] ? 0 : skill.flat);
    p -= (1 - p) * .5 * moves / cells.length; // a crowded cube is harder to read
    if (most === n - 1) p += (1 - p) * (mine ? Math.sqrt(skill.urgent) : skill.urgent); // its own chances are easier to spot
    if (l.includes(last)) p += (1 - p) * .3; // so is whatever just changed
    return luck(3, k, mine, theirs, Math.floor(moves / 6)) < p;
  });

  // ---- The position, updated move by move. Side 0 is the bot. ----
  const worth = WORTH[n], total = seen.length, side = new Int8Array(cells.length).fill(-1), count = [new Int8Array(total), new Int8Array(total)];
  const through = cells.map(() => []);
  seen.forEach((l, k) => l.forEach(i => through[i].push(k)));
  let score = 0;
  const value = k => { const a = count[0][k], b = count[1][k]; return a && b ? 0 : a ? worth[a] * lean : -worth[b] / lean; };
  function put(i, s) {
    side[i] = s;
    for (const k of through[i]) { score -= value(k); count[s][k]++; score += value(k); }
  }
  function undo(i) {
    const s = side[i];
    side[i] = -1;
    for (const k of through[i]) { score -= value(k); count[s][k]--; score += value(k); }
  }
  cells.forEach((x, i) => { if (x !== null) put(i, x === me ? 0 : 1); });
  const open = i => side[i] < 0 && (!gravity || i < up || side[i - up] >= 0);

  // Cells that finish a line for this side right now: the first, and whether there is another.
  let winA = -1, winB = -1;
  function wins(s) {
    winA = winB = -1;
    const mine = count[s], other = count[1 - s];
    for (let k = 0; k < total; k++) {
      if (mine[k] !== n - 1 || other[k]) continue;
      const l = seen[k];
      let i = 0;
      while (side[l[i]] >= 0) i++;
      const c = l[i];
      if (!open(c) || c === winA) continue;
      if (winA < 0) winA = c; else { winB = c; return 2; }
    }
    return winA < 0 ? 0 : 1;
  }
  // Moves worth trying, most promising first.
  function options(s, limit) {
    const list = [];
    for (let i = 0; i < side.length; i++) {
      if (!open(i)) continue;
      let g = reach[i] * .01;
      for (const k of through[i]) {
        const a = count[s][k], b = count[1 - s][k];
        if (!b) g += worth[a + 1] - worth[a] || 0;
        if (!a) g += (worth[b + 1] - worth[b] || 0) * .8;
      }
      list.push([g, i]);
    }
    list.sort((x, y) => y[0] - x[0]);
    return list.slice(0, limit).map(x => x[1]);
  }

  const began = Date.now();
  let nodes = 0, until = Infinity;
  const late = {}, tick = () => { if (!(++nodes & 255) && Date.now() > until) throw late; };

  // Best result for the side to move.
  const width = gravity ? up : 16;
  function search(s, depth, alpha, beta, ply) {
    tick();
    if (wins(s)) return WIN - ply;
    const threats = wins(1 - s), block = winA;
    if (threats === 2) return ply + 1 - WIN;
    if (!threats && depth <= 0) return (s ? -score : score) + 2;
    const list = threats ? [block] : options(s, depth > 2 ? width : 12);
    if (!list.length) return 0;
    let top = -Infinity;
    for (const i of list) {
      put(i, s);
      let x;
      try { x = -search(1 - s, threats && ply < 24 ? depth : depth - 1, -beta, -alpha, ply + 1); } finally { undo(i); }
      if (x > top) top = x;
      if (x > alpha) alpha = x;
      if (alpha >= beta) break;
    }
    return top;
  }
  // A win where every move threatens to finish, so each reply is forced. Returns its first move, or -1.
  function force(s, depth) {
    tick();
    if (wins(s)) return winA;
    if (depth <= 0) return -1;
    const threats = wins(1 - s), block = winA;
    if (threats === 2) return -1;
    const tries = new Set();
    if (threats) tries.add(block);
    else for (let k = 0; k < total; k++) if (count[s][k] === n - 2 && !count[1 - s][k]) for (const i of seen[k]) if (open(i)) tries.add(i);
    // With gravity, filling a cell can also open up a finish that was floating above it.
    if (gravity && !threats) for (let i = 0; i < side.length - up; i++) if (open(i) && !tries.has(i)) for (const k of through[i + up]) if (count[s][k] === n - 1 && !count[1 - s][k]) { tries.add(i); break; }
    for (const i of tries) {
      put(i, s);
      try {
        if (wins(1 - s)) continue;
        const made = wins(s), reply = winA;
        if (made === 2) return i;
        if (!made) continue;
        put(reply, 1 - s);
        try { if (force(s, depth - 1) >= 0) return i; } finally { undo(reply); }
      } finally { undo(i); }
    }
    return -1;
  }
  const within = (share, run, otherwise) => {
    until = began + ms * share;
    try { return run(); } catch (e) { if (e !== late) throw e; return otherwise; }
  };

  // ---- Choosing ----
  if (wins(0)) return { cell: winA, hard: 0 };
  if (wins(1)) return { cell: winA, hard: 0 };
  if (skill.force) {
    const i = within(.3, () => { for (let d = 1; d <= skill.force; d++) { const m = force(0, d); if (m >= 0) return m; } return -1; }, -1);
    if (i >= 0) return { cell: i, hard: .5 };
  }
  // Every option gets a score, and each round looks one move further.
  let ranked = options(0, gravity ? up : best ? 24 : 40).map(cell => ({ cell, x: 0 }));
  for (let d = 1; d <= skill.depth; d++) {
    const round = within(.8, () => {
      let top = -Infinity;
      const out = ranked.map(({ cell }) => {
        put(cell, 0);
        let x;
        try { x = -search(1, d - 1, -Infinity, -(top - skill.loose - .01), 1); } finally { undo(cell); }
        top = Math.max(top, x);
        return { cell, x };
      });
      return out.sort((a, b) => b.x - a.x);
    }, null);
    if (!round) break;
    ranked = round;
    if (Math.abs(ranked[0].x) > WIN / 2) break;
  }
  // Leave out moves that allow a forced win, as long as one is left.
  if (skill.force) {
    const safe = within(1, () => {
      for (const r of ranked.slice(0, 12)) {
        put(r.cell, 0);
        let m = -1;
        try { for (let d = 1; d <= skill.force && m < 0; d++) m = force(1, d); } finally { undo(r.cell); }
        if (m < 0) return r;
      }
      return null;
    }, null);
    if (safe && safe !== ranked[0]) return { cell: safe.cell, hard: 1 };
  }
  const near = ranked.filter(r => r.x >= ranked[0].x - skill.loose && (r.x > -WIN / 2 || ranked[0].x < -WIN / 2));
  // The closer to the best, the likelier.
  const odds = near.map(r => 1.05 - (ranked[0].x - r.x) / (skill.loose || 1));
  let spin = luck(4, moves) * odds.reduce((a, b) => a + b, 0), at = 0;
  while (at < near.length - 1 && (spin -= odds[at]) > 0) at++;
  return { cell: near[at].cell, hard: Math.min(1, near.length / 6) };
}

if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) {
  onmessage = ({ data }) => postMessage({ ...think(data), id: data.id });
}
