import { State, addResource, formatNum, recalcMultipliers } from './state.js';

// Deterministic per-tile hash — no PRNG state needed
function tileRand(x, y, seed, offset = 0) {
  let h = (seed ^ 0xdeadbeef) >>> 0;
  h = (Math.imul(h + (x * 374761393 | 0), 0x9e3779b9) ^ (y * 1234567891 | 0) ^ (offset * 2654435761 | 0)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 0x100000000;
}

export const TILE_DEFS = {
  nest:           { hp: 0,   hardness: 0, color: '#3d1a00', rim: '#6b3000', label: 'Nest',            reward: null },
  dirt:           { hp: 10,  hardness: 1, color: '#7a5c10', rim: '#9a7820', label: 'Dirt',             reward: { dirt: 2 } },
  rock:           { hp: 27,  hardness: 2, color: '#4a4a5a', rim: '#666677', label: 'Rock',             reward: { dirt: 10 } },
  cavern:         { hp: 0,   hardness: 0, color: '#111128', rim: '#22224a', label: 'Cavern',           reward: null },
  deep_rock:      { hp: 53,  hardness: 3, color: '#2a2a3a', rim: '#3d3d5a', label: 'Granite',          reward: { dirt: 2, chitin: 2 } },
  dirt_vein:      { hp: 13,  hardness: 1, color: '#9a7820', rim: '#c09a28', label: 'Rich Dirt',        reward: { dirt: 8, biomass: 2 } },
  biomass_vein:   { hp: 10,  hardness: 1, color: '#3a6e35', rim: '#5a9e50', label: 'Biomass',          reward: { biomass: 6 } },
  nectar_vein:    { hp: 13,  hardness: 1, color: '#c8a000', rim: '#ffd700', label: 'Nectar Vein',      reward: { nectar: 3 } },
  fungi_vein:     { hp: 13,  hardness: 1, color: '#6b2aa0', rim: '#9b3fd8', label: 'Fungi Cluster',    reward: { fungi: 3 } },
  dew_pool:       { hp: 10,  hardness: 1, color: '#0080a0', rim: '#00b4d8', label: 'Dew Pool',         reward: { dewDrops: 3 } },
  chitin_deposit: { hp: 20,  hardness: 2, color: '#7a3800', rim: '#b55a1a', label: 'Chitin Deposit',   reward: { chitin: 4 } },
  enemy_spider:   { hp: 40,  hardness: 0, color: '#8B0000', rim: '#cc2200', label: 'Spider',           reward: { chitin: 5,  biomass: 3 },  isEnemy: true, strength: 3,  tier: 1, designation: 'Ambush Hunter'    },
  enemy_centipede:{ hp: 80,  hardness: 0, color: '#600000', rim: '#a01800', label: 'Centipede',        reward: { chitin: 12, biomass: 8 },  isEnemy: true, strength: 8,  tier: 1, designation: 'Relentless Marcher' },
  enemy_beetle:   { hp: 130, hardness: 0, color: '#400000', rim: '#800000', label: 'Beetle Grub',      reward: { chitin: 20, royalJelly: 1 }, isEnemy: true, strength: 15, tier: 2, designation: 'Toxic Warden'  },
  boss_spider:    { hp: 400, hardness: 0, color: '#200000', rim: '#600000', label: 'GIANT SPIDER',     reward: { chitin: 60, royalJelly: 3 }, isEnemy: true, isBoss: true, strength: 35, tier: 3, designation: 'Brood Mother' },
};

// Near zone: dist < 4 — no enemies, no deep rock
const SOIL_TABLE_NEAR  = [
  ['dirt', 0.70], ['rock', 0.82], ['dirt_vein', 0.90],
  ['biomass_vein', 0.94], ['cavern', 0.97], ['nectar_vein', 1.0],
];
// Mid zone: dist 4-10
const SOIL_TABLE_MID   = [
  ['dirt', 0.50], ['rock', 0.65], ['cavern', 0.72],
  ['dirt_vein', 0.78], ['biomass_vein', 0.82], ['nectar_vein', 0.86],
  ['fungi_vein', 0.89], ['dew_pool', 0.91], ['enemy_spider', 0.94],
  ['enemy_centipede', 0.97], ['enemy_beetle', 0.99], ['chitin_deposit', 1.0],
];
// Deep zone: dist >= 10
const SOIL_TABLE_DEEP  = [
  ['dirt', 0.25], ['rock', 0.38], ['deep_rock', 0.44], ['cavern', 0.52],
  ['dirt_vein', 0.56], ['biomass_vein', 0.59], ['nectar_vein', 0.63],
  ['fungi_vein', 0.67], ['dew_pool', 0.69], ['chitin_deposit', 0.72],
  ['enemy_spider', 0.76], ['enemy_centipede', 0.81], ['enemy_beetle', 0.86],
  ['boss_spider', 0.88], ['dew_pool', 1.0],
];

const SANDY_TABLE_NEAR = [
  ['dirt', 0.65], ['rock', 0.80], ['dirt_vein', 0.88],
  ['nectar_vein', 0.94], ['dew_pool', 1.0],
];
const SANDY_TABLE_MID  = [
  ['dirt', 0.45], ['rock', 0.60], ['cavern', 0.68],
  ['dirt_vein', 0.74], ['nectar_vein', 0.80], ['dew_pool', 0.85],
  ['chitin_deposit', 0.88], ['enemy_spider', 0.93], ['enemy_beetle', 1.0],
];
const SANDY_TABLE_DEEP = [
  ['dirt', 0.22], ['rock', 0.35], ['deep_rock', 0.41], ['cavern', 0.51],
  ['nectar_vein', 0.58], ['dew_pool', 0.63], ['chitin_deposit', 0.68],
  ['enemy_spider', 0.74], ['enemy_centipede', 0.80], ['enemy_beetle', 0.87],
  ['boss_spider', 0.91], ['fungi_vein', 1.0],
];

const LOG_TABLE_NEAR   = [
  ['dirt', 0.55], ['rock', 0.68], ['biomass_vein', 0.80],
  ['fungi_vein', 0.90], ['nectar_vein', 1.0],
];
const LOG_TABLE_MID    = [
  ['dirt', 0.40], ['rock', 0.55], ['cavern', 0.65],
  ['biomass_vein', 0.74], ['fungi_vein', 0.82], ['nectar_vein', 0.87],
  ['dew_pool', 0.90], ['enemy_centipede', 0.95], ['enemy_beetle', 1.0],
];
const LOG_TABLE_DEEP   = [
  ['dirt', 0.20], ['rock', 0.33], ['deep_rock', 0.39], ['cavern', 0.51],
  ['biomass_vein', 0.57], ['fungi_vein', 0.65], ['chitin_deposit', 0.71],
  ['nectar_vein', 0.75], ['enemy_spider', 0.80], ['enemy_centipede', 0.87],
  ['enemy_beetle', 0.93], ['boss_spider', 0.97], ['dew_pool', 1.0],
];

const BIOME_TABLES = {
  soil:  { near: SOIL_TABLE_NEAR,  mid: SOIL_TABLE_MID,  deep: SOIL_TABLE_DEEP  },
  sandy: { near: SANDY_TABLE_NEAR, mid: SANDY_TABLE_MID, deep: SANDY_TABLE_DEEP },
  log:   { near: LOG_TABLE_NEAR,   mid: LOG_TABLE_MID,   deep: LOG_TABLE_DEEP   },
};

function pickFromTable(table, rng) {
  for (const [type, threshold] of table) {
    if (rng < threshold) return type;
  }
  return table[0][0];
}

export function getTileType(x, y) {
  const { seed, biome } = State;
  const dist = Math.sqrt(x * x + y * y);

  if (dist <= 1.5) return 'nest';

  const tables = BIOME_TABLES[biome] || BIOME_TABLES.soil;
  const r = tileRand(x, y, seed);

  if (dist < 4)  return pickFromTable(tables.near, r);
  if (dist < 10) return pickFromTable(tables.mid, r);
  return pickFromTable(tables.deep, r);
}

export function getTileMaxHp(type) {
  return TILE_DEFS[type]?.hp ?? 3;
}

// Returns full tile data, generating if not in state
export function getTile(x, y) {
  const key = `${x},${y}`;
  const stored = State.map.tiles[key];
  if (stored) return stored;

  const type = getTileType(x, y);
  const def  = TILE_DEFS[type];
  const tile = {
    type,
    hp:       def.hp,
    mined:    def.hp === 0 && !def.isEnemy,
    revealed: false,
    x, y,
  };
  if (type === 'cavern' || type === 'nest') tile.mined = true;
  return tile;
}

export function storeTile(x, y, tile) {
  State.map.tiles[`${x},${y}`] = tile;
}

export function isWithinNest(x, y) {
  return Math.sqrt(x * x + y * y) <= State.map.nestRadius;
}

export function initMap() {
  for (let dx = -2; dx <= 2; dx++) {
    for (let dy = -2; dy <= 2; dy++) {
      const tile = getTile(dx, dy);
      tile.revealed = true;
      tile.mined    = true;
      storeTile(dx, dy, tile);
    }
  }
  for (let dx = -3; dx <= 3; dx++) {
    for (let dy = -3; dy <= 3; dy++) {
      if (Math.abs(dx) <= 2 && Math.abs(dy) <= 2) continue;
      if (!isWithinNest(dx, dy)) continue;
      const tile = getTile(dx, dy);
      tile.revealed = true;
      storeTile(dx, dy, tile);
    }
  }
}

// Cardinal directions only — no diagonal exposure for enemy awakening
const CARDINALS = [[0,1],[0,-1],[1,0],[-1,0]];

function checkEnemyAwakening(x, y, tile) {
  const def = TILE_DEFS[tile.type];
  if (!def?.isEnemy || tile.mined) return;

  // Enemy wakes only when a cardinal-direction mined tile is adjacent (real opening)
  const hasSight = CARDINALS.some(([dx, dy]) => {
    const t = State.map.tiles[`${x+dx},${y+dy}`];
    return t?.mined === true;
  });
  if (!hasSight) return;

  const dist = Math.sqrt(x * x + y * y);
  const tier = dist < 6 ? 1 : dist < 12 ? 2 : 3;

  if (tile.type === 'enemy_beetle') {
    // Beetle stays as a tile, but spawns an expanding toxic aura
    State.beetleAuras.push({
      x: x + 0.5,
      y: y + 0.5,
      radius: 1.0,
      maxRadius: 3.5 + tier,
      growRate: 0.025 + tier * 0.008,
      tileKey: `${x},${y}`,
      collapseTimer: 0,
    });
    notify(`Beetle Grub [T${tier}] awakened! Toxic aura spreading...`);
  } else {
    // Convert tile slot to open space; enemy becomes a moving entity
    tile.mined = true;
    storeTile(x, y, tile);
    State.enemySpawnQueue.push({ type: tile.type, tier, x: x + 0.5, y: y + 0.5 });
    const label = def.label;
    const desig = def.designation ? ` [${def.designation}]` : '';
    notify(`${label}${desig} T${tier} awakened!`);
  }
}

function revealNeighbors(x, y) {
  const neighbors = [[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]];
  for (const [dx, dy] of neighbors) {
    const nx = x + dx, ny = y + dy;
    if (!isWithinNest(nx, ny)) continue;
    const nTile = getTile(nx, ny);
    if (!nTile.revealed) {
      nTile.revealed = true;
      storeTile(nx, ny, nTile);
      State.stats.tilesRevealed++;
      checkEnemyAwakening(nx, ny, nTile);
    }
  }
  // Also check already-revealed enemy tiles that now have cardinal sight
  for (const [dx, dy] of CARDINALS) {
    const nx = x + dx, ny = y + dy;
    const key = `${nx},${ny}`;
    const nTile = State.map.tiles[key];
    if (nTile && nTile.revealed && !nTile.mined && TILE_DEFS[nTile.type]?.isEnemy) {
      checkEnemyAwakening(nx, ny, nTile);
    }
  }
}

function spawnReward(x, y, reward) {
  if (!reward) return;
  for (const [res, amt] of Object.entries(reward)) {
    if (amt > 0) {
      addResource(res, amt);
      spawnFloatingText(x, y, `+${formatNum(amt)} ${res}`);
      if (res === 'dirt') State.stats.totalDirtMined += amt;
    }
  }
}

function spawnParticles(x, y, color) {
  for (let i = 0; i < 6; i++) {
    State.particles.push({
      x: x + 0.5,
      y: y + 0.5,
      vx: (Math.random() - 0.5) * 3,
      vy: (Math.random() - 0.5) * 3 - 1,
      size: 2 + Math.random() * 3,
      color,
      opacity: 1,
      age: 0,
      maxAge: 0.4 + Math.random() * 0.3,
    });
  }
}

function spawnFloatingText(x, y, text, color) {
  State.floatingTexts.push({
    text,
    x: x + 0.5 + (Math.random() - 0.5) * 0.4,
    y: y + 0.2,
    vy: -1.2,
    opacity: 1,
    age: 0,
    maxAge: 1.4,
    color: color || '#f0d080',
  });
}

// Manual click rate limit: max 5 clicks per second
const _manualClickTimes = [];
const CLICK_CAP_PER_SEC = 5;

// Click/attack a tile. Returns true if tile was interacted with.
// Pass manual=true for player clicks (subject to rate limit), false for auto-dig.
export function interactTile(x, y, manual = false) {
  if (!isWithinNest(x, y)) return false;

  if (manual) {
    const now = performance.now();
    while (_manualClickTimes.length > 0 && now - _manualClickTimes[0] > 1000) _manualClickTimes.shift();
    if (_manualClickTimes.length >= CLICK_CAP_PER_SEC) return false;
    _manualClickTimes.push(now);
  }

  // ── Moving entity hit-test (must run before the tile.mined gate) ──────────
  // Spider / centipede enemies awaken into roaming entities; their tile is
  // marked mined immediately, so the normal tile path never reaches them.
  const cx = x + 0.5, cy = y + 0.5;
  for (const entity of State.entities) {
    if (entity.kind !== 'enemy' || entity.state === 'dead') continue;
    const dx = entity.x - cx, dy = entity.y - cy;
    if (dx * dx + dy * dy >= 0.81) continue; // hitbox radius 0.9 tiles
    State.stats.totalClicks++;
    const dmg = Math.max(1, State.mult.clickPower);
    entity.hp -= dmg;
    spawnParticles(x, y, TILE_DEFS[entity.type]?.color || '#8b0000');
    spawnFloatingText(x, y, `-${Math.ceil(dmg)} HP`, '#ff8844');
    // death is picked up by tickEnemyEntity on the next frame
    return true;
  }

  State.stats.totalClicks++;

  const tile = getTile(x, y);
  if (!tile.revealed) return false;
  if (tile.mined) return false;

  const def = TILE_DEFS[tile.type];

  if (def?.isEnemy) {
    // Static enemy tile (beetle grub stays as a tile). Use clickPower for damage.
    const dmg = Math.max(1, State.mult.clickPower);
    tile.hp -= dmg;
    spawnParticles(x, y, def.color);
    spawnFloatingText(x, y, `-${Math.ceil(dmg)} HP`, '#ff8844');
    if (tile.hp <= 0) {
      tile.mined = true;
      State.stats.enemiesDefeated++;
      spawnReward(x, y, def.reward);
      spawnParticles(x, y, '#ff4444');
      revealNeighbors(x, y);
      State.beetleAuras = State.beetleAuras.filter(a => a.tileKey !== `${x},${y}`);
      notify(`${def.label} defeated!`);
      checkMilestones();
      checkAutoExpansion();
    }
    storeTile(x, y, tile);
    return true;
  }

  // Mining power check
  const hardness = def?.hardness || 1;
  if (State.colony.miningPower < hardness) {
    notify(`Cannot mine ${def?.label || 'tile'} — requires Mining Power ${hardness} (yours: ${State.colony.miningPower}). Upgrade mandibles!`);
    return false;
  }

  // Beetle aura penalty for mining inside aura
  const inAura = State.beetleAuras.some(a => {
    const dx = (x + 0.5) - a.x, dy = (y + 0.5) - a.y;
    return Math.sqrt(dx*dx + dy*dy) < a.radius;
  });
  if (inAura) {
    const penalty = 2;
    State.colony.population = Math.max(0, State.colony.population - penalty);
    spawnFloatingText(x, y, `-${penalty} pop! (toxic)`, '#ff4488');
  }

  // Mining speed scales with miningPower vs hardness ratio
  const speedMult = hardness > 0 ? State.colony.miningPower / hardness : 1;
  const clickPower = State.mult.clickPower * speedMult;
  tile.hp -= clickPower;
  spawnParticles(x, y, def?.color || '#8B6914');

  if (tile.hp <= 0) {
    tile.mined = true;
    spawnReward(x, y, def?.reward);
    revealNeighbors(x, y);
    checkMilestones();
    checkAutoExpansion();
  }
  storeTile(x, y, tile);
  return true;
}

// Auto-dig one tile (Termite Diggers)
export function autoDigOnce() {
  const priority = [];
  for (const [key, tile] of Object.entries(State.map.tiles)) {
    if (!tile.revealed || tile.mined) continue;
    if (!isWithinNest(tile.x, tile.y)) continue;
    if (TILE_DEFS[tile.type]?.isEnemy) continue;
    const hardness = TILE_DEFS[tile.type]?.hardness || 1;
    if (State.colony.miningPower < hardness) continue;
    const dist = Math.sqrt(tile.x * tile.x + tile.y * tile.y);
    priority.push({ tile, dist, key });
  }
  if (priority.length === 0) return;
  priority.sort((a, b) => a.dist - b.dist);
  const target = priority[0].tile;
  interactTile(target.x, target.y);
}

// ── Auto-expansion ──────────────────────────────────────────────────────────

const MAX_EXPANSIONS       = 20;   // hard cap — not exported; upgrades reference it via getExpansionInfo
const EXPANSION_THRESHOLD  = 0.08; // expand when ≤8% solid tiles remain in current radius

// Count total tiles and remaining solid (unmined) tiles within nestRadius.
// Un-generated tiles are predicted from getTileType: hp>0 = solid, hp=0 = empty.
function countRadiusState(nestRadius) {
  const ri = Math.ceil(nestRadius);
  let total = 0, unmined = 0;
  for (let x = -ri; x <= ri; x++) {
    for (let y = -ri; y <= ri; y++) {
      if (Math.sqrt(x * x + y * y) > nestRadius) continue;
      total++;
      const stored = State.map.tiles[`${x},${y}`];
      if (stored) {
        if (!stored.mined) unmined++;
      } else {
        if (TILE_DEFS[getTileType(x, y)]?.hp > 0) unmined++;
      }
    }
  }
  return { total, unmined };
}

function revealNewFrontier(nestRadius) {
  const r = Math.ceil(nestRadius);
  const s = State;
  for (let x = -r; x <= r; x++) {
    for (let y = -r; y <= r; y++) {
      if (Math.sqrt(x * x + y * y) > nestRadius) continue;
      const key = `${x},${y}`;
      if (s.map.tiles[key]?.revealed) continue;
      const nTile = getTile(x, y);
      nTile.revealed = true;
      storeTile(x, y, nTile);
      s.stats.tilesRevealed++;
      checkEnemyAwakening(x, y, nTile);
    }
  }
}

// Called after any tile is destroyed. Throttled to avoid redundant O(r²) work.
let _lastExpCheck = 0;
function checkAutoExpansion() {
  const now = performance.now();
  if (now - _lastExpCheck < 200) return; // max 5 checks / second
  _lastExpCheck = now;

  // Cascade: a new ring that's also mostly empty expands again immediately.
  while (State.map.expansions < MAX_EXPANSIONS) {
    const { total, unmined } = countRadiusState(State.map.nestRadius);
    if (total === 0 || unmined / total > EXPANSION_THRESHOLD) break;
    State.map.nestRadius += 4;
    State.map.expansions++;
    revealNewFrontier(State.map.nestRadius);
    notify(`Territory auto-expanded! (Expansion ${State.map.expansions})`);
  }
}

// Exported for the Mine Panel clearance display.
export function getExpansionInfo() {
  const { total, unmined } = countRadiusState(State.map.nestRadius);
  const pctCleared = total > 0 ? Math.round((1 - unmined / total) * 100) : 100;
  return {
    level:      State.map.expansions,
    maxLevel:   MAX_EXPANSIONS,
    nestRadius: State.map.nestRadius,
    pctCleared,
    atMax:      State.map.expansions >= MAX_EXPANSIONS,
  };
}

function checkMilestones() {
  const s = State;
  const d = s.stats.enemiesDefeated;
  if (d === 1)   notify('First enemy defeated! Colony grows stronger.');
  if (d === 10)  { addResource('royalJelly', 1); notify('10 enemies! +1 Royal Jelly'); }
  if (d === 50)  { addResource('royalJelly', 3); notify('50 enemies! +3 Royal Jelly'); }
  if (d === 100) { addResource('royalJelly', 5); notify('100 enemies! +5 Royal Jelly'); }

  const tiles = s.stats.tilesRevealed;
  if (tiles === 20)  notify('Explorer! 20 tiles revealed.');
  if (tiles === 100) { addResource('royalJelly', 1); notify('100 tiles revealed! +1 Royal Jelly'); }
}

export function calcWinProb(tileType) {
  const def = TILE_DEFS[tileType];
  if (!def?.isEnemy) return 1;
  const s = Math.max(1, State.colony.strength);
  const e = def.strength || 10;
  return Math.min(0.95, Math.max(0.05, s / (s + e)));
}

export function getPopLossOnFail(tileType) {
  const def = TILE_DEFS[tileType];
  if (!def?.isEnemy) return 0;
  return Math.max(1, Math.ceil((def.strength || 10) / 8));
}

// Used by entity workers — does NOT auto-reward (entity carries loot back to nest).
export function damageTile(x, y, amount) {
  const key = `${x},${y}`;
  const tile = State.map.tiles[key];
  if (!tile || !tile.revealed || tile.mined) return null;
  const def = TILE_DEFS[tile.type];
  if (!def) return null;

  // Entities also respect mining power for non-enemy tiles
  if (!def.isEnemy) {
    const hardness = def.hardness || 1;
    if (State.colony.miningPower < hardness) return null;
  }

  tile.hp -= amount;

  if (tile.hp <= 0) {
    tile.mined = true;
    if (def.isEnemy) {
      State.stats.enemiesDefeated++;
      State.beetleAuras = State.beetleAuras.filter(a => a.tileKey !== key);
      notify(`${def.label} defeated by your workers!`);
      spawnParticles(x, y, '#ff4444');
    } else {
      spawnParticles(x, y, def.color);
    }
    revealNeighbors(x, y);
    checkMilestones();
    checkAutoExpansion();
    storeTile(x, y, tile);
    return { destroyed: true, reward: def.reward ? { ...def.reward } : {} };
  }

  storeTile(x, y, tile);
  return { destroyed: false };
}

export function notify(msg) {
  const container = document.getElementById('notifications');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'notif';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}
