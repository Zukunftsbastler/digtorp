const SAVE_KEY = 'digtorp_v1';

function makeInitialState() {
  return {
    version: 1,
    seed: Math.floor(Math.random() * 0xFFFFFF),
    biome: 'soil',

    resources: {
      dirt: 0,
      biomass: 0,
      nectar: 0,
      fungi: 0,
      chitin: 0,
      dewDrops: 0,
      royalJelly: 0,
      evolutionPts: 0,
    },

    workers: {
      workerAnt:     { count: 0 },
      termiteDigger: { count: 0 },
      fungusFarmer:  { count: 0 },
      dewCollector:  { count: 0 },
      soldierAnt:    { count: 0 },
    },

    upgrades: {},
    skills: {},

    map: {
      tiles: {},
      nestRadius: 5,
      expansions: 0,
    },

    colony: {
      strength: 1,
      population: 100,
      maxPopulation: 100,
      miningPower: 1,
      nestHp: 100,
      nestMaxHp: 100,
    },

    prestige: {
      count: 0,
      totalEP: 0,
      spentEP: 0,
      mutations: {},
      pendingBiome: null,
    },

    stats: {
      totalDirtMined: 0,
      totalClicks: 0,
      enemiesDefeated: 0,
      tilesRevealed: 0,
      totalEPearned: 0,
    },

    lastSave: Date.now(),
    lastTick: Date.now(),

    camera: { x: 0, y: 0, zoom: 1 },

    // Computed, not saved:
    mult: {
      clickPower: 1,
      passiveIncome: 1,
      autoDigSpeed: 1,
      combatStrength: 1,
      upgradeCost: 1,
      expansionCost: 1,
      miningPower: 1,
    },

    // Transient, not saved:
    particles: [],
    floatingTexts: [],
    entities: [],
    _nextEntityId: 0,
    beetleAuras: [],
    enemySpawnQueue: [],
  };
}

export const State = makeInitialState();

export function recalcMultipliers() {
  const s = State;
  const m = s.mult;

  m.clickPower      = 1;
  m.passiveIncome   = 1;
  m.autoDigSpeed    = 1;
  m.combatStrength  = 1;
  m.upgradeCost     = 1;
  m.expansionCost   = 1;
  m.miningPower     = 1;

  if (s.upgrades['strongMandibles'])  m.clickPower      *= 2;
  if (s.upgrades['sharpMandibles'])   m.clickPower      *= 2;
  if (s.upgrades['titaniumJaws'])     m.clickPower      *= 3;
  if (s.upgrades['antTrails'])        m.passiveIncome   *= 1.5;
  if (s.upgrades['pheromoneNetwork']) m.passiveIncome   *= 2;
  if (s.upgrades['megaColony'])       m.passiveIncome   *= 2;
  if (s.upgrades['quickTunnels'])     m.autoDigSpeed    *= 1.5;
  if (s.upgrades['tunnelNetwork'])    m.autoDigSpeed    *= 2;
  if (s.upgrades['hardenedBodies'])   m.combatStrength  *= 1.5;
  if (s.upgrades['venomGlands'])      m.combatStrength  *= 2;

  if (s.skills['economy1'])   m.passiveIncome  *= 1.25;
  if (s.skills['economy2'])   m.passiveIncome  *= 1.5;
  if (s.skills['economy3'])   m.passiveIncome  *= 2;
  if (s.skills['military1'])  m.combatStrength *= 1.5;
  if (s.skills['military2'])  m.combatStrength *= 2;
  if (s.skills['efficiency1']) m.upgradeCost   *= 0.8;
  if (s.skills['efficiency2']) m.autoDigSpeed  *= 2;
  if (s.skills['efficiency3']) m.expansionCost *= 0.6;

  if (s.prestige.mutations['adaptiveBody'])  { m.passiveIncome *= 1.25; m.clickPower *= 1.25; }
  if (s.prestige.mutations['geneticMemory']) { /* affects EP calc elsewhere */ }

  s.colony.strength = Math.floor(
    (1 + s.workers.soldierAnt.count * 8) * m.combatStrength
  );
  if (s.skills['military1_bonus']) s.colony.strength += 10;

  // Mining Power: strongMandibles → 2, titaniumJaws → 3, deepDigger mutation → +1
  m.miningPower = 1;
  if (s.upgrades['strongMandibles']) m.miningPower = 2;
  if (s.upgrades['titaniumJaws'])    m.miningPower = 3;
  if (s.prestige?.mutations?.['deepDigger']) m.miningPower += 1;
  s.colony.miningPower = m.miningPower;
}

export function getResource(name) {
  return State.resources[name] || 0;
}

export function addResource(name, amount) {
  if (amount === 0) return;
  State.resources[name] = (State.resources[name] || 0) + amount;
  if (State.resources[name] < 0) State.resources[name] = 0;
}

export function canAfford(costs) {
  for (const [res, amt] of Object.entries(costs)) {
    if ((State.resources[res] || 0) < amt) return false;
  }
  return true;
}

export function spend(costs) {
  if (!canAfford(costs)) return false;
  for (const [res, amt] of Object.entries(costs)) {
    State.resources[res] -= amt;
  }
  return true;
}

export function formatNum(n) {
  if (n === undefined || n === null || isNaN(n)) return '0';
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs < 1000)    return sign + Math.floor(abs).toString();
  if (abs < 1e6)     return sign + (abs / 1e3).toFixed(1) + 'K';
  if (abs < 1e9)     return sign + (abs / 1e6).toFixed(1) + 'M';
  if (abs < 1e12)    return sign + (abs / 1e9).toFixed(1) + 'B';
  return sign + (abs / 1e12).toFixed(1) + 'T';
}

export function formatRate(perSec) {
  if (perSec <= 0) return '';
  if (perSec < 100) return '+' + perSec.toFixed(1) + '/s';
  return '+' + formatNum(perSec) + '/s';
}

export function saveGame() {
  try {
    const s = State;
    const data = {
      version:   s.version,
      seed:      s.seed,
      biome:     s.biome,
      resources: { ...s.resources },
      workers:   JSON.parse(JSON.stringify(s.workers)),
      upgrades:  { ...s.upgrades },
      skills:    { ...s.skills },
      map: {
        tiles:       s.map.tiles,
        nestRadius:  s.map.nestRadius,
        expansions:  s.map.expansions,
      },
      colony: {
        nestHp:    s.colony.nestHp,
        nestMaxHp: s.colony.nestMaxHp,
      },
      prestige:  JSON.parse(JSON.stringify(s.prestige)),
      stats:     { ...s.stats },
      lastSave:  Date.now(),
      lastTick:  Date.now(),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    State.lastSave = Date.now();
  } catch (e) {
    console.warn('Save failed:', e);
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || data.version !== 1) return false;

    const s = State;
    s.seed     = data.seed      ?? s.seed;
    s.biome    = data.biome     ?? s.biome;
    Object.assign(s.resources,  data.resources  || {});
    Object.assign(s.upgrades,   data.upgrades   || {});
    Object.assign(s.skills,     data.skills     || {});
    Object.assign(s.stats,      data.stats      || {});
    Object.assign(s.prestige,   data.prestige   || {});

    if (data.workers) {
      for (const [k, v] of Object.entries(data.workers)) {
        if (s.workers[k]) s.workers[k].count = v.count || 0;
      }
    }

    if (data.map) {
      s.map.tiles      = data.map.tiles      || {};
      s.map.nestRadius = data.map.nestRadius || 5;
      s.map.expansions = data.map.expansions || 0;
    }

    if (data.colony) {
      if (data.colony.nestHp    != null) s.colony.nestHp    = data.colony.nestHp;
      if (data.colony.nestMaxHp != null) s.colony.nestMaxHp = data.colony.nestMaxHp;
    }

    // camera is transient — don't restore it from save

    const offlineSecs = Math.min((Date.now() - (data.lastTick || Date.now())) / 1000, 3600 * 4);
    s.lastSave = data.lastSave || Date.now();
    s.lastTick = Date.now();

    recalcMultipliers();
    return offlineSecs > 5 ? offlineSecs : 0;
  } catch (e) {
    console.warn('Load failed:', e);
    return false;
  }
}

export function resetGame() {
  const fresh = makeInitialState();
  for (const k of Object.keys(fresh)) {
    State[k] = fresh[k];
  }
  localStorage.removeItem(SAVE_KEY);
}
