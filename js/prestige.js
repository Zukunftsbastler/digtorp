import { State, canAfford, spend, addResource, formatNum, recalcMultipliers, resetGame } from './state.js';
import { initMap, notify } from './mapGen.js';

export const MUTATION_DEFS = [
  {
    id: 'geneticMemory',
    label: 'Genetic Memory',
    desc: 'Gain 10% more Evolution Points per prestige.',
    cost: 2,
    stackable: false,
  },
  {
    id: 'fastGrowth',
    label: 'Fast Growth',
    desc: 'Start each run with 5 free Worker Ants.',
    cost: 3,
    stackable: false,
  },
  {
    id: 'adaptiveBody',
    label: 'Adaptive Body',
    desc: '+25% all resource generation and click power.',
    cost: 5,
    stackable: false,
  },
  {
    id: 'sandyTerritory',
    label: 'Sandy Territory',
    desc: 'Unlock Sandy Soil biome (more nectar, dew).',
    cost: 5,
    stackable: false,
  },
  {
    id: 'logColony',
    label: 'Decaying Log',
    desc: 'Unlock Decaying Log biome (rich fungi, biomass).',
    cost: 5,
    stackable: false,
  },
  {
    id: 'deepInstinct',
    label: 'Deep Instinct',
    desc: 'Start with nestRadius +3.',
    cost: 4,
    stackable: false,
  },
  {
    id: 'deepDigger',
    label: 'Deep Digger',
    desc: '+1 Mining Power permanently. Allows excavating Granite and other ultra-hard formations.',
    cost: 3,
    stackable: false,
  },
];

const DEFS_BY_ID = Object.fromEntries(MUTATION_DEFS.map(d => [d.id, d]));

export function calcPrestigeEP() {
  const s = State;
  const base = Math.floor(Math.sqrt(s.stats.totalDirtMined / 500));
  const bonus = s.prestige.mutations['geneticMemory'] ? 1.10 : 1.0;
  return Math.max(0, Math.floor(base * bonus));
}

export function canPrestige() {
  return calcPrestigeEP() >= 1;
}

export function doPrestige(newBiome) {
  if (!canPrestige()) return false;
  const ep = calcPrestigeEP();
  const s = State;

  const persistedEP       = (s.prestige.totalEP || 0) + ep;
  const spentEP           = s.prestige.spentEP || 0;
  const persistedCount    = (s.prestige.count || 0) + 1;
  const persistedMuts     = { ...(s.prestige.mutations || {}) };
  const persistedTotalEP  = persistedEP;
  const persistedStats    = { totalEPearned: (s.stats.totalEPearned || 0) + ep };

  resetGame();

  State.prestige.count     = persistedCount;
  State.prestige.totalEP   = persistedTotalEP;
  State.prestige.spentEP   = spentEP;
  State.prestige.mutations = persistedMuts;
  State.resources.evolutionPts = persistedTotalEP - spentEP;
  State.stats.totalEPearned = persistedStats.totalEPearned;
  State.biome = newBiome || 'soil';

  // Mutation bonuses on fresh start
  if (persistedMuts['fastGrowth']) {
    State.workers.workerAnt.count = 5;
  }
  if (persistedMuts['deepInstinct']) {
    State.map.nestRadius += 3;
  }

  recalcMultipliers();
  initMap();
  notify(`Swarmed! Earned ${ep} Evolution Points. Run #${persistedCount}.`);
  return true;
}

export function buyMutation(id) {
  const def = DEFS_BY_ID[id];
  if (!def) return false;
  if (State.prestige.mutations[id]) return false;
  if ((State.resources.evolutionPts || 0) < def.cost) return false;
  State.resources.evolutionPts -= def.cost;
  State.prestige.spentEP = (State.prestige.spentEP || 0) + def.cost;
  State.prestige.mutations[id] = true;
  recalcMultipliers();
  notify(`Mutation: ${def.label} activated!`);
  return true;
}

export function getAvailableBiomes() {
  const biomes = [{ id: 'soil', label: 'Rich Soil', desc: 'Balanced. Good for beginners.' }];
  if (State.prestige.mutations['sandyTerritory']) {
    biomes.push({ id: 'sandy', label: 'Sandy Soil', desc: 'Drier. More nectar and dew deposits.' });
  }
  if (State.prestige.mutations['logColony']) {
    biomes.push({ id: 'log', label: 'Decaying Log', desc: 'Humid. Rich in fungi and biomass.' });
  }
  return biomes;
}
