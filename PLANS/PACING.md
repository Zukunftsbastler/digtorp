# SPRINT DESCRIPTION: Digtorp Combat Economy & Pacing Rebalance

This document defines the exact enemy yield calculations, the dynamic pacing curve, and the expanded upgrade matrix needed to fill a ~20-minute run to the first prestige. Please implement these structures across `mapGen.js`, `upgrades.js`, and `state.js`.

## 1. Enemy Encounter Budget & Resource Injection

Enemies act as resource nodes that cost Population (if a fight is lost) but inject Chitin and Royal Jelly. Based on the procedural generation probabilities in `mapGen.js`, we must balance the economy around these expected yields:

* **Phase 1 (Radius 9 Expansion):** * *Expected Encounters:* ~8-12 Spiders. 
  * *Expected Yield:* ~50 Chitin, ~35 Biomass.
  * *Purpose:* This Chitin budget is specifically designed to allow the player to purchase their first 3-5 Soldier Ants and unlock the Tier 1 Military Upgrade.
* **Phase 2 (Radius 13 Expansion):**
  * *Expected Encounters:* ~20 Spiders, ~5-8 Centipedes.
  * *Expected Yield:* ~180 Chitin, ~100 Biomass.
  * *Purpose:* Funds Tier 2 Military Upgrades and large Soldier Ant squads.
* **Phase 3 (Radius 17 Expansion):**
  * *Expected Encounters:* Includes Beetle Grubs and Boss Spiders.
  * *Expected Yield:* 300+ Chitin, ~5-10 Royal Jelly.
  * *Purpose:* Funds the final push and unlocks high-tier Skill Tree nodes just before hitting "The Wall".

## 2. Dynamic Pacing Curve (The 20-Minute Run)

The game length to first prestige is reduced to ~20 minutes. The upgrade costs must follow a dynamic curve rather than a flat 1-minute average:
* **Minutes 0-5 (Early Game):** Upgrades should cost 50-150 Dirt. Achievable every 20-30 seconds.
* **Minutes 5-15 (Mid Game):** Upgrades cost 300-1500 Dirt + Biomass/Chitin. Achievable every 1-2 minutes.
* **Minutes 15-20 (The Wall):** Upgrades cost 5000+ Dirt + Nectar/Fungi. Takes 3-5+ minutes of idle waiting, signaling the player to Swarm.

## 3. The 20-Upgrade Matrix

To fill this 20-minute curve, expand the `UPGRADE_DEFS` in `upgrades.js` to approximately 18-22 total upgrades. Here is the categorized blueprint to implement:

### Economy & Yield Upgrades (Dirt/Biomass)
1. **Strong Mandibles:** 2x Manual Click Power (Cost: 50 Dirt)
2. **Deep Extraction:** 2x Global Tile Yield (Cost: 150 Dirt)
3. **Amber Foraging:** Unlocks Ancient Amber drops (Cost: 300 Dirt, 20 Biomass)
4. **Ant Trails:** 1.5x Passive Income (Cost: 250 Dirt, 10 Biomass)
5. **Nutrient Sifting:** Dirt tiles occasionally drop Biomass (Cost: 800 Dirt, 50 Biomass)
6. **Maximal Extraction:** 3x Global Tile Yield (Cost: 2500 Dirt, 100 Nectar)
7. **Pheromone Network:** 2x Passive Income (Cost: 2000 Dirt, 15 Nectar)

### Military & Chitin Upgrades
8. **Chitin Harvesting:** Enemies drop +50% Chitin (Cost: 1000 Dirt, 20 Biomass)
9. **Hardened Bodies:** 1.5x Combat Strength (Cost: 500 Dirt, 25 Chitin)
10. **Venom Glands:** 2x Combat Strength (Cost: 2000 Dirt, 80 Chitin)
11. **Carapace Recycling:** Dead workers refund 10% of their Dirt cost (Cost: 1500 Dirt, 50 Chitin)
12. **Titanium Jaws:** 3x Click Power, unlocks cracking tough rocks faster (Cost: 5000 Dirt, 100 Chitin)

### Specialist Upgrades (Fungi/Dew)
13. **Fungus Cultivation:** Unlocks Fungus Farmer (Cost: 1200 Dirt, 100 Biomass)
14. **Dew Harvesting:** Unlocks Dew Collector (Cost: 1500 Dirt, 150 Biomass)
15. **Mycelial Network:** Fungus Farmers yield +50% Biomass (Cost: 3000 Dirt, 20 Fungi)
16. **Hydro-Efficiency:** Dew Collectors also generate Nectar (Cost: 4000 Dirt, 25 Dew Drops)

### Efficiency & Expansion (Moving The Wall)
17. **Quick Tunnels:** Termites auto-dig faster (Cost: 600 Dirt, 40 Biomass)
18. **Tunnel Architecture:** -20% Nest Expansion Cost (Cost: 3500 Dirt, 100 Biomass)
19. **Pheromone Efficiency:** Reduces Worker base cost scaling (costMult) slightly (Cost: 6000 Dirt, 50 Nectar)
20. **Mega Colony:** 2x Passive Income (Cost: 15000 Dirt, 100 Fungi, 100 Dew Drops)

## Implementation Steps for Claude:
1. Revise `getPopLossOnFail` in `mapGen.js` to ensure early spider losses only cost 1-2 workers, but mid-game bugs cost significantly more.
2. Ensure enemy drop amounts in `TILE_DEFS` roughly match the Phase Budgets outlined above.
3. Completely replace the existing `UPGRADE_DEFS` in `upgrades.js` with the 20 upgrades listed in the matrix, ensuring all `requires` dependencies logically chain together (e.g., *Hardened Bodies* -> *Venom Glands*).
4. Verify that the UI in `renderer.js` and `infoSystem.js` can correctly handle the new upgrade texts and secondary drop mechanics.