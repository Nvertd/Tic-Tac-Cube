import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newGame, play, swap, canSwap, landing, linesOf, cellAt, spot, SIZES } from '../docs/game.js';
import { think } from '../docs/bot.js';
import { levelOf, preset, TRAITS } from '../docs/traits.js';
import { Room, cleanName } from '../docs/room.js';
import { FIRST, SECOND, randomName } from '../docs/names.js';
import { stamped } from '../stamp.js';
import { LANGUAGES, matchLanguage, setLanguage, t } from '../docs/strings.js';
import { CHANGES } from '../docs/changes.js';

const rnd = n => Math.floor(Math.random() * n);

const free = g => g.cells.flatMap((x, i) => (x === null ? [i] : []));
const at = (g, name) => { const [l, r, c] = name.split('-').map(x => x - 1); return cellAt(g.size, l, r, c); };
const start = (opt, first = 0) => newGame(['a', 'b'], first, 1, opt);
const OPTIONS = SIZES.flatMap(size => [false, true].map(gravity => ({ size, gravity })));

test('line counts match the rules', () => {
  assert.equal(linesOf(4).length, 76);
  assert.equal(linesOf(5).length, 109);
  const through = (n, i) => linesOf(n).filter(l => l.includes(i)).length;
  const four = Array.from({ length: 64 }, (_, i) => through(4, i));
  assert.equal(four.filter(x => x === 7).length, 16, '8 corners and 8 inner cells');
  assert.equal(four.filter(x => x === 4).length, 48);
  assert.equal(through(5, 62), 13, 'the centre of 5x5x5');
  for (const n of SIZES) assert.equal(new Set(linesOf(n).map(l => [...l].sort((a, b) => a - b).join())).size, linesOf(n).length, 'no repeats');
});

test('the example lines from the rules win, for either player', () => {
  const examples = ['1-1-1 1-1-2 1-1-3 1-1-4', '1-2-3 2-2-3 3-2-3 4-2-3', '1-1-1 1-2-2 1-3-3 1-4-4', '1-2-1 2-2-2 3-2-3 4-2-4', '1-1-1 2-2-2 3-3-3 4-4-4'];
  for (const e of examples) for (const who of [0, 1]) for (const missing of [0, 1, 2, 3]) {
    const g = start({ size: 4, gravity: false }, who), line = e.split(' ').map(s => at(g, s));
    assert.equal(spot(4, line[1]), e.split(' ')[1]);
    line.forEach((i, k) => { if (k !== missing) g.cells[i] = who; });
    assert.ok(play(g, 'ab'[who], line[missing]));
    assert.deepEqual([g.phase, g.winner], ['over', who]);
    assert.deepEqual([...g.line].sort((a, b) => a - b), [...line].sort((a, b) => a - b));
    assert.equal(play(g, 'ab'[1 - who], free(g)[0]), false, 'nothing after the end');
  }
  const g = start({ size: 5, gravity: false }); // four is not enough on 5x5x5
  for (const s of ['1-1-1', '1-1-2', '1-1-3']) g.cells[at(g, s)] = 0;
  play(g, 'a', at(g, '1-1-4'));
  assert.equal(g.phase, 'play');
});

test('gravity drops a piece to the lowest empty cell', () => {
  const g = start({ size: 4, gravity: true });
  assert.ok(play(g, 'a', at(g, '4-2-3')));
  assert.equal(spot(4, g.last), '1-2-3');
  assert.ok(play(g, 'b', at(g, '2-2-3')));
  assert.equal(spot(4, g.last), '2-2-3');
  assert.equal(play(g, 'a', at(g, '1-2-3')), false, 'a taken cell');
  play(g, 'a', at(g, '3-2-3'));
  play(g, 'b', at(g, '4-2-3'));
  for (const l of [1, 2, 3, 4]) assert.equal(play(g, 'a', at(g, l + '-2-3')), false, 'a full column');
  const f = start({ size: 4, gravity: false });
  play(f, 'a', at(f, '4-2-3'));
  assert.equal(spot(4, f.last), '4-2-3', 'without gravity it floats');
});

test('swap: only the second player, only as the first reply', () => {
  const g = start({ size: 4, gravity: false });
  assert.equal(swap(g, 'a'), false);
  play(g, 'a', 21);
  assert.equal(swap(g, 'a'), false, 'not your own piece');
  assert.ok(canSwap(g));
  assert.ok(swap(g, 'b'));
  assert.deepEqual([g.cells[21], g.turn, g.moves], [1, 0, 1], 'the piece changes hands and the first player moves');
  assert.equal(swap(g, 'a'), false, 'no swapping back');
  assert.ok(play(g, 'a', 0));
  const h = start({ size: 4, gravity: false });
  play(h, 'a', 21);
  play(h, 'b', 22);
  assert.equal(swap(h, 'a'), false, 'too late');
});

test('bad moves change nothing', () => {
  const g = start({ size: 4, gravity: true }), before = JSON.stringify(g);
  for (const bad of [-1, 64, 1.5, '1', null, undefined, NaN, {}]) assert.equal(play(g, 'a', bad), false);
  assert.equal(play(g, 'b', 0), false, 'out of turn');
  assert.equal(JSON.stringify(g), before);
});

test('random games always finish correctly, and draws end early', () => {
  let early = 0, draws = 0, wins = 0;
  for (const opt of OPTIONS) for (let r = 0; r < 60; r++) {
    const g = start(opt, r % 2);
    while (g.phase === 'play') {
      if (canSwap(g) && rnd(2)) { swap(g, g.seats[g.turn]); continue; }
      let all = free(g);
      assert.ok(all.length, 'there is always a move');
      if (r % 3) { // careful players: never win, always block, so that draws happen too
        const wins = (i, who) => { const to = landing(g, i); return linesOf(g.size).some(l => l.includes(to) && l.every(x => x === to || g.cells[x] === who)); };
        const calm = all.filter(i => !wins(i, g.turn)), block = calm.filter(i => wins(i, 1 - g.turn));
        all = block.length ? block : calm.length ? calm : all;
      }
      assert.ok(play(g, g.seats[g.turn], all[rnd(all.length)]));
      if (opt.gravity) assert.ok(g.last < g.size ** 2 || g.cells[g.last - g.size ** 2] !== null, 'nothing floats');
    }
    if (g.line) { wins++; assert.ok(g.line.every(i => g.cells[i] === g.winner)); }
    else {
      draws++;
      if (free(g).length) early++;
      assert.ok(linesOf(g.size).every(l => l.some(i => g.cells[i] === 0) && l.some(i => g.cells[i] === 1)));
    }
  }
  assert.ok(wins && draws && early, JSON.stringify({ wins, draws, early }));
});

const K = n => ('key' + n).padEnd(20, 'x');
function table() {
  const got = {};
  const room = new Room({ send: (k, m) => { (got[k] ??= []).push(structuredClone(m)); }, save: d => { room_.saved = JSON.parse(JSON.stringify(d)); } });
  const room_ = { room, got, last: k => got[k].filter(m => m.t === 'state').at(-1) };
  return room_;
}
const finish = room => { while (room.game.phase === 'play') { const g = room.game, all = free(g); room.message(room.players.find(p => p.id === g.seats[g.turn]).key, { t: 'play', no: g.no, cell: all[rnd(all.length)] }); } };

test('room: joining, limits and refusals', () => {
  const { room, got } = table();
  assert.equal(room.join(K(1), {}), 'missing');
  assert.equal(room.join('short', { create: true }), 'bad');
  assert.equal(room.join(K(1), { create: true, name: 'A!n n' }), null);
  assert.equal(room.players[0].name, 'Ann');
  assert.equal(room.join(K(2), { create: true }), 'taken');
  room.message(K(1), { t: 'start' });
  assert.equal(room.game, null, 'needs two');
  assert.equal(room.join(K(2), { name: '小明' }), null);
  assert.equal(room.join(K(3), {}), 'full');
  assert.ok(SECOND.some(w => room.players[1].name.endsWith(w)), 'names in other scripts become a random one');
  room.message(K(2), { t: 'start' });
  assert.equal(room.game, null, 'only the host starts');
  assert.ok(!JSON.stringify(Object.values(got)).includes(K(1)), 'keys stay private');
  room.offline(K(2));
  assert.equal(room.join(K(3), {}), null, 'an empty seat can be taken');
  assert.deepEqual(room.players.map(p => p.key), [K(1), K(3)]);
  room.message(K(3), { t: 'kick', id: 'p1' });
  assert.equal(room.players.length, 2);
  room.message(K(1), { t: 'kick', id: 'p3' });
  assert.equal(room.players.length, 1);
  assert.equal(got[K(3)].at(-1).code, 'removed');
});

test('room: pause, rejoin, restart, host handover and rematches', () => {
  const T = table(), { room } = T;
  room.join(K(1), { create: true, name: 'A' });
  room.join(K(2), { name: 'B' });
  room.message(K(1), { t: 'start' });
  const turnKey = () => room.players.find(p => p.id === room.game.seats[room.game.turn]).key;
  room.message(turnKey(), { t: 'play', no: 1, cell: 5 });
  assert.equal(room.game.moves, 1);
  room.message(turnKey(), { t: 'play', no: 99, cell: 0 });
  assert.equal(room.game.moves, 1, 'moves for another game are ignored');
  room.offline(K(1));
  assert.equal(T.last(K(2)).host, 'p2');
  assert.equal(room.join(K(3), {}), 'playing');
  const before = JSON.stringify(room.game);
  room.message(turnKey(), { t: 'play', no: 1, cell: 0 });
  assert.equal(JSON.stringify(room.game), before, 'paused');
  room.join(K(1), { name: 'A' });
  assert.equal(T.last(K(2)).host, 'p1', 'the owner gets the room back');
  assert.equal(new Room({ send() {}, save() {} }, T.saved).game.cells[5], room.game.cells[5], 'survives a restart');
  finish(room);
  room.offline(K(2));
  assert.equal(room.join(K(3), {}), 'playing', 'nobody new until the host is back in the room');
  assert.equal(room.join(K(2), { name: 'B' }), null, 'the seat is kept on the result screen');
  let first = room.first;
  for (let i = 0; i < 12; i++) {
    room.message(K(1), { t: 'start' });
    assert.notEqual(room.first, first, 'players take turns starting');
    assert.deepEqual(room.game.seats, ['p1', 'p2'], 'marks stay the same');
    first = room.first;
    finish(room);
  }
  room.message(K(2), { t: 'lobby' });
  assert.ok(room.game, 'only the host goes back');
  room.message(K(1), { t: 'lobby' });
  assert.equal(room.game, null);
  assert.equal(T.got[K(2)].filter(m => m.t === 'notice').length, 1);
  room.offline(K(2));
  assert.equal(room.join(K(3), {}), null);
});

test('debug log: a new entry after a game ends or a player leaves, not after a reload', () => {
  const T = table(), { room } = T, entries = () => room.logs.entries, last = i => entries()[i].lines.at(-1);
  room.join(K(1), { create: true, name: 'Ann', debug: true });
  room.join(K(2), { name: 'Bob' });
  room.message(K(1), { t: 'start' });
  room.offline(K(2)); // a reload
  room.join(K(2), { name: 'Bob' });
  finish(room);
  assert.equal(entries().length, 1, 'the finished game stays the newest until something happens');
  assert.match(last(0), /plays .*(wins|draw)$/);
  room.message(K(1), { t: 'start' });
  assert.equal(entries().length, 2);
  assert.match(entries()[1].lines[0], /^0\.0 here: p1, p2; game 2 play/);
  room.message(K(2), { t: 'leave' });
  assert.equal(T.last(K(1)).players[1].online, false);
  room.offline(K(2)); // the connection closes right after
  assert.match(last(1), /p2 left$/);
  room.join(K(2), { name: 'Bob' });
  assert.match(entries()[2].lines[0], /game 2 play/);
  room.message(K(1), { t: 'lobby' });
  assert.match(last(2), /p1 ended the game$/);
  room.message(K(1), { t: 'kick', id: 'p2' });
  assert.equal(entries().length, 4);
  room.message(K(1), { t: 'log' });
  const sent = T.got[K(1)].at(-1);
  assert.equal(sent.entries.length, 4);
  assert.ok(!/Ann|Bob|key/.test(JSON.stringify(sent)), 'no names or keys');
  assert.deepEqual(new Room({ send() {}, save() {} }, T.saved).logs.toJSON(), room.logs.toJSON());
});

test('room: the host chooses who goes first', () => {
  const T = table(), { room } = T;
  room.join(K(1), { create: true });
  room.join(K(2), {});
  room.message(K(2), { t: 'first', id: 'p2' });
  assert.equal(room.pick, null, 'only the host chooses');
  room.message(K(1), { t: 'first', id: 'p9' });
  assert.equal(room.pick, null, 'only someone in the room');
  for (const [id, seat] of [['p2', 1], ['p1', 0]]) {
    room.message(K(1), { t: 'first', id });
    assert.equal(T.last(K(2)).pick, id);
    room.message(K(1), { t: 'start' });
    assert.equal(room.game.turn, seat);
    finish(room);
    room.message(K(1), { t: 'start' });
    assert.equal(room.game.turn, 1 - seat, 'a rematch swaps');
    room.message(K(1), { t: 'lobby' });
  }
  room.message(K(1), { t: 'first', id: null });
  const seen = new Set();
  for (let i = 0; i < 60; i++) { room.message(K(1), { t: 'start' }); seen.add(room.game.turn); room.message(K(1), { t: 'lobby' }); }
  assert.equal(seen.size, 2, 'random reaches both');
  room.message(K(1), { t: 'first', id: 'p2' });
  room.message(K(1), { t: 'kick', id: 'p2' });
  room.join(K(3), {});
  assert.equal(T.last(K(1)).pick, null, 'back to random when they go');
});

test('room: only the host changes the rules, and only between games', () => {
  const T = table(), { room } = T;
  room.join(K(1), { create: true });
  room.join(K(2), {});
  assert.deepEqual(room.setup, { size: 4, gravity: true });
  room.message(K(2), { t: 'setup', size: 5, gravity: false });
  for (const bad of [{ size: 3, gravity: true }, { size: 5 }, { size: '5', gravity: true }]) room.message(K(1), { t: 'setup', ...bad });
  assert.deepEqual(room.setup, { size: 4, gravity: true });
  room.message(K(1), { t: 'setup', size: 5, gravity: false });
  assert.deepEqual(T.last(K(2)).setup, { size: 5, gravity: false });
  room.message(K(1), { t: 'start' });
  assert.deepEqual([room.game.size, room.game.gravity, room.game.cells.length], [5, false, 125]);
  room.message(K(1), { t: 'setup', size: 4, gravity: true });
  assert.equal(room.setup.size, 5);
});

test('room: debug log records moves without names, for the host only', () => {
  const T = table(), { room } = T;
  room.join(K(1), { create: true, name: 'Ann', debug: true });
  room.join(K(2), { name: 'Bob' });
  room.message(K(1), { t: 'first', id: 'p1' });
  room.message(K(1), { t: 'start' });
  room.message(K(1), { t: 'play', no: 1, cell: 63 });
  room.message(K(2), { t: 'swap', no: 1 });
  room.message(K(2), { t: 'log' });
  assert.ok(!T.got[K(2)].some(m => m.t === 'log'));
  room.message(K(1), { t: 'log' });
  const log = T.got[K(1)].at(-1).entries.flatMap(e => e.lines).join('\n');
  assert.match(log, /p1 plays 1-4-4/);
  assert.match(log, /p2 takes over/);
  assert.doesNotMatch(log, /Ann|Bob|key/);
});

test('every random name fits the rules for names', () => {
  for (const a of FIRST) for (const b of SECOND) assert.equal(cleanName(a + b), a + b);
  assert.equal(new Set(FIRST).size * new Set(SECOND).size, FIRST.length * SECOND.length);
  assert.ok(new Set(Array.from({ length: 50 }, randomName)).size > 30);
});

test('room: a bot takes the open seat, and gives it up to a person', () => {
  const T = table(), { room } = T;
  room.join(K(1), { create: true });
  room.message(K(1), { t: 'addbot' });
  room.message(K(1), { t: 'addbot' });
  assert.equal(room.players.length, 2);
  for (const level of [0, 6, 2.5, '3']) room.message(K(1), { t: 'level', level });
  assert.equal(room.level, 3);
  room.message(K(1), { t: 'level', level: 5 });
  room.message(K(1), { t: 'first', id: 'p2' });
  room.message(K(1), { t: 'start' });
  assert.equal(room.game.turn, 1);
  room.message(K(1), { t: 'play', no: 1, cell: 0 });
  assert.equal(room.game.moves, 0, 'not the person\u2019s turn');
  room.message(K(1), { t: 'play', no: 1, cell: 0, bot: true });
  room.message(K(1), { t: 'play', no: 1, cell: 1, bot: true });
  assert.equal(room.game.moves, 1, 'the bot plays only on its own turn');
  assert.deepEqual([T.last(K(1)).level, T.last(K(1)).players[1].bot], [5, true]);
  assert.ok(!JSON.stringify(T.got).includes('bot-'), 'its key stays private');
  room.offline(K(1));
  assert.equal(room.host, undefined, 'a bot never hosts');
  room.join(K(1), {});
  assert.equal(room.join(K(2), {}), 'playing');
  room.message(K(1), { t: 'lobby' });
  assert.equal(room.join(K(2), {}), null);
  assert.deepEqual(room.players.map(p => !!p.bot), [false, false]);
  room.message(K(2), { t: 'play', no: 1, cell: 5, bot: true });
});

test('room: the host can set each bot trait, and levels are presets', () => {
  const { room } = table();
  room.join(K(1), { create: true });
  room.message(K(1), { t: 'addbot' });
  const set = (id, value) => room.message(K(1), { t: 'trait', id, value });
  assert.equal(levelOf(room.traits), 3);
  for (const [id, v] of [['ahead', 0], ['ahead', 9], ['ahead', '2'], ['swap', 33], ['nope', 5]]) set(id, v);
  assert.deepEqual(room.traits, preset(3));
  set('diagonal', 10);
  assert.deepEqual([levelOf(room.traits), room.level, room.traits.diagonal], [0, 3, 10]);
  for (const x of TRAITS) set(x.id, preset(5)[x.id]);
  assert.deepEqual([levelOf(room.traits), room.level], [5, 5]);
  room.message(K(1), { t: 'level', level: 2 });
  assert.deepEqual(room.traits, preset(2));
  const { traits, ...old } = JSON.parse(JSON.stringify(room));
  assert.deepEqual(new Room({ send() {}, save() {} }, old).traits, preset(2), 'rooms from before traits');
});

test('bot: legal with every trait at either end', () => {
  const ends = [Object.fromEntries(TRAITS.map(x => [x.id, x.min])), Object.fromEntries(TRAITS.map(x => [x.id, x.max]))];
  for (const x of TRAITS) ends.push({ ...preset(3), [x.id]: x.min }, { ...preset(3), [x.id]: x.max });
  for (const opt of OPTIONS) for (const traits of ends) {
    const g = start(opt);
    for (let k = 0; k < 10 && g.phase === 'play'; k++) {
      const m = think({ game: g, lines: linesOf(g.size), traits, seed: k, ms: 8 });
      assert.ok(m.swap ? swap(g, g.seats[g.turn]) : play(g, g.seats[g.turn], m.cell));
    }
  }
});

test('bot: legal at every level, and the strong ones never miss a win or a block', () => {
  for (const opt of OPTIONS) for (const level of [1, 2, 3, 4, 5]) {
    const g = start(opt);
    for (let k = 0; k < 14 && g.phase === 'play'; k++) {
      const m = think({ game: g, lines: linesOf(g.size), traits: preset(level), seed: 9, ms: 25 }), wins = who => free(g).filter(i => { const to = landing(g, i); return linesOf(g.size).some(l => l.includes(to) && l.every(x => x === to || g.cells[x] === who)); }).map(i => landing(g, i));
      if (level === 5 && !m.swap) {
        if (wins(g.turn).length) assert.ok(wins(g.turn).includes(m.cell));
        else if (wins(1 - g.turn).length) assert.ok(wins(1 - g.turn).includes(m.cell));
      }
      assert.ok(m.swap ? swap(g, g.seats[g.turn]) : play(g, g.seats[g.turn], m.cell));
    }
  }
});

test('odd messages do no harm', () => {
  const { room } = table();
  room.join(K(1), { create: true });
  room.join(K(2), {});
  room.message(K(1), { t: 'start' });
  for (const m of [null, 5, {}, { t: 'x' }, { t: 'play' }, { t: 'play', no: 1, cell: {} }, { t: 'swap' }, { t: 'level' }, { t: 'trait' }, { t: 'trait', id: '__proto__', value: 1 }, { t: 'play', bot: true }, { t: 'swap', no: 1 }, { t: 'setup' }, { t: '__proto__' }, { t: 'kick' }]) for (const k of [K(1), K(2), K(9)]) room.message(k, m);
  assert.equal(room.game.last, null);
  assert.equal(cleanName({}), '');
});

test('the page carries the tag of its current files', () => {
  assert.equal(readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8'), stamped(), 'run npm run stamp');
});

test('every text the page asks for exists, in every language', () => {
  const app = readFileSync(new URL('../docs/app.js', import.meta.url), 'utf8');
  const asked = [...app.matchAll(/\bt\(([^)]*)/g)].flatMap(m => [...m[1].split(',')[0].replace(/^.*\?/, '').matchAll(/'(\w+)'/g)].map(x => x[1])).filter(k => !k.endsWith('_'));
  assert.ok(asked.length > 60);
  const text = readFileSync(new URL('../docs/strings.js', import.meta.url), 'utf8').split("'zh-Hant': {");
  const keys = [...text[0].matchAll(/(?<=[{,\s])(\w+): (?=['[{])/g)].map(m => m[1]).filter(k => !['en', ...TRAITS.map(x => x.id)].includes(k) || k === 'swap');
  const holes = s => (JSON.stringify(s).match(/\{\w+\}/g) ?? []).sort().join();
  const shape = s => (typeof s === 'string' ? 1 : Object.entries(s).map(([k, v]) => [k, shape(v)]));
  for (const k of new Set([...asked, ...keys.filter(k => k !== 'swap')])) {
    setLanguage('en', false);
    const en = t(k);
    assert.notEqual(en, k, k);
    for (const tag of Object.keys(LANGUAGES).slice(1)) {
      setLanguage(tag, false);
      if (!['title', 'most'].includes(k)) assert.notDeepEqual(t(k), en, `${k} is not translated, ${tag}`);
      assert.equal(holes(t(k)), holes(en), `${k}, ${tag}`);
      assert.deepEqual(shape(t(k)), shape(en), `${k}, ${tag}`);
    }
  }
  setLanguage('en', false);
  assert.deepEqual(['zh-TW', 'zh', 'ja-JP', 'en-GB', 'fr'].map(matchLanguage), ['zh-Hant', 'zh-Hant', 'ja', 'en', null]);
});

test('change log: newest first, complete in every language, with builds', () => {
  const dates = CHANGES.map(c => c.date);
  assert.deepEqual(dates, [...new Set(dates)].sort().reverse());
  for (const x of CHANGES.flatMap(c => c.items)) {
    for (const tag of Object.keys(LANGUAGES)) assert.ok(x[tag], x.en + ' ' + tag);
    assert.match(x.build, /^[0-9a-f]{7}$/, x.en + ': run `npm run stamp`');
  }
});
