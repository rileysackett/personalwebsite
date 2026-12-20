// ---------------------------------------------------------------
// FUNCTIONAL PLACEHOLDER ONLY — demonstrates the layering/mechanics
// (fixed full-screen canvas, animated loop, doesn't block clicks on
// the frame above it). Swap the character ramp, noise function, and
// color for your actual design later.
// ---------------------------------------------------------------
const canvas = document.getElementById('ascii-bg');
const ctx = canvas.getContext('2d');
const chars = '.:-=+*#%@';
const fontSize = 14;
let cols, rows, grid;

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  cols = Math.floor(canvas.width / fontSize);
  rows = Math.floor(canvas.height / fontSize);
  grid = new Array(cols * rows).fill(0);
}
window.addEventListener('resize', resize);
resize();

let t = 0;
function animate() {
  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = fontSize + 'px monospace';
  ctx.fillStyle = '#444'; // dim placeholder color, low contrast on purpose

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      // simple sine-based "noise" placeholder — replace with real
      // perlin/simplex noise for smoother motion later
      const v = Math.sin(x * 0.3 + t) + Math.cos(y * 0.3 + t);
      const charIndex = Math.floor(((v + 2) / 4) * chars.length);
      const ch = chars[Math.max(0, Math.min(chars.length - 1, charIndex))];
      ctx.fillText(ch, x * fontSize, y * fontSize);
    }
  }
  t += 0.03;
  requestAnimationFrame(animate);
}
animate();

// =================================================================
// DRAG + RESIZE
// =================================================================
// Shared z-index counter so whatever you last touched comes to front.
let topZ = 10;

// Converts an element's current CSS-percentage position/size (set in
// styles.css) into fixed pixel values, relative to `container`. This
// only runs once on load — after that, drag/resize set left/top/width/
// height directly in px, which overrides the % rules from the CSS file.
function pxify(el, container) {
  const elRect = el.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  el.style.left = (elRect.left - containerRect.left) + 'px';
  el.style.top = (elRect.top - containerRect.top) + 'px';
  el.style.width = elRect.width + 'px';
  el.style.height = elRect.height + 'px';
}

// Makes `el` draggable using `handle` as the grab area (handle can be
// el itself, e.g. for icons, or a child of it, e.g. a window's titlebar).
// Positions are clamped so elements can't be dragged outside `container`.
//
// `onClick`, if given, fires instead of a drag when the pointer barely
// moved between down and up — this is how a desktop icon can be both
// draggable AND clickable to open its app, without the two conflicting.
const CLICK_MOVE_THRESHOLD = 4; // px of movement before it counts as a drag

function makeDraggable(el, handle, container, onClick) {
  handle.addEventListener('pointerdown', (e) => {
    // Ignore drags started on the resize handle or a titlebar button
    // (close/minimize) — otherwise capturing the pointer here reroutes
    // the resulting "click" event to the titlebar instead of the button,
    // and the button's own click listener never fires.
    if (e.target.closest('.resize-handle, .buttons')) return;
    // No dragging while maximized — there's nowhere to drag it to.
    if (el.classList.contains('maximized')) return;

    handle.setPointerCapture(e.pointerId);
    el.style.zIndex = ++topZ;

    const startX = e.clientX;
    const startY = e.clientY;
    const startLeft = el.offsetLeft;
    const startTop = el.offsetTop;
    const containerRect = container.getBoundingClientRect();
    let moved = false;

    function onMove(moveEvent) {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      if (Math.abs(dx) > CLICK_MOVE_THRESHOLD || Math.abs(dy) > CLICK_MOVE_THRESHOLD) {
        moved = true;
      }

      const maxLeft = containerRect.width - el.offsetWidth;
      const maxTop = containerRect.height - el.offsetHeight;

      const newLeft = Math.min(Math.max(0, startLeft + dx), Math.max(0, maxLeft));
      const newTop = Math.min(Math.max(0, startTop + dy), Math.max(0, maxTop));

      el.style.left = newLeft + 'px';
      el.style.top = newTop + 'px';
    }

    function onUp() {
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
      if (!moved && onClick) onClick();
    }

    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
  });
}

// Makes `el` resizable via `handle` (its corner grip), keeping el's
// width:height ratio fixed at `aspectRatio` (width / height) — e.g.
// pass 4/3 to match the main frame's 4:3 shape.
function makeResizable(el, handle, container, aspectRatio) {
  const minWidth = 160; // don't let it shrink into nothing

  handle.addEventListener('pointerdown', (e) => {
    e.stopPropagation(); // don't also trigger the window drag
    handle.setPointerCapture(e.pointerId);
    el.style.zIndex = ++topZ;

    const startX = e.clientX;
    const startWidth = el.offsetWidth;
    const containerRect = container.getBoundingClientRect();

    function onMove(moveEvent) {
      const dx = moveEvent.clientX - startX;
      let newWidth = startWidth + dx;

      // clamp so it can't grow past the container or shrink below minWidth
      const maxWidth = containerRect.right - el.getBoundingClientRect().left;
      newWidth = Math.min(Math.max(minWidth, newWidth), maxWidth);

      const newHeight = newWidth / aspectRatio;

      el.style.width = newWidth + 'px';
      el.style.height = newHeight + 'px';
    }

    function onUp() {
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
    }

    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
  });
}

const frame = document.querySelector('.frame');
const WINDOW_ASPECT_RATIO = 4 / 3;

// Icons: draggable from anywhere on the icon itself.
document.querySelectorAll('.icon').forEach((icon) => {
  pxify(icon, frame);
  icon.style.zIndex = ++topZ;
});

// =================================================================
// APPS (icon <-> window)
// =================================================================
// Each app's window starts hidden. leftPct/topPct/widthPct are % of the
// frame's own size, used ONLY the first time that app is opened, to give
// it a starting spot — after that, drag/resize (in px) take over.
// widthPct 88 (with the shared 4:3 ratio) also comes out to ~88% of the
// frame's height, so leftPct/topPct of 6 centers it with an even ~6% gap
// on all sides — close to fullscreen without literally touching the edges.
const APPS = {
  about:    { leftPct: 6, topPct: 6, widthPct: 88 },
  projects: { leftPct: 6, topPct: 6, widthPct: 88 },
  resume:   { leftPct: 6, topPct: 6, widthPct: 88 },
  gallery:  { leftPct: 6, topPct: 6, widthPct: 88 },
};

function getWindow(appName) {
  return document.getElementById('window-' + appName);
}

// True if `win` has the highest z-index among all currently-open windows
// (i.e. nothing else is drawn on top of it right now).
function isFrontmostWindow(win) {
  let maxZ = -Infinity;
  document.querySelectorAll('.window').forEach((w) => {
    if (w.style.display === 'none') return;
    const z = parseInt(w.style.zIndex, 10) || 0;
    if (z > maxZ) maxZ = z;
  });
  return (parseInt(win.style.zIndex, 10) || 0) === maxZ;
}

// Icon/taskbar click behavior for `appName`:
//   - closed              -> opens it
//   - open, not frontmost -> brings it to the front (doesn't close it)
//   - open AND frontmost  -> closes it (same effect as the window's own X)
function openApp(appName) {
  const win = getWindow(appName);
  if (!win) return;

  if (win.dataset.initialized && win.style.display !== 'none') {
    if (isFrontmostWindow(win)) {
      closeApp(appName);
    } else {
      win.style.zIndex = ++topZ;
    }
    return;
  }

  // First time this app is opened: give its window a starting
  // position/size (from APPS, converted from % to px), then wire up
  // its drag/resize/close behavior. Only needs to happen once.
  if (!win.dataset.initialized) {
    const cfg = APPS[appName];
    const frameRect = frame.getBoundingClientRect();
    const width = frameRect.width * (cfg.widthPct / 100);
    const height = width / WINDOW_ASPECT_RATIO;

    win.style.left = (frameRect.width * (cfg.leftPct / 100)) + 'px';
    win.style.top = (frameRect.height * (cfg.topPct / 100)) + 'px';
    win.style.width = width + 'px';
    win.style.height = height + 'px';

    const titlebar = win.querySelector('.window-titlebar');
    makeDraggable(win, titlebar, frame);

    const handle = win.querySelector('.resize-handle');
    if (handle) makeResizable(win, handle, frame, WINDOW_ASPECT_RATIO);

    const closeBtn = win.querySelector('.btn-close');
    if (closeBtn) closeBtn.addEventListener('click', () => closeApp(appName));

    const maxBtn = win.querySelector('.btn-max');
    if (maxBtn) maxBtn.addEventListener('click', () => toggleMaximize(win));

    win.dataset.initialized = 'true';
  }

  win.style.display = 'flex'; // matches .frame .window's CSS display:flex —
    // 'block' would silently override that (inline styles beat stylesheets),
    // collapsing the titlebar/content layout back to normal block stacking
  win.style.zIndex = ++topZ;
}

function closeApp(appName) {
  const win = getWindow(appName);
  if (win) win.style.display = 'none';
}

// Toggles `win` between its normal floating box and filling the frame
// (minus the taskbar). Remembers the floating position/size in data
// attributes so restoring puts it back exactly where it was.
function toggleMaximize(win) {
  if (win.classList.contains('maximized')) {
    // Restore
    win.style.left = win.dataset.prevLeft;
    win.style.top = win.dataset.prevTop;
    win.style.width = win.dataset.prevWidth;
    win.style.height = win.dataset.prevHeight;
    win.classList.remove('maximized');
  } else {
    // Remember where it was floating, then fill the frame minus the taskbar.
    win.dataset.prevLeft = win.style.left;
    win.dataset.prevTop = win.style.top;
    win.dataset.prevWidth = win.style.width;
    win.dataset.prevHeight = win.style.height;

    const taskbarHeight = document.querySelector('.taskbar').offsetHeight;
    const frameRect = frame.getBoundingClientRect();

    win.style.left = '0px';
    win.style.top = '0px';
    win.style.width = frameRect.width + 'px';
    win.style.height = (frameRect.height - taskbarHeight) + 'px';
    win.classList.add('maximized');
  }
  win.style.zIndex = ++topZ;
}

// Wire up desktop icons: drag to move, click (no drag) to open.
document.querySelectorAll('.icon[data-app]').forEach((icon) => {
  const appName = icon.dataset.app;
  makeDraggable(icon, icon, frame, () => openApp(appName));
});

// =================================================================
// TASKBAR
// =================================================================
const menuBtn = document.getElementById('menu-btn');
const menuPopup = document.getElementById('menu-popup');

menuBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  menuPopup.classList.toggle('open');
});

// Menu popup items open their app and close the popup.
menuPopup.querySelectorAll('.taskbar-menu-item[data-app]').forEach((item) => {
  item.addEventListener('click', () => {
    openApp(item.dataset.app);
    menuPopup.classList.remove('open');
  });
});

// Taskbar icons: plain click, no dragging — same effect as a desktop icon.
document.querySelectorAll('.taskbar-icon[data-app]').forEach((btn) => {
  btn.addEventListener('click', () => openApp(btn.dataset.app));
});

// Clicking anywhere outside the menu popup/button closes the popup.
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.taskbar-left')) {
    menuPopup.classList.remove('open');
  }
});

// =================================================================
// CLOCK — placeholder text for now; swap in a real time string later.
// =================================================================
const clockEl = document.getElementById('taskbar-clock');
function updateClock() {
  const now = new Date();
  clockEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
updateClock();
setInterval(updateClock, 1000 * 30);
