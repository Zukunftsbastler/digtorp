import { State } from './state.js';
import { getTile, getTileType, TILE_DEFS, isWithinNest, getExpansionCost } from './mapGen.js';

const TILE_SIZE = 40;
let canvas, ctx;
let dpr = 1;

const ENTITY_COLORS = {
  workerAnt:     { body: '#8B6000', rim: '#c09000' },
  termiteDigger: { body: '#7a5000', rim: '#a07000' },
  fungusFarmer:  { body: '#6a3aA0', rim: '#9b3fd8' },
  dewCollector:  { body: '#007090', rim: '#00aad0' },
  soldierAnt:    { body: '#9a2000', rim: '#cc4400' },
};

export function initRenderer(canvasEl) {
  canvas = canvasEl;
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
}

export function resizeCanvas() {
  if (!canvas) return;
  dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width  = rect.width  * dpr;
  canvas.height = rect.height * dpr;
  ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
}

export function getCssSize() {
  const rect = canvas.getBoundingClientRect();
  return { w: rect.width, h: rect.height };
}

export function worldToScreen(wx, wy) {
  const { w, h } = getCssSize();
  const cam = State.camera;
  return {
    x: (wx - cam.x) * TILE_SIZE * cam.zoom + w / 2,
    y: (wy - cam.y) * TILE_SIZE * cam.zoom + h / 2,
  };
}

export function screenToWorld(sx, sy) {
  const { w, h } = getCssSize();
  const cam = State.camera;
  return {
    x: (sx - w / 2) / (TILE_SIZE * cam.zoom) + cam.x,
    y: (sy - h / 2) / (TILE_SIZE * cam.zoom) + cam.y,
  };
}

export function screenToTile(sx, sy) {
  const w = screenToWorld(sx, sy);
  return { x: Math.floor(w.x), y: Math.floor(w.y) };
}

function ts() { return TILE_SIZE * State.camera.zoom; }

function drawRect(wx, wy, color, rimColor, label) {
  const tileS = ts();
  const { x, y } = worldToScreen(wx, wy);

  ctx.fillStyle = color;
  ctx.fillRect(x, y, tileS, tileS);

  if (rimColor) {
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, tileS - 1, tileS - 1);
  }
}

function drawDirt(wx, wy, color, rim, seed) {
  const tileS = ts();
  const { x, y } = worldToScreen(wx, wy);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, tileS, tileS);

  // Texture dots
  const h1 = (wx * 374761 + wy * 1234567 + seed) & 0xFFFFFF;
  const h2 = (wx * 999983 + wy * 786433  + seed) & 0xFFFFFF;
  const darkCol = shadeColor(color, -30);
  ctx.fillStyle = darkCol;
  const s = Math.max(2, tileS * 0.08);
  ctx.fillRect(x + (h1 % 10) / 10 * tileS, y + (h2 % 10) / 10 * tileS, s, s);
  ctx.fillRect(x + ((h1 >> 4) % 10) / 10 * tileS, y + ((h2 >> 4) % 10) / 10 * tileS, s * 0.7, s * 0.7);

  ctx.strokeStyle = rim;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, tileS - 1, tileS - 1);
}

function drawRock(wx, wy) {
  const tileS = ts();
  const { x, y } = worldToScreen(wx, wy);
  ctx.fillStyle = '#4a4a5a';
  ctx.fillRect(x, y, tileS, tileS);

  // Crack lines
  ctx.strokeStyle = '#333344';
  ctx.lineWidth = Math.max(1, tileS * 0.04);
  ctx.beginPath();
  ctx.moveTo(x + tileS * 0.3, y + tileS * 0.2);
  ctx.lineTo(x + tileS * 0.5, y + tileS * 0.6);
  ctx.lineTo(x + tileS * 0.7, y + tileS * 0.4);
  ctx.stroke();

  ctx.strokeStyle = '#666677';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, tileS - 1, tileS - 1);
}

function drawCavern(wx, wy) {
  const tileS = ts();
  const { x, y } = worldToScreen(wx, wy);
  ctx.fillStyle = '#0a0a18';
  ctx.fillRect(x, y, tileS, tileS);
  // Subtle stalactite hints
  ctx.fillStyle = '#161630';
  const cx2 = x + tileS * 0.5;
  ctx.beginPath();
  ctx.moveTo(cx2 - tileS * 0.15, y);
  ctx.lineTo(cx2, y + tileS * 0.3);
  ctx.lineTo(cx2 + tileS * 0.15, y);
  ctx.closePath();
  ctx.fill();
}

function drawVein(wx, wy, baseColor, accentColor, shape) {
  const tileS = ts();
  const { x, y } = worldToScreen(wx, wy);
  ctx.fillStyle = baseColor;
  ctx.fillRect(x, y, tileS, tileS);

  ctx.fillStyle = accentColor;
  const s = Math.max(3, tileS * 0.18);
  const offsets = [[0.25, 0.25], [0.65, 0.35], [0.4, 0.6], [0.7, 0.65]];
  for (const [ox, oy] of offsets) {
    if (shape === 'circle') {
      ctx.beginPath();
      ctx.arc(x + ox * tileS, y + oy * tileS, s * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(x + ox * tileS - s * 0.4, y + oy * tileS - s * 0.4, s, s);
    }
  }
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, tileS - 1, tileS - 1);
}

function drawEnemy(wx, wy, type, hpRatio) {
  const tileS = ts();
  const { x, y } = worldToScreen(wx, wy);
  const def = TILE_DEFS[type];
  ctx.fillStyle = def.color;
  ctx.fillRect(x, y, tileS, tileS);

  const cx2 = x + tileS / 2, cy2 = y + tileS / 2;
  const r  = tileS * 0.22;

  if (type === 'enemy_spider' || type === 'boss_spider') {
    // Body
    ctx.fillStyle = def.rim;
    ctx.beginPath(); ctx.arc(cx2, cy2, r, 0, Math.PI * 2); ctx.fill();
    // Legs (8 lines)
    ctx.strokeStyle = def.rim;
    ctx.lineWidth = Math.max(1, tileS * 0.035);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx2 + Math.cos(a) * r, cy2 + Math.sin(a) * r);
      ctx.lineTo(cx2 + Math.cos(a) * tileS * 0.44, cy2 + Math.sin(a) * tileS * 0.44);
      ctx.stroke();
    }
  } else if (type === 'enemy_centipede') {
    ctx.fillStyle = def.rim;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(x + tileS * (0.25 + i * 0.25), cy2, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Beetle
    ctx.fillStyle = def.rim;
    ctx.beginPath();
    ctx.ellipse(cx2, cy2, r * 1.2, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = shadeColor(def.rim, -40);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx2, cy2 - r); ctx.lineTo(cx2, cy2 + r); ctx.stroke();
  }

  // HP bar
  if (hpRatio < 1) {
    const bw = tileS * 0.8, bh = Math.max(3, tileS * 0.08);
    const bx = x + tileS * 0.1, by = y + tileS - bh - 2;
    ctx.fillStyle = '#400000';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#cc0000';
    ctx.fillRect(bx, by, bw * hpRatio, bh);
  }

  if (def.isBoss) {
    ctx.strokeStyle = '#ff6600';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, tileS - 2, tileS - 2);
  }
}

function drawNest(wx, wy) {
  const tileS = ts();
  const { x, y } = worldToScreen(wx, wy);
  ctx.fillStyle = '#2a1200';
  ctx.fillRect(x, y, tileS, tileS);
  ctx.fillStyle = '#4a2200';
  const r = tileS * 0.35;
  ctx.beginPath();
  ctx.arc(x + tileS / 2, y + tileS / 2, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8B4400';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, tileS - 1, tileS - 1);
}

function drawMined(wx, wy) {
  const tileS = ts();
  const { x, y } = worldToScreen(wx, wy);
  ctx.fillStyle = '#080502';
  ctx.fillRect(x, y, tileS, tileS);
}

function drawFog(wx, wy) {
  const tileS = ts();
  const { x, y } = worldToScreen(wx, wy);
  ctx.fillStyle = '#1a1206';
  ctx.fillRect(x, y, tileS, tileS);
  ctx.strokeStyle = '#2a1e06';
  ctx.lineWidth = 0.5;
  ctx.strokeRect(x + 0.5, y + 0.5, tileS - 1, tileS - 1);
}

function drawOutOfBounds(wx, wy) {
  const tileS = ts();
  const { x, y } = worldToScreen(wx, wy);
  ctx.fillStyle = '#030201';
  ctx.fillRect(x, y, tileS, tileS);
}

function drawHpOverlay(wx, wy, hpRatio) {
  if (hpRatio >= 1) return;
  const tileS = ts();
  const { x, y } = worldToScreen(wx, wy);
  const bw = tileS * 0.8, bh = Math.max(3, tileS * 0.1);
  const bx = x + tileS * 0.1, by = y + 2;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = '#44cc44';
  ctx.fillRect(bx, by, bw * hpRatio, bh);
}

function tileOnScreen(wx, wy) {
  const tileS = ts();
  const { x, y } = worldToScreen(wx, wy);
  const { w, h } = getCssSize();
  return x < w + tileS && x > -tileS && y < h + tileS && y > -tileS;
}

function shadeColor(hex, pct) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, ((n >> 16) & 0xff) + pct));
  const g = Math.min(255, Math.max(0, ((n >> 8)  & 0xff) + pct));
  const b = Math.min(255, Math.max(0, (n         & 0xff) + pct));
  return `rgb(${r},${g},${b})`;
}

export function render() {
  if (!ctx) return;
  const { w, h } = getCssSize();
  ctx.clearRect(0, 0, w, h);

  // Background fill
  ctx.fillStyle = '#030201';
  ctx.fillRect(0, 0, w, h);

  const tileS = ts();
  const cam = State.camera;

  // Visible world range in tiles
  const left   = Math.floor((0 - w / 2) / tileS + cam.x) - 1;
  const right  = Math.ceil((w - w / 2) / tileS + cam.x) + 1;
  const top    = Math.floor((0 - h / 2) / tileS + cam.y) - 1;
  const bottom = Math.ceil((h - h / 2) / tileS + cam.y) + 1;

  for (let wx = left; wx <= right; wx++) {
    for (let wy = top; wy <= bottom; wy++) {
      renderTile(wx, wy);
    }
  }

  // Nest boundary ring
  drawNestBorder();

  // Entities (ants / workers on the map)
  renderEntities();

  // Particles
  renderParticles();
  // Floating texts
  renderFloatingTexts();
}

function renderTile(wx, wy) {
  const inNest = isWithinNest(wx, wy);
  if (!inNest) {
    drawOutOfBounds(wx, wy);
    return;
  }

  const tile = getTile(wx, wy);

  if (!tile.revealed) {
    drawFog(wx, wy);
    return;
  }

  if (tile.mined) {
    drawMined(wx, wy);
    return;
  }

  const maxHp = TILE_DEFS[tile.type]?.hp || 1;
  const hpRatio = tile.hp / maxHp;

  switch (tile.type) {
    case 'nest':           drawNest(wx, wy); break;
    case 'dirt':           drawDirt(wx, wy, '#7a5c10', '#9a7820', State.seed); break;
    case 'rock':           drawRock(wx, wy); break;
    case 'cavern':         drawCavern(wx, wy); break;
    case 'dirt_vein':      drawVein(wx, wy, '#9a7820', '#c09a28', 'square'); break;
    case 'biomass_vein':   drawVein(wx, wy, '#3a6e35', '#5a9e50', 'square'); break;
    case 'nectar_vein':    drawVein(wx, wy, '#a07800', '#ffd700', 'circle'); break;
    case 'fungi_vein':     drawVein(wx, wy, '#5a1a80', '#9b3fd8', 'circle'); break;
    case 'dew_pool':       drawVein(wx, wy, '#005070', '#00b4d8', 'circle'); break;
    case 'chitin_deposit': drawVein(wx, wy, '#6a3000', '#b55a1a', 'square'); break;
    case 'enemy_spider':
    case 'enemy_centipede':
    case 'enemy_beetle':
    case 'boss_spider':    drawEnemy(wx, wy, tile.type, hpRatio); break;
    default:               drawDirt(wx, wy, '#7a5c10', '#9a7820', State.seed);
  }

  if (!TILE_DEFS[tile.type]?.isEnemy) {
    drawHpOverlay(wx, wy, hpRatio);
  }
}

function drawNestBorder() {
  const r = State.map.nestRadius;
  const tileS = ts();
  ctx.save();
  ctx.strokeStyle = 'rgba(180, 130, 20, 0.4)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);

  const { x: cx, y: cy } = worldToScreen(0, 0);
  ctx.beginPath();
  ctx.arc(cx + tileS / 2, cy + tileS / 2, r * tileS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function renderEntities() {
  const tileS = ts();
  for (const e of State.entities) {
    const ex = e.x + (e.animOffX || 0);
    const ey = e.y + (e.animOffY || 0);
    const { x, y } = worldToScreen(ex, ey);

    const col = ENTITY_COLORS[e.type] || { body: '#8B6000', rim: '#c09000' };
    const r = tileS * 0.16;

    // Body
    ctx.fillStyle = col.body;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = col.rim;
    ctx.lineWidth = Math.max(1, tileS * 0.03);
    ctx.stroke();

    // Small dot when carrying payload
    if (e.state === 'returning' && Object.keys(e.payload || {}).length > 0) {
      ctx.fillStyle = '#ffdd44';
      ctx.beginPath();
      ctx.arc(x + r * 0.65, y - r * 0.65, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }

    // HP bar (only when damaged)
    if (e.hp < e.maxHp) {
      const bw = r * 2.8;
      const bh = Math.max(2, tileS * 0.05);
      const bx = x - bw / 2;
      const by = y - r - bh - 2;
      ctx.fillStyle = '#400000';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#44cc44';
      ctx.fillRect(bx, by, bw * (e.hp / e.maxHp), bh);
    }
  }
}

function renderParticles() {
  for (const p of State.particles) {
    ctx.globalAlpha = p.opacity;
    ctx.fillStyle = p.color;
    const { x, y } = worldToScreen(p.x, p.y);
    ctx.fillRect(x - p.size / 2, y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function renderFloatingTexts() {
  ctx.textAlign = 'center';
  for (const ft of State.floatingTexts) {
    ctx.globalAlpha = ft.opacity;
    ctx.font = `bold ${Math.max(10, 13 * State.camera.zoom)}px 'Courier New', monospace`;
    const { x, y } = worldToScreen(ft.x, ft.y);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillText(ft.text, x + 1, y + 1);
    ctx.fillStyle = ft.color || '#f0d080';
    ctx.fillText(ft.text, x, y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

export function updateParticles(dt) {
  for (const p of State.particles) {
    p.x   += p.vx * dt;
    p.y   += p.vy * dt;
    p.age += dt;
    p.opacity = Math.max(0, 1 - p.age / p.maxAge);
  }
  State.particles = State.particles.filter(p => p.age < p.maxAge);
}

export function updateFloatingTexts(dt) {
  for (const ft of State.floatingTexts) {
    ft.y   += ft.vy * dt;
    ft.age += dt;
    ft.opacity = ft.age < ft.maxAge * 0.6 ? 1 : Math.max(0, 1 - (ft.age - ft.maxAge * 0.6) / (ft.maxAge * 0.4));
  }
  State.floatingTexts = State.floatingTexts.filter(f => f.age < f.maxAge);
}
