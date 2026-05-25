import { State, canAfford, spend, addResource, recalcMultipliers } from './state.js';
import { isWithinNest, TILE_DEFS, damageTile, notify } from './mapGen.js';

export const WORKER_DEFS = {
  workerAnt: {
    label: 'Worker Ant',
    desc: 'Diligent ants that physically mine tiles and carry resources back to the nest.',
    dirtPerSec: 0.15,
    biomassPerSec: 0.05,
    baseCost: 10,
    costMult: 1.7,
    colorA: '#5a3a00', colorB: '#8B6000',
  },
  termiteDigger: {
    label: 'Termite Digger',
    desc: 'Fast tunnelers that automatically mine tiles.',
    dirtPerSec: 0.4,
    biomassPerSec: 0.1,
    autoDigRate: 0.08,
    baseCost: 75,
    costMult: 1.7,
    colorA: '#4a2a00', colorB: '#7a5000',
  },
  fungusFarmer: {
    label: 'Fungus Farmer',
    desc: 'Cultivates fungi for biomass and rare spores.',
    biomassPerSec: 0.5,
    fungiPerSec: 0.06,
    baseCost: 500,
    costMult: 1.7,
    colorA: '#3a1a60', colorB: '#6a3aA0',
  },
  dewCollector: {
    label: 'Dew Collector',
    desc: 'Harvests dew from tunnel walls.',
    dewPerSec: 0.04,
    dirtPerSec: 0.1,
    baseCost: 300,
    costMult: 1.7,
    colorA: '#004060', colorB: '#007090',
  },
  soldierAnt: {
    label: 'Soldier Ant',
    desc: 'Armored fighters. Each one adds +8 colony strength and hunts enemies.',
    baseCost: 30,
    costMult: 1.7,
    colorA: '#5a0000', colorB: '#9a2000',
    costExtra: { chitin: 1 },
  },
};

// Worker entity movement/combat stats
const ENTITY_CONFIG = {
  workerAnt:     { maxHp: 10, speed: 2.5, dmgPerSec: 2.0,  isAggressive: false },
  termiteDigger: { maxHp: 8,  speed: 4.5, dmgPerSec: 3.5,  isAggressive: false },
  fungusFarmer:  { maxHp: 8,  speed: 2.0, dmgPerSec: 1.5,  isAggressive: false },
  dewCollector:  { maxHp: 8,  speed: 2.0, dmgPerSec: 1.5,  isAggressive: false },
  soldierAnt:    { maxHp: 30, speed: 3.0, dmgPerSec: 5.0,  isAggressive: true  },
};

// Enemy base stats per type.
// HP is calibrated so that base clickPower=1 gives the reference kill counts:
//   spider → 20 clicks, centipede → 40 clicks, boss → 200 clicks.
const ENEMY_BASE = {
  enemy_spider:    { hp: 20,  speed: 2.0, atk: 3,  designation: 'Ambush Hunter'     },
  enemy_centipede: { hp: 40,  speed: 1.5, atk: 2,  designation: 'Relentless Marcher' },
  boss_spider:     { hp: 200, speed: 0.8, atk: 20, designation: 'Brood Mother', isBoss: true },
};

// Tier multipliers for HP, speed, attack, loot
const TIER_MULT = {
  1: { hp: 1.0, speed: 1.0, atk: 1.0, loot: 1.0 },
  2: { hp: 2.5, speed: 1.2, atk: 2.0, loot: 2.0 },
  3: { hp: 6.0, speed: 1.5, atk: 4.0, loot: 4.0 },
};

const ENEMY_BASE_REWARDS = {
  enemy_spider:    { chitin: 5,  biomass: 3  },
  enemy_centipede: { chitin: 12, biomass: 8  },
  boss_spider:     { chitin: 60, royalJelly: 3 },
};

export function spawnEnemyEntity(type, tier, x, y) {
  const base = ENEMY_BASE[type];
  if (!base) return;
  const tm = TIER_MULT[tier] || TIER_MULT[1];

  const baseReward = { ...(ENEMY_BASE_REWARDS[type] || {}) };
  const reward = {};
  for (const [res, amt] of Object.entries(baseReward)) {
    reward[res] = Math.max(1, Math.floor(amt * tm.loot));
  }

  State.entities.push({
    id: State._nextEntityId++,
    kind: 'enemy',
    type,
    tier,
    x,
    y,
    hp:    Math.floor(base.hp * tm.hp),
    maxHp: Math.floor(base.hp * tm.hp),
    state: 'pathing',
    speed: base.speed * tm.speed,
    atk:   base.atk * tm.atk,
    attackTimer: 0,
    retreatTimer: 0,
    retreatCount: 0,
    retreatTargetX: x,
    retreatTargetY: y,
    path: null,
    pathTimer: 999,  // force immediate path compute
    reward,
    spawnedMinions: false,
    isBoss: !!base.isBoss,
    _slowAura: type === 'enemy_centipede',
  });
}

export function spawnEntity(type) {
  const cfg = ENTITY_CONFIG[type];
  if (!cfg) return;
  const jitter = () => (Math.random() - 0.5) * 0.3;
  State.entities.push({
    id: State._nextEntityId++,
    kind: 'worker',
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
    enemyTargetId: null,
    _slowed: false,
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

// ── Helper: floating text ───────────────────────────────────────────────────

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

function spawnParticles(wx, wy, color) {
  for (let i = 0; i < 6; i++) {
    State.particles.push({
      x: wx + (Math.random() - 0.5) * 0.5,
      y: wy + (Math.random() - 0.5) * 0.5,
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

// ── BFS pathfinding through mined tiles ────────────────────────────────────

function bfsPath(fromX, fromY, toX, toY) {
  const sx = Math.floor(fromX), sy = Math.floor(fromY);
  if (sx === toX && sy === toY) return [{ x: toX + 0.5, y: toY + 0.5 }];

  const queue = [[sx, sy]];
  const parent = new Map();
  parent.set(`${sx},${sy}`, null);
  const DIRS = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  let found = false;
  let iters = 0;

  outer: while (queue.length && iters < 600) {
    iters++;
    const [cx, cy] = queue.shift();
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      const key = `${nx},${ny}`;
      if (parent.has(key)) continue;
      const tile = State.map.tiles[key];
      if (!tile || !tile.mined) continue;
      parent.set(key, [cx, cy]);
      if (nx === toX && ny === toY) { found = true; break outer; }
      queue.push([nx, ny]);
    }
  }

  if (!found) return null;

  const path = [];
  let curr = [toX, toY];
  while (curr) {
    path.unshift({ x: curr[0] + 0.5, y: curr[1] + 0.5 });
    curr = parent.get(`${curr[0]},${curr[1]}`);
  }
  path.shift(); // remove start
  return path.length > 0 ? path : null;
}

// ── Enemy entity AI ─────────────────────────────────────────────────────────

function tickEnemyEntity(entity, dt) {
  // Handle damage from player clicks regardless of current AI state.
  if (entity.hp <= 0) { killEnemyEntity(entity); return; }
  switch (entity.state) {
    case 'pathing':    tickEnemyPathing(entity, dt);    break;
    case 'attacking':  tickEnemyAttacking(entity, dt);  break;
    case 'retreating': tickEnemyRetreating(entity, dt); break;
  }
}

function tickEnemyPathing(entity, dt) {
  entity.pathTimer += dt;

  // Recompute path every 3s or when path is empty
  if (entity.pathTimer > 3 || !entity.path || entity.path.length === 0) {
    entity.pathTimer = 0;
    entity.path = bfsPath(entity.x, entity.y, 0, 0);
  }

  if (!entity.path || entity.path.length === 0) return; // no path, wait

  const target = entity.path[0];
  const dx = target.x - entity.x;
  const dy = target.y - entity.y;
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist < 0.15) {
    entity.path.shift();
    entity.x = target.x;
    entity.y = target.y;
    return;
  }

  const speed = entity.speed * (entity._slowed ? 0.5 : 1);
  const step = Math.min(dist, speed * dt);
  entity.x += (dx / dist) * step;
  entity.y += (dy / dist) * step;

  // Centipede slow aura: slow nearby workers
  if (entity._slowAura) {
    for (const e of State.entities) {
      if (e.kind === 'enemy') continue;
      const ex = e.x - entity.x, ey = e.y - entity.y;
      if (Math.sqrt(ex * ex + ey * ey) < 1.8) e._slowed = true;
    }
  }

  // Reached nest area → start attacking
  if (Math.sqrt(entity.x * entity.x + entity.y * entity.y) < 1.8) {
    entity.state = 'attacking';
    entity.attackTimer = 0;
  }
}

function tickEnemyAttacking(entity, dt) {
  entity.attackTimer += dt;

  // Attack workers in range
  for (const e of State.entities) {
    if (e.kind === 'enemy') continue;
    const dx = e.x - entity.x, dy = e.y - entity.y;
    if (Math.sqrt(dx * dx + dy * dy) < 1.5) {
      e.hp -= entity.atk * dt;
    }
  }

  // Attack nest: drain colony population every second
  if (entity.attackTimer >= 1) {
    entity.attackTimer = 0;
    const popDmg = Math.max(1, Math.ceil(entity.atk / 4));
    State.colony.population = Math.max(0, State.colony.population - popDmg);
    State.colony.nestHp = Math.max(0, State.colony.nestHp - entity.atk);
    spawnFt(entity.x, entity.y - 0.4, `-${popDmg} pop`, '#ff3333');

    // Spider attack-and-retreat: disengage after 2 seconds of attacking
    if (entity.type === 'enemy_spider') {
      entity.retreatCount = (entity.retreatCount || 0) + 1;
      if (entity.retreatCount >= 2) {
        entity.retreatCount = 0;
        entity.state = 'retreating';
        entity.retreatTimer = 0;
        // Pick a retreat tile 3 steps away from nest
        const angle = Math.atan2(entity.y, entity.x);
        entity.retreatTargetX = entity.x + Math.cos(angle) * 3;
        entity.retreatTargetY = entity.y + Math.sin(angle) * 3;
      }
    }
  }

  // Boss spawns minions at 50% HP
  if (entity.isBoss && !entity.spawnedMinions && entity.hp < entity.maxHp * 0.5) {
    entity.spawnedMinions = true;
    spawnEnemyEntity('enemy_spider', entity.tier, entity.x + 1.5, entity.y);
    spawnEnemyEntity('enemy_spider', entity.tier, entity.x - 1.5, entity.y);
    notify('Brood Mother calls for reinforcements!');
  }

  if (entity.hp <= 0) killEnemyEntity(entity);
}

function tickEnemyRetreating(entity, dt) {
  entity.retreatTimer += dt;
  const tx = entity.retreatTargetX;
  const ty = entity.retreatTargetY;
  const dx = tx - entity.x, dy = ty - entity.y;
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist < 0.25 || entity.retreatTimer > 2.5) {
    // Wait briefly then resume
    entity.retreatTimer = 0;
    entity.path = null;
    entity.pathTimer = 999; // force recompute
    entity.state = 'pathing';
    return;
  }

  const step = Math.min(dist, entity.speed * dt);
  entity.x += (dx / dist) * step;
  entity.y += (dy / dist) * step;
}

function killEnemyEntity(entity) {
  entity.state = 'dead';
  State.stats.enemiesDefeated++;
  for (const [res, amt] of Object.entries(entity.reward || {})) {
    if (amt > 0) {
      addResource(res, amt);
      if (res === 'dirt') State.stats.totalDirtMined += amt;
      spawnFt(entity.x, entity.y - 0.3, `+${amt} ${res}`, '#44ff88');
    }
  }
  spawnParticles(entity.x, entity.y, '#ff4444');
  const def = TILE_DEFS[entity.type];
  const tierLabel = entity.tier > 1 ? ` [T${entity.tier}]` : '';
  notify(`${def?.label || 'Enemy'}${tierLabel} defeated!`);
  // Milestone checks
  const d = State.stats.enemiesDefeated;
  if (d === 1)   notify('First enemy defeated!');
  if (d === 10)  { addResource('royalJelly', 1); notify('10 enemies! +1 Royal Jelly'); }
  if (d === 50)  { addResource('royalJelly', 3); notify('50 enemies! +3 Royal Jelly'); }
  if (d === 100) { addResource('royalJelly', 5); notify('100 enemies! +5 Royal Jelly'); }
}

// ── Beetle aura tick ────────────────────────────────────────────────────────

const BEETLE_AURA_WORKER_DPS = 1.0; // damage per second to workers inside aura

function tickBeetleAuras(dt) {
  for (const aura of State.beetleAuras) {
    // Grow radius
    if (aura.radius < aura.maxRadius) {
      aura.radius = Math.min(aura.maxRadius, aura.radius + aura.growRate * dt);
    }

    // Deal passive damage to worker ants inside the aura
    for (const e of State.entities) {
      if (e.kind === 'enemy') continue;
      const ex = e.x - aura.x, ey = e.y - aura.y;
      if (Math.sqrt(ex * ex + ey * ey) < aura.radius) {
        e.hp -= BEETLE_AURA_WORKER_DPS * dt;
      }
    }
  }

  // Remove auras whose beetle tile has been defeated
  State.beetleAuras = State.beetleAuras.filter(aura => {
    if (!aura.tileKey) return true;
    const tile = State.map.tiles[aura.tileKey];
    return tile && !tile.mined;
  });
}

// ── Worker AI ───────────────────────────────────────────────────────────────

// Find enemy entities that have reached the nest area
function findNestThreat() {
  for (const e of State.entities) {
    if (e.kind !== 'enemy' || e.state === 'dead') continue;
    if (Math.sqrt(e.x * e.x + e.y * e.y) < State.map.nestRadius * 0.6) return e;
  }
  return null;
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

    // Skip tiles above current mining power (for non-enemy tiles)
    if (!isEnemy && State.colony.miningPower < (def.hardness || 1)) continue;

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

  // Workers & soldiers defend nest when enemies are near
  const threat = findNestThreat();
  if (threat && (entity.type === 'soldierAnt' || entity.type === 'workerAnt')) {
    entity.state = 'chasing';
    entity.enemyTargetId = threat.id;
    return;
  }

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
  const speed = cfg.speed * (entity._slowed ? 0.5 : 1);
  const step = Math.min(dist, speed * dt);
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

  const dirX = (entity.targetTx + 0.5) - entity.x;
  const dirY = (entity.targetTy + 0.5) - entity.y;
  const dirLen = Math.sqrt(dirX * dirX + dirY * dirY) || 1;
  const bump = Math.sin(entity.workTimer * Math.PI * 5) * 0.1;
  entity.animOffX = bump * (dirX / dirLen);
  entity.animOffY = bump * (dirY / dirLen);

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
  const speed = cfg.speed * (entity._slowed ? 0.5 : 1);
  const step = Math.min(dist, speed * dt);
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

function tickChasing(entity, dt) {
  // Verify target still alive
  const enemy = State.entities.find(
    e => e.id === entity.enemyTargetId && e.kind === 'enemy' && e.state !== 'dead'
  );
  if (!enemy) {
    entity.state = 'idle';
    entity.enemyTargetId = null;
    return;
  }

  const dx = enemy.x - entity.x, dy = enemy.y - entity.y;
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist < 0.6) {
    // Attack!
    const cfg = ENTITY_CONFIG[entity.type];
    const dmg = cfg.dmgPerSec * State.mult.combatStrength * dt;
    enemy.hp -= dmg;
    if (enemy.hp <= 0) {
      killEnemyEntity(enemy);
      entity.state = 'idle';
      entity.enemyTargetId = null;
    }
    return;
  }

  const cfg = ENTITY_CONFIG[entity.type];
  const speed = cfg.speed * (entity._slowed ? 0.5 : 1);
  const step = Math.min(dist, speed * dt);
  entity.x += (dx / dist) * step;
  entity.y += (dy / dist) * step;
}

// ── Main tick ───────────────────────────────────────────────────────────────

export function tickWorkers(dt) {
  // Drain enemy spawn queue (populated by mapGen when tiles awaken)
  if (State.enemySpawnQueue.length > 0) {
    for (const item of State.enemySpawnQueue) {
      spawnEnemyEntity(item.type, item.tier, item.x, item.y);
    }
    State.enemySpawnQueue = [];
  }

  // Reset slow flags each tick
  for (const e of State.entities) {
    if (e.kind !== 'enemy') e._slowed = false;
  }

  const deadWorkerIds = new Set();

  for (const entity of State.entities) {
    if (entity.kind === 'enemy') {
      if (entity.state !== 'dead') tickEnemyEntity(entity, dt);
    } else {
      switch (entity.state) {
        case 'idle':       tickIdle(entity, dt);       break;
        case 'moving':     tickMoving(entity, dt);     break;
        case 'working':    tickWorking(entity, dt);    break;
        case 'returning':  tickReturning(entity, dt);  break;
        case 'depositing': tickDepositing(entity);     break;
        case 'chasing':    tickChasing(entity, dt);    break;
      }
      if (entity.hp <= 0) deadWorkerIds.add(entity.id);
    }
  }

  // Remove dead workers (deduct population)
  for (const id of deadWorkerIds) {
    State.colony.population = Math.max(0, State.colony.population - 5);
    spawnFt(0.5, 0.5, '-5 pop (worker lost)', '#ff4444');
  }

  // Remove dead entities
  State.entities = State.entities.filter(e => {
    if (e.kind === 'enemy' && e.state === 'dead') return false;
    if (deadWorkerIds.has(e.id)) return false;
    return true;
  });

  // Beetle auras
  tickBeetleAuras(dt);

  // Passive nest HP regeneration
  if (State.colony.nestHp < State.colony.nestMaxHp) {
    State.colony.nestHp = Math.min(State.colony.nestMaxHp, State.colony.nestHp + 3 * dt);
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
