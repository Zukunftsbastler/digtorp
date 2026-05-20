# Digtorp

> *The earth is not empty. It never was.*

---

## The Story

You are a queen without a kingdom.

Your swarming flight carried you far from the surface colony where you were born, and you descended into unfamiliar earth — old ground, deep and dark, rich with a smell you cannot name. It is not the smell of decay. It is the smell of things that *were*, preserved by pressure and time.

In the deepest accessible chamber you find them: abandoned tunnels, perfectly formed. Larval chambers sealed with precision. Pheromone traces so faint they are almost silence, encoding a language your instincts half-recognise. A colony existed here. It grew, and thrived, and then it stopped.

You do not know why. You may never know.

You lay your first eggs in a stranger's nest.

---

## What You Are Doing Here

The underground world is indifferent to your ambitions. It does not offer resources — it merely contains them. Every grain of packed earth you excavate is territory claimed. Every crystallised nectar vein is a cache left by forces older than your species. Every enemy you face was here before you and has adapted to thrive in the dark.

Your colony expands downward and outward. The deeper you dig, the stranger the substrate becomes. Fossil chitin from a thousand dead armies. Mycelial networks that pulse faintly when your workers pass through them. Dew pools in caverns that have not seen light in a thousand seasons.

When your colony grows large enough, you *Swarm* — a new queen takes flight, a new beginning somewhere in the dark. But the lessons of this colony are written into her genes. Each generation inherits the compressed knowledge of the last.

This is how your kind survives. Not by individual memory, but by accumulated change.

---

## Local Development Server

The game uses ES modules (`<script type="module">`), which browsers block over the `file://` protocol. You must serve the files over HTTP.

### Start the server

```bash
cd /Users/macadmin/Games/Digtorp
python3 -m http.server 8080 &
```

Then open **http://localhost:8080** in your browser.

### Stop the server

```bash
# Option 1 — kill by process name
pkill -f "python3 -m http.server 8080"

# Option 2 — find the PID and kill it manually
lsof -ti :8080 | xargs kill
```

### Restart the server (stop + start in one line)

```bash
pkill -f "python3 -m http.server 8080"; python3 -m http.server 8080 &
```

### Check whether the server is running

```bash
lsof -i :8080
```

> **Tip:** Adding `&` at the end runs the server in the background so you keep your terminal prompt. Omit it if you want log output in the foreground (press `Ctrl+C` to stop).

---

## How to Play

| Action | Mobile | Desktop |
|---|---|---|
| Mine a tile | Tap | Left-click |
| Pan camera | One-finger drag | Click-drag or WASD |
| Zoom | Pinch | Scroll wheel |
| Inspect tile/enemy | **Long-press (hold 0.5s)** | Hover (tooltip) |
| Toggle inspect mode | Tap the **?** button | — |
| Open colony/skills | Bottom nav tabs | Left/right sidebars |

**Core loop:** Mine → Earn resources → Hire workers (passive income) → Find rare veins → Fight enemies → Earn Royal Jelly → Unlock skills → Expand territory → Swarm for Evolution Points → Repeat with permanent mutations.

**Long-press or hover** any tile, worker, upgrade, skill, or resource icon for lore, exact stats, and tactical tips.

---

## File Structure

```
index.html          Entry point
style.css           Responsive mobile-first layout
js/
  main.js           Bootstrap, UI panels, event wiring
  state.js          Single state store, save/load, localStorage
  gameLoop.js       requestAnimationFrame loop
  input.js          Touch & mouse/keyboard input, long-press detection
  renderer.js       Canvas render pipeline, particles, floating text
  mapGen.js         Procedural terrain, tile interaction, combat
  workers.js        Worker definitions, passive income tick
  upgrades.js       Upgrade system
  skillTree.js      Skill node definitions and unlock logic
  prestige.js       Swarming mechanic, mutations, biome selection
  lore.js           Flavor text, stats, and narrative for all game objects
  infoSystem.js     Tooltip and info-sheet display system
```

---

## Technical Notes

- **No dependencies.** Vanilla JS (ES6 modules), HTML5 Canvas, CSS3.
- **No build step.** Open `index.html` directly or serve as a static site.
- **Procedural map.** Terrain generated from a seeded hash — reproducible but infinite. Only explored tiles are stored in `localStorage`.
- **Mobile-first.** Designed for portrait touch screens. Desktop layout adapts automatically at 768px+.
- **Deployable to Netlify** as a static site without any configuration.

---

*"A colony without workers is a queen without a kingdom."*
*— Ancient pheromone inscription, source unknown*
