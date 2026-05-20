let rafId       = null;
let lastTime    = 0;
let updateFn    = null;
let renderFn    = null;
let isRunning   = false;

const MAX_DT = 0.1; // cap delta to avoid spiral of death

function loop(timestamp) {
  if (!isRunning) return;

  const dt = Math.min((timestamp - lastTime) / 1000, MAX_DT);
  lastTime = timestamp;

  if (updateFn) updateFn(dt);
  if (renderFn) renderFn();

  rafId = requestAnimationFrame(loop);
}

export function startLoop(update, render) {
  if (isRunning) return;
  updateFn  = update;
  renderFn  = render;
  isRunning = true;
  lastTime  = performance.now();
  rafId     = requestAnimationFrame(loop);
}

export function stopLoop() {
  isRunning = false;
  if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
}
