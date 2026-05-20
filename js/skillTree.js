import { State, canAfford, spend, formatNum, recalcMultipliers } from './state.js';
import { notify } from './mapGen.js';

export const SKILL_DEFS = {
  root: {
    label: 'Colony Foundation',
    desc: 'The roots of your colony.',
    cost: { royalJelly: 0 },
    requires: [],
    branch: 'root',
    tier: 0,
  },
  economy1: {
    label: 'Efficient Foraging',
    desc: '+25% passive income for all workers.',
    cost: { royalJelly: 1 },
    requires: ['root'],
    branch: 'economy',
    tier: 1,
  },
  economy2: {
    label: 'Trail Networks',
    desc: '+50% passive income.',
    cost: { royalJelly: 3 },
    requires: ['economy1'],
    branch: 'economy',
    tier: 2,
  },
  economy3: {
    label: 'Colony Abundance',
    desc: 'Double all resource income.',
    cost: { royalJelly: 8 },
    requires: ['economy2'],
    branch: 'economy',
    tier: 3,
  },
  military1: {
    label: 'Hardened Carapace',
    desc: '+10 colony strength permanently.',
    cost: { royalJelly: 1 },
    requires: ['root'],
    branch: 'military',
    tier: 1,
    bonus: 'strength10',
  },
  military2: {
    label: 'Venom Secretion',
    desc: '1.5x combat strength vs enemies.',
    cost: { royalJelly: 3 },
    requires: ['military1'],
    branch: 'military',
    tier: 2,
  },
  military3: {
    label: 'Warrior Caste',
    desc: 'Unlock special Soldier Queen worker (coming soon).',
    cost: { royalJelly: 8 },
    requires: ['military2'],
    branch: 'military',
    tier: 3,
  },
  efficiency1: {
    label: 'Conservation',
    desc: '-20% all upgrade and expansion costs.',
    cost: { royalJelly: 1 },
    requires: ['root'],
    branch: 'efficiency',
    tier: 1,
  },
  efficiency2: {
    label: 'Quick Tunneling',
    desc: '2x auto-dig speed for Termite Diggers.',
    cost: { royalJelly: 3 },
    requires: ['efficiency1'],
    branch: 'efficiency',
    tier: 2,
  },
  efficiency3: {
    label: 'Master Architect',
    desc: '-40% nest expansion costs.',
    cost: { royalJelly: 8 },
    requires: ['efficiency2'],
    branch: 'efficiency',
    tier: 3,
  },
};

export function isSkillUnlocked(id) {
  return !!State.skills[id] || id === 'root';
}

export function isSkillAvailable(id) {
  if (isSkillUnlocked(id)) return false;
  const def = SKILL_DEFS[id];
  if (!def) return false;
  return def.requires.every(r => isSkillUnlocked(r));
}

export function buySkill(id) {
  if (isSkillUnlocked(id)) return false;
  if (!isSkillAvailable(id)) return false;
  const def = SKILL_DEFS[id];
  if (!canAfford(def.cost)) return false;
  spend(def.cost);
  State.skills[id] = true;
  if (def.bonus === 'strength10') State.skills['military1_bonus'] = true;
  recalcMultipliers();
  notify(`Skill unlocked: ${def.label}!`);
  return true;
}

export const SKILL_LAYOUT = [
  // [id, column] — column 0=left(economy), 1=center(military), 2=right(efficiency)
  { id: 'root',        col: 1, row: 0 },
  { id: 'economy1',   col: 0, row: 1 },
  { id: 'military1',  col: 1, row: 1 },
  { id: 'efficiency1',col: 2, row: 1 },
  { id: 'economy2',   col: 0, row: 2 },
  { id: 'military2',  col: 1, row: 2 },
  { id: 'efficiency2',col: 2, row: 2 },
  { id: 'economy3',   col: 0, row: 3 },
  { id: 'military3',  col: 1, row: 3 },
  { id: 'efficiency3',col: 2, row: 3 },
];
