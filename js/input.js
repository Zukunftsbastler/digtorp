import { State } from './state.js';
import { screenToTile, screenToWorld, worldToScreen } from './renderer.js';
import { interactTile, isWithinNest, getTile, TILE_DEFS } from './mapGen.js';

const TAP_MOVE_THRESHOLD = 8; // px
const TAP_TIME_THRESHOLD = 250; // ms

let onTileInteract = null;

export function initInput(canvas, tileInteractCb) {
  onTileInteract = tileInteractCb;

  if (!State.camera) {
    State.camera = { x: 0, y: 0, zoom: 1 };
  }

  // Touch
  canvas.addEventListener('touchstart',  onTouchStart,  { passive: false });
  canvas.addEventListener('touchmove',   onTouchMove,   { passive: false });
  canvas.addEventListener('touchend',    onTouchEnd,    { passive: false });
  canvas.addEventListener('touchcancel', onTouchEnd,    { passive: false });

  // Mouse
  canvas.addEventListener('mousedown',   onMouseDown);
  canvas.addEventListener('mousemove',   onMouseMove);
  canvas.addEventListener('mouseup',     onMouseUp);
  canvas.addEventListener('mouseleave',  onMouseUp);
  canvas.addEventListener('wheel',       onWheel, { passive: false });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  // Keyboard
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup',   onKeyUp);
}

// ── Touch State ──
let touches       = {};
let touchStartPos = {};
let touchStartTime = {};
let isPinching    = false;
let lastPinchDist = 0;
let panStartCam   = null;
let panStartTouch = null;

function getTouchMidpoint(t1, t2) {
  return { x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 };
}
function getTouchDist(t1, t2) {
  const dx = t1.clientX - t2.clientX, dy = t1.clientY - t2.clientY;
  return Math.sqrt(dx * dx + dy * dy);
}

function onTouchStart(e) {
  e.preventDefault();
  for (const t of e.changedTouches) {
    touches[t.identifier]       = t;
    touchStartPos[t.identifier] = { x: t.clientX, y: t.clientY };
    touchStartTime[t.identifier] = performance.now();
  }

  const ids = Object.keys(touches);
  if (ids.length === 2) {
    isPinching = true;
    const [a, b] = ids.map(id => touches[id]);
    lastPinchDist = getTouchDist(a, b);
    panStartCam = null;
  } else if (ids.length === 1) {
    isPinching = false;
    panStartCam   = { ...State.camera };
    panStartTouch = touchStartPos[ids[0]];
  }
}

function onTouchMove(e) {
  e.preventDefault();
  for (const t of e.changedTouches) touches[t.identifier] = t;

  const ids = Object.keys(touches);
  if (ids.length >= 2) {
    const [a, b] = ids.map(id => touches[id]);
    const dist = getTouchDist(a, b);
    if (lastPinchDist > 0) {
      const factor = dist / lastPinchDist;
      State.camera.zoom = Math.min(3, Math.max(0.3, State.camera.zoom * factor));
    }
    lastPinchDist = dist;
    isPinching = true;
  } else if (ids.length === 1 && !isPinching && panStartCam) {
    const id = ids[0];
    const t  = touches[id];
    const start = panStartTouch;
    const dx = (t.clientX - start.x) / (40 * State.camera.zoom);
    const dy = (t.clientY - start.y) / (40 * State.camera.zoom);
    State.camera.x = panStartCam.x - dx;
    State.camera.y = panStartCam.y - dy;
  }
}

function onTouchEnd(e) {
  e.preventDefault();
  for (const t of e.changedTouches) {
    const id   = t.identifier;
    const sp   = touchStartPos[id];
    const st   = touchStartTime[id];
    const now  = performance.now();

    if (sp && !isPinching) {
      const dx = t.clientX - sp.x, dy = t.clientY - sp.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const dur  = now - st;
      if (dist < TAP_MOVE_THRESHOLD && dur < TAP_TIME_THRESHOLD) {
        handleTap(t.clientX, t.clientY);
      }
    }

    delete touches[id];
    delete touchStartPos[id];
    delete touchStartTime[id];
  }

  if (Object.keys(touches).length < 2) {
    isPinching = false;
    lastPinchDist = 0;
    if (Object.keys(touches).length === 1) {
      const id = Object.keys(touches)[0];
      panStartCam   = { ...State.camera };
      panStartTouch = { x: touches[id].clientX, y: touches[id].clientY };
    }
  }
}

// ── Mouse State ──
let mouseDown     = false;
let mouseStartPos = null;
let mouseMoved    = false;
let mouseStartCam = null;
let lastHoverTile = null;

function onMouseDown(e) {
  if (e.button !== 0) return;
  mouseDown     = true;
  mouseMoved    = false;
  mouseStartPos = { x: e.clientX, y: e.clientY };
  mouseStartCam = { ...State.camera };
}

function onMouseMove(e) {
  if (!mouseDown) {
    updateTooltip(e.clientX, e.clientY);
    return;
  }
  const dx = e.clientX - mouseStartPos.x;
  const dy = e.clientY - mouseStartPos.y;
  if (Math.sqrt(dx * dx + dy * dy) > TAP_MOVE_THRESHOLD) {
    mouseMoved = true;
    State.camera.x = mouseStartCam.x - dx / (40 * State.camera.zoom);
    State.camera.y = mouseStartCam.y - dy / (40 * State.camera.zoom);
  }
}

function onMouseUp(e) {
  if (!mouseDown) return;
  if (!mouseMoved && e.type === 'mouseup') {
    handleTap(e.clientX, e.clientY);
  }
  mouseDown = false;
}

function onWheel(e) {
  e.preventDefault();
  const factor = e.deltaY > 0 ? 0.9 : 1.1;
  State.camera.zoom = Math.min(3, Math.max(0.3, State.camera.zoom * factor));
}

// ── Keyboard ──
const keys = {};
export function getKeys() { return keys; }

function onKeyDown(e) { keys[e.key] = true; }
function onKeyUp(e)   { delete keys[e.key]; }

const CAMERA_SPEED = 6; // tiles/sec
export function handleKeyboardPan(dt) {
  const spd = CAMERA_SPEED * dt;
  if (keys['ArrowLeft']  || keys['a'] || keys['A']) State.camera.x -= spd;
  if (keys['ArrowRight'] || keys['d'] || keys['D']) State.camera.x += spd;
  if (keys['ArrowUp']    || keys['w'] || keys['W']) State.camera.y -= spd;
  if (keys['ArrowDown']  || keys['s'] || keys['S']) State.camera.y += spd;
  if (keys['+'] || keys['=']) State.camera.zoom = Math.min(3, State.camera.zoom * (1 + dt * 1.5));
  if (keys['-'])              State.camera.zoom = Math.max(0.3, State.camera.zoom * (1 - dt * 1.5));
}

// ── Core Interaction ──
function handleTap(clientX, clientY) {
  const rect = document.getElementById('game-canvas').getBoundingClientRect();
  const sx = clientX - rect.left;
  const sy = clientY - rect.top;
  const { x, y } = screenToTile(sx, sy);
  interactTile(x, y);
  if (onTileInteract) onTileInteract(x, y);
}

// ── Tooltip ──
function updateTooltip(clientX, clientY) {
  const el   = document.getElementById('tile-tooltip');
  if (!el) return;
  const rect = document.getElementById('game-canvas').getBoundingClientRect();
  const sx = clientX - rect.left;
  const sy = clientY - rect.top;
  const { x, y } = screenToTile(sx, sy);

  if (!isWithinNest(x, y)) { el.classList.remove('visible'); return; }

  const tile = getTile(x, y);
  if (!tile.revealed || tile.mined) { el.classList.remove('visible'); return; }

  const def = TILE_DEFS[tile.type];
  if (!def) { el.classList.remove('visible'); return; }

  const maxHp = def.hp || 1;
  let content = `<strong>${def.label}</strong>`;
  if (!tile.mined && def.hp > 0) content += `<br>HP: ${Math.ceil(tile.hp)}/${maxHp}`;
  if (def.reward) content += `<br>Yields: ${Object.entries(def.reward).map(([r,a])=>`${a} ${r}`).join(', ')}`;
  if (def.isEnemy) content += `<br><span style="color:#cc4444">ENEMY</span>`;

  el.innerHTML = content;
  el.style.left = (sx + 12) + 'px';
  el.style.top  = (sy - 8)  + 'px';
  el.classList.add('visible');
}
