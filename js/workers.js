import { State, canAfford, spend, addResource, formatNum, recalcMultipliers } from './state.js';
import { autoDigOnce } from './mapGen.js';

export const WORKER_DEFS = {
  workerAnt: {
    label: 'Worker Ant',
    desc: 'Diligent ants that passively carry dirt and biomass.',
    dirtPerSec: 0.15,
    biomassPerSec: 0.05,
    baseCost: 10,
    costMult: 1.13,
    colorA: '#5a3a00', colorB: '#8B6000',
  },
  termiteDigger: {
    label: 'Termite Digger',
    desc: 'Automatically mines one tile every few seconds.',
    dirtPerSec: 0.4,
    biomassPerSec: 0.1,
    autoDigRate: 0.08,  // digs per second (base)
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
    desc: 'Armored fighters. Each one adds +8 colony strength.',
    baseCost: 150,
    costMult: 1.18,
    colorA: '#5a0000', colorB: '#9a2000',
    costExtra: { chitin: 5 },
  },
};

export function getWorkerCost(id) {
  const def  = WORKER_DEFS[id];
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

export function getAutoDigRate() {
  const td = State.workers.termiteDigger.count;
  if (td === 0) return 0;
  return td * WORKER_DEFS.termiteDigger.autoDigRate * State.mult.autoDigSpeed;
}

let autoDigAccum = 0;

export function tickWorkers(dt) {
  const rates = getPassiveRates();
  for (const [res, rate] of Object.entries(rates)) {
    if (rate > 0) addResource(res, rate * dt);
  }
  if (rates.dirt > 0) State.stats.totalDirtMined += rates.dirt * dt;

  const digRate = getAutoDigRate();
  if (digRate > 0) {
    autoDigAccum += digRate * dt;
    if (autoDigAccum >= 1) {
      autoDigAccum -= 1;
      autoDigOnce();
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
