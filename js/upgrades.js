import { State, canAfford, spend, formatNum, recalcMultipliers } from './state.js';
import { notify } from './mapGen.js';

export const UPGRADE_DEFS = [
  {
    id: 'strongMandibles',
    label: 'Stronger Mandibles',
    desc: '2x click power. Mining Power 2 — can now break Rock and Chitin Deposits.',
    cost: { dirt: 50 },
    requires: null,
  },
  {
    id: 'sharpMandibles',
    label: 'Sharp Mandibles',
    desc: '2x click power (stacks with Stronger).',
    cost: { dirt: 400, biomass: 20 },
    requires: 'strongMandibles',
    requiresExpansion: 1,
  },
  {
    id: 'titaniumJaws',
    label: 'Titanium Jaws',
    desc: '3x click power. Mining Power 3 — can excavate deep Granite formations.',
    cost: { dirt: 5000, chitin: 30 },
    requires: 'sharpMandibles',
    requiresExpansion: 2,
  },
  {
    id: 'antTrails',
    label: 'Ant Trails',
    desc: '1.5x passive income for all workers.',
    cost: { dirt: 200, biomass: 10 },
    requires: null,
  },
  {
    id: 'pheromoneNetwork',
    label: 'Pheromone Network',
    desc: '2x passive income. Workers coordinate better.',
    cost: { dirt: 2000, nectar: 15 },
    requires: 'antTrails',
    requiresExpansion: 1,
  },
  {
    id: 'megaColony',
    label: 'Mega Colony',
    desc: '2x passive income. Your colony is enormous.',
    cost: { dirt: 20000, nectar: 50, fungi: 30 },
    requires: 'pheromoneNetwork',
    requiresExpansion: 3,
  },
  {
    id: 'quickTunnels',
    label: 'Quick Tunnels',
    desc: '1.5x auto-dig speed for Termite Diggers.',
    cost: { dirt: 300, biomass: 25 },
    requires: null,
  },
  {
    id: 'tunnelNetwork',
    label: 'Tunnel Network',
    desc: '2x auto-dig speed. Termites work in teams.',
    cost: { dirt: 3000, biomass: 80, fungi: 20 },
    requires: 'quickTunnels',
    requiresExpansion: 2,
  },
  {
    id: 'hardenedBodies',
    label: 'Hardened Bodies',
    desc: '1.5x combat strength vs enemies.',
    cost: { dirt: 500, chitin: 10 },
    requires: null,
  },
  {
    id: 'venomGlands',
    label: 'Venom Glands',
    desc: '2x combat strength. Venom melts exoskeletons.',
    cost: { dirt: 4000, chitin: 50, nectar: 20 },
    requires: 'hardenedBodies',
    requiresExpansion: 2,
  },
  {
    id: 'dewHarvesting',
    label: 'Dew Harvesting',
    desc: 'Unlock Dew Collectors in the Colony tab.',
    cost: { dewDrops: 5, dirt: 200 },
    requires: null,
    requiresExpansion: 1,
  },
  {
    id: 'fungusCultivation',
    label: 'Fungus Cultivation',
    desc: 'Unlock Fungus Farmers in the Colony tab.',
    cost: { fungi: 5, biomass: 30 },
    requires: null,
    requiresExpansion: 2,
  },
];

const DEFS_BY_ID = Object.fromEntries(UPGRADE_DEFS.map(d => [d.id, d]));

function meetsExpansionReq(def) {
  return !def.requiresExpansion || State.map.expansions >= def.requiresExpansion;
}

export function canBuyUpgrade(id) {
  const def = DEFS_BY_ID[id];
  if (!def) return false;
  if (State.upgrades[id]) return false;
  if (def.requires && !State.upgrades[def.requires]) return false;
  if (!meetsExpansionReq(def)) return false;
  return canAfford(def.cost);
}

export function buyUpgrade(id) {
  if (State.upgrades[id]) return false;
  const def = DEFS_BY_ID[id];
  if (!def) return false;
  if (def.requires && !State.upgrades[def.requires]) return false;
  if (!meetsExpansionReq(def)) return false;
  if (!canAfford(def.cost)) return false;
  spend(def.cost);
  State.upgrades[id] = true;
  recalcMultipliers();
  notify(`Upgrade: ${def.label}!`);
  return true;
}

export function isUpgradeVisible(id) {
  const def = DEFS_BY_ID[id];
  if (!def) return false;
  if (State.upgrades[id]) return true;
  if (def.requires && !State.upgrades[def.requires]) return false;
  if (!meetsExpansionReq(def)) return false;
  // Show if we can see the costs are plausible (have earned any of those resources)
  for (const [res] of Object.entries(def.cost)) {
    if ((State.resources[res] || 0) > 0 || (State.stats.totalDirtMined > 0 && res === 'dirt')) return true;
  }
  // Always show if cost is only dirt
  return Object.keys(def.cost).every(r => r === 'dirt');
}
