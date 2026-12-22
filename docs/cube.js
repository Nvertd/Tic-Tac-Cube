// The 3D view. It draws whatever it is told and reports which layer was tapped;
// it knows nothing about turns or players. createCube returns null without WebGL.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, LineSegments, BufferGeometry, Float32BufferAttribute,
  SphereGeometry, TorusGeometry, CapsuleGeometry, PlaneGeometry, MeshStandardMaterial, MeshBasicMaterial, LineBasicMaterial,
  HemisphereLight, DirectionalLight, Color, Vector2, Vector3, Quaternion, Euler, Raycaster, DoubleSide,
} from './vendor/three.js';
import { placeOf } from './game.js';

const FOV = 28, TAN = Math.tan(FOV * Math.PI / 360);
export const MOVE_MS = 450; // the camera's trip between views
export const DROP_MS = 520; // a piece falling into place
// Axis 0 stacks horizontal layers, 1 runs front to back (rows), 2 left to right (columns).
const DIR = ['y', 'z', 'x'];
const OPEN_VIEW = [[-30, 28], [-50, 20], [-40, 20]]; // turn and tilt while separated
const FACE_VIEW = [[0, 90], [0, 0], [-90, 0]]; // straight onto a layer: from above, the front, the left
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

export function createCube(host, { onLayer, onTap, faceBox, layerLabel = String, still = false } = {}) {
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

  const shapes = {
    dot: new SphereGeometry(.045, 10, 8), bar: new CapsuleGeometry(.075, .58, 5, 12), ring: new TorusGeometry(.255, .075, 12, 32),
    last: frameShape(.98, .05), beam: new CapsuleGeometry(.05, 1, 4, 10),
  };
  const mat = {
    dot: new MeshBasicMaterial(), marks: [new MeshStandardMaterial({ roughness: .5 }), new MeshStandardMaterial({ roughness: .5 })],
    dim: [new MeshBasicMaterial(), new MeshBasicMaterial()],
    last: new MeshBasicMaterial({ side: DoubleSide }), beam: new MeshBasicMaterial(),
    box: new LineBasicMaterial({ transparent: true }), floor: new MeshBasicMaterial({ transparent: true, side: DoubleSide, depthWrite: false }),
  };
  let ink = {}, n = 0, spots = [], plates = [[], [], []], labels = [], box, floor, lastRing, beam, extra = [];
  let mode = 'cube', axis = 0, layer = 0, hover = -1, pickable = null, line = null, lineAt = 0, lastCell = null;
  let free = { ...START }, zoom = 1, spin = 0, W = 1, H = 1, dirty = true, raf = 0, dead = false;
  // Everything about the view that can move smoothly. s: how far apart the layers are,
  // p: how visible each set of layers is, f: how much everything but one layer is hidden.
  let v = { ...START, d: 20, tx: 0, ty: 0, tz: 0, s0: 0, s1: 0, s2: 0, p0: 0, p1: 0, p2: 0, f: 0 }, move = null;

  function theme() {
    const css = getComputedStyle(document.documentElement);
    for (const k of ['x', 'o', 'pick', 'muted', 'line', 'surface', 'bg']) ink[k] = new Color(css.getPropertyValue('--' + k).trim());
    [ink.x, ink.o].forEach((c, i) => {
      mat.marks[i].color.copy(c);
      mat.marks[i].emissive.copy(c).multiplyScalar(.18);
      mat.dim[i].color.copy(c).lerp(ink.bg, .62);
    });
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
    const h = n / 2, keep = o => (extra.push(o), o);
    spots = Array.from({ length: n ** 3 }, (_, i) => {
      const [l, r, c] = placeOf(n, i), holder = new Group(), dot = new Mesh(shapes.dot, mat.dot);
      holder.add(dot);
      all.add(holder);
      return { i, at: [l, r, c], home: { x: c - h + .5, y: l - h + .5, z: r - h + .5 }, holder, dot, who: null, mark: null, born: -1e9, falls: false };
    });
    const grid = [];
    for (let k = 1; k < n; k++) grid.push(k - h, -h, 0, k - h, h, 0, -h, k - h, 0, h, k - h, 0);
    const G = { fill: keep(new PlaneGeometry(n, n)), rim: keep(frameShape(n, .05)), grid: keep(lineShape(grid)) };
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
    lastRing = new Mesh(shapes.last, mat.last);
    beam = new Mesh(shapes.beam, mat.beam);
    all.add(box, lastRing, beam);
    labels = onLayer ? Array.from({ length: n }, (_, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'layerno';
      b.textContent = k + 1;
      b.onclick = () => onLayer(k);
      b.onpointerenter = () => { hover = k; wake(); };
      b.onpointerleave = () => { hover = -1; wake(); };
      host.append(b);
      return b;
    }) : [];
    line = null;
    lastCell = null;
  }

  function setMark(s, who, now, how) {
    s.who = who;
    if (s.mark) s.holder.remove(s.mark);
    s.mark = null;
    s.dot.visible = who === null;
    if (who === null) return;
    s.mark = new Group();
    if (who === 0) for (const a of [1, -1]) {
      const bar = new Mesh(shapes.bar, mat.marks[0]);
      bar.rotation.z = a * Math.PI / 4;
      s.mark.add(bar);
    } else s.mark.add(new Mesh(shapes.ring, mat.marks[1]));
    s.holder.add(s.mark);
    s.born = how == null || calm.matches ? -1e9 : now + how.wait;
    s.falls = !!how?.fall;
  }

  // animate: null shows new pieces at once; { wait, fall } brings them in.
  function update({ size, cells, last = null, line: won = null, pick = null, animate = null }) {
    if (size !== n) { setup(size); show(mode, axis, layer, true); }
    const now = performance.now();
    cells.forEach((who, i) => { if (spots[i].who !== who) setMark(spots[i], who, now, animate); });
    if (won && !line) lineAt = animate && !calm.matches ? now + animate.wait + (animate.fall ? DROP_MS : 200) : -1e9;
    line = won;
    lastCell = last;
    pickable = pick;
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
  const freeDistance = () => n * .87 / Math.sin(Math.atan(TAN * Math.min(1, W / H))) / zoom;
  const gap = () => n * .62;
  function goalFor() {
    const zero = { tx: 0, ty: 0, tz: 0, s0: 0, s1: 0, s2: 0, p0: 0, p1: 0, p2: 0, f: 0 };
    if (mode === 'cube') return { ...zero, az: free.az, el: free.el, d: freeDistance() };
    const g = { ...zero, ['s' + axis]: gap(), ['p' + axis]: 1 }, half = [n / 2, n / 2, n / 2], order = [1, 2, 0];
    half[order[axis]] += gap() * (n - 1) / 2;
    if (mode === 'split') {
      const [az, el] = OPEN_VIEW[axis];
      return { ...g, az, el, d: fit(az, el, boxPoints(...half), axis === 0 ? 34 : 10, axis === 0 ? 8 : 30) };
    }
    const [az, el] = FACE_VIEW[axis], b = faceBox?.() ?? { size: H * .9, dy: 0 };
    const d = n * H / (2 * b.size * TAN), t = new Vector3();
    t[DIR[axis]] = (layer - (n - 1) / 2) * (1 + gap());
    t.add(new Vector3(0, b.dy / H * 2 * d * TAN, 0).applyQuaternion(turnOf(az, el)));
    return { ...g, az, el, d, tx: t.x, ty: t.y, tz: t.z, f: 1 };
  }
  function show(m, a = axis, k = layer, instant = false) {
    mode = m;
    axis = a;
    layer = k;
    hover = -1;
    spin = 0;
    const to = goalFor();
    v.az = to.az + ((v.az - to.az + 540) % 360 + 360) % 360 - 180; // turn the short way round
    if (instant || calm.matches) { Object.assign(v, to); move = null; } else move = { from: { ...v }, to, at: performance.now() };
    canvas.style.cursor = m === 'cube' && onTap ? 'grab' : '';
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

  // ---- Drawing ----
  const A = new Vector3(), B = new Vector3(), UP = new Vector3(0, 1, 0);
  function draw(w, now) {
    turnOf(w.az, w.el, camera.quaternion);
    camera.position.set(0, 0, w.d).applyQuaternion(camera.quaternion).add(A.set(w.tx, w.ty, w.tz));
    camera.far = w.d + n * 8;
    camera.updateMatrixWorld();
    const wide = { x: 1 + w.s2, y: 1 + w.s0, z: 1 + w.s1 }, open = Math.max(w.p0, w.p1, w.p2);
    let busy = false;
    for (const s of spots) {
      const hidden = w.f * (s.at[axis] === layer ? 0 : 1);
      s.holder.position.set(s.home.x * wide.x, s.home.y * wide.y, s.home.z * wide.z);
      s.holder.visible = hidden < .98;
      s.holder.scale.setScalar(1 - hidden);
      if (!s.mark) continue;
      s.holder.quaternion.copy(camera.quaternion);
      const x = clamp((now - s.born) / (s.falls ? DROP_MS : 300), 0, 1), out = line && now > lineAt && !line.includes(s.i);
      if (x < 1) busy = true;
      s.mark.visible = now >= s.born;
      if (s.falls) s.holder.position.y += (1 - bounce(x)) * ((n - s.at[0]) * wide.y + .4);
      s.mark.scale.setScalar((s.falls ? 1 : Math.max(.01, pop(x))) * (out ? .55 : 1));
      for (const m of s.mark.children) m.material = (out ? mat.dim : mat.marks)[s.who];
    }
    plates.forEach((set, a) => set.forEach((P, k) => {
      const hidden = w.f * (k === layer ? 0 : 1), o = w['p' + a] * (1 - hidden), can = pickable?.[a][k], hot = hover === k && mode === 'split';
      P.root.visible = o > .01;
      P.root.position[DIR[a]] = (k - (n - 1) / 2) * wide[DIR[a]];
      P.fill.material.color.copy(can ? ink.pick : ink.muted);
      P.fill.material.opacity = o * (hot ? .26 : can ? .1 : .09);
      P.rim.material.color.copy(can ? ink.pick : ink.muted);
      P.rim.material.opacity = o * (can || hot ? .95 : .45);
      P.grid.material.color.copy(ink.muted);
      P.grid.material.opacity = o * .35;
    }));
    const solid = 1 - open;
    box.visible = floor.root.visible = solid > .01;
    mat.box.opacity = .4 * solid;
    mat.floor.opacity = .1 * solid;
    floor.rim.material.color.copy(ink.muted);
    floor.rim.material.opacity = 0;
    floor.grid.material.color.copy(ink.muted);
    floor.grid.material.opacity = .4 * solid;
    const L = lastCell === null || line ? null : spots[lastCell];
    lastRing.visible = !!L && L.who !== null && now >= L.born + (L.falls ? DROP_MS * .6 : 0) && L.holder.visible;
    if (lastRing.visible) {
      lastRing.position.copy(L.holder.position);
      lastRing.quaternion.copy(camera.quaternion);
      lastRing.scale.copy(L.holder.scale);
      mat.last.color.copy(L.who ? ink.o : ink.x);
    }
    const grow = line ? clamp((now - lineAt) / 350, 0, 1) : 0;
    beam.visible = grow > 0 && w.f < .5;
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
    const on = mode === 'split' && v['p' + axis] > .7;
    labels.forEach((b, k) => {
      b.hidden = !on;
      if (!on) return;
      const can = !!pickable?.[axis][k];
      b.classList.toggle('can', can);
      b.classList.toggle('hot', hover === k);
      b.setAttribute('aria-label', layerLabel(axis, k));
      let best = null; // beside the corner that sticks out: left for horizontal layers, below for the others
      for (const x of [-.5, .5]) for (const y of [-.5, .5]) {
        const p = plates[axis][k].root.localToWorld(A.set(x * n, y * n, 0)).project(camera), sx = (p.x + 1) / 2 * W, sy = (1 - p.y) / 2 * H;
        if (!best || (axis === 0 ? sx < best[0] : sy > best[1])) best = [sx, sy];
      }
      b.style.transform = `translate(-50%, -50%) translate(${best[0] - (axis === 0 ? 17 : 0)}px, ${best[1] + (axis === 0 ? 0 : 15)}px)`;
    });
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
      if (spin) { v.az = free.az += spin * dt; dirty = true; }
      if (!grabs.size && Math.hypot(...coast) > .004) {
        turn(coast[0] * dt, coast[1] * dt);
        coast = coast.map(c => c * .94 ** (dt / 16));
        dirty = true;
      }
    }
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
    free.el = clamp(free.el + el, -85, 85);
    if (!move) { v.az = free.az; v.el = free.el; }
  }
  function layerAt(e) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    const hit = ray.intersectObjects(plates[axis].map(P => P.fill), false)[0];
    return hit ? plates[axis].findIndex(P => P.fill === hit.object) : -1;
  }
  function setZoom(z) {
    zoom = clamp(z, .7, 1.8);
    if (!move) v.d = freeDistance();
    wake();
  }
  const spread = () => { const [a, b] = [...grabs.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  if (!still) {
    canvas.style.touchAction = 'none';
    canvas.onpointerdown = e => {
      canvas.setPointerCapture(e.pointerId);
      grabs.set(e.pointerId, [e.clientX, e.clientY]);
      if (grabs.size === 1) far = 0;
      if (grabs.size === 2) { pinch = spread() / zoom; far = 99; }
      coast = [0, 0];
    };
    canvas.onpointermove = e => {
      const was = grabs.get(e.pointerId);
      if (!was) {
        if (mode !== 'split' || e.pointerType === 'touch') return;
        const k = layerAt(e);
        canvas.style.cursor = k < 0 ? '' : 'pointer';
        if (k !== hover) { hover = k; wake(); }
        return;
      }
      const dx = e.clientX - was[0], dy = e.clientY - was[1];
      grabs.set(e.pointerId, [e.clientX, e.clientY]);
      far += Math.hypot(dx, dy);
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
      if (e.type === 'pointerup' && far < 8 && !move) {
        if (mode === 'cube') onTap?.();
        else if (mode === 'split') { const k = layerAt(e); if (k >= 0) onLayer?.(k); }
      }
      wake();
    };
    canvas.onpointerleave = () => { if (hover >= 0) { hover = -1; wake(); } };
    canvas.addEventListener('wheel', e => { if (mode !== 'cube') return; e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY * .001)); }, { passive: false });
  }
  canvas.addEventListener('webglcontextrestored', wake);

  const watcher = new ResizeObserver(() => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    W = w;
    H = h;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    renderer.setSize(W, H);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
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
    spin(speed) { spin = calm.matches ? 0 : speed; wake(); },
    // Turns the free view to the side that shows a line best.
    faceLine(cells) { Object.assign(free, bestSide(cells)); zoom = 1; },
    // A square picture of the finished cube.
    picture(size) {
      const side = line ? bestSide(line) : START, was = renderer.getPixelRatio();
      renderer.setPixelRatio(1);
      renderer.setSize(size, size, false);
      camera.aspect = 1;
      camera.updateProjectionMatrix();
      const [w0, h0] = [W, H];
      W = H = size;
      const flat = { ...side, d: fit(side.az, side.el, boxPoints(n / 2, n / 2, n / 2), 4, 4), tx: 0, ty: 0, tz: 0, s0: 0, s1: 0, s2: 0, p0: 0, p1: 0, p2: 0, f: 0 };
      draw(flat, Infinity);
      const url = canvas.toDataURL();
      [W, H] = [w0, h0];
      renderer.setPixelRatio(was);
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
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
