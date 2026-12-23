import { PLAYERS, SIZES, canSwap, cellAt, landing, linesOf, placeOf, spot } from './game.js';
import { cellOn, createCube, DROP_MS } from './cube.js';
import { connect, playersHere, trace, VERSION } from './net.js';
import { barShowing, keepBarShrunk } from './addressbar.js';
import { quickTips } from './tips.js';
import { LANGUAGES, language, setLanguage, t } from './strings.js';
import { CHANGES } from './changes.js';
import { randomName } from './names.js';
import { GAMES_URL, LOG_BRANCH, REPORT_REPO } from './config.js';
import { cleanName, NAME_MAX } from './room.js';
import { levelOf, preset, TRAITS } from './traits.js';
import { entryName, githubLink, logFile } from './debuglog.js';
import qrcode from './vendor/qrcode.js';

const BUILD = document.querySelector('meta[name=build]')?.content || 'unknown'; // changes with every update
const $app = document.getElementById('app');
const store = {
  get(k) { try { return localStorage.getItem('tic-tac-cube:' + k) ?? ''; } catch { return ''; } },
  set(k, v) { try { localStorage.setItem('tic-tac-cube:' + k, v); } catch {} },
};

// el('button.btn', { onclick }, child, ...) builds DOM. Text is never parsed as HTML.
function el(spec, props = {}, ...kids) {
  const [tag, ...cls] = spec.split('.');
  const e = document.createElement(tag || 'div');
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
}

const TOAST_MS = 2400;
const toasts = []; // shown one after another, so none is lost
function toast(text) {
  if (toasts.includes(text) || toasts.length > 5) return;
  toasts.push(text);
  if (toasts.length === 1) nextToast();
}
function nextToast() {
  const e = document.getElementById('toast');
  if (!toasts.length) return;
  e.textContent = toasts[0];
  e.classList.add('show');
  setTimeout(() => {
    e.classList.remove('show');
    setTimeout(() => { toasts.shift(); nextToast(); }, 500);
  }, TOAST_MS);
}

quickTips();

// ---- Icons and marks -------------------------------------------------------
const icon = path => {
  const s = el('span.icon', { ariaHidden: 'true' });
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  return s;
};
const BOOK = '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.300c-.7.4-1 .9-1 1.700M12 17v.01"/>';
const COPY = '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>';
const SIGNAL = '<path d="M2.5 9a14 14 0 0 1 19 0M6 12.8a9 9 0 0 1 12 0M9.3 16.4a4.2 4.2 0 0 1 5.4 0M12 20v.01"/>';
const CROSS = '<path d="M6 6l12 12M18 6L6 18"/>';
const DICE = '<rect x="4" y="4" width="16" height="16" rx="3.500"/><path d="M9 9v.01M15 9v.01M12 12v.01M9 15v.01M15 15v.01"/>';
const SLIDERS = '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>';
const STOP = '<circle cx="12" cy="12" r="9"/><rect x="9" y="9" width="6" height="6" rx=".5"/>';
const PEN = '<path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19z"/>', CROWN = '<path d="M4 18h16M4.5 14.5 3 6.5l5 3.5 4-6 4 6 5-3.5-1.5 8z"/>';
const HOUSE = '<path d="M3.500 11.500 12 4l8.500 7.500M6 9.500V20h12V9.500M10 20v-5.500h4V20"/>';
const HISTORY = '<path d="M3.500 12a8.500 8.500 0 1 0 2.800-6.300L3.500 8.200M3.500 3.500v4.700h4.700M12 7.500V12l3 2"/>';
const ROBOT = '<path d="M12 8V4.500M9.500 13v1M14.500 13v1M2.500 12v3M21.500 12v3"/><rect x="5.500" y="8" width="13" height="11" rx="2.500"/>';
// A hand that swipes up, leaving a trail.
const SWIPE = '<svg viewBox="0 0 96 120"><path class="trail" pathLength="1" d="M42 92V22"/><path class="tipend" d="M30 32 42 20l12 12"/><g class="hand"><path d="M36 78V50a6 6 0 0 1 12 0v18l17 4.500a8 8 0 0 1 5.800 9.300L67.500 97a10 10 0 0 1-9.800 8H45a12 12 0 0 1-9.600-4.800L24.500 86a5.500 5.500 0 0 1 8.200-7.300z"/></g></svg>';
const EXPAND = '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', SHRINK = '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>';
const DOWN = '<path d="M6 9.500l6 6 6-6"/>';
const EXIT = '<path d="M14 4H6v16h8M11 12h10M17.5 8.5 21 12l-3.5 3.5"/>', BUG = '<path d="M8 9a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0zM4 8l4 2M20 8l-4 2M3.5 13H8M16 13h4.5M4 19l4-2M20 19l-4-2"/>';
// Words on wide screens, icons on phones.
const tool = (path, label, onclick, cls = '') => el('button.link.tool' + cls, { onclick, title: label, ariaLabel: label }, icon(path), el('span.word', {}, label));
const SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>', MOON = '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.500z"/>';


// X is 0 and O is 1. The strokes draw themselves when a mark first appears.
function mark(who, cls = '') {
  const s = el('span.mark.m' + who + cls, { ariaHidden: 'true' });
  s.innerHTML = '<svg viewBox="0 0 24 24">' + (who === 0
    ? '<path pathLength="1" d="M5.5 5.5l13 13"/><path pathLength="1" d="M18.5 5.5l-13 13"/>'
    : '<circle pathLength="1" cx="12" cy="12" r="7" transform="rotate(-90 12 12)"/>') + '</svg>';
  return s;
}

// ---- 3D ---------------------------------------------------------------------
let cube = null; // the one 3D view on screen, if any
function putCube(host, options) {
  cube?.destroy();
  return cube = createCube(host, options);
}
// The cube on the home page: a finished diagonal, turning slowly. Dragging turns it by hand.
function showpiece() {
  const box = el('.showpiece', { ariaHidden: 'true' }), n = 4, cells = Array(n ** 3).fill(null);
  for (let i = 0; i < n; i++) cells[cellAt(n, i, i, i)] = 0;
  for (const [l, r, c] of [[0, 0, 3], [0, 3, 1], [1, 3, 1], [0, 2, 2], [1, 0, 3], [2, 1, 0], [3, 3, 0]]) cells[cellAt(n, l, r, c)] = 1;
  putCube(box, { turntable: true })?.update({ size: n, cells });
  cube?.spin(.012);
  return box;
}

// ---- Full screen -----------------------------------------------------------
// iPhones can't show a page full screen; there, swipeTip helps instead. Opened from the Home
// Screen there are no browser bars, so no button either.
const page = document.documentElement;
const goFull = page.requestFullscreen ?? page.webkitRequestFullscreen, fullNow = () => !!(document.fullscreenElement ?? document.webkitFullscreenElement);
const canFull = !!goFull && !/iPhone|iPod/.test(navigator.userAgent) && !!(document.fullscreenEnabled ?? document.webkitFullscreenEnabled);
const isApp = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches; // opened from the Home Screen
function fullButton() {
  if (isApp || !canFull) return null;
  const b = el('button.link.iconbtn.full', { type: 'button', onclick: async () => {
    try { await (fullNow() ? (document.exitFullscreen ?? document.webkitExitFullscreen).call(document) : goFull.call(page, { navigationUI: 'hide' })); } catch {}
  } });
  paintFull(b);
  return b;
}
function paintFull(b) {
  b.replaceChildren(icon(fullNow() ? SHRINK : EXPAND));
  b.title = b.ariaLabel = t(fullNow() ? 'fullExit' : 'full');
}
for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, () => document.querySelectorAll('.full').forEach(paintFull));
const GLOBE = '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5.5 5.5 5.5 12.5 0 18M12 3c-5.5 5.5-5.5 12.5 0 18"/>';
// Opens a short list of languages. Choosing one redraws the page in place.
function languageButton() {
  const box = el('.language');
  const close = () => { box.querySelector('.menu')?.remove(); b.ariaExpanded = 'false'; removeEventListener('pointerdown', outside, true); removeEventListener('keydown', escape); };
  const outside = e => { if (!box.contains(e.target)) close(); };
  const escape = e => { if (e.key === 'Escape') { close(); b.focus(); } };
  const b = el('button.link.iconbtn', { type: 'button', title: t('language'), ariaLabel: t('language'), ariaHasPopup: 'true', ariaExpanded: 'false', onclick: () => {
    if (box.querySelector('.menu')) return close();
    box.append(el('.menu', {}, Object.entries(LANGUAGES).map(([tag, name]) => el('button', { type: 'button', lang: tag, ariaPressed: String(tag === language()), onclick: () => {
      close();
      setLanguage(tag);
      redrawAll();
    } }, name))));
    b.ariaExpanded = 'true';
    addEventListener('pointerdown', outside, true);
    addEventListener('keydown', escape);
  } }, icon(GLOBE));
  box.append(b);
  return box;
}
// Builds the page again, with the game open at the same view as before.
function redrawAll() {
  if (!state) return home();
  const was = table;
  if (was) { was.closeTip?.(); clearTimeout(was.back); clearTimeout(was.timer); table = null; }
  render();
  if (!was || !table) return;
  table.closeTip?.(); // it was asked when the game opened
  if (was.hide) { table.hide = true; if (table.result) table.result.hidden = true; }
  if (was.view) look(was.view, was.axis, was.layer);
}

function themeButton() {
  const root = document.documentElement;
  const b = el('button.link.iconbtn', { type: 'button', onclick: () => {
    if (root.dataset.theme === 'light') delete root.dataset.theme; else root.dataset.theme = 'light';
    store.set('theme', root.dataset.theme ?? 'dark');
    cube?.theme();
    paint();
  } });
  const paint = () => {
    const light = root.dataset.theme === 'light';
    b.replaceChildren(icon(light ? MOON : SUN));
    b.title = b.ariaLabel = t(light ? 'toDark' : 'toLight');
    document.querySelector('meta[name=theme-color]').content = light ? '#e9edf3' : '#36393f';
  };
  paint();
  return b;
}

// ---- Profile ---------------------------------------------------------------
const me = { name: cleanName(store.get('name')), avatar: store.get('avatar') };
const HUES = ['#2f59d9', '#a8390f', '#0d7a58', '#7a3fa8', '#8a5a00', '#a32f68'];

function paintAvatar(node, name, src, seed = 0) {
  const sig = name + '|' + src;
  if (node.sig === sig) return node;
  node.sig = sig;
  node.style.backgroundImage = src ? `url("${src}")` : '';
  node.style.backgroundColor = HUES[seed % HUES.length];
  node.textContent = src ? '' : [...(name || '?')][0].toUpperCase();
  return node;
}

async function shrinkPicture(file) { // center crop to 128 px so it is quick to share
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const s = Math.min(img.naturalWidth, img.naturalHeight), size = 128;
    const c = el('canvas', { width: size, height: size }), x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, size, size);
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/jpeg', 0.82);
  } finally { URL.revokeObjectURL(url); }
}

function profileFields(draft) {
  const av = el('.avatar');
  const clear = el('button.link.muted', { type: 'button', onclick: () => { draft.avatar = ''; paint(); } }, t('removePicture'));
  const paint = () => { paintAvatar(av, draft.name, draft.avatar); clear.hidden = !draft.avatar; };
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
    if (!file.files[0]) return;
    try { draft.avatar = await shrinkPicture(file.files[0]); paint(); draft.changed?.(); } catch { toast(t('err_picture')); }
    file.value = '';
  } });
  const name = el('input.field', { value: draft.name, placeholder: t('namePlaceholder'), autocomplete: 'nickname', oninput: e => !e.isComposing && tidy(), oncompositionend: () => tidy() });
  name.setAttribute('aria-describedby', 'name-rule');
  const tidy = () => {
    const ok = cleanName(name.value);
    rule.classList.toggle('hit', ok !== name.value);
    if (ok !== name.value) name.value = ok;
    draft.name = ok;
    paint();
    draft.changed?.();
  };
  const rule = el('small', { id: 'name-rule' }, t('nameRule', { n: NAME_MAX }));
  paint();
  return el('div', {}, el('.me', {},
    el('button.pic', { type: 'button', ariaLabel: t('changePicture'), title: t('changePicture'), onclick: () => file.click() }, av),
    el('label', {}, t('yourName'), el('span.namebox', {}, name,
      el('button.reroll', { type: 'button', title: t('randomName'), ariaLabel: t('randomName'), onclick: () => { name.value = randomName(); tidy(); } }, icon(DICE))), rule), file), clear);
}
const saveMe = d => { me.name = d.name.trim(); me.avatar = d.avatar; for (const s of ['', mySlot]) { store.set('name' + s, me.name); store.set('avatar' + s, me.avatar); } };
const profile = () => ({ name: me.name, avatar: me.avatar });

function dialog(...kids) {
  const d = el('dialog', { onclose: () => d.remove(), onclick: e => { if (e.target === d) d.close(); } }, el('div', {}, kids.map(k => typeof k === 'function' ? k(() => d.close()) : k)));
  d.tabIndex = -1;
  document.body.append(d);
  d.showModal();
  d.focus({ preventScroll: true }); // otherwise the browser jumps to the first button, often at the bottom
  d.scrollTop = 0;
  return d;
}
function editProfile() {
  const draft = { ...me };
  dialog(el('h2', {}, t('profile')), profileFields(draft), close => el('.row', {},
    el('button.btn.primary', { onclick: () => { saveMe(draft); net?.send({ t: 'profile', ...profile() }); close(); } }, t('save')),
    el('button.btn', { onclick: close }, t('cancel'))));
}
function credit() {
  const [before, rest] = t('madeBy', { maker: '\u0000', claude: '\u0001' }).split('\u0000'), [mid, end] = rest.split('\u0001');
  return el('p.credit', {}, before, el('strong', {}, 'Nvertd'), mid, el('a', { href: 'https://claude.ai', target: '_blank', rel: 'noopener' }, 'Claude'), end);
}
function howTo() {
  dialog(el('h2', {}, t('howTo')), el('dl', {}, t('rules').map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b)))),
    close => el('.row', {}, el('button.btn.primary', { onclick: close }, t('close'))));
}
// The build number, wherever it shows, with the change log beside it.
const buildLine = (text = `build ${BUILD}`) => el('.build', {}, el('small.muted', {}, text),
  el('button.logbtn', { type: 'button', title: t('changeLog'), ariaLabel: t('changeLog'), onclick: e => { e.currentTarget.closest('dialog')?.close(); changeLog(); } }, icon(HISTORY)));
// A timeline: the date is written once, beside the first change of its day, and so is each build.
function changeLog() {
  const day = new Intl.DateTimeFormat(language(), { year: 'numeric', month: language() === 'en' ? 'short' : 'numeric', day: 'numeric', timeZone: 'UTC' });
  let shown;
  dialog(el('h2', {}, t('changeLog')),
    el('ol.timeline', { tabIndex: 0, ariaLabel: t('changeLog') }, CHANGES.flatMap(c => c.items.map((x, i) => {
      const same = shown === (shown = x.build);
      return el('li', {}, el('.when', {}, !i && el('time', { dateTime: c.date }, day.format(new Date(c.date))), !same && el('small', {}, x.build || '\u2013')), el('span', {}, x[language()]));
    }))),
    close => el('.row', {}, el('button.btn.primary', { onclick: close }, t('close'))));
}

// ---- Identity: survives reloads, but separate tabs are separate players -----
let mySlot = 'x';
async function myKey() {
  const make = slot => {
    let k = store.get('key' + slot);
    if (!k) store.set('key' + slot, k = crypto.randomUUID());
    return k;
  };
  const claim = slot => { mySlot = slot; return make(slot); };
  if (!navigator.locks) return claim(0);
  let hint = '';
  try { hint = sessionStorage.getItem('tic-tac-cube:slot'); } catch {}
  for (const slot of [...new Set([hint || 0, 0, 1, 2, 3, 4, 5, 6, 7].map(Number))]) {
    const got = await new Promise(done => {
      navigator.locks.request('tic-tac-cube-slot-' + slot, { ifAvailable: true }, lock => {
        done(!!lock);
        if (lock) return new Promise(() => {}); // held until this tab closes
      });
    });
    if (got) { try { sessionStorage.setItem('tic-tac-cube:slot', slot); } catch {} return claim(slot); }
  }
  return crypto.randomUUID();
}
const keyReady = myKey();

// ---- Session ---------------------------------------------------------------
let net, state, avatars = {}, code = '', table;
const codeFromLink = () => (location.hash.slice(1).toUpperCase().match(/^[A-Z0-9]{5}$/) ?? [''])[0];
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');

async function enter(room, create, debug) {
  if (!me.name) saveMe({ ...me, name: randomName() });
  code = room;
  Object.assign(trace, { lines: [], stage: 0, tries: 0, began: Date.now(), onChange: null });
  connecting();
  const key = await keyReady;
  if (code !== room) return;
  net?.close();
  net = connect({ code, key, create, debug, profile, onMessage, onStatus: s => { if (s === 'lost' && state) toast(t('reconnecting')); } });
}
// ---- Connection status and report ------------------------------------------
const inApp = () => (navigator.userAgent.match(/\b(Line|FBAN|FBAV|Instagram|MicroMessenger|Discord|Telegram)\b/i) ?? [])[1] ?? (/; wv\)/.test(navigator.userAgent) ? 'app webview' : 'none');
const reportText = () => [
  `Tic Tac Cube connection report`,
  `version ${VERSION}, build ${BUILD}, ${new Date().toISOString()}`,
  `room ${code}, ${state ? 'joined' : 'not joined, reached step ' + trace.stage + ' of 2'}, attempts ${trace.tries}`,
  `online ${navigator.onLine}, network ${navigator.connection?.type ?? navigator.connection?.effectiveType ?? 'unknown'}, in-app browser ${inApp()}`,
  navigator.userAgent, '', ...trace.lines].join('\n');
async function copyReport() {
  try { await navigator.clipboard.writeText(reportText()); toast(t('reportCopied')); } catch { prompt(t('copyReport'), reportText()); }
}
// Opens a new GitHub issue with the report filled in. The link is built when it is
// pressed, so it always holds the latest lines.
function issueUrl() {
  const role = !state ? 'joining' : state.you === state.host ? 'host' : 'player';
  const title = `Connection report: ${role}, room ${code}${state ? '' : `, stuck after step ${trace.stage} of 2`}`;
  const all = reportText().split('\n'), head = all.slice(0, 6);
  let log = all.slice(6);
  const build = () => `https://github.com/${REPORT_REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent('```\n' + [...head, ...log].join('\n') + '\n```\n')}`;
  while (build().length > 7500 && log.length > 1) log = ['(older lines left out)', ...log.slice(log[0].startsWith('(older') ? 2 : 1)]; // GitHub refuses longer addresses
  return build();
}
const sendButton = cls => {
  const a = el('a.btn' + cls, { href: '#', target: '_blank', rel: 'noopener' }, t('sendReport'));
  const fresh = () => { a.href = issueUrl(); };
  a.addEventListener('click', fresh);
  a.addEventListener('auxclick', fresh);
  return a;
};
function connInfo() {
  dialog(el('h2', {}, t('connInfo')), el('p', {}, t('connIntro')), el('pre.log', { tabIndex: 0 }, reportText()), el('p.muted', {}, t('reportNote')),
    close => el('.row', {}, sendButton('.primary'), el('button.btn', { onclick: copyReport }, t('copyReport')), el('button.btn', { onclick: close }, t('close'))));
}
function connecting() {
  const began = Date.now(), steps = ['stepServer', 'stepJoin'].map(k => el('li', {}, t(k)));
  const why = el('p.why', { role: 'status' }), tries = el('p.muted'), log = el('pre.log', { tabIndex: 0 });
  const more = el('details', {}, el('summary', {}, t('details')), log);
  const copy = el('button.btn', { onclick: copyReport }, t('copyReport')), send = sendButton('.primary'), privacy = el('small.muted', {}, t('reportNote'));
  screen(el('.home', {}, el('div.homebox', {}, el('h2', {}, t('connecting')), el('ol.steps', {}, steps), why, tries, more,
    el('.row', {}, send, copy, el('button.btn', { onclick: () => quit() }, t('cancel'))), privacy, buildLine(`v${VERSION} \u00b7 ${BUILD}`))));
  let best = 0; // the furthest any attempt got says most about the cause
  const paint = () => {
    if (!log.isConnected) { clearInterval(tick); trace.onChange = null; return; }
    best = Math.max(best, trace.stage);
    steps.forEach((s, i) => { s.className = i < trace.stage ? 'done' : i === trace.stage ? 'now' : ''; });
    const slow = Date.now() - began > 8000 || trace.tries > 1;
    for (const e of [why, tries, more, copy, send, privacy]) e.hidden = !slow;
    if (!slow) return;
    why.textContent = t('slow') + ' ' + t(best ? 'whyRoom' : 'whyServer');
    tries.textContent = t('attempt', { n: Math.max(1, trace.tries) });
    if (log.textContent !== trace.lines.join('\n')) log.textContent = trace.lines.join('\n');
  };
  const tick = setInterval(paint, 1000);
  trace.onChange = () => queueMicrotask(paint);
  paint();
}
function onMessage(msg) {
  if (msg.t === 'error') {
    if (msg.code === 'taken') return enter(newCode(), true, wantDebug);
    if (['missing', 'removed'].includes(msg.code) && store.get('last' + mySlot) === code) store.set('last' + mySlot, '');
    return quit(t('err_' + msg.code));
  }
  if (msg.t === 'notice') return toast(t('notice_' + msg.code, { name: msg.name }));
  if (msg.t === 'log') return showLogs(msg.entries);
  if (msg.t === 'avatars') avatars = msg.avatars;
  if (msg.t === 'state') {
    if (!state) { history.replaceState(null, '', '#' + code); store.set('room' + mySlot, code); store.set('last' + mySlot, code); if (msg.debug) net.send({ t: 'note', text: device() }); }
    store.set('lastAt' + mySlot, Date.now());
    if (tuned(msg)) return;
  }
  if (state) render();
}
// The way back to a room lasts this long after leaving it.
const BACK_MS = 10 * 60 * 1000;
addEventListener('pagehide', () => { if (state) store.set('lastAt' + mySlot, Date.now()); });
const alone = () => !state.players.some(p => p.online && !p.bot && p.id !== state.you);
function quit(error) {
  if (state) {
    store.set('lastAt' + mySlot, Date.now());
    if (alone()) store.set('last' + mySlot, ''); // nobody is left to go back to
    if (!error) net?.send({ t: 'leave' }); // so the room knows it wasn't a lost connection
  }
  net?.close();
  net = state = table = null;
  avatars = {};
  code = '';
  store.set('room' + mySlot, '');
  history.replaceState(null, '', location.pathname + location.search);
  home(error);
}
// Everything about this game in one place. Ending and leaving still ask first.
// It closes by itself when the border has drained.
const SETTINGS_MS = 3250;
const settingsButton = () => el('button.link.iconbtn', { type: 'button', title: t('settings'), ariaLabel: t('settings'), onclick: settings }, icon(SLIDERS));
function settings() {
  const option = (path, label, run, cls = '') => close => el('button.btn.option' + cls, { type: 'button', onclick: () => { close(); run(); } }, icon(path), label);
  const d = dialog(el('h2', {}, t('settings')), close => el('.options', {},
    option(SIGNAL, t('connInfo'), connInfo)(close),
    state.you === state.host && state.game?.phase === 'play' && option(STOP, t('endGame'), endGame)(close),
    option(EXIT, t('leave'), leave, '.danger')(close),
    buildLine()),
    close => el('.row', {}, el('button.btn.primary', { onclick: close }, t('close'))));
  const ring = el('span.countdown', { ariaHidden: 'true' });
  ring.innerHTML = '<svg><rect pathLength="1"/></svg>';
  ring.style.setProperty('--ms', SETTINGS_MS + 'ms');
  d.append(ring);
  const timer = setTimeout(() => d.close(), SETTINGS_MS);
  d.addEventListener('close', () => clearTimeout(timer));
}
function endGame() {
  dialog(el('h2', {}, t('endSure')), el('p', {}, t('endText')), close => el('.row', {},
    el('button.btn.primary.first', { onclick: close }, t('keepPlaying')), el('button.btn.danger', { onclick: () => { close(); net?.send({ t: 'lobby' }); } }, t('endGame'))))
    .querySelector('.first').focus({ preventScroll: true }); // Enter keeps playing
}
function leave() {
  dialog(el('h2', {}, t('leaveSure')), el('p', {}, t(alone() ? 'leaveLast' : 'leaveText')), close => el('.row', {},
    el('button.btn.primary.first', { onclick: close }, t('stay')), el('button.btn.danger', { onclick: () => { close(); quit(); } }, t('leave'))))
    .querySelector('.first').focus({ preventScroll: true }); // Enter stays
}
async function copyCode() {
  try { await navigator.clipboard.writeText(code); toast(t('codeCopied')); } catch { prompt(t('copyCode'), code); }
}
async function copyLink() {
  try { await navigator.clipboard.writeText(location.href); toast(t('copied')); } catch { prompt(t('copyLink'), location.href); }
}

// ---- Debug mode ------------------------------------------------------------
let wantDebug = false;
const device = () => `device ${innerWidth}x${innerHeight} ${navigator.userAgent}`;
const report = text => { if (state?.debug) net?.send({ t: 'note', text: 'error ' + text }); };
addEventListener('error', e => report(`${e.message} ${(e.filename || '').split('/').pop()}:${e.lineno}`));
addEventListener('unhandledrejection', e => report(String(e.reason)));

function debugSetting() {
  const info = el('p.info', { id: 'debug-info', hidden: true }, t('debugInfo'));
  const more = el('button.infobtn', { type: 'button', title: t('debugWhat'), ariaLabel: t('debugWhat'), ariaExpanded: 'false', onclick: () => {
    info.hidden = !info.hidden;
    more.ariaExpanded = String(!info.hidden);
  } }, 'i');
  more.setAttribute('aria-controls', 'debug-info');
  const box = el('input', { type: 'checkbox', checked: wantDebug, onchange: () => { wantDebug = box.checked; } });
  box.setAttribute('role', 'switch');
  return el('.setting', {}, el('.settingrow', {}, el('label', {}, box, el('span', {}, t('debug'))), more), info);
}
// The debug page: every entry, newest first. Those chosen are saved or downloaded as one file.
function showLogs(entries) {
  if (!entries?.length) return;
  const list = entries.toReversed(), chosen = new Set([list[0]]);
  const boxes = list.map(e => el('input', { type: 'checkbox', checked: chosen.has(e), onchange: ev => { if (ev.target.checked) chosen.add(e); else chosen.delete(e); paint(); } }));
  const all = el('input', { type: 'checkbox', onchange: () => { list.forEach((e, i) => { boxes[i].checked = all.checked; if (all.checked) chosen.add(e); else chosen.delete(e); }); paint(); } });
  const save = el('a.btn.primary', { target: '_blank', rel: 'noopener' }), get = el('a.btn', {}, t('logDownload')), long = el('p.muted', { hidden: true }, t('logLong'));
  const paint = () => {
    const picked = list.filter(e => chosen.has(e));
    all.checked = picked.length === list.length;
    all.indeterminate = picked.length > 0 && !all.checked;
    URL.revokeObjectURL(get.href);
    for (const a of [save, get]) { a.removeAttribute('href'); a.ariaDisabled = String(!picked.length); }
    long.hidden = true;
    save.textContent = t('logSave');
    if (!picked.length) return;
    const file = logFile(picked, { title: 'Tic Tac Cube', code, backend: 'cloudflare', build: BUILD, connections: trace.lines });
    const github = githubLink(file, REPORT_REPO, LOG_BRANCH);
    save.href = github.href;
    save.textContent = t(github.fits ? 'logSave' : 'logUpload');
    long.hidden = github.fits;
    get.href = URL.createObjectURL(new Blob([file.text], { type: 'text/plain' }));
    get.download = file.name;
  };
  paint();
  dialog(el('h2', {}, t('getLog')), el('p.muted', {}, t('logIntro')),
    el('.logs', {}, el('.logpick', {}, list.length > 1 && el('label.all', {}, all, t('logAll')), el('.loglist', {}, list.map((e, i) => el('label', {}, boxes[i], entryName(e))))),
      el('.logview', {}, el('small.muted', {}, t('logLatest', { name: entryName(list[0]) })), el('pre.log', { tabIndex: 0 }, list[0].lines.join('\n')))),
    long, close => el('.row', {}, save, get, el('button.btn', { onclick: close }, t('close')))).classList.add('debugpage');
}
const debugTools = () => !state.debug ? null : state.you === state.host
  ? tool(BUG, t('getLog'), () => net.send({ t: 'log' }), '.debugtag')
  : el('span.debugtag', { title: t('debugInfo') }, t('debugOn'));

// White on the dark theme, black on the light one, with a quiet border around it.
function qr() {
  const q = qrcode(0, 'M');
  q.addData(location.href);
  q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  const box = el('.qr', { role: 'img', ariaLabel: t('qrLabel', { code }) });
  box.innerHTML = `<svg viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges"><path d="${d}"/></svg>`;
  return box;
}

const screen = node => { table?.closeTip?.(); table = null; if (cube && !node.contains(cube.host)) { cube.destroy(); cube = null; } $app.replaceChildren(node); keepBarShrunk(node.matches('.game')); };

// ---- Home ------------------------------------------------------------------
// Takes the button away once its time is up or everyone has left the room.
function watchBack(button, room, until, gone) {
  let empty = 0;
  const check = async () => {
    if (!button.isConnected) return;
    const here = Date.now() < until && !document.hidden ? await playersHere(room) : null; // null: could not tell
    if (!button.isConnected) return;
    empty = here === 0 ? empty + 1 : 0;
    // Asked twice, because players who only lost their connection are back within seconds.
    if (Date.now() >= until || empty > 1) {
      if (store.get('last' + mySlot) === room) store.set('last' + mySlot, '');
      button.remove();
      return gone();
    }
    setTimeout(check, Math.min(empty ? 3000 : 5000, Math.max(0, until - Date.now())));
  };
  check();
}
function home(error) {
  const invited = codeFromLink(), until = Number(store.get('lastAt' + mySlot)) + BACK_MS;
  if (Date.now() >= until) store.set('last' + mySlot, '');
  const last = store.get('last' + mySlot);
  const back = last && !invited && el('button.btn.primary', { onclick: () => enter(last, false) }, t('backTo', { code: last }));
  const create = el('button.btn' + (back ? '' : '.primary'), { onclick: () => enter(newCode(), true, wantDebug) }, t('createRoom'));
  const err = el('p.error', { role: 'alert', hidden: !error }, error || '');
  const draft = { ...me, changed: () => saveMe(draft) };
  const field = el('input.field', { maxLength: 5, placeholder: t('roomCode'), ariaLabel: t('roomCode'), autocomplete: 'off', spellcheck: false });
  const join = e => {
    e.preventDefault();
    const c = field.value.trim().toUpperCase();
    if (/^[A-Z0-9]{5}$/.test(c)) return enter(c, false);
    err.textContent = t('err_code');
    err.hidden = false;
  };
  const games = el('a.link.iconbtn', { href: GAMES_URL, title: t('allGames'), ariaLabel: t('allGames') }, icon(HOUSE));
  screen(el('.home', {}, el('.corner.left', {}, games), el('.corner', {}, fullButton(), languageButton(), themeButton()),  el('div.homebox.split', {},
    el('.brand', {}, showpiece(), el('h1', {}, t('title')), credit(), el('p', {}, t('tagline'))),
    el('.setup', {}, profileFields(draft), err,
    el('.actions', {},
      back,
      invited
        ? el('button.btn.primary', { onclick: () => enter(invited, false) }, t('joinRoom', { code: invited }))
        : [create, debugSetting(),
           el('form.joinrow', { onsubmit: join }, field, el('button.btn', {}, t('join')))],
      el('button.btn', { onclick: howTo }, t('howTo'))), buildLine()))));
  if (back) watchBack(back, last, until, () => create.classList.add('primary'));
}

// ---- Lobby -----------------------------------------------------------------
const nameOf = id => state.players.find(p => p.id === id)?.name ?? '';
const seedOf = id => Number(id.slice(1)) - 1;
const isBot = id => !!state.players.find(p => p.id === id)?.bot;
const paintFace = (node, id) => {
  if (!isBot(id)) return paintAvatar(node, nameOf(id), avatars[id], seedOf(id));
  if (node.sig !== 'bot') { node.sig = 'bot'; node.style.backgroundColor = HUES[seedOf(id) % HUES.length]; node.replaceChildren(icon(ROBOT)); }
  return node;
};
const face = id => paintFace(el('.avatar'), id);

// The host chooses who starts; the other player only sees the current choice.
function firstPicker(host) {
  const label = id => {
    const i = state.players.findIndex(p => p.id === id);
    return i < 0 ? [icon(DICE), t('random')] : [mark(i), el('span.who.w' + i, {}, state.players[i].name)];
  };
  const pick = state.pick ?? null, [a, b] = state.players;
  if (!host) return el('.first-shown', {}, el('span.muted', {}, t('goesFirst')), el('span.choice', {}, label(pick)));
  const option = id => el('button', { type: 'button', ariaPressed: String(pick === id), onclick: () => net.send({ t: 'first', id }) }, label(id));
  return el('.first-pick', {}, el('p.muted', {}, t('goesFirst')), el('.segment', { role: 'group', ariaLabel: t('goesFirst') }, option(a.id), option(null), option(b.id)));
}

// Size and gravity. The host taps; the other player sees the current choice.
function rulesPicker(host) {
  const { size, gravity } = state.setup, cubed = n => `${n}\u00d7${n}\u00d7${n}`;
  const segment = (label, options) => el('.first-pick', {}, el('p.muted', {}, label), el('.segment.two', { role: 'group', ariaLabel: label }, options.map(([text, on, change]) =>
    el('button', { type: 'button', ariaPressed: String(on), onclick: () => net.send({ t: 'setup', size, gravity, ...change }) }, text))));
  return el('.setups', {},
    host ? [segment(t('size'), SIZES.map(n => [cubed(n), n === size, { size: n }])),
      segment(t('gravity'), [[t('off'), !gravity, { gravity: false }], [t('on'), gravity, { gravity: true }]])]
      : [[t('size'), cubed(size)], [t('gravity'), t(gravity ? 'on' : 'off')]].map(([label, value]) => el('.first-shown', {}, el('span.muted', {}, label), el('span.choice', {}, value))),
    el('small.muted.about', {}, t('about', { goal: size, m: { 4: [4, 10], 5: [12, 26] }[size][+gravity] })));
}

// ---- Bot settings: a level from 1 to 5, 5 strongest. Each level is a preset of the traits.
// A change shows at once and is then sent. For a moment after it, older values still
// on their way back from the server are ignored, so the handles never jump back.
let advanced = false; // whether the traits are showing
const tuning = { box: null, drawn: '', held: false, until: 0, server: null, timer: 0, redraw: false };
const HOLD_MS = 1200;
function tune(change, message) {
  Object.assign(state, change);
  tuning.box?.refresh();
  tuning.until = Date.now() + HOLD_MS;
  clearTimeout(tuning.timer);
  tuning.timer = setTimeout(settle, HOLD_MS);
  if (message) net.send(message);
}
function settle() { // what the server says goes, once the changes have had time to arrive
  if (!state || !tuning.server || tuning.held || Date.now() < tuning.until - 20) return;
  Object.assign(state, tuning.server);
  tuning.box?.refresh();
}
const besidesBot = s => JSON.stringify({ ...s, level: 0, traits: 0 });
// Takes in a new state. True when nothing but the bot settings changed, so the page can stay as it is.
function tuned(msg) {
  tuning.server = { level: msg.level, traits: msg.traits };
  if (state && (tuning.held || Date.now() < tuning.until)) Object.assign(msg, { level: state.level, traits: state.traits });
  state = msg;
  if (!tuning.box?.isConnected || tuning.drawn !== besidesBot(msg)) return false;
  tuning.box.refresh();
  return true;
}
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => {
  if (!tuning.held) return;
  setTimeout(() => { // after the slider has reported its last change
    tuning.held = false;
    tuning.until = Date.now() + HOLD_MS;
    clearTimeout(tuning.timer);
    tuning.timer = setTimeout(settle, HOLD_MS);
    if (tuning.redraw && state) render();
  });
});
const traitValue = ({ id, max }, v) => id === 'ahead' || id === 'attack' ? (v === max ? t('most') : v ? String(v) : t('none')) : id === 'precise' ? String(v) : v + '%';
function slider(id, name, { min, max, step }, host, events, title) {
  const value = el('output', { htmlFor: id });
  const input = el('input', { id, type: 'range', min, max, step, disabled: !host, onpointerdown: () => { tuning.held = host; }, ...events });
  const set = (v, text) => {
    if (Number(input.value) !== v) input.value = v;
    input.style.setProperty('--at', (v - min) / (max - min)); // colors the track up to the handle
    input.setAttribute('aria-valuetext', value.textContent = text);
  };
  return { input, set, value, label: el('label', { htmlFor: id, title: title ?? '' }, name) };
}
function levelPicker(host) {
  const pick = () => { const level = Number(master.input.value); tune({ level, traits: preset(level) }, { t: 'level', level }); };
  const master = slider('level', t('botLevel'), { min: 1, max: 5, step: 1 }, host, { oninput: pick,
    onclick: () => { if (!levelOf(state.traits)) pick(); } }); // the same level again brings its preset back
  const traits = TRAITS.map(x => {
    const [name, about] = t('traits')[x.id], now = () => Number(s.input.value);
    const s = slider('trait-' + x.id, name, x, host, {
      oninput: () => { const all = { ...state.traits, [x.id]: now() }; tune({ traits: all, level: levelOf(all) || state.level }); },
      onchange: () => tune({}, { t: 'trait', id: x.id, value: now() }) }, about);
    return { x, s, row: el('.slide', {}, el('.slidename', {}, s.label, s.value), s.input) };
  });
  const about = el('button.more', { id: 'traits-info', type: 'button', onclick: () =>
    dialog(el('h2', {}, t('advanced')), el('dl', {}, Object.values(t('traits')).map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b)))), close => el('button.btn.primary', { onclick: close }, t('close'))) }, t('traitsWhat'));
  const list = el('.traits', { id: 'traits', hidden: !advanced }, traits.map(r => r.row), about);
  const more = el('button.more', { id: 'advanced', type: 'button', ariaExpanded: String(advanced), onclick: () => {
    advanced = !advanced;
    list.hidden = !advanced;
    more.ariaExpanded = String(advanced);
  } }, t('advanced'), icon(DOWN));
  more.setAttribute('aria-controls', 'traits');
  const box = el('.botbox', {}, el('.slide', {}, el('.slidename', {}, master.label, more, master.value), master.input,
    el('.notches', { ariaHidden: 'true' }, [1, 2, 3, 4, 5].map(() => el('i')))), list);
  box.refresh = () => {
    const custom = !levelOf(state.traits);
    master.set(state.level, custom ? t('custom') : state.level + ' / 5');
    master.input.classList.toggle('custom', custom);
    for (const { x, s } of traits) s.set(state.traits[x.id], traitValue(x, state.traits[x.id]));
  };
  box.refresh();
  return tuning.box = box;
}

function lobby() {
  tuning.box = null;
  tuning.drawn = besidesBot(state);
  const host = state.you === state.host, online = state.players.filter(p => p.online).length;
  const act = (path, label, onclick) => el('button.act', { type: 'button', title: label, ariaLabel: label, onclick }, icon(path));
  const rows = state.players.map((p, i) => el('li' + (p.online ? '' : '.gone'), {}, face(p.id), el('span.who.w' + i, {}, p.name), mark(i),
    p.id === state.host && el('span.crown', { title: t('host'), role: 'img', ariaLabel: t('host') }, icon(CROWN)),
    !p.online && el('small.muted', {}, t('offline')),
    p.id === state.you ? act(PEN, t('editProfile'), editProfile)
      : host && act(CROSS, t('removePlayer', { name: p.name }), () => net.send({ t: 'kick', id: p.id }))));
  while (rows.length < PLAYERS) rows.push(el('li.empty', {}, el('.avatar'), el('span.who', {}, t('openSeat')),
    host && el('button.addbot', { type: 'button', onclick: () => net.send({ t: 'addbot' }) }, icon(ROBOT), t('addBot'))));
  const bot = state.players.some(p => p.bot), focused = document.activeElement?.closest('.botbox') && document.activeElement.id;
  const exit = el('button.link.iconbtn', { type: 'button', title: t('leave'), ariaLabel: t('leave'), onclick: leave }, icon(EXIT));
  screen(el('.home.lobby', {}, el('.corner.left', {}, exit), el('.corner', {}, debugTools(),
    el('button.btn.howto', { type: 'button', onclick: howTo }, t('howTo')),
    settingsButton(), fullButton(), languageButton(), themeButton()), el('div.homebox', {},
    el('.share', {},
      el('button.qrbtn', { type: 'button', title: t('copyLink'), ariaLabel: t('copyLink'), onclick: copyLink }, qr(), el('small.muted', {}, t('clickCopy'))),
      el('.coderow', {}, el('h1', {}, code), el('button.iconbtn', { type: 'button', title: t('copyCode'), ariaLabel: t('copyCode'), onclick: copyCode }, icon(COPY)))),
    el('ul.roster', {}, rows),
    bot && levelPicker(host),
    rulesPicker(host),
    online === PLAYERS && firstPicker(host),
    host && el('button.btn.primary', { disabled: online < PLAYERS, onclick: () => net.send({ t: 'start' }) }, t('start')),
    online < PLAYERS ? el('p.muted', {}, t(host ? 'needPlayers' : 'needWait')) : !host && el('p.muted', {}, t('waitHost', { name: nameOf(state.host) })))));
  if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
}

// ---- Table: built once per game, then updated in place so marks can animate -
// Views: 'cube' turns freely, 'split' holds still with the layers apart, 'layer' has one
// layer chosen and the rest grayed out. Without 3D, the chosen layer is drawn flat. T.axis says which way the layers run: 0 horizontal, 1 front, 2 side.
const AXES = ['horizontal', 'front', 'side'];
const slab = path => '<path d="M12 2.800l8 4.600v9.200l-8 4.600-8-4.600V7.400z" opacity=".45"/>' + path;
const VIEW_ICONS = [
  '<path d="M12 2.800l8 4.600v9.200l-8 4.600-8-4.600V7.400zM4 7.400l8 4.600 8-4.600M12 12v9.200"/>',
  slab('<path d="M4 12l8 4.600 8-4.600-8-4.600z"/>'), slab('<path d="M8 5.100v9.200l8 4.600V9.700z"/>'), slab('<path d="M16 5.100v9.200l-8 4.600V9.700z"/>'),
];
const layerOf = (n, axis, i) => placeOf(n, i)[axis];

function buildTable(g) {
  const T = { no: g.no, people: [], fresh: true, moves: -1, swapped: g.swapped, view: 'cube', axis: 0, layer: 0 };
  T.people = g.seats.map((id, i) => {
    const P = { id, avatar: el('.avatar'), name: el('.name.w' + i) };
    P.root = el('.person' + (id === state.you ? '.me-side' : '.their-side'), {}, el('.pbox', {}, P.avatar, el('.who2', {}, P.name, mark(i))));
    return P;
  });
  T.status = el('.status', { role: 'status' });
  T.space = el('.space');
  T.tabs = el('.tabs', { role: 'group', ariaLabel: t('layers') }, Array.from({ length: g.size }, (_, k) => el('button', { type: 'button', onclick: () => look('layer', T.axis, k) }, String(k + 1))));
  T.grid = el('.grid');
  T.grid.style.setProperty('--n', g.size);
  T.sheet = el('.sheet', {}, T.tabs, T.grid);
  T.views = el('.segment.views', { role: 'group', ariaLabel: t('view') }, ['cubeView', ...AXES].map((name, i) =>
    el('button', { type: 'button', onclick: () => (i ? look('split', i - 1) : look('cube')) }, icon(VIEW_ICONS[i]), t(name))));
  T.root = el('.game', {},
    el('header.top', {}, debugTools(), tool(BOOK, t('rulesShort'), howTo), settingsButton(), fullButton(), languageButton(), themeButton()),
    el('.table', {}, T.people.map(P => P.root), T.status, el('.stage', {}, T.space, T.sheet), T.views));
  screen(T.root);
  if (barShowing()) T.closeTip = swipeTip();
  T.cube = putCube(T.space, {
    onLayer: k => (k === null ? look('split') : look('layer', T.axis, k)), onCell: choose, onTap: () => look('split', T.axis),
    layerLabel: (a, k) => t('layerName', { view: t(AXES[a]), k: k + 1 }),
  });
  if (!T.cube) { // no 3D on this device: the flat layers still work
    T.view = 'layer';
    T.views.firstChild.remove();
    T.space.append(el('p.muted', {}, t('no3d')));
  }
  return T;
}

// Changes only what this player sees.
function look(view, axis = table.axis, layer = table.layer) {
  const T = table;
  clearTimeout(T.back);
  if (!T.cube) view = 'layer';
  if (T.view === view && T.axis === axis && T.layer === layer) return;
  Object.assign(T, { view, axis, layer });
  drawSheet(true);
  T.cube?.show(view === 'layer' ? 'pick' : view, axis, layer);
  drawStatus();
}

// The flat drawing of one layer, only for browsers without 3D.
function drawSheet(entering) {
  const T = table, g = state.game, n = g.size, on = !T.cube, me = g.seats.indexOf(state.you);
  T.root.classList.toggle('flat', on);
  T.sheet.inert = !on;
  [...T.views.children].forEach((b, i) => b.setAttribute('aria-pressed', String((T.cube ? i : i + 1) === (T.view === 'cube' ? 0 : T.axis + 1))));
  if (!on) return;
  const key = T.axis + '/' + T.layer;
  if (T.key !== key || entering) {
    T.key = key;
    T.cells = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = cellOn(n, T.axis, T.layer, y, x), b = el('button.cell', { type: 'button', onclick: () => choose(i) });
      const aim = go => () => { const to = landing(state.game, i); T.cells.forEach(c => c.b.classList.toggle('aim', go && c.i === to && !c.b.disabled)); };
      b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') aim(true)(); });
      b.addEventListener('pointerleave', aim(false));
      T.cells.push({ i, b, who: null, still: true });
    }
    T.grid.replaceChildren(...T.cells.map(c => c.b));
    T.grid.classList.toggle('falls', g.gravity);
    T.grid.classList.toggle('floor', g.gravity && T.axis > 0);
  }
  const mine = T.canMove, taking = mine && canSwap(g);
  T.cells.forEach(c => {
    const who = g.cells[c.i], to = landing(g, c.i), [l, r] = placeOf(n, c.i);
    if (who !== c.who || (who === null && c.b.firstChild)) c.b.replaceChildren();
    if (who !== null && who !== c.who) {
      const m = mark(who, c.still ? '' : g.gravity && T.axis > 0 && g.moves !== T.shownMoves ? '.fall' : '.draw');
      m.style.setProperty('--from', -(n - l) * 100 + '%');
      c.b.append(m);
    }
    c.who = who;
    c.still = false;
    const can = mine && to !== null, elsewhere = to !== null && T.axis === 0 && to !== c.i;
    if (can && elsewhere) c.b.append(el('small.drop', { ariaHidden: 'true' }, '\u2193' + (placeOf(n, to)[0] + 1)));
    c.b.className = 'cell g' + me + (can ? ' can' : '') + (can && to === c.i ? ' pick' : '') + (g.last === c.i && !g.line ? ' last w' + who : '') + (g.line?.includes(c.i) ? ' lit w' + who : '') + (taking && g.last === c.i ? ' take' : '');
    c.b.disabled = !(can || (taking && g.last === c.i));
    c.b.setAttribute('aria-label', spot(n, c.i) + (who !== null ? ', ' + 'XO'[who] : elsewhere ? ', ' + t('dropsTo', { k: placeOf(n, to)[0] + 1 }) : ''));
  });
  T.shownMoves = g.moves;
  [...T.tabs.children].forEach((b, k) => {
    b.setAttribute('aria-pressed', String(k === T.layer));
    b.setAttribute('aria-label', t('layerName', { view: t(AXES[T.axis]), k: k + 1 }));
    b.className = (T.open?.[T.axis][k] ? 'can' : '') + (g.last !== null && layerOf(n, T.axis, g.last) === k ? ' has w' + g.cells[g.last] : '');
  });
}

function choose(i) {
  const T = table, g = state.game;
  if (!T.canMove) return;
  net.send(canSwap(g) && i === g.last ? { t: 'swap', no: g.no } : { t: 'play', no: g.no, cell: i });
}

// The host can end the wait. It goes away by itself when the other player is back.
function askHost(T, gone) {
  clearTimeout(T.asking);
  if (!gone || state.you !== state.host) {
    T.ask?.remove();
    T.ask = null;
    return;
  }
  if (T.ask) return;
  T.asking = setTimeout(() => { // a quick reload should not flash it
    if (table !== T) return;
    T.ask = el('.ask', { role: 'alertdialog', ariaLabel: t('waitTitle') }, el('h2', {}, t('waitTitle')),
      el('.waitfor', {}, face(gone), el('span.pname.w' + state.game.seats.indexOf(gone), {}, nameOf(gone))), el('p.muted', {}, t('waitText')),
      el('button.btn.danger', { onclick: () => net.send({ t: 'lobby' }) }, t('backToRoom')));
    T.root.append(T.ask);
  }, 1500);
}

function drawStatus() {
  const T = table, g = state.game, over = g.phase === 'over', small = text => el('small', {}, text);
  const them = nameOf(g.seats[g.turn]), swapping = canSwap(g);
  T.status.replaceChildren(...(over ? [el('button.btn', { onclick: () => { T.hide = false; if (T.result) T.result.hidden = false; } }, t('result'))]
    : T.missing ? [t('waitRejoin', { name: T.missing })]
    : T.canMove && swapping ? [t('swapAsk'), el('button.btn.take', { type: 'button', onclick: () => choose(g.last) }, t('swapDo'))]
    : T.canMove ? [t('yourTurn'), small(t(T.view === 'cube' ? 'hintCube' : T.view === 'split' ? 'hintSplit' : g.gravity ? 'hintDrop' : 'hintCell'))]
    : [t('turnOf', { name: them }), swapping && small(t('swapThey'))].filter(Boolean)));
}

// On iPhones only a finger can shrink the address bar. This asks for that swipe when the game opens
// with the bar showing. The swipe goes through to the page, and the window leaves as it starts.
const SWIPE_MS = 4000, SWIPED = 10; // ms, px
function swipeTip() {
  const ring = el('span.countdown', { ariaHidden: 'true' }), hand = el('.swipehand', { ariaHidden: 'true' });
  ring.innerHTML = '<svg><rect pathLength="1"/></svg>';
  ring.style.setProperty('--ms', SWIPE_MS + 'ms');
  hand.innerHTML = SWIPE;
  const tip = el('.swipetip', { role: 'status' }, el('.swipebox', {}, hand, el('h2', {}, t('swipeUp')), el('p.muted', {}, t('swipeWhy')), ring));
  const listening = new AbortController(), { signal } = listening, top = scrollY;
  let touching = false, startY = 0;
  const leave = () => { tip.style.pointerEvents = 'none'; setTimeout(() => tip.remove(), 200); };
  const close = () => {
    if (signal.aborted) return;
    listening.abort();
    clearTimeout(timer);
    tip.classList.add('gone');
    // It must stay under the finger until that lifts. Otherwise the page never hears that it did,
    // and the swipe can land on the cube below instead of the page.
    if (!touching) leave();
  };
  const timer = setTimeout(close, SWIPE_MS);
  tip.addEventListener('touchstart', e => { touching = true; startY = e.touches[0].clientY; }, { passive: true });
  tip.addEventListener('touchmove', e => { if (startY - e.touches[0].clientY > SWIPED) close(); }, { passive: true });
  for (const type of ['touchend', 'touchcancel']) tip.addEventListener(type, e => {
    touching = e.touches.length > 0;
    if (signal.aborted && !touching) leave();
  }, { passive: true });
  addEventListener('scroll', () => { if (scrollY - top > SWIPED) close(); }, { signal, passive: true });
  addEventListener('resize', () => { if (!barShowing()) close(); }, { signal });
  document.body.append(tip);
  return close;
}
function drawTable() {
  const g = state.game;
  if (table?.no !== g.no) table = buildTable(g);
  const T = table, n = g.size, over = g.phase === 'over', me = g.seats.indexOf(state.you);
  const gone = g.seats.find(id => !state.players.find(p => p.id === id)?.online);
  T.missing = !over && gone ? nameOf(gone) : '';
  T.canMove = !over && !T.missing && g.turn === me;

  T.people.forEach((P, i) => {
    paintFace(P.avatar, P.id);
    P.name.textContent = nameOf(P.id);
    P.root.classList.toggle('turn', !over && g.turn === i);
    P.root.classList.toggle('away', !state.players.find(p => p.id === P.id)?.online);
  });

  // Which layers have somewhere to play, for the yellow outlines.
  T.open = T.canMove ? [0, 1, 2].map(a => {
    const open = Array(n).fill(false);
    g.cells.forEach((who, i) => { if (who === null) open[layerOf(n, a, i)] = true; });
    return open;
  }) : null;

  const swapped = g.swapped !== T.swapped, news = !T.fresh && (g.moves !== T.moves || swapped);
  const byMe = news && g.cells[g.last] === me;
  T.moves = g.moves;
  T.swapped = g.swapped;
  const fall = g.gravity && !swapped, land = fall ? DROP_MS : 300;
  const leaving = news && T.cube && T.view === 'layer' && (byMe || over); // back to the cube once the piece is down
  const to = T.canMove ? g.cells.map((_, i) => (canSwap(g) && i === g.last ? i : landing(g, i))) : null;
  T.cube?.update({ size: n, cells: g.cells, last: g.last, line: g.line, pick: T.open, to, mine: me, animate: news ? { wait: 0, fall } : null });
  drawSheet();
  if (over && g.line) T.cube?.faceLine(g.line);
  if (leaving) {
    T.back = setTimeout(() => table === T && look('cube'), land + 250);
  } else if (news && over && T.view !== 'layer') { T.view = ''; look('cube'); }
  drawStatus();
  askBot();
  askHost(T, T.missing && gone);
  const showing = !T.fresh;
  T.fresh = false;

  if (!over) return;
  const reveal = () => { if (table === T && state?.game?.no === g.no) result(T, showing); };
  if (news) T.reveal = Date.now() + land + 350;
  const left = (T.reveal ?? 0) - Date.now();
  if (left > 0) { clearTimeout(T.timer); T.timer = setTimeout(reveal, left); } else reveal();
}

// ---- Bot -------------------------------------------------------------------
// It thinks in a background worker in the host's browser, then takes a moment before
// it moves: little for an obvious move, longer for a close call.
const thinker = { worker: null, asked: '' };
function askBot() {
  const g = state.game, bot = state.players.find(p => p.bot);
  if (!bot || state.you !== state.host || g.phase !== 'play' || g.seats[g.turn] !== bot.id) return;
  const id = [code, g.no, g.moves, g.swapped].join('/');
  if (thinker.asked === id) return;
  thinker.asked = id;
  const seed = [...bot.id + code].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  const job = { id, game: g, lines: linesOf(g.size), traits: state.traits, seed, ms: 1200 }, began = performance.now();
  const send = move => { // paced like a person
    const rest = (g.moves ? DROP_MS : 0) + 500 + move.hard * 1100 + Math.random() * 300 - (performance.now() - began);
    setTimeout(() => {
      if (thinker.asked !== id) return;
      thinker.asked = ''; // asked again if the move was lost with the connection
      const now = state?.game;
      if (now && [code, now.no, now.moves, now.swapped].join('/') === id) net?.send(move.swap ? { t: 'swap', no: g.no, bot: true } : { t: 'play', no: g.no, cell: move.cell, bot: true });
    }, Math.max(0, rest));
  };
  const here = () => import('./bot.js').then(m => send(m.think({ ...job, ms: 300 }))); // without a worker, think briefly on the page
  try {
    thinker.worker ??= new Worker(import.meta.resolve('./bot.js'), { type: 'module' });
    thinker.worker.onmessage = ({ data }) => { if (data.id === id) send(data); };
    thinker.worker.onerror = () => { thinker.worker = null; here(); };
    thinker.worker.postMessage(job);
  } catch { here(); }
}

function result(T, animated) {
  const g = state.game, me = g.seats.indexOf(state.you), seen = !!T.result || !animated; // only the first showing is animated
  T.result?.remove();
  T.shot ??= T.cube?.picture(480);
  const host = state.you === state.host, both = state.players.filter(p => p.online).length === PLAYERS;
  const person = (i, cls = '') => el('.finisher' + cls, {}, face(g.seats[i]), el('span.pname.w' + i, {}, nameOf(g.seats[i])));
  const shot = T.shot && el('img.shot', { src: T.shot, alt: g.line ? t('lineAlt', { from: spot(g.size, g.line[0]), to: spot(g.size, g.line.at(-1)) }) : '' });
  const title = el('h2', {}, g.winner === null ? t('draw') : g.winner === me ? t('youWin') : t('wins', { name: nameOf(g.seats[g.winner]) }));
  T.result = el('.veil' + (seen ? '.seen' : ''), { hidden: !!T.hide }, el('.result', { role: 'dialog', ariaLabel: t('result') },
    title, g.winner === null && el('p.muted', {}, t(g.cells.includes(null) ? 'drawDead' : 'drawFull')),
    g.winner === null ? [shot, el('.others', {}, person(0), person(1))]
      : [el('.winrow', {}, person(g.winner, '.big'), shot), el('.others', {}, person(1 - g.winner))],
    host ? el('.row', {}, el('button.btn.primary', { disabled: !both, onclick: () => net.send({ t: 'start' }) }, t('again')), el('button.btn', { onclick: () => net.send({ t: 'lobby' }) }, t('backToRoom')),
        state.debug && el('button.btn.withicon', { onclick: () => net.send({ t: 'log' }) }, icon(BUG), t('getLog')))
      : el('p.muted', {}, t('waitAgain')),
    el('.row', {}, el('button.link', { onclick: () => { T.hide = true; T.result.hidden = true; } }, t('seeBoard')), !host && el('button.link', { onclick: leave }, t('leave')))));
  T.root.append(T.result);
}

function render() {
  if (state.game) return drawTable();
  tuning.redraw = tuning.held && !!tuning.box?.isConnected; // not under a slider that is being moved
  if (!tuning.redraw) lobby();
}

// Reloading mid-game drops you straight back into your seat.
keyReady.then(() => {
  if (store.get('name' + mySlot)) Object.assign(me, { name: cleanName(store.get('name' + mySlot)), avatar: store.get('avatar' + mySlot) });
  if (!me.name) saveMe({ ...me, name: randomName() }); // kept until they change it
  // An iPhone can save the page's address with a room code in it. Opening the app starts fresh; reloading keeps the room.
  if (navigator.standalone && !sessionStorage.getItem('tic-tac-cube:open')) history.replaceState(null, '', location.pathname + location.search);
  try { sessionStorage.setItem('tic-tac-cube:open', '1'); } catch {}
  const link = codeFromLink();
  if (link && store.get('room' + mySlot) === link) enter(link, false);
  else home();
});
addEventListener('hashchange', () => { const c = codeFromLink(); if (c && c !== code) { net?.close(); net = state = null; home(); } });
