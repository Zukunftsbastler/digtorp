# Digtorp Economy & Balancing Masterplan

Dieses Dokument dient als zentrale Referenz für das Rebalancing der Spielökonomie, die Einführung neuer Upgrades und die klare Definition der Währungen. Bitte implementiere die folgenden Änderungen in den entsprechenden Dateien (`state.js`, `upgrades.js`, `workers.js`, `mapGen.js`, `skillTree.js`).

## 1. Tile-Metrik & Flächen-Skalierung (Projektion)

Die Karte wächst in Ringen (Start = Radius 5, Erweiterung = +4). Die Anzahl der Tiles skaliert quadratisch (Fläche = $\pi \times r^2$). Daraus ergeben sich folgende Phasen, auf die das Balancing ausgerichtet sein muss:

* **Start-Areal (Radius 5):** ~80 Tiles. 
    * *Spielzeit:* ca. 5-10 Minuten. 
    * *Erwartete Einheiten:* 5-10 Worker Ants.
* **Expansion 1 (Radius 9):** + ~170 neue Tiles (Gesamt ~250). 
    * *Spielzeit:* +15 Minuten. 
    * *Erwartete Einheiten:* 15-25 Worker Ants, 2-5 Termite Diggers.
* **Expansion 2 (Radius 13):** + ~280 neue Tiles (Gesamt ~530). 
    * *Spielzeit:* +30 Minuten. 
    * *Erwartete Einheiten:* 30-40 Worker Ants, 10-15 Termites, erste Spezial-Worker (Fungus/Dew).
* **Expansion 3 (Radius 17):** + ~380 neue Tiles (Gesamt ~910). 
    * *Erwartete Einheiten:* 50+ Workers, Aufbau der Armee (Soldaten).

## 2. Währungs-Philosophie (Der Ressourcen-Zweck)

Jede Ressource muss einen klaren, logischen Nutzen haben, damit der Spieler weiß, worauf er sparen muss:

* **Dirt (Basis):** Standard-Währung. Genutzt für Basis-Einheiten (Ants), frühe Upgrades und die erste Expansion.
* **Biomass (Organisch):** Wachstums-Währung. Genutzt für den Kauf besserer Worker (Termites), Nest-Expansionen und biologische Upgrades (Körper/Zangen).
* **Nectar (Energie):** Effizienz-Währung. Genutzt für Speed-Upgrades, Auto-Dig-Verbesserungen und Pheromon-Netzwerke.
* **Chitin (Militär):** Kampf-Währung. Exklusiv für Soldaten, Waffen-Upgrades und Rüstung.
* **Fungi & Dew Drops (Spezial):** Werden für Mid-/Late-Game Skalierung (Tier 3 Upgrades) und Synergie-Effekte benötigt.
* **NEU: Ancient Amber (Experience Orbs):** * *Lore:* Versteinerte Erinnerungen / Harz, das beim Graben zufällig gefunden wird.
    * *Mechanik:* Normale Tiles (Dirt, Rock) haben nach Freischaltung eines Upgrades eine kleine Chance (z. B. 5-10%), beim Abbau "Ancient Amber" fallen zu lassen.
    * *Nutzen:* Wird im Skilltree für frühe/mittlere Passive-Income-Knoten oder spezielle Mutationen genutzt.

## 3. Neue Upgrade-Typen: Yield & Secondary Drops

Bisherige Upgrades machen nur "schneller" (Click Power). Wir brauchen Upgrades, die "mehr" ausgeben (Yield Multiplier).
Bitte passe die `damageTile` und `interactTile` Funktionen in `mapGen.js` so an, dass `def.reward` mit einem globalen `State.mult.resourceYield` multipliziert wird.

**Einzubauende Upgrades (in `upgrades.js`):**

1.  **"Deep Extraction" (Tier 1)**
    * *Effekt:* Verdoppelt die Basis-Ressourcen aus allen abgebauten Tiles (`resourceYield = 2`).
    * *Kosten:* 150 Dirt.
2.  **"Amber Foraging" (Tier 1)**
    * *Effekt:* Dirt- und Rock-Tiles haben eine 10% Chance, 1 "Ancient Amber" (Experience Orb) zu droppen.
    * *Kosten:* 300 Dirt, 20 Biomass.
3.  **"Nutrient Sifting" (Tier 2)**
    * *Effekt:* Dirt-Tiles droppen nun gelegentlich auch 1 Biomass.
    * *Kosten:* 800 Dirt, 50 Biomass.
4.  **"Maximal Extraction" (Tier 3)**
    * *Effekt:* Verdreifacht die Ressourcen aus allen Tiles (`resourceYield = 3`).
    * *Kosten:* 2500 Dirt, 100 Nectar.

## 4. Rebalancing der Kosten (Die 1-Minuten-Regel)

Das Spiel soll sich flüssig anfühlen. Ein aktiver Spieler baut im Early Game ca. 1-2 Tiles pro Sekunde ab (= ca. 100-150 Dirt pro Minute). Das Pacing für Upgrades muss so angepasst werden, dass ca. alle 60 Sekunden ein Kauf möglich ist.

*Passe die `cost`-Werte in `upgrades.js` grob an diese Kurve an:*
* **Upgrade 1 (z. B. Strong Mandibles):** 50 Dirt (nach ~30 Sek erreichbar)
* **Upgrade 2 (z. B. Deep Extraction):** 150 Dirt (nach weiteren ~60 Sek)
* **Upgrade 3 (z. B. Ant Trails):** 250 Dirt, 10 Biomass
* **Upgrade 4 (z. B. Amber Foraging):** 300 Dirt, 20 Biomass
* **Upgrade 5 (z. B. Sharp Mandibles):** 500 Dirt, 30 Biomass
* **Upgrade 6 (z. B. Quick Tunnels):** 800 Dirt, 50 Nectar

*Die Skalierung der Einheiten in `workers.js`:*
* `workerAnt`: Basis-Kosten auf 10 Dirt lassen, aber `costMult` auf `1.08` senken (damit man leichter auf 15-20 Stück kommt).
* `termiteDigger`: Basis-Kosten auf 60 Dirt, 10 Biomass. `costMult` auf `1.12`.

## 5. Skilltree: True Passive Income

Der aktuelle Skilltree (`skillTree.js`) bufft nur das Einkommen der Worker. Es muss Knoten geben, die völlig passives Basiseinkommen generieren, unabhängig von der Einheiten-Zahl, bezahlt mit Ancient Amber oder Royal Jelly.

**Einzubauende Skills (in `skillTree.js`):**
1.  **"Mycelial Roots" (Economy Branch)**
    * *Effekt:* Generiert pauschal +1 Biomass pro Sekunde (Base Rate).
    * *Kosten:* 5 Ancient Amber.
2.  **"Subterranean Flow" (Economy Branch)**
    * *Effekt:* Generiert pauschal +1 Nectar und +1 Dew pro Sekunde.
    * *Kosten:* 15 Ancient Amber.
3.  **"Royal Demand" (Economy Branch)**
    * *Effekt:* Das rein passive Einkommen aus Skills skaliert mit der Anzahl der Expansionen (z.B. `PassiveBase * (1 + Expansions)`).
    * *Kosten:* 2 Royal Jelly.

## Implementierungs-Schritte für Claude:
1. Füge `Ancient Amber` als neue Ressource ins `State`-Objekt und UI ein.
2. Ändere die Reward-Logik in `mapGen.js`, damit `resourceYield`-Multiplikatoren aus dem State angewandt werden und Secondary Drops (Amber, Biomass aus Dirt) anhand von Upgrade-Flags funktionieren.
3. Überschreibe die Kosten in `upgrades.js` mit den neuen, günstigeren Werten der 1-Minuten-Regel.
4. Füge die neuen Yield-Upgrades in `upgrades.js` ein.
5. Füge die neuen Passive-Income-Nodes in `skillTree.js` ein und passe `getPassiveRates()` in `workers.js` an, um dieses Base-Income hinenzurechnen.
## 6. Pacing-Philosophie & Ressourcen-Konkurrenz

Das Balancing muss berücksichtigen, dass Ressourcen aus einem geteilten Pool stammen. Einheiten (Workers) und Upgrades konkurrieren um dieselbe Währung. 
* **Early Game (Phase 0 & 1):** Das Spiel MUSS sich extrem zäh anfühlen. Die Karte gibt beim aktiven Klicken bewusst nicht genug Ressourcen her, um alle Upgrades und Einheiten sofort zu kaufen. Der Spieler ist gezwungen, das Spiel auch mal laufen zu lassen (Passive Income).
* **Feind-Skalierung:** Im Early Game (Spinnen in Phase 1 & 2) sollen Feinde keine existenzielle Bedrohung, sondern nur ein Ärgernis sein. Ein verlorener Kampf kostet 1-2 Population (Worker). Das zwingt den Spieler, Ressourcen als Puffer für Nachkäufe zurückzuhalten, was das Pacing weiter verlangsamt. Kritische Verluste (Wipes) durch starke Feinde (Centipedes/Beetles) sollen erst ab Phase 3 (Radius 17) ein echtes Risiko darstellen.

## 7. Budget-Kalkulation pro Phase (Zielvorgaben für das Balancing)

Bitte nutze die folgende Kalkulation als strikte Richtlinie, um die Formeln für Unit-Kosten (`costMult`) und Upgrade-Kosten (`cost`) sowie die Expansions-Kosten abzustimmen.

### Phase 0: Start-Areal (Radius 5)
* **Verfügbare Map-Ressourcen:** ~80 Tiles. Bei durchschnittlich 1.5 Dirt pro Tile = **~120 Dirt aktiv abbaubar.**
* **Notwendige Ausgaben:**
  * ~10 Worker Ants (Base 10, Mult 1.08): ~140 Dirt
  * Upgrade 1 (Strong Mandibles): 50 Dirt
  * *Verlust-Puffer (Feinde existieren noch kaum):* 0 Dirt
  * Expansion 1 Kosten: 200 Dirt
* **Total benötigtes Dirt:** ~390 Dirt
* **Balancing-Fazit:** Der Spieler kann nur ~120 Dirt klicken. Die fehlenden ~270 Dirt *müssen* passiv über die 10 Worker Ants generiert werden. Bei ~1.5 Dirt/s dauert das ca. 3 Minuten reines Warten. **Das erzeugt den gewollten zähen Start.**

### Phase 1: Erste Expansion (Radius 9)
* **Verfügbare Map-Ressourcen:** +170 Tiles. Spieler hat nun Yield-Upgrades (x2). Erwarteter Map-Drop: **~680 Dirt, ~40 Biomass.**
* **Notwendige Ausgaben:**
  * Worker Ants aufstocken (10 -> 25): ~450 Dirt
  * Erste Termite Diggers (3 Stück à 60 Dirt/10 Bio, Mult 1.12): ~200 Dirt, 30 Biomass
  * Upgrade 2 (Deep Extraction): 150 Dirt
  * Upgrade 3 (Ant Trails): 250 Dirt, 10 Biomass
  * *Verlust-Puffer (Erste Spinnen tauchen auf, ~2-3 tote Ants):* ~80 Dirt
  * Expansion 2 Kosten: 600 Dirt, 30 Biomass
* **Total benötigtes Dirt/Biomass:** ~1730 Dirt, ~70 Biomass
* **Balancing-Fazit:** Die Map liefert ~680 Dirt. Es fehlen >1000 Dirt. Der Spieler muss geschickt abwägen, ob er das geklickte Dirt in weitere Einheiten (für mehr Passiv-Einkommen), einen Nachkauf-Puffer für Feindbegegnungen oder in Upgrades investiert.

### Phase 2: Zweite Expansion (Radius 13)
* **Verfügbare Map-Ressourcen:** +280 Tiles. Yield-Upgrades (x2 oder x3). Erwarteter Map-Drop: **~2000 Dirt, ~200 Biomass, erste Nectar/Fungi.**
* **Notwendige Ausgaben:**
  * Worker Ants (25 -> 40): ~1100 Dirt
  * Termite Diggers (3 -> 10): ~1000 Dirt, ~150 Biomass
  * Erste Spezial-Worker (Fungus/Dew) & Upgrades: ~1500 Dirt, ~200 Biomass, ~50 Nectar
  * Armee-Aufbau (Soldier Ants): ~800 Dirt, Chitin
  * *Verlust-Puffer (Gefährlichere Kämpfe, ~10 tote Worker/Termites):* ~600 Dirt
  * Expansion 3 Kosten: 1800 Dirt, 100 Biomass
* **Total benötigte Ressourcen:** ~6800 Dirt, ~450 Biomass
* **Balancing-Fazit:** Der Verlust-Puffer wird zu einem echten ökonomischen Faktor. Wer blind in Feinde rennt und Einheiten verliert, wirft seine Economy massiv zurück. Die Schere zwischen aktivem Einkommen (Map) und benötigtem Einkommen geht weiter auf, was die Notwendigkeit von "Ancient Amber" Skilltree-Passiva und Synergie-Upgrades erzwingt.

## Implementierungs-Anweisung:
Bitte prüfe die Datei `workers.js` (Kostenfunktion `getWorkerCost`), `upgrades.js` und `mapGen.js` (`getExpansionCost` und `getPopLossOnFail`). Passe die Werte so an, dass sie exakt diese mathematische Knappheit abbilden. Feinde in niedrigen Distanzen (unter Radius 10) dürfen maximal eine Stärke haben, die 1-2 Population bei einer Niederlage kostet.