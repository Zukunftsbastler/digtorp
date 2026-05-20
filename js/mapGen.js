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
  nest:           { hp: 0,  color: '#3d1a00', rim: '#6b3000', label: 'Nest',          reward: null },
  dirt:           { hp: 3,  color: '#7a5c10', rim: '#9a7820', label: 'Dirt',           reward: { dirt: 2 } },
  rock:           { hp: 6,  color: '#4a4a5a', rim: '#666677', label: 'Rock',           reward: { dirt: 1 } },
  cavern:         { hp: 0,  color: '#111128', rim: '#22224a', label: 'Cavern',         reward: null },
  dirt_vein:      { hp: 4,  color: '#9a7820', rim: '#c09a28', label: 'Rich Dirt',      reward: { dirt: 8, biomass: 2 } },
  biomass_vein:   { hp: 3,  color: '#3a6e35', rim: '#5a9e50', label: 'Biomass',        reward: { biomass: 6 } },
  nectar_vein:    { hp: 4,  color: '#c8a000', rim: '#ffd700', label: 'Nectar Vein',    reward: { nectar: 3 } },
  fungi_vein:     { hp: 4,  color: '#6b2aa0', rim: '#9b3fd8', label: 'Fungi Cluster',  reward: { fungi: 3 } },
  dew_pool:       { hp: 3,  color: '#0080a0', rim: '#00b4d8', label: 'Dew Pool',       reward: { dewDrops: 3 } },
  chitin_deposit: { hp: 5,  color: '#7a3800', rim: '#b55a1a', label: 'Chitin Deposit', reward: { chitin: 4 } },
  enemy_spider:   { hp: 15, color: '#8B0000', rim: '#cc2200', label: 'Spider',         reward: { chitin: 5,  biomass: 3 }, isEnemy: true, strength: 3  },
  enemy_centipede:{ hp: 30, color: '#600000', rim: '#a01800', label: 'Centipede',      reward: { chitin: 12, biomass: 8 }, isEnemy: true, strength: 8  },
  enemy_beetle:   { hp: 50, color: '#400000', rim: '#800000', label: 'Beetle Grub',    reward: { chitin: 20, royalJelly: 1 }, isEnemy: true, strength: 15 },
  boss_spider:    { hp: 150,color: '#200000', rim: '#600000', label: 'GIANT SPIDER',   reward: { chitin: 60, royalJelly: 3 }, isEnemy: true, isBoss: true, strength: 35 },
};

const SOIL_TABLE_NEAR  = [
  ['dirt', 0.68], ['rock', 0.84], ['dirt_vein', 0.90],
  ['biomass_vein', 0.94], ['cavern', 0.97], ['nectar_vein', 1.0],
];
const SOIL_TABLE_MID   = [
  ['dirt', 0.50], ['rock', 0.65], ['cavern', 0.72],
  ['dirt_vein', 0.78], ['biomass_vein', 0.82], ['nectar_vein', 0.86],
  ['fungi_vein', 0.89], ['dew_pool', 0.91], ['enemy_spider', 0.94],
  ['enemy_centipede', 0.97], ['enemy_beetle', 0.99], ['chitin_deposit', 1.0],
];
const SOIL_TABLE_DEEP  = [
  ['dirt', 0.30], ['rock', 0.48], ['cavern', 0.56],
  ['dirt_vein', 0.60], ['biomass_vein', 0.63], ['nectar_vein', 0.67],
  ['fungi_vein', 0.71], ['dew_pool', 0.73], ['chitin_deposit', 0.76],
  ['enemy_spider', 0.80], ['enemy_centipede', 0.85], ['enemy_beetle', 0.90],
  ['boss_spider', 0.92], ['dew_pool', 1.0],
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
  ['dirt', 0.25], ['rock', 0.45], ['cavern', 0.55],
  ['nectar_vein', 0.62], ['dew_pool', 0.67], ['chitin_deposit', 0.72],
  ['enemy_spider', 0.78], ['enemy_centipede', 0.84], ['enemy_beetle', 0.91],
  ['boss_spider', 0.95], ['fungi_vein', 1.0],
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
  ['dirt', 0.22], ['rock', 0.38], ['cavern', 0.50],
  ['biomass_vein', 0.56], ['fungi_vein', 0.64], ['chitin_deposit', 0.70],
  ['nectar_vein', 0.74], ['enemy_spider', 0.79], ['enemy_centipede', 0.86],
  ['enemy_beetle', 0.92], ['boss_spider', 0.96], ['dew_pool', 1.0],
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
    mined:    def.hp === 0 && type !== 'enemy_spider' && type !== 'enemy_centipede' && type !== 'enemy_beetle' && type !== 'boss_spider',
    revealed: false,
    x, y,
  };
  // cavern and nest are passable by default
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
  // Reveal initial 3x3 nest area
  for (let dx = -2; dx <= 2; dx++) {
    for (let dy = -2; dy <= 2; dy++) {
      const tile = getTile(dx, dy);
      tile.revealed = true;
      tile.mined    = true;
      storeTile(dx, dy, tile);
    }
  }
  // Reveal the ring around the nest so player has tiles to click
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

// Click/attack a tile. Returns true if tile was interacted with.
export function interactTile(x, y) {
  if (!isWithinNest(x, y)) return false;
  State.stats.totalClicks++;

  const tile = getTile(x, y);
  if (!tile.revealed) return false;
  if (tile.mined) return false;

  const def = TILE_DEFS[tile.type];

  if (def?.isEnemy) {
    const winProb = calcWinProb(tile.type);
    if (Math.random() < winProb) {
      const dmg = State.colony.strength;
      tile.hp -= dmg;
      spawnParticles(x, y, def.color);
      spawnFloatingText(x, y, `-${Math.ceil(dmg)} HP`, '#ff8844');
      if (tile.hp <= 0) {
        tile.mined = true;
        State.stats.enemiesDefeated++;
        spawnReward(x, y, def.reward);
        spawnParticles(x, y, '#ff4444');
        revealNeighbors(x, y);
        notify(`${def.label} defeated!`);
        checkMilestones();
      }
    } else {
      const loss = getPopLossOnFail(tile.type);
      State.colony.population = Math.max(0, State.colony.population - loss);
      spawnFloatingText(x, y, `-${loss} pop!`, '#ff4444');
      notify(`${def.label} repelled your attack! -${loss} population`);
    }
    storeTile(x, y, tile);
    return true;
  }

  const clickPower = State.mult.clickPower;
  tile.hp -= clickPower;
  spawnParticles(x, y, def?.color || '#8B6914');

  if (tile.hp <= 0) {
    tile.mined = true;
    spawnReward(x, y, def?.reward);
    revealNeighbors(x, y);
    checkMilestones();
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
    const dist = Math.sqrt(tile.x * tile.x + tile.y * tile.y);
    priority.push({ tile, dist, key });
  }
  if (priority.length === 0) return;
  priority.sort((a, b) => a.dist - b.dist);
  const target = priority[0].tile;
  interactTile(target.x, target.y);
}

export function expandNest() {
  const cost = getExpansionCost();
  const s = State;
  if ((s.resources.dirt || 0) < cost.dirt) return false;
  if (cost.biomass && (s.resources.biomass || 0) < cost.biomass) return false;

  s.resources.dirt -= cost.dirt;
  if (cost.biomass) s.resources.biomass = (s.resources.biomass || 0) - cost.biomass;

  s.map.nestRadius += 4;
  s.map.expansions++;

  // Reveal new frontier: walk every stored mined tile and expose its unreveled neighbors
  const dirs8 = [[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]];
  for (const storedTile of Object.values(s.map.tiles)) {
    if (!storedTile.mined) continue;
    for (const [dx, dy] of dirs8) {
      const nx = storedTile.x + dx, ny = storedTile.y + dy;
      if (!isWithinNest(nx, ny)) continue;
      const nk = `${nx},${ny}`;
      if (s.map.tiles[nk]?.revealed) continue;
      const nTile = getTile(nx, ny);
      nTile.revealed = true;
      storeTile(nx, ny, nTile);
      s.stats.tilesRevealed++;
    }
  }
  notify('Territory expanded!');
  return true;
}

export function getExpansionCost() {
  const base = 200 * Math.pow(3, State.map.expansions);
  const mult = State.mult.expansionCost;
  return {
    dirt: Math.floor(base * mult),
    biomass: State.map.expansions >= 1 ? Math.floor(30 * State.map.expansions * mult) : 0,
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

  tile.hp -= amount;

  if (tile.hp <= 0) {
    tile.mined = true;
    if (def.isEnemy) {
      State.stats.enemiesDefeated++;
      notify(`${def.label} defeated by your workers!`);
      spawnParticles(x, y, '#ff4444');
    } else {
      spawnParticles(x, y, def.color);
    }
    revealNeighbors(x, y);
    checkMilestones();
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
