# SPRINT DESCRIPTION: High-Risk Expeditions, Pheromone Tether & Cave-In Mechanics

This sprint introduces a "Push-your-Luck" expedition system. Workers digging outside the safe `nestRadius` slowly lose a survival resource ("Pheromone Tether" or "Oxygen") and will die if it depletes. Additionally, tunnels dug outside the safe zone are unstable and can collapse into rubble, creating obstacles that returning workers must urgently clear before their tether runs out.

Please update `state.js`, `workers.js`, `mapGen.js`, `input.js`, and `renderer.js`.

## 1. The Survival Resource (Pheromone Tether)
Entities must survive the deep underground. 
* **State Additions:** * Add a property `tether` to entities in `spawnEntity()` (`workers.js`). `maxTether: 100`, `tether: 100`.
* **Depletion Logic (`tickWorkers`):**
  * Check the entity's distance from `(0,0)`. If `dist > State.map.nestRadius`, they are in the "Danger Zone".
  * In the Danger Zone, `tether` depletes by `5` per second. 
  * If `tether <= 0`, the entity dies instantly (remove from `State.entities`, subtract from worker count, notify the player: "A worker got lost in the dark depths!").
* **Recharge Logic:**
  * If the entity is inside or touches the `nestRadius` (Safe Zone), `tether` rapidly recharges (`+20` per second) up to `maxTether`.
* **Rendering (`renderer.js`):**
  * If an entity's `tether < maxTether`, render a tiny UI bar (e.g., cyan for oxygen or purple for pheromones) hovering above the entity, so the player sees their time running out.

## 2. Unstable Tunnels & The Cave-In Mechanic
Mined tiles outside the safe zone do not stay permanently open.
* **New Tile Def:** Add `collapsed_rubble` to `TILE_DEFS` in `mapGen.js`: `{ hp: 2, color: '#4a3b2c', rim: '#3a2b1c', reward: null, label: 'Rubble' }`. It has low HP but blocks movement.
* **Tracking Instability:** Add an array `State.map.unstableTiles = []` to `makeInitialState()`.
* **Triggering Instability:** When a tile is successfully mined (`tile.mined = true`), check if its distance is `> State.map.nestRadius`. If yes, add its key (e.g., `"x,y"`) to `State.map.unstableTiles`.
* **The Cave-In Loop (`mapGen.js` or `gameLoop.js`):**
  * Every second (using a timer/accumulator), iterate through `unstableTiles`. 
  * Each tile has a small chance (e.g., `2%`) to collapse.
  * If it collapses: change its type to `collapsed_rubble`, set `mined = false`, set `hp = 2`, and remove it from `unstableTiles`. 
  * Spawn gray dust particles when a cave-in happens to alert the player.

## 3. Expedition AI & Desperation Logic
Workers need new behaviors to handle expeditions and cave-ins.
* **Targeting (`input.js`):** The player can place the `markedTile` anywhere, even in the deep unrevealed fog.
* **Digging the Path (`workers.js`):** Entities assigned to the expedition will path towards the marker. If their path is blocked by unmined tiles (or `collapsed_rubble`), they will mine the blocking tile first to forge a path.
* **The "Desperation Return":**
  * If an entity's `tether` drops below a critical threshold (e.g., `< 30%`), it abandons its current task (cancels working/moving to target).
  * Its state forces a return to the `nestRadius` (Safe Zone). 
  * If a `collapsed_rubble` tile blocks its shortest path back, the entity must desperately mine it (which takes time, risking death if tether runs out).
* **High-Tier Loot Table:** When a tile is revealed outside the `nestRadius`, generate it using a high-yield table: high chance of `boss_spider`, `chitin_deposit`, `royalJelly_vein`, and `ancient_amber`.

## Implementation Steps for Claude:
1. Inject the `tether` logic into entity state and the `tickWorkers` loop.
2. Build the `unstableTiles` array and the periodic Cave-In check.
3. Add `collapsed_rubble` to `TILE_DEFS` and ensure entity movement logic respects `mined === false`.
4. Overhaul entity AI so they can "tunnel" toward a target by attacking blocking tiles in front of them, and introduce the "Desperation Return" override when `tether` is critical.
5. Draw the tether bar in `renderer.js` and add cave-in particle effects.