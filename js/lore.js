// All flavor text, stats descriptions, and narrative lore for the game.
// Consumed by infoSystem.js and main.js to populate tooltips and info sheets.

export const TILE_LORE = {
  nest: {
    category: 'Home Chamber',
    color: '#8B4400',
    lore: 'The warm core of your colony. Workers return here to deposit resources and receive new orders via pheromone signals. Generations of excavation have shaped it into something almost architectural.',
    tip: 'You cannot damage the nest. It is the only thing in this world that is unconditionally yours.',
  },
  dirt: {
    category: 'Terrain',
    color: '#9a7820',
    lore: 'Dense soil compacted over decades. Rich in mineral nutrients and slow-moving microbial life. Your mandibles can feel the faint vibrations of roots passing through it from somewhere far above.',
    stats: [{ label: 'Yields', value: '2 Dirt' }, { label: 'HP', value: '3' }],
    tip: 'Most common material. Farm it for early progress.',
  },
  rock: {
    category: 'Terrain',
    color: '#666677',
    lore: 'Ancient compressed sediment. Riddled with micro-fissures that weaker mandibles cannot exploit. Cracking it open reveals a raw mineral core — less nutrient-dense, but a clear path forward.',
    stats: [{ label: 'Yields', value: '1 Dirt' }, { label: 'HP', value: '6' }],
    tip: 'Tough. Upgrade your mandibles before spending too long here.',
  },
  deep_rock: {
    category: 'Terrain',
    color: '#3d3d5a',
    lore: 'Compressed granite that predates any colony record. This formation has not shifted in thousands of years. Your standard mandibles cannot make a dent — you will need titanium-grade tooling or a deep-earth mutation just to begin.',
    stats: [{ label: 'Yields', value: '2 Dirt + 2 Chitin' }, { label: 'HP', value: '16' }, { label: 'Requires', value: 'Mining Power 3', color: '#6699ff' }],
    tip: 'Needs Titanium Jaws or the Deep Digger mutation. Rich reward for a tough crack.',
  },
  cavern: {
    category: 'Natural Formation',
    color: '#22224a',
    lore: 'A hollow formed by ancient water channels, long since dried. The air here is stale and cold. Something once lived here — you can smell the residue in the walls. You do not know what it was.',
    stats: [{ label: 'Passage', value: 'Free — no digging required' }],
    tip: 'Already clear. Enemies sometimes shelter in cavern tiles.',
  },
  dirt_vein: {
    category: 'Resource Vein',
    color: '#c09a28',
    lore: 'A concentrated seam of nutrient-dense topsoil pushed deep underground by geological pressure over millennia. Your foragers can strip it in minutes. It smells like the surface after rain.',
    stats: [{ label: 'Yields', value: '8 Dirt + 2 Biomass' }, { label: 'HP', value: '4' }],
    tip: 'High-value target. Prioritise these when spotted.',
  },
  biomass_vein: {
    category: 'Resource Vein',
    color: '#5a9e50',
    lore: 'Decomposing root matter and compressed leaf litter, pushed deep by years of geological drift. A vital building material for nest walls, larval chambers, and soldier carapace reinforcement.',
    stats: [{ label: 'Yields', value: '6 Biomass' }, { label: 'HP', value: '3' }],
    tip: 'Required for advanced workers and nest expansion.',
  },
  nectar_vein: {
    category: 'Resource Vein',
    color: '#ffd700',
    lore: 'Ancient sap that seeped underground through root channels and crystallised over centuries. Your colony uses it for energy storage and complex pheromone synthesis. The smell is overwhelming and sweet.',
    stats: [{ label: 'Yields', value: '3 Nectar' }, { label: 'HP', value: '4' }],
    tip: 'Rare. Required for advanced upgrades and pheromone networks.',
  },
  fungi_vein: {
    category: 'Resource Vein',
    color: '#9b3fd8',
    lore: 'A dense knot of mycelial threads, here manifested as a soft phosphorescent growth. Your Fungus Farmers can cultivate it indefinitely if left intact. Mining it is wasteful, but sometimes necessary.',
    stats: [{ label: 'Yields', value: '3 Fungi' }, { label: 'HP', value: '4' }],
    tip: 'Cultivating via Fungus Farmers is more efficient than mining.',
  },
  dew_pool: {
    category: 'Resource Formation',
    color: '#00b4d8',
    lore: 'Condensation from above-ground temperature shifts, collected over centuries in a natural limestone bowl. Pure and cold. Your colony uses it for larval development, chemical signalling, and as a universal solvent.',
    stats: [{ label: 'Yields', value: '3 Dew Drops' }, { label: 'HP', value: '3' }],
    tip: 'Collect some to unlock Dew Harvesting research.',
  },
  chitin_deposit: {
    category: 'Fossil Cache',
    color: '#b55a1a',
    lore: 'The compressed exoskeletons of countless ancient arthropods, mineralised over epochs. Dense and remarkably light — the ideal raw material for reinforcing your colony\'s soldier carapaces.',
    stats: [{ label: 'Yields', value: '4 Chitin' }, { label: 'HP', value: '5' }],
    tip: 'Chitin fuels Soldier Ants and military upgrades.',
  },
  enemy_spider: {
    category: 'Enemy',
    color: '#cc2200',
    lore: 'A recluse that wandered too deep into the earth and found it comfortable. It has expanded to fill the space available to it. Your colony is an intruder in its territory, and it will not yield without a fight.',
    stats: [
      { label: 'HP', value: '15', color: '#cc4444' },
      { label: 'Drops', value: '5 Chitin + 3 Biomass' },
    ],
    tip: 'Ambush Hunter: attacks then retreats. Kill it before it reaches your nest.',
  },
  enemy_centipede: {
    category: 'Enemy — Relentless Marcher',
    color: '#a01800',
    lore: 'A hundred-legged predator the length of your tunnel entrance. Each segment is independently armoured. Once it has a scent it does not stop — it will push through your workers and slow everyone nearby with its mass.',
    stats: [
      { label: 'HP', value: '30', color: '#cc4444' },
      { label: 'Drops', value: '12 Chitin + 8 Biomass' },
      { label: 'Special', value: 'Slows nearby workers', color: '#88aaff' },
    ],
    tip: 'It never retreats. Block it with soldiers before it reaches the nest.',
  },
  enemy_beetle: {
    category: 'Enemy — Collapse Bringer',
    color: '#800000',
    lore: 'A larval stage beetle that radiates a toxic aura warping the tunnel walls around it. When disturbed it causes cave-ins, filling nearby passages with rubble. The safest mine site in the area — once it is dead.',
    stats: [
      { label: 'HP', value: '50', color: '#cc4444' },
      { label: 'Drops', value: '20 Chitin + 1 Royal Jelly', color: '#FFB347' },
      { label: 'Aura', value: 'Halts income + toxic mining penalty', color: '#ff4488' },
    ],
    tip: 'Kill it to clear its aura and safely mine the rich area around it.',
  },
  boss_spider: {
    category: 'BOSS ENEMY — Brood Mother',
    color: '#600000',
    lore: 'The progenitor. This creature has dwelt in the deep tunnels since before your founding queen took her first flight. At half health it calls reinforcements from its brood — a final, desperate gambit from something that has never needed one before.',
    stats: [
      { label: 'HP', value: '150', color: '#ff4444' },
      { label: 'Drops', value: '60 Chitin + 3 Royal Jelly', color: '#FFB347' },
      { label: 'Special', value: 'Spawns 2 spiders at 50% HP', color: '#ff8800' },
    ],
    tip: '⚠ Do not engage without significant military investment. Kill fast before it calls for help.',
  },
};

export const RESOURCE_LORE = {
  dirt: {
    name: 'Dirt',
    category: 'Primary Resource',
    color: '#9a7820',
    lore: 'The fundamental medium of underground existence. Not merely soil — but territory claimed, tunnels formed, walls raised. Every grain your workers carry is the physical expansion of your empire.',
    tip: 'Mined from almost any tile. The primary currency of the early colony.',
  },
  biomass: {
    name: 'Biomass',
    category: 'Construction Material',
    color: '#5a9e50',
    lore: 'Organic material broken down by your workers into a fibrous paste. Used for tunnel wall reinforcement, larval nutrition, and the crude synthesis of more complex compounds.',
    tip: 'Generated passively by Worker Ants. Required for nest expansion.',
  },
  nectar: {
    name: 'Nectar',
    category: 'Refined Resource',
    color: '#ffd700',
    lore: 'Crystallised energy. The colony\'s premium currency — traded for advanced knowledge, better techniques, and the complex pheromone blends that underpin your pheromone network.',
    tip: 'Found in Nectar Vein tiles. Required for mid-game upgrades.',
  },
  fungi: {
    name: 'Fungi Spores',
    category: 'Cultivated Resource',
    color: '#9b3fd8',
    lore: 'Harvested from the mycelial networks permeating deep soil. Your colony has developed a symbiotic relationship with certain fungal strains over generations — they grow for you, and you distribute their spores.',
    tip: 'Unlock Fungus Cultivation to grow your own. Fungi Farmers are more efficient.',
  },
  chitin: {
    name: 'Chitin',
    category: 'Military Resource',
    color: '#b55a1a',
    lore: 'Harvested from defeated enemies and fossil deposits. Chitin is the colony\'s armour material — light, load-bearing, and biologically compatible with your own exoskeletal chemistry.',
    tip: 'Required for Soldier Ants and advanced military upgrades.',
  },
  dewDrops: {
    name: 'Dew Drops',
    category: 'Rare Resource',
    color: '#00b4d8',
    lore: 'Collected from tunnel walls in the coldest hours. Your colony uses dew for larval development, chemical signalling synthesis, and as a universal solvent in resource processing procedures.',
    tip: 'Unlock Dew Harvesting to employ Dew Collectors.',
  },
  royalJelly: {
    name: 'Royal Jelly',
    category: 'Evolutionary Currency',
    color: '#FFB347',
    lore: 'A substance produced only under specific conditions of extreme selective pressure. Larvae fed Royal Jelly develop differently — faster, stronger, more complex. Spent in the Skill Tree to unlock permanent colony upgrades.',
    tip: 'Earned by defeating powerful enemies and reaching milestones.',
  },
  evolutionPts: {
    name: 'Evolution Points',
    category: 'Prestige Currency',
    color: '#FF66CC',
    lore: 'Encoded in your colony\'s collective genetic memory after each Swarming event. Not individual achievements — these are the distilled lessons of a civilisation that lived, learned, and ended. Spent on permanent mutations.',
    tip: 'Earned by Swarming. Spent on permanent cross-run mutations.',
  },
};

export const WORKER_LORE = {
  workerAnt: {
    lore: 'The backbone of your colony. Worker ants live brief, purposeful lives — they carry ten times their weight and never question the mission. Their tiny bodies are perfectly engineered for this environment.',
    flavour: '"A colony without workers is a queen without a kingdom." — Ancient pheromone inscription',
    stats: [
      { label: 'Dirt/sec', value: '+0.15 (×workers)' },
      { label: 'Biomass/sec', value: '+0.05 (×workers)' },
    ],
  },
  termiteDigger: {
    lore: 'Recruited from a rival termite colony and reprogrammed via pheromone conditioning. Their natural tunnelling instinct now serves your expansion. They are technically not ants. Your workers don\'t seem to notice.',
    flavour: 'They work in silence. They always have.',
    stats: [
      { label: 'Dirt/sec', value: '+0.4 (×workers)' },
      { label: 'Biomass/sec', value: '+0.1 (×workers)' },
      { label: 'Auto-digs', value: '0.08 tiles/sec (×workers)' },
    ],
  },
  fungusFarmer: {
    lore: 'A specialised caste descended from a fungus-farming lineage encountered in the deep tunnels. They carry spores in specialised glands and can establish productive fungal plots in as little as six hours.',
    flavour: 'They are unusually fond of humidity. They will relocate toward wetter tunnels if given the opportunity.',
    stats: [
      { label: 'Biomass/sec', value: '+0.5 (×workers)' },
      { label: 'Fungi/sec', value: '+0.06 (×workers)' },
    ],
  },
  dewCollector: {
    lore: 'Slender-bodied ants with hygroscopic filaments along their thorax. They press themselves to tunnel walls in the cool hours and collect condensation one droplet at a time. Patience is their entire existence.',
    flavour: '"Patience is the dew collector\'s only tool." — Worker pheromone proverb',
    stats: [
      { label: 'Dew/sec', value: '+0.04 (×workers)' },
      { label: 'Dirt/sec', value: '+0.1 (×workers)' },
    ],
  },
  soldierAnt: {
    lore: 'Fed on an enriched larval diet that triggers enhanced mandible development and a specific aggression-linked pheromone cascade. Each soldier is a weapon that believes it is protecting a family. Both things are true.',
    flavour: 'Do not stand between a Soldier Ant and something it has decided is a threat.',
    stats: [
      { label: 'Str bonus', value: '+8 colony strength each' },
    ],
  },
};

export const UPGRADE_LORE = {
  strongMandibles: {
    lore: 'A selective breeding programme focusing on jaw-muscle density and mandible curvature angle. Results take generations to manifest. Your current workers were born for exactly this purpose.',
    effect: '×2 click power when manually digging.',
  },
  sharpMandibles: {
    lore: 'Mandibles coated with a crystallised mineral compound harvested from dew pools. The edge holds indefinitely in soft substrate and significantly longer in compacted rock.',
    effect: '×2 click power — stacks with Stronger Mandibles.',
  },
  titaniumJaws: {
    lore: 'The colony\'s most ambitious biological engineering project to date. Mandibles dense enough to crack limestone. The workers carrying them move more slowly, but their excavation rate is extraordinary.',
    effect: '×3 click power — stacks with all mandible upgrades.',
  },
  antTrails: {
    lore: 'A refined pheromone trail system encoding quantity and priority data. Workers stop carrying resources one-at-a-time. Foraging efficiency improves dramatically without adding a single new body.',
    effect: '×1.5 passive income from all workers.',
  },
  pheromoneNetwork: {
    lore: 'A colony-wide chemical communication web, persistent and layered in the substrate. Workers no longer need to find resources — the information comes to them via chemical cascade.',
    effect: '×2 passive income from all workers.',
  },
  megaColony: {
    lore: 'Population density reaches critical mass. The colony begins to self-organise at a higher level of emergence — the phenomenon that separates a functional civilisation from a mob.',
    effect: '×2 passive income from all workers.',
  },
  quickTunnels: {
    lore: 'Termite excavation teams adopt a standardised spiral-cut technique, reducing the number of passes required per tile. They work without deliberation. Deliberation is for the queen.',
    effect: '×1.5 auto-dig speed for Termite Diggers.',
  },
  tunnelNetwork: {
    lore: 'A fully integrated underground highway system. Termite teams rotate in and out of active excavation sites in overlapping shifts, maintaining constant forward progress without exhaustion.',
    effect: '×2 auto-dig speed for Termite Diggers.',
  },
  hardenedBodies: {
    lore: 'A dietary and genetic adjustment that increases cuticle thickness across all soldier castes. Takes three full generations to manifest completely. Worth every generation.',
    effect: '×1.5 combat strength vs all enemies.',
  },
  venomGlands: {
    lore: 'Formic acid, modified. A biological weapon capable of dissolving chitin on contact. Your enemies feel it before they understand what is happening.',
    effect: '×2 combat strength vs all enemies.',
  },
  dewHarvesting: {
    lore: 'A condensation map of your tunnel network, identifying optimal collection points by thermal gradient. Enables a specialised harvester caste adapted for exactly this kind of slow, precise work.',
    effect: 'Unlocks Dew Collector workers in the Colony tab.',
  },
  fungusCultivation: {
    lore: 'Spore cataloguing and substrate preparation techniques, copied from a fungus-farming species encountered during a deep exploration push. The knowledge was transferred via chemical encoding. They never noticed.',
    effect: 'Unlocks Fungus Farmer workers in the Colony tab.',
  },
};

export const SKILL_LORE = {
  root: {
    lore: 'The first lesson your colony learned: survival is the prerequisite for all other ambitions. You exist. You persist. The rest is merely scale.',
  },
  economy1: {
    lore: 'Workers stop carrying resources one-by-one. Pheromone trails now encode quantity and priority data. The foraging rate improves without a single additional worker being required.',
  },
  economy2: {
    lore: 'A network of secondary trails now connects the primary foraging routes. Redundancy eliminates bottlenecks. Resources arrive continuously rather than in unpredictable bursts.',
  },
  economy3: {
    lore: 'The colony has reached a scale where resources generate further resources without deliberate effort. Surplus investment in storage capacity accelerates the rate at which new surplus accumulates.',
  },
  military1: {
    lore: 'Post-battle exoskeletal analysis of enemy composition led to targeted reinforcement of your soldiers\' own carapace. A biological arms race — and you are winning the current round.',
  },
  military2: {
    lore: 'The formic acid glands are enlarged and the synthesis formula adjusted. Enemies that seemed invulnerable discover that their armour has a previously undetected solubility threshold.',
  },
  military3: {
    lore: 'A dedicated military caste, entirely distinct from standard soldier ants. They require specific conditions, consume more than their share, and are terrifyingly effective.',
  },
  efficiency1: {
    lore: 'Resource accounting in the colony is tightened. Waste points are identified and eliminated at the source. The same outcomes are now achieved with less raw input.',
  },
  efficiency2: {
    lore: 'Termite Diggers begin operating in coordinated parallel bore patterns. What previously required sequential passes is now accomplished simultaneously by interlocking teams.',
  },
  efficiency3: {
    lore: 'Your architects have mapped the geological strata and identified the paths of least resistance through them. Expansion now follows the land rather than fighting against it.',
  },
};

export const BIOME_LORE = {
  soil: {
    name: 'Rich Soil',
    lore: 'The ancestral territory of the founding queen. Dense with mineral nutrients, populated by the familiar predators of surface life. A good place to begin. A forgiving place to learn.',
  },
  sandy: {
    name: 'Sandy Soil',
    lore: 'Beneath the desert floor, the world is looser and stranger. Heat from above drives mineral crystallisation downward. Nectar concentrations are higher here, and the creatures that evolved in this desiccating environment are armoured accordingly.',
  },
  log: {
    name: 'Decaying Log',
    lore: 'A fallen forest giant, rotting from within. The mycelial networks are extraordinarily rich and surprisingly responsive to your presence. The moisture is constant. The creatures that colonised this space before you are deeply territorial.',
  },
};

export const EXPAND_LORE = {
  lore: 'Every expansion of the nest boundary is a declaration. Your colony claims not just space, but geological depth — the geological strata that no sun has reached in ten thousand years. Something in the earth remembers being claimed.',
  tip: 'Expanding territory reveals new tile types, resources, and enemies.',
};
