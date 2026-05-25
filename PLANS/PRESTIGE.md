# Digtorp Prestige & Progression Masterplan

This document defines the overarching progression loop, the transition from active to idle gameplay, and the exact mechanics of the Prestige system ("Swarming"). Please implement these changes across `prestige.js`, `state.js`, `workers.js`, and `main.js`.

## 1. The Core Loop & The "Wall" (Soft Cap)

The game must naturally guide the player through three phases in every run, eventually forcing a prestige reset when progress stalls.
* **Phase 1: Active Miner (Minutes 1-5):** The player actively clicks to mine. Income is heavily dependent on active play.
* **Phase 2: The Manager (Minutes 5-30):** The player has enough passive income (Worker Ants, Termite Diggers) that manual clicking becomes less relevant. The primary interaction is checking in every few minutes to buy upgrades and expand the nest.
* **Phase 3: The Wall (Minutes 30+):** The exponential cost scaling of workers (e.g., $BaseCost \times 1.08^{count}$) mathematically outpaces the linear income provided by those workers. Upgrades that used to take 1 minute of saving now take 20, 60, or 120 minutes. The player has hit "The Wall" and must Swarm (Prestige).

## 2. Evolution Points (EP) Formula Rebalancing

The current formula in `prestige.js` (`Math.sqrt(totalDirtMined / 500)`) scales too harshly and doesn't incentivize pushing slightly past the wall. 
Please update the `calcPrestigeEP()` formula to create a smoother, slightly more rewarding curve that relies on total lifetime dirt in the current run:
`EP = Math.floor(Math.pow(State.stats.totalDirtMined / 1000, 0.6))`

*Example Progression:*
* 5,000 Dirt (Early Wall) = ~2 EP
* 25,000 Dirt (Mid Wall) = ~6 EP
* 100,000 Dirt (Late Wall) = ~15 EP

## 3. Meta-Upgrades (Mutations)

Mutations are permanent upgrades bought with EP. They must be powerful enough to completely bypass the "Wall" of the previous run, allowing the player to reach deeper expansions much faster.

Please replace the current placeholder mutations in `prestige.js` with the following list. These must directly impact the formulas in `state.js` and `workers.js`:

1. **"Latent Memory" (The Idle Meta-Boost)**
   * *Effect:* Unspent Evolution Points passively boost all global income by +5% per EP. (This creates a strategic choice: spend EP on mutations, or hoard it for a massive raw income multiplier).
   * *Cost:* 0 EP (Inherent mechanic, just add UI to explain it).
2. **"Swarm Intelligence"**
   * *Effect:* Start every new run with 15 Worker Ants and 2 Termite Diggers automatically. Bypasses Phase 1 completely.
   * *Cost:* 3 EP.
3. **"Exoskeletal Efficiency"**
   * *Effect:* Reduces the exponential cost multiplier (`costMult`) of ALL workers by -0.02 (e.g., Worker Ants go from 1.08 to 1.06). This mathematically moves "The Wall" much further back.
   * *Cost:* 8 EP.
4. **"Pheromone Preservation"**
   * *Effect:* The player retains all unlocked Skill Tree nodes (Royal Jelly upgrades) through prestige resets.
   * *Cost:* 15 EP.
5. **"Ancient Resonance"**
   * *Effect:* Increases the drop chance of "Ancient Amber" (Experience Orbs) by +10% globally.
   * *Cost:* 5 EP.

## 4. UI/UX: Communicating the Idle Transition

To support the player's transition to an idle manager:
* **The "Swarm" Button:** Should clearly indicate how much EP the player will get *right now* if they reset, and ideally show how much more Dirt they need for the *next* EP (e.g., "Next EP in 3,450 Dirt").
* **Offline Progress:** Ensure that `applyOfflineGains` in `main.js` fully accounts for the global multipliers and "Latent Memory" EP boosts. When a player closes the game at "The Wall" and returns a day later, they should have enough resources for one final, massive push before swarming.

## Implementation Steps for Claude:
1. Update `calcPrestigeEP()` in `prestige.js` with the new formula and add UI logic for "Next EP in X Dirt".
2. Implement the "Latent Memory" mechanic in `recalcMultipliers()` (`state.js`): `m.passiveIncome *= (1 + (State.resources.evolutionPts * 0.05))`.
3. Update `MUTATION_DEFS` in `prestige.js` with the new mutations.
4. Apply the `Exoskeletal Efficiency` mutation logic inside `getWorkerCost()` in `workers.js` by subtracting 0.02 from the base `costMult` if the mutation is owned.
5. Ensure `doPrestige()` respects `Pheromone Preservation` by not wiping the `State.skills` object if the mutation is active.