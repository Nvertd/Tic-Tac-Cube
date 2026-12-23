// The referee: one Room per game code, run by the Cloudflare Durable Object.
import { newGame, play, swap, spot, PLAYERS, SIZES } from './game.js';
import { randomName } from './names.js';
import { levelOf, preset, validTrait } from './traits.js';
import { DebugLog } from './debuglog.js';

export const NAME_MAX = 12;
// English letters and digits only.
export const cleanName = s => (typeof s === 'string' ? s.replace(/[^A-Za-z0-9]/g, '').slice(0, NAME_MAX) : '');
const cleanAvatar = s =>
  typeof s === 'string' && s.length < 40000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : '';

export class Room {
  // send(key, message) delivers to one player; save(data) persists the room.
  constructor({ send, save }, data) {
    this.send = send;
    this.save = save;
    this.players = data?.players ?? []; // key is private to its owner; id is public
    this.owner = data?.owner ?? null; // who created the room
    this.game = data?.game ?? null;
    this.nextId = data?.nextId ?? 1;
    this.nextNo = data?.nextNo ?? 1;
    this.first = data?.first ?? null; // who started the last game
    this.pick = data?.pick ?? null; // player id the host chose to go first, or null for random
    this.setup = data?.setup ?? { size: 4, gravity: true }; // chosen by the host in the room
    this.level = data?.level ?? 3; // the last level chosen for a bot, 1 to 5
    this.traits = data?.traits ?? preset(this.level); // what the bot plays by
    this.debug = data?.debug ?? false;
    this.logs = new DebugLog(() => this.summary(), data?.logs);
  }

  toJSON() {
    const { players, owner, game, nextId, nextNo, first, pick, setup, level, traits, debug } = this;
    return { players, owner, game, nextId, nextNo, first, pick, setup, level, traits, debug, logs: this.logs.toJSON() };
  }

  // Debug mode only. Players appear as p1, p2... and never by name.
  log(text) {
    if (this.debug) this.logs.add(text);
  }
  // The first line of every log entry. The board is one letter per place, layer 1 first.
  summary() {
    const g = this.game, who = this.players.map(p => p.id + (p.bot ? ' bot' : p.online ? '' : ' offline')).join(', ');
    if (!g) return `here: ${who}; no game`;
    const board = g.cells.map(c => (c === null ? '.' : 'XO'[c])).join('').match(new RegExp(`.{${g.size ** 2}}`, 'g')).join(' ');
    return `here: ${who}; game ${g.no} ${g.phase}, size ${g.size}, gravity ${g.gravity ? 'on' : 'off'}, X=${g.seats[0]} O=${g.seats[1]}, turn ${g.seats[g.turn]}, board ${board}`;
  }

  // Returns an error code, or null when the player is in.
  join(key, msg) {
    if (typeof key !== 'string' || key.length < 16 || key.length > 64) return 'bad';
    let p = this.players.find(x => x.key === key);
    if (!p) {
      if (msg.create ? this.players.length : !this.players.length) return msg.create ? 'taken' : 'missing';
      if (this.game) return 'playing';
      if (this.players.length >= PLAYERS) {
        // A bot gives up its seat; otherwise whoever has been away longest does.
        const away = this.players.find(x => x.bot) ?? this.players.filter(x => !x.online).sort((a, b) => (a.leftAt ?? 0) - (b.leftAt ?? 0))[0];
        if (!away) return 'full';
        this.players = this.players.filter(x => x !== away);
        this.log(away.id + ' replaced');
      }
      p = { key, id: 'p' + this.nextId++, online: true };
      if (msg.create) {
        this.owner = key;
        this.debug = msg.debug === true;
      }
      this.players.push(p);
      this.log(p.id + ' join');
    } else this.log(p.id + ' rejoin');
    p.online = true;
    delete p.leftAt;
    this.setProfile(p, msg);
    this.push();
    this.sendAvatars();
    return null;
  }

  setProfile(p, msg) {
    p.name = cleanName(msg.name) || p.name || randomName();
    p.avatar = cleanAvatar(msg.avatar);
  }

  offline(key) {
    const p = this.players.find(x => x.key === key);
    if (!p || !p.online) return;
    p.online = false;
    p.leftAt = Date.now();
    this.log(p.id + ' offline');
    this.push();
  }

  // Left on purpose, which ends the log entry. Losing the connection or reloading doesn't.
  left(p) {
    p.online = false;
    p.leftAt = Date.now();
    this.log(p.id + ' left');
    this.logs.end();
  }

  // The owner while they are here, otherwise whoever is.
  get host() {
    return this.players.find(p => p.online && p.key === this.owner) ?? this.players.find(p => p.online && !p.bot);
  }

  // Nobody can move until both players are here.
  get paused() {
    return this.players.filter(p => p.online).length < PLAYERS;
  }

  message(key, msg) {
    let p = this.players.find(x => x.key === key);
    if (!p || !msg || p.bot) return;
    const isHost = p === this.host, g = this.game;
    // Bots think in the host's browser, so the host sends their moves.
    if (msg.bot && isHost && (msg.t === 'play' || msg.t === 'swap')) p = this.players.find(x => x.bot) ?? p;
    switch (msg.t) {
      case 'play':
        if (!g || this.paused || msg.no !== g.no || !play(g, p.id, msg.cell)) return;
        this.log(`${p.id} plays ${spot(g.size, g.last)}${g.phase === 'over' ? g.line ? ', wins' : ', draw' : ''}`);
        if (g.phase === 'over') this.logs.end();
        break;
      case 'swap':
        if (!g || this.paused || msg.no !== g.no || !swap(g, p.id)) return;
        this.log(p.id + ' takes over the first piece');
        for (const x of this.players) if (x !== p && !x.bot) this.send(x.key, { t: 'notice', code: 'swap', name: p.name });
        break;
      case 'profile':
        this.setProfile(p, msg);
        this.sendAvatars();
        break;
      case 'start': {
        if (!isHost || this.paused || (g && g.phase !== 'over')) return;
        // From the room the host's choice counts. Rematches take turns. Marks stay the same.
        const ids = this.players.map(x => x.id), chosen = ids.indexOf(this.pick);
        const start = g ? 1 - ids.indexOf(this.first) : chosen >= 0 ? chosen : crypto.getRandomValues(new Uint8Array(1))[0] % PLAYERS;
        this.first = ids[start];
        this.game = newGame(ids, start, this.nextNo++, this.setup);
        this.log(`game ${this.game.no}, size ${this.setup.size}, gravity ${this.setup.gravity ? 'on' : 'off'}, ${this.players.some(x => x.bot) ? `bot ${levelOf(this.traits) ? 'level ' + this.level : JSON.stringify(this.traits)}, ` : ''}${ids[start]} first`);
        break;
      }
      case 'first':
        if (!isHost || g || (msg.id !== null && !this.players.some(x => x.id === msg.id))) return;
        this.pick = msg.id;
        break;
      case 'setup':
        if (!isHost || g || !SIZES.includes(msg.size) || typeof msg.gravity !== 'boolean') return;
        this.setup = { size: msg.size, gravity: msg.gravity };
        break;
      case 'addbot': {
        if (!isHost || g || this.players.length >= PLAYERS) return;
        const id = 'p' + this.nextId++;
        const bot = { key: 'bot-' + crypto.randomUUID(), id, bot: true, online: true, avatar: '' };
        do bot.name = randomName(); while (this.players.some(x => x.name === bot.name));
        this.players.push(bot);
        this.log(id + ' bot added');
        break;
      }
      case 'level':
        if (!isHost || g || !Number.isInteger(msg.level) || msg.level < 1 || msg.level > 5) return;
        this.level = msg.level;
        this.traits = preset(msg.level);
        break;
      case 'trait':
        if (!isHost || g || !validTrait(msg.id, msg.value)) return;
        this.traits = { ...this.traits, [msg.id]: msg.value };
        this.level = levelOf(this.traits) || this.level;
        break;
      case 'lobby':
        if (!isHost || !g) return;
        this.game = null;
        this.log(p.id + (g.phase === 'over' ? ' back to room' : ' ended the game'));
        if (g.phase !== 'over') this.logs.end(); // a finished game has already ended its entry
        for (const x of this.players) if (x !== p && x.online && !x.bot) this.send(x.key, { t: 'notice', code: g.phase === 'over' ? 'back' : 'ended', name: p.name });
        break;
      case 'kick': {
        const who = this.players.find(x => x.id === msg.id);
        if (!isHost || g || !who || who === p) return;
        this.players = this.players.filter(x => x !== who);
        if (who.key === this.owner) this.owner = p.key; // removed for good, so the room changes hands
        this.send(who.key, { t: 'error', code: 'removed' });
        this.log('removed ' + who.id);
        if (!who.bot && who.online) this.logs.end();
        break;
      }
      case 'leave':
        this.left(p);
        break;
      case 'note': // device details and errors reported by a player's browser
        if (typeof msg.text === 'string') this.log(`${p.id} ${msg.text.replace(/\s+/g, ' ').slice(0, 180)}`);
        return;
      case 'log':
        if (isHost && this.debug) this.send(key, { t: 'log', entries: this.logs.entries });
        return;
      default:
        return;
    }
    this.push();
  }

  push() {
    this.save(this.toJSON());
    const players = this.players.map(({ id, name, online, bot }) => ({ id, name, online, bot }));
    for (const p of this.players) if (p.online && !p.bot) {
      this.send(p.key, { t: 'state', you: p.id, host: this.host?.id, debug: this.debug, setup: this.setup, level: this.level, traits: this.traits, players, pick: this.players.some(x => x.id === this.pick) ? this.pick : null, game: this.game });
    }
  }

  // Pictures are bulky, so they travel only when someone joins or changes one.
  sendAvatars() {
    const avatars = Object.fromEntries(this.players.map(p => [p.id, p.avatar]));
    for (const p of this.players) if (p.online && !p.bot) this.send(p.key, { t: 'avatars', avatars });
  }
}
