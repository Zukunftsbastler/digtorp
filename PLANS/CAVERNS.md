# SPRINT DESCRIPTION: Diablo-Style Cavern Generation, Perception AI & Bioluminescence

This sprint overhauls the deep exploration system. Instead of pure noise-based generation, deep expeditions will now uncover pre-designed, stitched "Cave Chunks" (rooms, halls, labyrinths). It introduces a stealth/perception-based AI for enemies, and allows the player to plant "Glowcaps" as waypoints.

Please update `mapGen.js`, `workers.js`, `input.js`, `state.js`, and `renderer.js`.

## 1. Prefabricated Cavern Generation (Chunk System)
We are moving away from pure procedural noise for deep caves to a template-based "chunk" system for maximum exploration excitement and exposed mineable surface area.
* **Prefab Templates:** Create a constant `CAVE_TEMPLATES` in `mapGen.js`. These are 2D arrays (e.g., 9x9 or 11x11) representing different room types (e.g., `Hall`, `Winding Tunnel`, `Resource Pocket`, `Boss Lair`). Use characters to map to tiles (e.g., `#` = rock, `.` = cavern, `S` = spider, `E` = egg sac, `V` = rich vein).
* **Generation Logic:** When a worker mines a tile far outside the `nestRadius` and reveals a `cavern` tile, the game seamlessly "pastes" a randomly rotated prefab chunk onto the grid layout if the space is empty.
* **Connections:** Stitching doesn't need to be perfect; intersecting prefabs or connecting them with 1-tile wide procedural tunnels creates a natural labyrinth.

## 2. Perception & Aggro System (The "Tremor" Mechanic)
Enemies in caverns should not rush the nest immediately when the cave is breached.
* **State Updates (`mapGen.js` / `workers.js`):** Give enemies a `perceptionRadius` (e.g., Spider = 5, Beetle = 2) and an `isAggro` flag (default `false`).
* **Line of Sight & Distance:** In `tickEnemies()`, enemies constantly check the distance to the nearest player entity. If an entity enters their `perceptionRadius` AND there is a passable path, `isAggro` becomes `true`.
* **The Noise/Tremor Mechanic:** When a worker mines a tough tile (like `rock`), it generates a "Tremor". This temporarily doubles the `perceptionRadius` of all enemies within 15 tiles for 3 seconds.
* **Aggro Behavior:** Once `isAggro` is true, the enemy behaves like before: they hunt the worker. If they kill the worker, they remember the path and head straight for the Nest `(0,0)`.

## 3. Bioluminescent Waypoints ("Glowcaps")
Fog of War in deep caves is strict. The player needs to establish a foothold.
* **Mechanic:** The player can select a "Plant Glowcap" action and click on a mined cavern tile. 
* **Cost:** Costs Fungi and Biomass.
* **Entity Action:** A designated worker travels to the spot and plants the Glowcap (new tile type `glowcap` or an object placed on a `cavern` tile).
* **Effect:** 1. Grants permanent revealed vision in a large radius (e.g., 6 tiles).
  2. Acts as a "Scent Relay": The `tether` (survival resource from the previous sprint) depletion rate is halved for all workers standing within the Glowcap's vision radius.

## 4. Environmental Hazards (Egg Sacs)
Add tension to cavern exploration.
* **New Tile:** `spider_egg` (HP: 4).
* **Logic:** If an entity steps within 2 tiles of the `spider_egg`, a 3-second timer starts. If the egg is not destroyed within 3 seconds, it "hatches", turning into an empty cavern tile and immediately spawning 2-3 `spiderling` enemies (Low HP, extremely fast, high aggro radius).
* **Reward:** If destroyed before hatching, it yields high amounts of Chitin and Biomass.

## Implementation Steps for Claude:
1. Define the `CAVE_TEMPLATES` constant with at least 3 different room layouts.
2. Hook into the tile generation logic to paste chunks when exploring deep cavern thresholds.
3. Update `tickEnemies` in `workers.js` to implement `perceptionRadius`, the `isAggro` state, and the Tremor event on mining hard blocks.
4. Add the `Glowcap` placement logic in `input.js` and render its vision/tether-buff radius.
5. Implement the `spider_egg` proximity trigger in the entity tick loop.