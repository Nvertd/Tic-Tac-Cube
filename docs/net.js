// Connection to the game server: connect(options) -> { send(message), close() }
// with onMessage(message) and onStatus('open' | 'lost') callbacks.
import { WORKER_URL } from './config.js';

// Raise this whenever the messages between page and server change.
export const VERSION = 1;

// A plain list of what happened while connecting. It never contains names, keys
// or network addresses, so it is safe to paste into a chat.
// stage: 0 nothing yet, 1 server reached, 2 joined the room.
export const trace = { lines: [], stage: 0, tries: 0, onChange: null, began: Date.now() };
function note(text) {
  trace.lines.push(`${((Date.now() - trace.began) / 1000).toFixed(1)}s ${text}`);
  if (trace.lines.length > 120) trace.lines.shift();
  trace.onChange?.();
}
function stage(n) {
  trace.stage = n;
  trace.onChange?.();
}

const PING_MS = 4000;
const DEAD_MS = 20000;
const RETRY_MS = 2000;
// Browsers slow down timers in background tabs, which would drop the connection
// whenever a player looks at another window for a while. Timers inside a worker keep time.
const jobs = new Map();
let nextJob = 1;
const clock = new Worker(URL.createObjectURL(new Blob([`
  const ids = {};
  onmessage = ({ data: [id, ms, repeat] }) => {
    if (ms == null) { clearTimeout(ids[id]); clearInterval(ids[id]); delete ids[id]; }
    else ids[id] = (repeat ? setInterval : setTimeout)(() => postMessage(id), ms);
  };`], { type: 'text/javascript' })));
clock.onmessage = ({ data: id }) => jobs.get(id)?.();
function timer(fn, ms, repeat) {
  const id = nextJob++;
  const cancel = () => { if (jobs.delete(id)) clock.postMessage([id]); };
  jobs.set(id, repeat ? fn : () => { jobs.delete(id); fn(); });
  clock.postMessage([id, ms, repeat]);
  return cancel;
}
const later = (fn, ms) => timer(fn, ms, false);
const every = (fn, ms) => timer(fn, ms, true);

const roomUrl = code => new URL('/room/' + code, WORKER_URL || location.href);

// How many players are in a room right now, or null when that cannot be known.
export async function playersHere(code) {
  try {
    const { here } = await (await fetch(roomUrl(code), { cache: 'no-store' })).json();
    return Number.isInteger(here) ? here : null;
  } catch { return null; }
}

export function connect({ code, key, profile, create, debug, onMessage, onStatus }) {
  const url = roomUrl(code);
  url.protocol = url.protocol.replace('http', 'ws');
  let ws, seen, closed = false, retry;

  const again = () => {
    if (closed) return;
    onStatus('lost');
    retry?.();
    retry = later(open, RETRY_MS);
  };
  const open = () => {
    if (closed) return;
    retry?.();
    seen = Date.now();
    trace.tries++;
    stage(0);
    note(`attempt ${trace.tries}`);
    const mine = ws = new WebSocket(url);
    ws.onopen = () => {
      if (mine !== ws) return;
      note('server reached');
      stage(1);
      mine.send(JSON.stringify({ t: 'hello', key, create, debug, v: VERSION, ...profile() }));
    };
    ws.onmessage = e => {
      if (mine !== ws || closed) return;
      seen = Date.now();
      if (e.data === 'pong') return;
      const msg = JSON.parse(e.data);
      if (msg.t === 'state') {
        if (trace.stage !== 2) { note('joined'); stage(2); onStatus('open'); }
        create = false;
      }
      onMessage(msg);
    };
    ws.onclose = e => { if (mine === ws) { note(`server connection closed, code ${e.code}`); again(); } };
  };
  open();

  const drop = () => { const old = ws; ws = { readyState: 3, close() {} }; old.close(); again(); };
  const stopBeat = every(() => {
    if (ws.readyState === 1) ws.send('ping');
    if (Date.now() - seen > DEAD_MS) { note(`no reply for ${DEAD_MS / 1000}s, starting over`); drop(); }
  }, PING_MS);
  // A phone that wakes up may hold a dead connection, so check it straight away.
  const wake = () => {
    if (document.hidden || closed) return;
    if (ws.readyState === 1) {
      const asked = Date.now(), mine = ws;
      ws.send('ping');
      setTimeout(() => { if (!closed && mine === ws && seen < asked) drop(); }, 3000);
    }
    else if (ws.readyState === 3) open(); // do not wait for the next try
  };
  document.addEventListener('visibilitychange', wake);

  return {
    send: msg => ws.readyState === 1 && ws.send(JSON.stringify(msg)),
    close() {
      closed = true;
      stopBeat();
      retry?.();
      document.removeEventListener('visibilitychange', wake);
      ws.close();
    },
  };
}
