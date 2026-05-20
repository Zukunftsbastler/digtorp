import { State, canAfford, spend, addResource, recalcMultipliers } from './state.js';
import { isWithinNest, TILE_DEFS, damageTile, notify } from './mapGen.js';

export const WORKER_DEFS = {
  workerAnt: {
    label: 'Worker Ant',
    desc: 'Diligent ants that physically mine tiles and carry resources back to the nest.',
    dirtPerSec: 0.15,
    biomassPerSec: 0.05,
    baseCost: 10,
    costMult: 1.13,
    colorA: '#5a3a00', colorB: '#8B6000',
  },
  termiteDigger: {
    label: 'Termite Digger',
    desc: 'Fast tunnelers that automatically mine tiles.',
    dirtPerSec: 0.4,
    biomassPerSec: 0.1,
    autoDigRate: 0.08,
    baseCost: 75,
    costMult: 1.15,
    colorA: '#4a2a00', colorB: '#7a5000',
  },
  fungusFarmer: {
    label: 'Fungus Farmer',
    desc: 'Cultivates fungi for biomass and rare spores.',
    biomassPerSec: 0.5,
    fungiPerSec: 0.06,
    baseCost: 500,
    costMult: 1.15,
    colorA: '#3a1a60', colorB: '#6a3aA0',
  },
  dewCollector: {
    label: 'Dew Collector',
    desc: 'Harvests dew from tunnel walls.',
    dewPerSec: 0.04,
    dirtPerSec: 0.1,
    baseCost: 300,
    costMult: 1.15,
    colorA: '#004060', colorB: '#007090',
  },
  soldierAnt: {
    label: 'Soldier Ant',
    desc: 'Armored fighters. Each one adds +8 colony strength and hunts enemies.',
    baseCost: 150,
    costMult: 1.18,
    colorA: '#5a0000', colorB: '#9a2000',
    costExtra: { chitin: 5 },
  },
};

// Entity movement / combat stats per worker type
const ENTITY_CONFIG = {
  workerAnt:     { maxHp: 10, speed: 2.5, dmgPerSec: 2.0,  isAggressive: false },
  termiteDigger: { maxHp: 8,  speed: 4.5, dmgPerSec: 3.5,  isAggressive: false },
  fungusFarmer:  { maxHp: 8,  speed: 2.0, dmgPerSec: 1.5,  isAggressive: false },
  dewCollector:  { maxHp: 8,  speed: 2.0, dmgPerSec: 1.5,  isAggressive: false },
  soldierAnt:    { maxHp: 30, speed: 3.0, dmgPerSec: 5.0,  isAggressive: true  },
};

export function spawnEntity(type) {
  const cfg = ENTITY_CONFIG[type];
  if (!cfg) return;
  const jitter = () => (Math.random() - 0.5) * 0.3;
  State.entities.push({
    id: State._nextEntityId++,
    type,
    x: 0.5 + jitter(),
    y: 0.5 + jitter(),
    homeX: 0.5 + jitter(),
    homeY: 0.5 + jitter(),
    state: 'idle',
    targetTx: null,
    targetTy: null,
    hp: cfg.maxHp,
    maxHp: cfg.maxHp,
    payload: {},
    workTimer: 0,
    idleTimer: Math.random() * 0.5,
    animOffX: 0,
    animOffY: 0,
  });
}

export function initEntities() {
  State.entities = [];
  State._nextEntityId = 0;
  for (const [type, data] of Object.entries(State.workers)) {
    for (let i = 0; i < data.count; i++) spawnEntity(type);
  }
}

export function getWorkerCost(id) {
  const def   = WORKER_DEFS[id];
  const count = State.workers[id].count;
  const base  = Math.floor(def.baseCost * Math.pow(def.costMult, count) * State.mult.upgradeCost);
  const result = { dirt: base };
  if (def.costExtra) {
    for (const [res, amt] of Object.entries(def.costExtra)) {
      result[res] = Math.floor(amt * (1 + count * 0.5));
    }
  }
  return result;
}

export function buyWorker(id) {
  const cost = getWorkerCost(id);
  if (!canAfford(cost)) return false;
  spend(cost);
  State.workers[id].count++;
  recalcMultipliers();
  spawnEntity(id);
  return true;
}

// Kept for offline gains estimate and rate display — actual income is entity-driven
export function getPassiveRates() {
  const m = State.mult.passiveIncome;
  let dirt = 0, biomass = 0, fungi = 0, dew = 0;
  const wa = State.workers.workerAnt.count;
  const td = State.workers.termiteDigger.count;
  const ff = State.workers.fungusFarmer.count;
  const dc = State.workers.dewCollector.count;
  dirt    += wa * WORKER_DEFS.workerAnt.dirtPerSec;
  biomass += wa * WORKER_DEFS.workerAnt.biomassPerSec;
  dirt    += td * WORKER_DEFS.termiteDigger.dirtPerSec;
  biomass += td * WORKER_DEFS.termiteDigger.biomassPerSec;
  biomass += ff * WORKER_DEFS.fungusFarmer.biomassPerSec;
  fungi   += ff * WORKER_DEFS.fungusFarmer.fungiPerSec;
  dew     += dc * WORKER_DEFS.dewCollector.dewPerSec;
  dirt    += dc * WORKER_DEFS.dewCollector.dirtPerSec;
  return { dirt: dirt * m, biomass: biomass * m, fungi: fungi * m, dewDrops: dew * m };
}

// ── Entity AI ──────────────────────────────────────────────────────────────

function spawnFt(wx, wy, text, color) {
  State.floatingTexts.push({
    text,
    x: wx + (Math.random() - 0.5) * 0.4,
    y: wy + 0.2,
    vy: -1.2,
    opacity: 1,
    age: 0,
    maxAge: 1.4,
    color: color || '#f0d080',
  });
}

function findTarget(entity) {
  const cfg = ENTITY_CONFIG[entity.type];
  const aggressive = cfg?.isAggressive || false;
  let best = null, bestScore = Infinity;

  for (const tile of Object.values(State.map.tiles)) {
    if (!tile.revealed || tile.mined) continue;
    const def = TILE_DEFS[tile.type];
    if (!def || def.hp === 0) continue;
    const isEnemy = !!def.isEnemy;
    if (!aggressive && isEnemy) continue;

    // Cap occupancy per tile
    let occupants = 0;
    for (const e of State.entities) {
      if (e.id !== entity.id &&
          (e.state === 'moving' || e.state === 'working') &&
          e.targetTx === tile.x && e.targetTy === tile.y) occupants++;
    }
    if (occupants >= (isEnemy ? 4 : 2)) continue;

    const dx = entity.x - (tile.x + 0.5);
    const dy = entity.y - (tile.y + 0.5);
    const dist = Math.sqrt(dx * dx + dy * dy);
    const score = (aggressive && isEnemy) ? dist * 0.5 : dist;
    if (score < bestScore) { bestScore = score; best = tile; }
  }
  return best;
}

function tickIdle(entity, dt) {
  entity.idleTimer = (entity.idleTimer || 0) + dt;
  if (entity.idleTimer < 0.5) return;
  entity.idleTimer = 0;
  const target = findTarget(entity);
  if (target) {
    entity.targetTx = target.x;
    entity.targetTy = target.y;
    entity.state = 'moving';
  }
}

function tickMoving(entity, dt) {
  const tx = entity.targetTx + 0.5;
  const ty = entity.targetTy + 0.5;
  const dx = tx - entity.x;
  const dy = ty - entity.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 0.12) {
    entity.x = tx; entity.y = ty;
    entity.state = 'working';
    entity.workTimer = 0;
    return;
  }
  const cfg = ENTITY_CONFIG[entity.type];
  const step = Math.min(dist, cfg.speed * dt);
  entity.x += (dx / dist) * step;
  entity.y += (dy / dist) * step;
}

function tickWorking(entity, dt) {
  const tile = State.map.tiles[`${entity.targetTx},${entity.targetTy}`];
  if (!tile || tile.mined) {
    entity.animOffX = 0; entity.animOffY = 0;
    entity.state = Object.keys(entity.payload).length ? 'returning' : 'idle';
    return;
  }

  entity.workTimer += dt;

  // Bump animation toward tile center
  const dirX = (entity.targetTx + 0.5) - entity.x;
  const dirY = (entity.targetTy + 0.5) - entity.y;
  const dirLen = Math.sqrt(dirX * dirX + dirY * dirY) || 1;
  const bump = Math.sin(entity.workTimer * Math.PI * 5) * 0.1;
  entity.animOffX = bump * (dirX / dirLen);
  entity.animOffY = bump * (dirY / dirLen);

  // Deal damage
  const cfg = ENTITY_CONFIG[entity.type];
  const mult = cfg.isAggressive ? State.mult.combatStrength : State.mult.passiveIncome;
  const dmg = cfg.dmgPerSec * mult * dt;
  const result = damageTile(entity.targetTx, entity.targetTy, dmg);

  if (result?.destroyed) {
    entity.payload = result.reward || {};
    entity.animOffX = 0; entity.animOffY = 0;
    entity.workTimer = 0;
    entity.state = 'returning';
    return;
  }

  // Spawn damage text once per second of work
  const prevSec = Math.floor(entity.workTimer - dt);
  const curSec  = Math.floor(entity.workTimer);
  if (curSec > prevSec) {
    const effectiveDmg = Math.ceil(cfg.dmgPerSec * mult);
    spawnFt(entity.targetTx + 0.5, entity.targetTy - 0.2, `-${effectiveDmg}`, '#ff8844');
  }
}

function tickReturning(entity, dt) {
  const dx = entity.homeX - entity.x;
  const dy = entity.homeY - entity.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 0.15) {
    entity.x = entity.homeX; entity.y = entity.homeY;
    entity.state = 'depositing';
    return;
  }
  const cfg = ENTITY_CONFIG[entity.type];
  const step = Math.min(dist, cfg.speed * dt);
  entity.x += (dx / dist) * step;
  entity.y += (dy / dist) * step;
}

function tickDepositing(entity) {
  for (const [res, amt] of Object.entries(entity.payload)) {
    if (amt > 0) {
      addResource(res, amt);
      if (res === 'dirt') State.stats.totalDirtMined += amt;
      spawnFt(entity.homeX, entity.homeY - 0.3, `+${amt} ${res}`, '#44ff88');
    }
  }
  entity.payload = {};
  entity.idleTimer = 0;
  entity.state = 'idle';
}

export function tickWorkers(dt) {
  for (const entity of State.entities) {
    switch (entity.state) {
      case 'idle':       tickIdle(entity, dt);    break;
      case 'moving':     tickMoving(entity, dt);  break;
      case 'working':    tickWorking(entity, dt); break;
      case 'returning':  tickReturning(entity, dt); break;
      case 'depositing': tickDepositing(entity);  break;
    }
  }
}

export function calcOfflineGains(seconds) {
  const rates = getPassiveRates();
  const gains = {};
  for (const [res, rate] of Object.entries(rates)) {
    if (rate > 0) gains[res] = rate * seconds;
  }
  return gains;
}
