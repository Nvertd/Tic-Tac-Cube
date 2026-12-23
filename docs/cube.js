// The 3D view. It draws whatever it is told and reports which layer or cell was tapped;
// it knows nothing about turns or players. createCube returns null without WebGL.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, LineSegments, BufferGeometry, Float32BufferAttribute,
  SphereGeometry, TorusGeometry, CapsuleGeometry, PlaneGeometry, MeshStandardMaterial, MeshBasicMaterial, LineBasicMaterial,
  HemisphereLight, DirectionalLight, Color, Vector2, Vector3, Quaternion, Euler, Raycaster, BackSide, DoubleSide,
} from './vendor/three.js';
import { cellAt, placeOf } from './game.js';

const FOV = 28, TAN = Math.tan(FOV * Math.PI / 360);
const MOVE_MS = 450; // the camera's trip between views
// Every size in one place. Lengths count in squares of the cube, so .5 is half a square.
export const LOOK = {
  cube: 1.15, // the free cube, against a size that just fits
  layers: .99, // the separated layers, against a size that just fits
  gap: 2.5, // space between layers on 4x4x4; larger cubes scale it up
  pull: .6, near: 48, // extra space around the layer near the mouse, and how near that is in pixels
  lean: 20, // degrees the view turns toward a chosen layer
  closeMouse: .35, closeTouch: 1, // how far the view moves in on a chosen layer, from 0 to 1
  piece: .83, thick: .055, glow: .03, // piece size, stroke and the outline of the last piece
  dot: .035, frame: .05, beam: .05, square: .88, // empty cells, layer borders, winning line, yellow squares
  number: 15, // layer numbers, in pixels
};
export const DROP_MS = 520; // a piece falling into place
// Axis 0 stacks horizontal layers, 1 runs front to back (rows), 2 left to right (columns).
const DIR = ['y', 'z', 'x'];
// The cell at a place on a layer, counted from its top left, seen from above, the front or the left.
export const cellOn = (n, axis, k, y, x) => (axis === 0 ? cellAt(n, k, y, x) : axis === 1 ? cellAt(n, n - 1 - y, k, x) : cellAt(n, n - 1 - y, x, k));
const touch = matchMedia('(pointer: coarse)');
// While separated, each direction can be seen from four sides: the turns, then the tilt.
const OPEN_VIEW = [[[-30, 60, 150, -120], 28], [[-50, 50, 130, -130], 20], [[-40, 40, 140, -140], 20]];
const START = { az: -30, el: 22 };

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ease = x => (x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);
const pop = x => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
function bounce(x) {
  if (x < .6) return (x / .6) ** 2;
  if (x < .86) return 1 - .1 * (1 - ((x - .73) / .13) ** 2);
  return 1 - .025 * (1 - ((x - .93) / .07) ** 2);
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const turnOf = (az, el, q = new Quaternion()) => q.setFromEuler(new Euler(-el * Math.PI / 180, az * Math.PI / 180, 0, 'YXZ'));

// A flat square outline of side s and thickness w.
function frameShape(s, w) {
  const o = s / 2, i = o - w, g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([-o, -o, 0, o, -o, 0, o, o, 0, -o, o, 0, -i, -i, 0, i, -i, 0, i, i, 0, -i, i, 0], 3));
  g.setIndex([0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]);
  return g;
}
function lineShape(points) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(points, 3));
  return g;
}

// turntable: only turns left and right, like the one on the home page.
export function createCube(host, { onLayer, onCell, onTap, layerLabel = String, turntable = false, fingers = () => touch.matches } = {}) {
  let renderer;
  try { renderer = new WebGLRenderer({ antialias: true, alpha: true }); } catch { return null; }
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, .1, 400), all = new Group();
  const sun = new DirectionalLight('#fff', 1.7), sky = new HemisphereLight('#fff', '#8a8f98', 2);
  sun.position.set(-2, 4, 5);
  camera.add(sun); // light follows the viewer, so pieces look the same from every side
  scene.add(camera, sky, all);

  let shapes = {};
  function cutShapes() {
    for (const o of Object.values(shapes)) o.dispose();
    const { piece: big, thick, glow, dot, square, beam: line } = LOOK, bar = w => new CapsuleGeometry(w, .58 * big, 5, 12), ring = w => new TorusGeometry(.255 * big, w, 12, 32);
    shapes = {
      dot: new SphereGeometry(dot, 10, 8), bar: bar(thick), ring: ring(thick), glowBar: bar(thick + glow), glowRing: ring(thick + glow),
      pad: new PlaneGeometry(square, square), beam: new CapsuleGeometry(line, 1, 4, 10),
    };
  }
  cutShapes();
  const mat = {
    dot: new MeshBasicMaterial(), marks: [new MeshStandardMaterial({ roughness: .5 }), new MeshStandardMaterial({ roughness: .5 })],
    dim: [new MeshBasicMaterial(), new MeshBasicMaterial()],
    // The same pieces and dots on layers that are grayed out.
    off: [new MeshStandardMaterial({ roughness: .5 }), new MeshStandardMaterial({ roughness: .5 })], dotOff: new MeshBasicMaterial(),
    glow: new MeshBasicMaterial({ side: BackSide }), // drawn inside out, so only a rim shows around the piece
    ghost: [0, 1].map(() => new MeshBasicMaterial({ transparent: true, opacity: .55 })),
    pads: [.1, .3, .55].map(opacity => new MeshBasicMaterial({ transparent: true, opacity, side: DoubleSide, depthWrite: false })), // falls elsewhere, lands here, chosen
    beam: new MeshBasicMaterial(),
    box: new LineBasicMaterial({ transparent: true }), floor: new MeshBasicMaterial({ transparent: true, side: DoubleSide, depthWrite: false }),
  };
  let ink = {}, n = 0, spots = [], plates = [[], [], []], labels = [], box, floor, glows = [], ghosts = [], pads = [], beam, extra = [];
  let mode = 'cube', axis = 0, layer = 0, hover = -1, pickable = null, targets = null, me = 0, aim = null, line = null, lineAt = 0, lastCell = null;
  let near = -1, pulls = [[], [], []]; // the layer near the mouse, and how far each layer has moved out of its way
  let free = { ...START }, zoom = 1, spin = 0, W = 1, H = 1, over = 0, edge = 0, dirty = true, raf = 0, dead = false;
  // Everything about the view that can move smoothly. s: how far apart the layers are,
  // p: how visible each set of layers is, f: how grayed out all but the chosen layer are,
  // px and py: how far the picture is shifted, in pixels.
  let v = { ...START, d: 20, tx: 0, ty: 0, tz: 0, s0: 0, s1: 0, s2: 0, p0: 0, p1: 0, p2: 0, f: 0, px: 0, py: 0 }, move = null;

  function theme() {
    const css = getComputedStyle(host);
    for (const k of ['x', 'o', 'pick', 'muted', 'ink', 'bg']) ink[k] = new Color(css.getPropertyValue('--' + k).trim());
    [ink.x, ink.o].forEach((c, i) => {
      mat.marks[i].color.copy(c);
      mat.marks[i].emissive.copy(c).multiplyScalar(.18);
      mat.dim[i].color.copy(c).lerp(ink.bg, .62);
      mat.ghost[i].color.copy(c);
    });
    mat.glow.color.copy(ink.ink);
    for (const m of mat.pads) m.color.copy(ink.pick);
    mat.dot.color.copy(ink.muted).lerp(ink.bg, .35);
    mat.box.color.copy(ink.muted);
    mat.floor.color.copy(ink.muted);
    wake();
  }

  function setup(size) {
    for (const o of extra) o.dispose();
    extra = [];
    all.clear();
    labels.forEach(l => l.remove());
    n = size;
    pulls = [0, 1, 2].map(() => Array(n).fill(0));
    const h = n / 2, keep = o => (extra.push(o), o);
    spots = Array.from({ length: n ** 3 }, (_, i) => {
      const [l, r, c] = placeOf(n, i), holder = new Group(), dot = new Mesh(shapes.dot, mat.dot);
      holder.add(dot);
      all.add(holder);
      return { i, at: [l, r, c], home: { x: c - h + .5, y: l - h + .5, z: r - h + .5 }, holder, dot, who: null, mark: null, born: -1e9, falls: false };
    });
    const grid = [];
    for (let k = 1; k < n; k++) grid.push(k - h, -h, 0, k - h, h, 0, -h, k - h, 0, h, k - h, 0);
    const G = { fill: keep(new PlaneGeometry(n, n)), rim: keep(frameShape(n, LOOK.frame)), grid: keep(lineShape(grid)) };
    const plate = (a, fillMat) => {
      const root = new Group();
      if (a === 0) root.rotation.x = -Math.PI / 2;
      if (a === 2) root.rotation.y = -Math.PI / 2;
      const flat = o => keep(new (o ?? MeshBasicMaterial)({ transparent: true, side: DoubleSide, depthWrite: false }));
      const P = { root, fill: new Mesh(G.fill, fillMat ?? flat()), rim: new Mesh(G.rim, flat()), grid: new LineSegments(G.grid, keep(new LineBasicMaterial({ transparent: true, depthWrite: false }))) };
      root.add(P.fill, P.rim, P.grid);
      all.add(root);
      return P;
    };
    plates = [0, 1, 2].map(a => Array.from({ length: n }, () => plate(a)));
    floor = plate(0, mat.floor);
    floor.root.position.y = -h;
    const e = [];
    for (const a of [-h, h]) for (const b of [-h, h]) e.push(-h, a, b, h, a, b, a, -h, b, a, h, b, a, b, -h, a, b, h);
    box = new LineSegments(keep(lineShape(e)), mat.box);
    glows = [0, 1].map(who => piece(who, mat.glow, shapes.glowBar, shapes.glowRing));
    ghosts = [0, 1].map(who => piece(who, mat.ghost[who]));
    pads = Array.from({ length: n * n }, () => new Mesh(shapes.pad, mat.pads[0]));
    beam = new Mesh(shapes.beam, mat.beam);
    all.add(box, ...glows, ...ghosts, ...pads, beam);
    labels = onLayer ? Array.from({ length: n }, (_, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'layerno';
      b.textContent = k + 1;
      b.style.fontSize = LOOK.number + 'px';
      b.onclick = () => onLayer(k);
      b.onpointerenter = e => { hover = k; if (e.pointerType !== 'touch') near = k; wake(); };
      b.onpointerleave = e => { hover = -1; near = closest(e); wake(); };
      host.append(b);
      return b;
    }) : [];
    line = null;
    lastCell = null;
  }

  // X is two crossed bars, O a ring. Both are turned to face the viewer when drawn.
  function piece(who, material, bar = shapes.bar, ring = shapes.ring) {
    const g = new Group();
    if (who) g.add(new Mesh(ring, material));
    else for (const a of [1, -1]) {
      const m = new Mesh(bar, material);
      m.rotation.z = a * Math.PI / 4;
      g.add(m);
    }
    return g;
  }
  function setMark(s, who, now, how) {
    s.who = who;
    if (s.mark) s.holder.remove(s.mark);
    s.mark = null;
    s.dot.visible = who === null;
    if (who === null) return;
    s.mark = piece(who, mat.marks[who]);
    s.holder.add(s.mark);
    s.born = how == null || calm.matches ? -1e9 : now + how.wait;
    s.falls = !!how?.fall;
  }

  // pick: which layers have room; to: where a piece lands for each cell, or null when not my turn.
  // animate: null shows new pieces at once; { wait, fall } brings them in.
  function update({ size, cells, last = null, line: won = null, pick = null, to = null, mine = 0, animate = null }) {
    if (size !== n) { setup(size); show(mode, axis, layer, true); }
    const now = performance.now();
    cells.forEach((who, i) => { if (spots[i].who !== who) setMark(spots[i], who, now, animate); });
    if (won && !line) lineAt = animate && !calm.matches ? now + animate.wait + (animate.fall ? DROP_MS : 200) : -1e9;
    line = won;
    lastCell = last;
    pickable = pick;
    targets = to;
    me = mine;
    if (!to) aim = null;
    wake();
  }

  // ---- Camera ----
  const corner = new Vector3(), qa = new Quaternion();
  // The distance at which all these points fit, with room around them in pixels.
  function fit(az, el, points, px, py) {
    turnOf(az, el, qa).invert();
    const ty = TAN * Math.max(.3, 1 - 2 * py / H), tx = TAN * W / H * Math.max(.3, 1 - 2 * px / W);
    let d = 1;
    for (const p of points) {
      corner.set(...p).applyQuaternion(qa);
      d = Math.max(d, corner.z + Math.abs(corner.x) / tx, corner.z + Math.abs(corner.y) / ty);
    }
    return d;
  }
  const boxPoints = (x, y, z) => [-1, 1].flatMap(a => [-1, 1].flatMap(b => [-1, 1].map(c => [a * x, b * y, c * z])));
  // The same distance from every side, so the cube never changes size while it turns.
  const freeDistance = () => n * .87 / Math.sin(Math.atan(TAN * Math.min(1, W / H))) / zoom / LOOK.cube;
  const gap = () => n / 4 * LOOK.gap;
  // The one of the four sides closest to how the player left the free cube.
  function openView() {
    const [turns, el] = OPEN_VIEW[axis], off = az => Math.abs(((az - free.az) % 360 + 540) % 360 - 180);
    const az = turns.reduce((a, b) => (off(b) < off(a) ? b : a));
    if (mode !== 'pick') return [az, el];
    if (axis === 0) return [az, el + LOOK.lean];
    const flat = Math.sign(az) * (axis === 1 ? (Math.abs(az) < 90 ? 0 : 180) : 90); // where the layers would face us fully
    return [az + Math.sign(flat - az) * LOOK.lean, el];
  }
  function goalFor() {
    const zero = { tx: 0, ty: 0, tz: 0, s0: 0, s1: 0, s2: 0, p0: 0, p1: 0, p2: 0, f: 0, px: 0, py: 0 };
    if (mode === 'cube') return { ...zero, az: free.az, el: free.el, d: freeDistance() };
    const g = { ...zero, ['s' + axis]: gap(), ['p' + axis]: 1 }, half = [n / 2, n / 2, n / 2], order = [1, 2, 0];
    half[order[axis]] += gap() * (n - 1) / 2;
    if (mode === 'split') {
      const [az, el] = openView();
      return { ...g, az, el, d: fit(az, el, boxPoints(...half), axis === 0 ? 34 : 10, axis === 0 ? 8 : 30) / LOOK.layers };
    }
    const [az, el] = openView(), split = fit(az, el, boxPoints(...half), axis === 0 ? 34 : 10, axis === 0 ? 8 : 30) / LOOK.layers;
    // Fingers need bigger squares, so on touch screens the view moves in on the chosen layer.
    const close = fingers() ? LOOK.closeTouch : LOOK.closeMouse;
    const flat = [n / 2, n / 2, n / 2];
    flat[order[axis]] = 0;
    const at = (layer - (n - 1) / 2) * (1 + gap());
    const to = { ...g, az, el, d: split + (Math.min(split, fit(az, el, boxPoints(...flat), 30, 30)) - split) * close, ['t' + DIR[axis]]: at * close, f: 1 };
    return fingers() ? to : { ...to, ...shiftFor(to) };
  }
  // Moving in on a layer pushes the others past the edges. This slides the picture, without changing
  // any size, so that they stick out as little as possible and evenly, with the chosen one fully in.
  function shiftFor(to) {
    turnOf(to.az, to.el, qa).invert();
    const h = n / 2, order = [1, 2, 0], all = [Infinity, -Infinity, Infinity, -Infinity], mine = [...all];
    for (let k = 0; k < n; k++) {
      const at = (k - (n - 1) / 2) * (1 + gap()) + Math.sign(k - layer) * LOOK.pull * n / 4;
      for (const a of [-h, h]) for (const b of [-h, h]) {
        const p = [a, b];
        p.splice(order[axis], 0, at);
        // p is x, y, z: the layer's own direction is at its place, the other two run across it.
        corner.set(p[0] - to.tx, p[1] - to.ty, p[2] - to.tz).applyQuaternion(qa);
        const size = H / 2 / TAN / (to.d - corner.z), x = W / 2 + corner.x * size, y = H / 2 - corner.y * size;
        for (const box of k === layer ? [all, mine] : [all]) {
          box[0] = Math.min(box[0], x); box[1] = Math.max(box[1], x);
          box[2] = Math.min(box[2], y); box[3] = Math.max(box[3], y);
        }
      }
    }
    const slide = (lo, hi, from, till, side) => {
      const even = (side - lo - hi) / 2, x = hi - lo > side ? even : clamp(0, -lo, side - hi);
      return till - from > side - 16 ? x : clamp(x, 8 - from, side - 8 - till);
    };
    return { px: slide(all[0], all[1], mine[0], mine[1], W), py: slide(all[2], all[3], mine[2], mine[3], H) };
  }
  function show(m, a = axis, k = layer, instant = false) {
    mode = m;
    axis = a;
    layer = k;
    hover = near = -1;
    aim = null;
    coast = [0, 0];
    spin = 0;
    const to = goalFor();
    v.az = to.az + ((v.az - to.az + 540) % 360 + 360) % 360 - 180; // turn the short way round
    if (instant || calm.matches) { Object.assign(v, to); move = null; } else move = { from: { ...v }, to, at: performance.now() };
    trim();
    canvas.style.cursor = m === 'cube' && (onTap || turntable) ? 'grab' : '';
    wake();
  }

  // The side from which a line looks longest.
  function bestSide(cells) {
    const [a, b] = [spots[cells[0]].home, spots[cells.at(-1)].home], dir = new Vector3(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
    let best = START, top = -1;
    for (let az = -75; az <= 75; az += 15) {
      const across = Math.sqrt(1 - dir.dot(new Vector3(0, 0, 1).applyQuaternion(turnOf(az, 22))) ** 2) - Math.abs(az + 30) * .0015 - (az % 90 === 0 ? .1 : 0);
      if (across > top) { top = across; best = { az, el: 22 }; }
    }
    return best;
  }

  // The layer near the mouse stays where it is and the others move away on both sides, so it
  // never slips out from under the mouse. Not with a winning line showing, which has to stay straight.
  function easePulls(dt) {
    let busy = false;
    pulls.forEach((set, a) => set.forEach((x, k) => {
      const to = near >= 0 && a === axis && mode !== 'cube' && !line ? Math.sign(k - near) * LOOK.pull * n / 4 : 0;
      if (x === to) return;
      set[k] = calm.matches || Math.abs(to - x) < .004 ? to : x + (to - x) * (1 - Math.exp(-dt / 80));
      busy = true;
    }));
    return busy;
  }

  // ---- Drawing ----
  const A = new Vector3(), B = new Vector3(), UP = new Vector3(0, 1, 0);
  function draw(w, now) {
    turnOf(w.az, w.el, camera.quaternion);
    camera.position.set(0, 0, w.d).applyQuaternion(camera.quaternion).add(A.set(w.tx, w.ty, w.tz));
    camera.far = w.d + n * 8;
    camera.updateMatrixWorld();
    const wide = { x: 1 + w.s2, y: 1 + w.s0, z: 1 + w.s1 }, open = Math.max(w.p0, w.p1, w.p2);
    const away = (a, k) => pulls[a][k] * w['s' + a] / gap();
    let busy = false;
    const gray = new Color().copy(ink.muted).lerp(ink.bg, .6);
    [ink.x, ink.o].forEach((c, i) => {
      mat.off[i].color.copy(c).lerp(gray, w.f);
      mat.off[i].emissive.copy(mat.off[i].color).multiplyScalar(.18);
    });
    mat.dotOff.color.copy(mat.dot.color).lerp(ink.bg, w.f * .6);
    for (const s of spots) {
      const off = w.f > 0 && s.at[axis] !== layer;
      s.dot.material = off ? mat.dotOff : mat.dot;
      s.holder.position.set(s.home.x * wide.x + away(2, s.at[2]), s.home.y * wide.y + away(0, s.at[0]), s.home.z * wide.z + away(1, s.at[1]));
      if (!s.mark) continue;
      s.holder.quaternion.copy(camera.quaternion);
      const x = clamp((now - s.born) / (s.falls ? DROP_MS : 300), 0, 1), out = line && now > lineAt && !line.includes(s.i);
      if (x < 1) busy = true;
      s.mark.visible = now >= s.born;
      if (s.falls) s.holder.position.y += (1 - bounce(x)) * ((n - s.at[0]) * wide.y + .4);
      s.mark.scale.setScalar((s.falls ? 1 : Math.max(.01, pop(x))) * (out ? .55 : 1));
      for (const m of s.mark.children) m.material = (out ? mat.dim : off ? mat.off : mat.marks)[s.who];
    }
    plates.forEach((set, a) => set.forEach((P, k) => {
      const off = k === layer ? 0 : w.f, o = w['p' + a], can = pickable?.[a][k], hot = hover === k && mode !== 'cube' && (mode === 'split' || k !== layer);
      const tint = c => c.copy(can ? ink.pick : ink.muted).lerp(ink.muted, off);
      P.root.visible = o > .01;
      P.root.position[DIR[a]] = (k - (n - 1) / 2) * wide[DIR[a]] + away(a, k);
      tint(P.fill.material.color);
      P.fill.material.opacity = o * (hot ? .26 : can ? .1 : .09) * (1 - off * .5) * (can && k === layer ? 1 - w.f * .6 : 1);
      tint(P.rim.material.color);
      P.rim.material.opacity = o * ((can || hot ? .95 : .45) * (1 - off) + (hot ? .7 : .25) * off);
      P.grid.material.color.copy(ink.muted);
      P.grid.material.opacity = o * .35 * (1 - off * .5);
    }));
    // The chosen layer: squares that can be picked, and where the piece would land.
    const ready = mode === 'pick' && w.f > .6 && targets;
    pads.forEach((pad, q) => {
      const i = cellOn(n, axis, layer, Math.floor(q / n), q % n), to = ready && spots[i].who === null ? targets[i] : null;
      pad.visible = to !== null;
      if (!pad.visible) return;
      pad.position.copy(spots[i].holder.position);
      pad.quaternion.copy(plates[axis][layer].root.quaternion);
      pad.material = mat.pads[i === aim ? 2 : to === i ? 1 : 0];
    });
    const land = ready && aim !== null ? targets[aim] : null;
    ghosts.forEach((g, who) => {
      g.visible = land !== null && who === me && spots[land].who === null;
      if (g.visible) { g.position.copy(spots[land].holder.position); g.quaternion.copy(camera.quaternion); }
    });
    const solid = 1 - open;
    box.visible = floor.root.visible = solid > .01;
    mat.box.opacity = .4 * solid;
    mat.floor.opacity = .1 * solid;
    floor.rim.material.color.copy(ink.muted);
    floor.rim.material.opacity = 0;
    floor.grid.material.color.copy(ink.muted);
    floor.grid.material.opacity = .4 * solid;
    const L = lastCell === null || line ? null : spots[lastCell];
    mat.glow.color.copy(ink.ink).lerp(ink.bg, L && L.at[axis] !== layer ? w.f * .55 : 0); // quieter on a grayed layer
    glows.forEach((g, who) => {
      g.visible = !!L && L.who === who && L.mark.visible;
      if (!g.visible) return;
      g.position.copy(L.holder.position);
      g.quaternion.copy(camera.quaternion);
      g.scale.copy(L.mark.scale);
    });
    const grow = line ? clamp((now - lineAt) / 350, 0, 1) : 0;
    beam.visible = grow > 0;
    if (line && grow < 1) busy = true;
    if (beam.visible) {
      A.copy(spots[line[0]].holder.position);
      B.copy(spots[line.at(-1)].holder.position).sub(A);
      const len = B.length();
      beam.scale.set(1, len * ease(grow) / 1.1, 1);
      beam.position.copy(A).addScaledVector(B, ease(grow) / 2);
      beam.quaternion.setFromUnitVectors(UP, B.normalize());
      mat.beam.color.copy(spots[line[0]].who ? ink.o : ink.x);
    }
    renderer.render(scene, camera);
    return busy;
  }

  function placeLabels() {
    const on = mode !== 'cube' && v['p' + axis] > .7, taken = [];
    // Nearest to the chosen layer first: moved in on it, numbers beyond the edge would pile up there.
    const order = [...labels.keys()].sort((a, b) => Math.abs(a - layer) - Math.abs(b - layer));
    for (const k of order) {
      const b = labels[k];
      b.hidden = !on;
      if (!on) continue;
      const can = !!pickable?.[axis][k];
      b.classList.toggle('can', can && (mode === 'split' || k === layer));
      b.classList.toggle('hot', hover === k || (mode === 'pick' && k === layer));
      b.setAttribute('aria-label', layerLabel(axis, k));
      let best = null; // beside the corner that sticks out: left for horizontal layers, below for the others
      for (const x of [-.5, .5]) for (const y of [-.5, .5]) {
        const p = plates[axis][k].root.localToWorld(A.set(x * n, y * n, 0)).project(camera), sx = (p.x + 1) / 2 * (W + 2 * over) - over, sy = (1 - p.y) / 2 * (H + 2 * over) - over;
        if (!best || (axis === 0 ? sx < best[0] : sy > best[1])) best = [sx, sy];
      }
      const out = mode === 'pick' && !fingers() ? over : 0; // numbers follow the layers past the edges
      const x = clamp(best[0] - (axis === 0 ? 17 : 0), 14 - out, W - 14 + out), y = clamp(best[1] + (axis === 0 ? 0 : 15), 14 - out, H - 14);
      b.hidden = mode === 'pick' && taken.some(([a, c]) => Math.hypot(a - x, c - y) < 26);
      if (b.hidden) continue;
      taken.push([x, y]);
      b.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`;
    }
  }

  let coast = [0, 0], before = 0;
  function frame(now) {
    raf = 0;
    if (dead) return;
    const dt = Math.min(50, now - before || 16);
    before = now;
    dirty = false;
    if (move) {
      const x = clamp((now - move.at) / MOVE_MS, 0, 1), y = ease(x);
      for (const k in move.to) v[k] = move.from[k] + (move.to[k] - move.from[k]) * y;
      if (x === 1) move = null; else dirty = true;
    } else if (mode === 'cube') {
      if (spin && !grabs.size) { v.az = free.az += spin * dt; dirty = true; }
      if (!grabs.size && Math.hypot(...coast) > .004) {
        turn(coast[0] * dt, coast[1] * dt);
        coast = coast.map(c => c * .94 ** (dt / 16));
        dirty = true;
      }
    }
    offset();
    if (easePulls(dt)) dirty = true;
    if (draw(v, now)) dirty = true;
    placeLabels();
    if (dirty) wake();
  }
  function wake() {
    dirty = true;
    if (!raf && !dead && n) raf = requestAnimationFrame(frame);
  }

  // ---- Touch and mouse ----
  const grabs = new Map(), ray = new Raycaster();
  let far = 0, pinch = 0, stamp = 0;
  function turn(az, el) {
    free.az += az;
    if (!turntable) free.el = clamp(free.el + el, -85, 85);
    if (!move) { v.az = free.az; v.el = free.el; }
  }
  // What is under the pointer: a cell of the chosen layer first, then any other layer.
  function under(e) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    const set = plates[axis];
    if (mode === 'pick') {
      const hit = ray.intersectObject(set[layer].fill, false)[0];
      if (hit) {
        const p = set[layer].root.worldToLocal(hit.point), spotIn = x => clamp(Math.floor(x + n / 2), 0, n - 1);
        return { cell: cellOn(n, axis, layer, spotIn(-p.y), spotIn(p.x)), k: -1 };
      }
    }
    const hit = ray.intersectObjects(set.map(P => P.fill), false)[0];
    return { cell: null, k: hit ? set.findIndex(P => P.fill === hit.object) : -1 };
  }
  // The layer closest to the mouse on screen, when it is not over one. -1 if none is near.
  function closest(e) {
    if (e.pointerType === 'touch' || mode === 'cube') return -1;
    const r = canvas.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = -1, least = LOOK.near;
    plates[axis].forEach((P, k) => {
      const at = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(([x, y]) => {
        const p = P.root.localToWorld(A.set(x * n, y * n, 0)).project(camera);
        return [(p.x + 1) / 2 * r.width, (1 - p.y) / 2 * r.height];
      });
      at.forEach(([ax, ay], i) => {
        const [bx, by] = at[(i + 1) % 4], dx = bx - ax, dy = by - ay, t = clamp(((mx - ax) * dx + (my - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        const d = Math.hypot(ax + dx * t - mx, ay + dy * t - my);
        if (d < least) { least = d; best = k; }
      });
    });
    return best;
  }
  function point(e) {
    const u = under(e), by = e.pointerType === 'touch' ? -1 : u.cell !== null ? layer : u.k >= 0 ? u.k : closest(e), cell = u.cell !== null && targets && targets[u.cell] !== null ? u.cell : null;
    canvas.style.cursor = cell !== null || u.k >= 0 ? 'pointer' : '';
    if (u.k !== hover || cell !== aim || by !== near) { hover = u.k; aim = cell; near = by; wake(); }
    return { ...u, cell, inside: u.cell !== null };
  }
  function setZoom(z) {
    if (turntable) return;
    zoom = clamp(z, .7, 1.8);
    if (!move) v.d = freeDistance();
    wake();
  }
  const spread = () => { const [a, b] = [...grabs.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  canvas.style.touchAction = turntable ? 'pan-y' : 'none'; // the home page can still scroll
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    grabs.set(e.pointerId, [e.clientX, e.clientY]);
    if (grabs.size === 1) far = 0;
    if (grabs.size === 2) { pinch = spread() / zoom; far = 99; }
    coast = [0, 0];
    if (mode === 'pick' && !move) point(e); // touch: shows the square until the finger lifts
  };
  canvas.onpointermove = e => {
    const was = grabs.get(e.pointerId);
    if (!was) {
      if (mode !== 'cube' && e.pointerType !== 'touch' && !move) point(e);
      return;
    }
    const dx = e.clientX - was[0], dy = e.clientY - was[1];
    grabs.set(e.pointerId, [e.clientX, e.clientY]);
    far += Math.hypot(dx, dy);
    if (mode === 'pick' && !move) point(e);
    if (mode !== 'cube') return;
    if (grabs.size === 2) return setZoom(spread() / pinch);
    if (far < 6) return;
    const dt = Math.max(4, e.timeStamp - stamp);
    stamp = e.timeStamp;
    turn(-dx * .45, dy * .45);
    coast = [-dx * .45 / dt, dy * .45 / dt];
    canvas.style.cursor = 'grabbing';
    wake();
  };
  canvas.onpointerup = canvas.onpointercancel = e => {
    if (!grabs.delete(e.pointerId)) return;
    if (e.timeStamp - stamp > 60) coast = [0, 0]; // held still before letting go
    if (mode === 'cube') canvas.style.cursor = 'grab';
    if (e.type === 'pointerup' && !move && !grabs.size) {
      if (mode === 'cube') { if (far < 8) onTap?.(); } else {
        const { cell, k, inside } = point(e);
        if (cell !== null) onCell?.(cell);
        else if (far < 8 && k >= 0) onLayer?.(k);
        else if (far < 8 && !inside && mode === 'pick') onLayer?.(null); // beside the layers: show them all again
      }
    }
    if (e.pointerType !== 'mouse') { hover = near = -1; aim = null; }
    wake();
  };
  canvas.onpointerleave = () => { hover = near = -1; aim = null; wake(); };
  canvas.addEventListener('wheel', e => { if (mode !== 'cube' || turntable) return; e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY * .001)); }, { passive: false });
  canvas.addEventListener('webglcontextrestored', wake);

  // The canvas reaches a little past its place on the page, so corners of a turning cube
  // are not cut off. W and H stay the size of the place itself.
  function fill() {
    edge = Math.round(Math.min(W, H) * .1);
    over = turntable || fingers() ? edge : edge * 3; // room for the other layers beside a chosen one
    renderer.setSize(W + 2 * over, H + 2 * over);
    canvas.style.left = canvas.style.top = -over + 'px';
    camera.aspect = W / H;
    offset();
    trim();
  }
  function offset() { camera.setViewOffset(W, H, -over - v.px, -over - v.py, W + 2 * over, H + 2 * over); }
  function trim() { canvas.style.clipPath = `inset(${mode !== 'pick' ? over - edge : fingers() ? over : 0}px)`; }

  const watcher = new ResizeObserver(() => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    W = w;
    H = h;
    theme(); // colors can only be read once this is on the page
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    fill();
    if (n) {
      const s = spin;
      show(mode, axis, layer, true);
      spin = s;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      frame(performance.now()); // straight away, or the resized canvas flashes empty
    }
  });
  watcher.observe(host);
  theme();

  return {
    host, update, show, theme,
    // For the size tool: draws everything again after LOOK has changed.
    resize() {
      const was = { cells: spots.map(s => s.who), last: lastCell, line, pick: pickable, to: targets, mine: me }, size = n;
      cutShapes();
      n = 0;
      update({ size, ...was });
    },
    spin(speed) { spin = calm.matches ? 0 : speed; wake(); },
    // Turns the free view to the side that shows a line best.
    faceLine(cells) { Object.assign(free, bestSide(cells)); zoom = 1; },
    // A square picture of the finished cube.
    picture(size) {
      const side = line ? bestSide(line) : START, was = renderer.getPixelRatio();
      renderer.setPixelRatio(1);
      renderer.setSize(size, size, false);
      camera.aspect = 1;
      camera.clearViewOffset();
      const [w0, h0] = [W, H];
      W = H = size;
      const flat = { ...side, d: fit(side.az, side.el, boxPoints(n / 2, n / 2, n / 2), 4, 4), tx: 0, ty: 0, tz: 0, s0: 0, s1: 0, s2: 0, p0: 0, p1: 0, p2: 0, f: 0 };
      draw(flat, Infinity);
      const url = canvas.toDataURL();
      [W, H] = [w0, h0];
      renderer.setPixelRatio(was);
      fill();
      draw(v, performance.now());
      wake();
      return url;
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      watcher.disconnect();
      for (const o of [...extra, ...Object.values(shapes), ...Object.values(mat).flat()]) o.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      labels.forEach(l => l.remove());
    },
  };
}
