# SPRINT DESCRIPTION: The Rival Colony & 4 Mutually Exclusive Victory Paths

This sprint introduces the ultimate goal of a run: dealing with a rival ant colony ("The Crimson Swarm"). It implements a new "Victory Tree" with four mutually exclusive paths (Military, Economic, Cultural/Technological, and Diplomatic) constrained by a strictly limited endgame currency: Royal Jelly.

Please update `state.js`, `skillTree.js`, `workers.js`, `mapGen.js`, and `renderer.js`.

## 1. The Royal Jelly Economy (Strict Limitation)
To force a strategic choice, the player must not be able to unlock multiple Tier 3 Capstone nodes in a single run.
* **Audit Drops:** Ensure `Royal Jelly` only drops from fixed, non-farmable milestones (e.g., 10, 50, 100 enemies defeated, revealing X tiles) and specific high-tier bosses.
* **The Cap:** The total amount of Royal Jelly organically obtainable should be around **15-20**. 

## 2. The Rival Colony Presence
* **State Additions:** Add `State.rivalColony = { influence: 100, favor: 0, isDefeated: false }`.
* **Narrative Trigger:** As `nestRadius` grows past a massive threshold (e.g., Radius 40), the player breaches the Crimson Swarm's territory, unlocking the Endgame UI tab and the Victory Skill Tree.

## 3. The Victory Skill Tree (4 Mutually Exclusive Paths)
In `skillTree.js`, create a new set of endgame nodes. Each path has 3 Tiers. Buying a Tier 3 "Capstone" skill locks out the other Tier 3 skills.

### Path A: Military Conquest (The Warlord)
* **Focus:** Combat strength and an offensive boss fight.
* **Tier 1 (Cost: 2 RJ):** *Crimson Carapace* - Soldier Ants gain +100% combat strength.
* **Tier 2 (Cost: 5 RJ):** *Siege Tactics* - Soldier Ants deal splash damage to multiple enemies.
* **Capstone (Cost: 10 RJ):** *Regicide* - Unlocks the "Assault Rival Nest" action. Spawns an instanced, massive boss fight against the Rival Queen. Winning triggers the Victory Screen.

### Path B: Economic Starvation (The Swarm Megacorp)
* **Focus:** Extreme passive income and hostile resource buyout.
* **Tier 1 (Cost: 2 RJ):** *Deep Roots* - +200% global passive resource generation.
* **Tier 2 (Cost: 5 RJ):** *Aggressive Expansion* - Nest expansions cost 50% less and reveal double the tiles.
* **Capstone (Cost: 10 RJ):** *Hostile Takeover* - Unlocks the "Starve Out" action. Requires stockpiling an astronomical amount of resources (e.g., 10M Dirt, 1M Biomass). Triggering it instantly drains `rivalColony.influence` to 0, winning the run.

### Path C: The Grand Monument (Cultural/Technological Wonder)
* **Focus:** Defense, fortification, and surviving a massive siege ("Age of Empires" style).
* **Tier 1 (Cost: 2 RJ):** *Fortified Architecture* - The Nest (0,0) maximum HP is increased by 500% and regenerates over time.
* **Tier 2 (Cost: 5 RJ):** *Engineering Marvel* - Unlocks the construction of the "Apex Pheromone Spire" (Requires massive amounts of Rock and Chitin). 
* **Capstone (Cost: 10 RJ):** *Ignite the Spire* - Triggers the "Final Stand". Activating this starts a **3-minute countdown**. The Crimson Swarm will continuously spawn high-tier enemies at the edge of your territory that rush the Nest. If the Nest survives until the timer hits 0, the rival swarm is culturally overwhelmed and you win.

### Path D: Diplomatic Unity (Peaceful Assimilation)
* **Focus:** Trade, tribute, and building 'Favor'.
* **Tier 1 (Cost: 2 RJ):** *Pheromone Translation* - Unlocks a new worker: "Emissary Ant". Instead of mining, Emissaries carry Nectar and Biomass to the edge of the map as tribute, slowly increasing `State.rivalColony.favor`.
* **Tier 2 (Cost: 5 RJ):** *Trade Agreements* - High 'Favor' generates passive Royal Jelly and Ancient Amber, bypassing normal limits.
* **Capstone (Cost: 10 RJ):** *The Great Union* - Requires 100% `favor`. Unlocks the "Unify" action. The Rival Queen steps down peacefully, joining her swarm with yours. Win the run without shedding blood.

## 4. Victory Condition & Prestige Integration
* When any of the four Capstone actions are successfully resolved, set `State.rivalColony.isDefeated = true`.
* **Victory Screen:** Display a unique "Run Won" modal describing the specific method of victory (Military, Economic, Cultural, or Diplomatic). 
* **The Reward:** Winning awards a massive multiplier to Evolution Points (EP) gained during this run (e.g., EP x3), heavily rewarding the player before they click the final "Swarm (Prestige)" button to start over with their permanent mutations.

## Implementation Steps for Claude:
1. Limit `Royal Jelly` acquisition sources in `mapGen.js`.
2. Build the new Victory nodes in `skillTree.js` with the stated costs.
3. Implement the new mechanics (Emissary workers for Favor, the Spire 3-minute Siege logic, the Starve trigger, and the Boss trigger).
4. Create the unique Victory Modals in `renderer.js` and link them to the Prestige reset system.