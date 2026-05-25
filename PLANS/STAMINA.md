# SPRINT DESCRIPTION: Hardcore Stamina Economy & Pheromone Targeting System

This sprint rebalances the player stamina to make early game idle-waiting mandatory and introduces a "Pheromone Marker" system so workers do not blindly dig into enemies and die. Please update `state.js`, `input.js`, `renderer.js`, `mapGen.js`, and `workers.js`.

## 1. Hardcore Stamina Rebalance
The previous stamina values were too generous. We need stamina to be a scarce resource that forces the player to rely on autonomous workers.
* In `state.js` (`makeInitialState`), update the stamina object:
  * `max: 50`
  * `current: 50`
  * `regenPerSec: 2` (Regenerates very slowly)
* In `input.js` / `mapGen.js` (where clicking is handled):
  * **Mining Cost:** 10 Stamina per click on regular tiles (Dirt, Rock, Veins).
  * **Attack Cost:** 30 Stamina per click on an enemy.
* *Result:* The player can click 5 times rapidly, then must wait 5 seconds per subsequent dig. This makes early waiting periods mandatory.

## 2. Pheromone Targeting System (Marking Tiles)
Workers currently dig blindly and hit enemies. We need a way for the player to direct the swarm.
* **State Addition:** Add `State.map.markedTile = null;` (can hold a coordinate string like `"x,y"`).
* **Input Handling (`input.js`):** * Implement a way to mark a tile (e.g., Right-Click, or Shift+Click). 
  * When a tile is marked, set `State.map.markedTile = "x,y"`. Clicking it again toggles the mark off.
* **Rendering (`renderer.js`):**
  * Draw a highly visible visual indicator (like a glowing green crosshair or a pulsating pheromone ring) over the tile that matches `State.map.markedTile`.

## 3. Worker AI & Safety Overhaul (`workers.js` & `mapGen.js`)
Workers must respect the Pheromone Marker and prioritize their safety.
* **Safety First:** In `autoDigOnce` (Termite logic) and `findTarget` (Entity AI logic), economy workers (Termites, Worker Ants, etc.) must **NEVER** target a tile where `TILE_DEFS[type].isEnemy === true`. They completely ignore enemies.
* **Aggressive Units (Soldier Ants):** Soldier Ants *only* target enemies and ignore regular dirt.
* **Marker Priority:** * In `autoDigOnce` and `findTarget`, check if `State.map.markedTile` exists and is a valid, unmined, revealed tile.
  * If it exists, **ALL** available workers (that are capable of interacting with it) should temporarily prioritize moving to and mining/attacking this specific tile over everything else. 
  * Once the marked tile is destroyed, clear `State.map.markedTile` (set to `null`) so workers return to their default autonomous behavior.