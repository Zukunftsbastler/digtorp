import { State } from './state.js';
import { screenToTile } from './renderer.js';
import { interactTile, isWithinNest, getTile, TILE_DEFS } from './mapGen.js';
import { hideFloatTooltip, scheduleFloatTooltip, hideInfoSheet } from './infoSystem.js';

const TAP_MOVE_THRESHOLD  = 8;   // px — beyond this, a touch is a pan not a tap
const TAP_TIME_THRESHOLD  = 260; // ms — quicker than this = tap
const LONG_PRESS_DELAY    = 480; // ms — longer than this = long-press (inspect)

let onTileInteract = null;

// ── Inspect Mode ──────────────────────────────────────────────────────────────

let _inspectMode = false;
export function setInspectMode(on) {
  _inspectMode = on;
  const btn = document.getElementById('inspect-btn');
  if (btn) btn.classList.toggle('active', on);
}
export function getInspectMode() { return _inspectMode; }

export function initInput(canvas, tileInteractCb) {
  onTileInteract = tileInteractCb;

  canvas.addEventListener('touchstart',  onTouchStart,  { passive: false });
  canvas.addEventListener('touchmove',   onTouchMove,   { passive: false });
  canvas.addEventListener('touchend',    onTouchEnd,    { passive: false });
  canvas.addEventListener('touchcancel', onTouchEnd,    { passive: false });

  canvas.addEventListener('mousedown',   onMouseDown);
  canvas.addEventListener('mousemove',   onMouseMove);
  canvas.addEventListener('mouseup',     onMouseUp);
  canvas.addEventListener('mouseleave',  onMouseLeave);
  canvas.addEventListener('wheel',       onWheel, { passive: false });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup',   onKeyUp);
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideInfoSheet(); });
}

// ── Touch State ───────────────────────────────────────────────────────────────

const touches       = {};
const touchStartPos = {};
const touchStartTime = {};
let isPinching     = false;
let lastPinchDist  = 0;
let panStartCam    = null;
let panStartTouch  = null;

let longPressTimer    = null;
let longPressTriggered = false;

function getTouchDist(t1, t2) {
  const dx = t1.clientX - t2.clientX, dy = t1.clientY - t2.clientY;
  return Math.sqrt(dx * dx + dy * dy);
}

function startLongPressTimer(clientX, clientY) {
  clearLongPressTimer();
  longPressTriggered = false;
  longPressTimer = setTimeout(() => {
    longPressTriggered = true;
    if (navigator.vibrate) navigator.vibrate(40);
    fireTileInspect(clientX, clientY);
  }, LONG_PRESS_DELAY);
}

function clearLongPressTimer() {
  if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }
}

function onTouchStart(e) {
  e.preventDefault();
  for (const t of e.changedTouches) {
    touches[t.identifier]        = t;
    touchStartPos[t.identifier]  = { x: t.clientX, y: t.clientY };
    touchStartTime[t.identifier] = performance.now();
  }

  const ids = Object.keys(touches);
  if (ids.length >= 2) {
    clearLongPressTimer();
    isPinching    = true;
    const [a, b] = ids.map(id => touches[id]);
    lastPinchDist = getTouchDist(a, b);
    panStartCam   = null;
  } else if (ids.length === 1) {
    isPinching    = false;
    panStartCam   = { ...State.camera };
    panStartTouch = touchStartPos[ids[0]];
    startLongPressTimer(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
  }
}

function onTouchMove(e) {
  e.preventDefault();
  for (const t of e.changedTouches) touches[t.identifier] = t;

  const ids = Object.keys(touches);
  if (ids.length >= 2) {
    clearLongPressTimer();
    const [a, b] = ids.map(id => touches[id]);
    const dist = getTouchDist(a, b);
    if (lastPinchDist > 0) {
      const factor = dist / lastPinchDist;
      State.camera.zoom = Math.min(3, Math.max(0.3, State.camera.zoom * factor));
    }
    lastPinchDist = dist;
    isPinching = true;
  } else if (ids.length === 1 && !isPinching && panStartCam) {
    const id    = ids[0];
    const t     = touches[id];
    const start = panStartTouch;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    // Cancel long-press if finger moved significantly
    if (Math.sqrt(dx * dx + dy * dy) > TAP_MOVE_THRESHOLD) {
      clearLongPressTimer();
    }

    State.camera.x = panStartCam.x - dx / (40 * State.camera.zoom);
    State.camera.y = panStartCam.y - dy / (40 * State.camera.zoom);
  }
}

function onTouchEnd(e) {
  e.preventDefault();
  clearLongPressTimer();

  for (const t of e.changedTouches) {
    const id  = t.identifier;
    const sp  = touchStartPos[id];
    const st  = touchStartTime[id];
    const now = performance.now();

    if (sp && !isPinching && !longPressTriggered) {
      const dx   = t.clientX - sp.x, dy = t.clientY - sp.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const dur  = now - st;

      if (dist < TAP_MOVE_THRESHOLD && dur < TAP_TIME_THRESHOLD) {
        if (_inspectMode) {
          fireTileInspect(t.clientX, t.clientY);
        } else {
          handleTap(t.clientX, t.clientY);
        }
      }
    }

    delete touches[id];
    delete touchStartPos[id];
    delete touchStartTime[id];
  }

  longPressTriggered = false;

  if (Object.keys(touches).length < 2) {
    isPinching    = false;
    lastPinchDist = 0;
    if (Object.keys(touches).length === 1) {
      const id = Object.keys(touches)[0];
      panStartCam   = { ...State.camera };
      panStartTouch = { x: touches[id].clientX, y: touches[id].clientY };
    }
  }
}

// ── Mouse State ───────────────────────────────────────────────────────────────

let mouseDown     = false;
let mouseStartPos = null;
let mouseMoved    = false;
let mouseStartCam = null;

function onMouseDown(e) {
  if (e.button !== 0) return;
  mouseDown     = true;
  mouseMoved    = false;
  mouseStartPos = { x: e.clientX, y: e.clientY };
  mouseStartCam = { ...State.camera };
  hideFloatTooltip();
}

function onMouseMove(e) {
  if (!mouseDown) {
    scheduleCanvasTooltip(e.clientX, e.clientY);
    return;
  }
  const dx = e.clientX - mouseStartPos.x;
  const dy = e.clientY - mouseStartPos.y;
  if (Math.sqrt(dx * dx + dy * dy) > TAP_MOVE_THRESHOLD) {
    mouseMoved     = true;
    hideFloatTooltip();
    State.camera.x = mouseStartCam.x - dx / (40 * State.camera.zoom);
    State.camera.y = mouseStartCam.y - dy / (40 * State.camera.zoom);
  }
}

function onMouseUp(e) {
  if (!mouseDown) return;
  if (!mouseMoved && e.type === 'mouseup') {
    if (_inspectMode) {
      fireTileInspect(e.clientX, e.clientY);
    } else {
      handleTap(e.clientX, e.clientY);
    }
  }
  mouseDown = false;
}

function onMouseLeave() {
  mouseDown = false;
  hideFloatTooltip();
}

function onWheel(e) {
  e.preventDefault();
  const factor = e.deltaY > 0 ? 0.9 : 1.1;
  State.camera.zoom = Math.min(3, Math.max(0.3, State.camera.zoom * factor));
}

// ── Keyboard ──────────────────────────────────────────────────────────────────

const keys = {};
export function getKeys() { return keys; }
function onKeyDown(e) { keys[e.key] = true; }
function onKeyUp(e)   { delete keys[e.key]; }

const CAMERA_SPEED = 6;
export function handleKeyboardPan(dt) {
  const spd = CAMERA_SPEED * dt;
  if (keys['ArrowLeft']  || keys['a'] || keys['A']) State.camera.x -= spd;
  if (keys['ArrowRight'] || keys['d'] || keys['D']) State.camera.x += spd;
  if (keys['ArrowUp']    || keys['w'] || keys['W']) State.camera.y -= spd;
  if (keys['ArrowDown']  || keys['s'] || keys['S']) State.camera.y += spd;
  if (keys['+'] || keys['=']) State.camera.zoom = Math.min(3, State.camera.zoom * (1 + dt * 1.5));
  if (keys['-'])              State.camera.zoom = Math.max(0.3, State.camera.zoom * (1 - dt * 1.5));
}

// ── Core Interaction ──────────────────────────────────────────────────────────

function getCanvasRelative(clientX, clientY) {
  const rect = document.getElementById('game-canvas').getBoundingClientRect();
  return { sx: clientX - rect.left, sy: clientY - rect.top };
}

function handleTap(clientX, clientY) {
  const { sx, sy } = getCanvasRelative(clientX, clientY);
  const { x, y }   = screenToTile(sx, sy);
  interactTile(x, y, true);
  if (onTileInteract) onTileInteract(x, y);
}

function fireTileInspect(clientX, clientY) {
  const { sx, sy } = getCanvasRelative(clientX, clientY);
  const { x, y }   = screenToTile(sx, sy);
  document.dispatchEvent(new CustomEvent('tileInspect', { detail: { x, y, clientX, clientY } }));
}

// ── Canvas hover tooltip ──────────────────────────────────────────────────────

let lastTooltipKey = null;

function scheduleCanvasTooltip(clientX, clientY) {
  const { sx, sy } = getCanvasRelative(clientX, clientY);
  const { x, y }   = screenToTile(sx, sy);
  const key        = `${x},${y}`;

  if (!isWithinNest(x, y)) { hideFloatTooltip(); lastTooltipKey = null; return; }
  const tile = getTile(x, y);
  if (!tile.revealed || tile.mined) { hideFloatTooltip(); lastTooltipKey = null; return; }

  if (key === lastTooltipKey) {
    // Already showing this tile — just reposition
    const floatEl = document.getElementById('float-tooltip');
    if (floatEl?.classList.contains('visible')) {
      // reposition happens in infoSystem via scheduleFloatTooltip
    }
    return;
  }

  lastTooltipKey = key;
  // Dispatch so main.js can build the rich content
  document.dispatchEvent(new CustomEvent('tileHover', { detail: { x, y, clientX, clientY } }));
}
