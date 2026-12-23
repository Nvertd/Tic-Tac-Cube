// Small labels for whatever has a title, shown almost at once. The browser's own take about a
// second and ignore the theme. Only for a mouse: fingers don't hover.
const DELAY = 80, GAP = 8, EDGE = 8;

export function quickTips() {
  if (!HTMLElement.prototype.showPopover) return; // older browsers keep their own
  // A popover sits above open dialogs too.
  const box = document.createElement('div');
  box.className = 'quicktip';
  box.popover = 'manual';
  box.ariaHidden = 'true'; // screen readers read the title itself
  document.body.append(box);
  let on = null, text = '', timer = 0;

  // While the mouse is on it, the title is taken off so that the browser doesn't show it as well.
  const take = () => { if (on.title) { text = on.title; on.removeAttribute('title'); } };
  const hide = () => { clearTimeout(timer); if (box.matches(':popover-open')) box.hidePopover(); };
  const leave = () => {
    hide();
    if (on && !on.title) on.title = text;
    on = null;
  };
  const show = () => {
    if (!on.isConnected) return leave();
    take(); // it may have changed since
    if (on.innerText.trim() === text) return; // already written on it
    box.textContent = text;
    box.showPopover();
    const r = on.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
    box.style.left = Math.max(EDGE, Math.min(innerWidth - w - EDGE, r.left + (r.width - w) / 2)) + 'px';
    box.style.top = (r.bottom + GAP + h > innerHeight - EDGE ? r.top - GAP - h : r.bottom + GAP) + 'px';
  };

  addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    if (on?.isConnected && on.contains(e.target)) return;
    const next = e.target.closest?.('[title]:not([title=""])');
    leave();
    if (!next) return;
    on = next;
    take();
    timer = setTimeout(show, DELAY);
  });
  document.documentElement.addEventListener('pointerleave', leave);
  addEventListener('pointerdown', hide);
  addEventListener('click', () => { if (on) take(); }); // a button that renames itself, like the theme switch
  addEventListener('scroll', hide, true);
  addEventListener('keydown', hide);
}
