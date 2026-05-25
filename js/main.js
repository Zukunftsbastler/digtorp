import { State, saveGame, loadGame, resetGame, formatNum, formatRate, recalcMultipliers, addResource, canAfford } from './state.js';
import { initMap, getTile, TILE_DEFS, getExpansionInfo, notify, calcWinProb, getPopLossOnFail } from './mapGen.js';
import { initRenderer, render, resizeCanvas, updateParticles, updateFloatingTexts } from './renderer.js';
import { initInput, handleKeyboardPan, setInspectMode, getInspectMode } from './input.js';
import { startLoop } from './gameLoop.js';
import { WORKER_DEFS, getWorkerCost, buyWorker, getPassiveRates, tickWorkers, initEntities } from './workers.js';
import { UPGRADE_DEFS, buyUpgrade, canBuyUpgrade, isUpgradeVisible } from './upgrades.js';
import { SKILL_DEFS, SKILL_LAYOUT, buySkill, isSkillUnlocked, isSkillAvailable } from './skillTree.js';
import { MUTATION_DEFS, calcPrestigeEP, canPrestige, doPrestige, buyMutation, getAvailableBiomes } from './prestige.js';
import { TILE_LORE, RESOURCE_LORE, WORKER_LORE, UPGRADE_LORE, SKILL_LORE, EXPAND_LORE } from './lore.js';
import { initInfoSystem, showInfoSheet, showFloatTooltip, scheduleFloatTooltip, hideFloatTooltip, bindHoverInfo } from './infoSystem.js';

const RES_IDS = ['dirt','biomass','nectar','fungi','chitin','dewDrops','royalJelly'];
const RES_ITEM_IDS = { dirt:'dirt', biomass:'biomass', nectar:'nectar', fungi:'fungi', chitin:'chitin', dewDrops:'dew', royalJelly:'royaljelly' };

// ── Bootstrap ──────────────────────────────────────────────────────────────

const canvas = document.getElementById('game-canvas');
initRenderer(canvas);

if (!State.camera) State.camera = { x: 0, y: 0, zoom: 1 };
// Center camera on nest
State.camera.x = 0;
State.camera.y = 0;

const offlineSecs = loadGame();
if (!Object.keys(State.map.tiles).length) {
  initMap();
}
recalcMultipliers();
initEntities();

if (offlineSecs && offlineSecs > 5) {
  applyOfflineGains(offlineSecs);
}

initInput(canvas, null);
initInfoSystem();
bindNavButtons();
bindInspectButton();
bindInfoEvents();
bindResourceHover();
startLoop(update, render);
initDesktopPanels();
buildAllPanels();

// Auto-save every 30s
setInterval(() => saveGame(), 30000);
// UI refresh every 200ms (panels rebuild on interaction, this just updates counts)
setInterval(() => refreshUI(), 200);
refreshUI();

// ── Game Update ────────────────────────────────────────────────────────────

let _gameOver = false;

function update(dt) {
  handleKeyboardPan(dt);
  tickWorkers(dt);
  updateParticles(dt);
  updateFloatingTexts(dt);

  if (!_gameOver && State.colony.population <= 0) {
    _gameOver = true;
    showModal(
      'Colony Collapse!',
      'Your colony has lost all its population. The ant empire crumbles to dust.',
      () => {
        resetGame();
        initMap();
        initEntities();
        buildAllPanels();
        _gameOver = false;
        notify('A new colony rises from the ashes.');
      }
    );
  }
}

// ── Inspect Button ─────────────────────────────────────────────────────────────

function bindInspectButton() {
  const btn = document.getElementById('inspect-btn');
  if (!btn) return;
  btn.addEventListener('click', () => setInspectMode(!getInspectMode()));
}

// ── Info System Event Wiring ───────────────────────────────────────────────────

function buildTileContent(x, y) {
  const tile = getTile(x, y);
  if (!tile || !tile.revealed) return null;
  const def  = TILE_DEFS[tile.type];
  const lore = TILE_LORE[tile.type];
  if (!def || !lore) return null;

  const stats = [];
  if (def.isEnemy) {
    stats.push({ label: 'HP', value: `${Math.ceil(tile.hp)} / ${def.hp}`, color: '#cc4444' });
    const winProb = calcWinProb(tile.type);
    const popLoss = getPopLossOnFail(tile.type);
    stats.push({
      label: 'Win Chance',
      value: `${Math.round(winProb * 100)}%`,
      color: winProb >= 0.7 ? '#44cc44' : winProb >= 0.4 ? '#ffaa00' : '#cc4444',
    });
    stats.push({
      label: 'Pop Risk',
      value: `-${popLoss} on loss`,
      color: '#cc8844',
    });
  } else if (def.hp > 0) {
    stats.push({ label: 'HP', value: `${Math.ceil(tile.hp)} / ${def.hp}` });
  }
  if (lore.stats) stats.push(...lore.stats);

  return {
    title:    def.label,
    category: lore.category,
    color:    lore.color || def.rim || '#8B6914',
    lore:     lore.lore,
    stats,
    tip:      lore.tip,
  };
}

function bindInfoEvents() {
  document.addEventListener('tileInspect', (e) => {
    const content = buildTileContent(e.detail.x, e.detail.y);
    if (content) showInfoSheet(content);
  });
  document.addEventListener('tileHover', (e) => {
    const { x, y, clientX, clientY } = e.detail;
    const content = buildTileContent(x, y);
    if (content) scheduleFloatTooltip(content, clientX, clientY, 400);
    else hideFloatTooltip();
  });
}

function buildResourceContent(resKey) {
  const lore = RESOURCE_LORE[resKey];
  if (!lore) return null;
  return {
    title:    lore.name,
    category: lore.category,
    color:    lore.color,
    lore:     lore.lore,
    stats:    [{ label: 'Current amount', value: formatNum(State.resources[resKey] || 0) }],
    tip:      lore.tip,
  };
}

function bindResourceHover() {
  const MAP = {
    'ri-dirt': 'dirt', 'ri-biomass': 'biomass', 'ri-nectar': 'nectar',
    'ri-fungi': 'fungi', 'ri-chitin': 'chitin', 'ri-dew': 'dewDrops',
    'ri-royaljelly': 'royalJelly',
  };
  for (const [elId, resKey] of Object.entries(MAP)) {
    const el = document.getElementById(elId);
    if (!el) continue;
    bindHoverInfo(el, () => buildResourceContent(resKey));
    el.addEventListener('click', () => {
      if (!window.matchMedia('(hover: hover)').matches) {
        const c = buildResourceContent(resKey);
        if (c) showInfoSheet(c);
      }
    });
  }
}

// ── Offline Gains ──────────────────────────────────────────────────────────

function applyOfflineGains(seconds) {
  const rates = getPassiveRates();
  const lines = [];
  for (const [res, rate] of Object.entries(rates)) {
    if (rate > 0) {
      const gain = rate * seconds;
      addResource(res, gain);
      lines.push(`+${formatNum(gain)} ${res}`);
    }
  }
  if (lines.length) {
    const mins = Math.floor(seconds / 60);
    notify(`Welcome back! ${mins}m offline: ${lines.join(', ')}`);
  }
}

// ── Resource Bar UI ────────────────────────────────────────────────────────

function refreshUI() {
  const rates = getPassiveRates();

  for (const res of RES_IDS) {
    const val = State.resources[res] || 0;
    const dispId = RES_ITEM_IDS[res];
    const countEl = document.getElementById(`rc-${dispId}`);
    const rateEl  = document.getElementById(`rr-${dispId}`);
    const itemEl  = document.getElementById(`ri-${dispId}`);

    if (countEl) countEl.textContent = formatNum(val);
    if (rateEl)  rateEl.textContent  = formatRate(rates[res] || 0);

    if (itemEl) {
      const shouldShow = val > 0 || (rates[res] && rates[res] > 0);
      if (shouldShow) itemEl.classList.remove('hidden');
    }
  }

  const strengthEl = document.getElementById('colony-strength-display');
  if (strengthEl) strengthEl.textContent = `Str: ${State.colony.strength}`;

  const statsStrEl = document.getElementById('stats-colony-strength');
  if (statsStrEl) statsStrEl.textContent = State.colony.strength;

  const pop = State.colony.population;
  const maxPop = State.colony.maxPopulation;
  const popEl = document.getElementById('pop-display');
  if (popEl) {
    popEl.textContent = `Pop: ${pop}/${maxPop}`;
    popEl.style.color = pop < 25 ? '#cc4444' : pop < 50 ? '#ffaa00' : '';
  }
  const statsPopEl = document.getElementById('stats-population');
  if (statsPopEl) statsPopEl.textContent = `${pop}/${maxPop}`;

  // Mining power display
  const mpEl = document.getElementById('mining-power-display');
  if (mpEl) mpEl.textContent = `MP: ${State.colony.miningPower}`;

  // Nest HP display
  const nestHpEl = document.getElementById('nest-hp-display');
  if (nestHpEl) {
    const nhp = Math.ceil(State.colony.nestHp);
    const nmhp = State.colony.nestMaxHp;
    nestHpEl.textContent = `Nest: ${nhp}/${nmhp}`;
    nestHpEl.style.color = nhp < nmhp * 0.3 ? '#cc4444' : nhp < nmhp * 0.6 ? '#ffaa00' : '';
  }

  const rjEl = document.getElementById('rj-display');
  if (rjEl) rjEl.textContent = State.resources.royalJelly > 0
    ? `(${formatNum(State.resources.royalJelly)} RJ)`
    : '';

  // Dynamically update worker card affordability without a full rebuild
  document.querySelectorAll('.card[data-worker-id]').forEach(card => {
    const id = card.dataset.workerId;
    const cost = getWorkerCost(id);
    const afford = canAfford(cost);
    card.classList.toggle('affordable', afford);
    card.classList.toggle('unaffordable', !afford);
    const btn = card.querySelector('.btn');
    if (btn) btn.disabled = !afford;
    const costEl = card.querySelector('.card-cost');
    if (costEl) costEl.classList.toggle('unaffordable', !afford);
  });

  // Dynamically update upgrade card affordability without a full rebuild
  document.querySelectorAll('.card[data-upgrade-id]').forEach(card => {
    const id = card.dataset.upgradeId;
    if (State.upgrades[id]) return;
    const afford = canBuyUpgrade(id);
    card.classList.toggle('affordable', afford);
    card.classList.toggle('unaffordable', !afford);
    const btn = card.querySelector('.btn');
    if (btn) btn.disabled = !afford;
    const costEl = card.querySelector('.card-cost');
    if (costEl) costEl.classList.toggle('unaffordable', !afford);
  });
}

// ── Panel System ───────────────────────────────────────────────────────────

let activePanel = 'mine';

// On desktop: left sidebar shows mine/colony, right sidebar shows skills/swarm
const LEFT_PANELS  = new Set(['mine', 'colony']);
const RIGHT_PANELS = new Set(['skills', 'swarm']);

function bindNavButtons() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => togglePanel(btn.dataset.panel));
  });
  document.querySelectorAll('.panel-close').forEach(btn => {
    btn.addEventListener('click', closePanel);
  });
  document.getElementById('panel-backdrop').addEventListener('click', closePanel);
  document.querySelectorAll('.ptab').forEach(tab => {
    tab.addEventListener('click', () => {
      const tabName = tab.dataset.tab;
      document.querySelectorAll('.ptab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('workers-panel-body').classList.toggle('hidden',  tabName !== 'workers');
      document.getElementById('upgrades-panel-body').classList.toggle('hidden', tabName !== 'upgrades');
    });
  });
}

function togglePanel(panelId) {
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.panel === panelId));

  if (isDesktop()) {
    if (LEFT_PANELS.has(panelId)) {
      LEFT_PANELS.forEach(id => document.getElementById(`panel-${id}`)?.classList.remove('active'));
      document.getElementById('panel-container').classList.remove('hidden');
    } else {
      RIGHT_PANELS.forEach(id => document.getElementById(`panel-${id}`)?.classList.remove('active'));
      document.getElementById('right-panel-container').classList.remove('hidden');
    }
    document.getElementById(`panel-${panelId}`)?.classList.add('active');
    buildPanel(panelId);
  } else {
    // Mobile: one panel at a time, toggle off if same panel
    if (activePanel === panelId) { closePanel(); return; }
    if (panelId === 'mine') { closePanel(); return; }

    activePanel = panelId;
    const containerId = RIGHT_PANELS.has(panelId) ? 'right-panel-container' : 'panel-container';
    document.getElementById('panel-container').classList.add('hidden');
    document.getElementById('right-panel-container').classList.add('hidden');
    document.getElementById(containerId).classList.remove('hidden');
    document.getElementById('panel-backdrop').classList.remove('hidden');
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    document.getElementById(`panel-${panelId}`)?.classList.add('active');
    buildPanel(panelId);
  }
}

function closePanel() {
  if (isDesktop()) return;
  document.getElementById('panel-container').classList.add('hidden');
  document.getElementById('right-panel-container').classList.add('hidden');
  document.getElementById('panel-backdrop').classList.add('hidden');
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  activePanel = 'mine';
}

function isDesktop() {
  return window.innerWidth >= 768;
}

function initDesktopPanels() {
  if (!isDesktop()) return;
  // Left sidebar: colony
  document.getElementById('panel-container').classList.remove('hidden');
  document.getElementById('panel-colony')?.classList.add('active');
  // Right sidebar: skills
  document.getElementById('right-panel-container').classList.remove('hidden');
  document.getElementById('panel-skills')?.classList.add('active');

  document.querySelector('[data-panel="colony"]')?.classList.add('active');
  buildPanel('colony');
  buildPanel('skills');
}

window.addEventListener('resize', resizeCanvas);

// ── Panel Builders ─────────────────────────────────────────────────────────

function buildAllPanels() {
  buildPanel('mine');
  buildPanel('colony');
  buildPanel('skills');
  buildPanel('swarm');
}

function buildPanel(id) {
  switch (id) {
    case 'mine':   buildMinePanel(); break;
    case 'colony': buildColonyPanel(); break;
    case 'skills': buildSkillsPanel(); break;
    case 'swarm':  buildSwarmPanel(); break;
  }
}

// ── Mine Panel ──

function buildMinePanel() {
  const body = document.getElementById('mine-panel-body');
  if (!body) return;
  body.innerHTML = '';

  const expInfo = getExpansionInfo();
  const barFill = Math.min(100, expInfo.pctCleared);
  const barColor = expInfo.pctCleared >= 92 ? '#44cc88' : expInfo.pctCleared >= 60 ? '#d4a017' : '#7a5c10';

  const ec = document.createElement('div');
  ec.className = 'expand-card';
  ec.innerHTML = `
    <h3>Territory <span style="font-size:11px;color:var(--text-dim);font-weight:normal">Expansion ${expInfo.level}</span></h3>
    <p style="margin:2px 0">Radius: ${expInfo.nestRadius} tiles${expInfo.atMax ? ' &mdash; <span style="color:#44cc88">fully expanded</span>' : ''}</p>
    <div style="margin:6px 0 2px;font-size:11px;color:var(--text-dim)">
      Area cleared: <strong style="color:${barColor}">${expInfo.pctCleared}%</strong>
      ${expInfo.atMax ? '' : '&mdash; auto-expands at 92%'}
    </div>
    <div style="background:#1a1a2a;border-radius:4px;height:8px;overflow:hidden;margin-bottom:4px">
      <div style="background:${barColor};width:${barFill}%;height:100%;transition:width 0.3s"></div>
    </div>
  `;
  body.appendChild(ec);

  bindHoverInfo(ec, () => {
    const info = getExpansionInfo();
    return {
      title:    `Territory (Expansion ${info.level})`,
      category: 'Status',
      color:    '#d4a017',
      lore:     EXPAND_LORE.lore,
      stats: [
        { label: 'Expansion level', value: `${info.level}` },
        { label: 'Nest radius',     value: `${info.nestRadius} tiles` },
        { label: 'Area cleared',    value: `${info.pctCleared}%` },
        { label: 'Auto-expands at', value: info.atMax ? 'maxed' : '92% cleared' },
      ],
      tip: EXPAND_LORE.tip,
    };
  });

  // Stats card
  const sc = document.createElement('div');
  sc.className = 'card';
  sc.style.flexDirection = 'column';
  sc.style.gap = '4px';
  sc.innerHTML = `
    <div class="card-name">Colony Stats</div>
    <div class="card-desc">Colony strength: <span id="stats-colony-strength">${State.colony.strength}</span></div>
    <div class="card-desc">Population: <span id="stats-population">${State.colony.population}/${State.colony.maxPopulation}</span></div>
    <div class="card-desc">Mining Power: <strong>${State.colony.miningPower}</strong> &nbsp;|&nbsp; Nest HP: ${Math.ceil(State.colony.nestHp)}/${State.colony.nestMaxHp}</div>
    <div class="card-desc">Tiles revealed: ${State.stats.tilesRevealed}</div>
    <div class="card-desc">Total dirt mined: ${formatNum(State.stats.totalDirtMined)}</div>
    <div class="card-desc">Enemies defeated: ${State.stats.enemiesDefeated}</div>
    <div class="card-desc">Total clicks: ${State.stats.totalClicks}</div>
    <div class="card-desc">Prestige runs: ${State.prestige.count || 0}</div>
  `;
  body.appendChild(sc);

  // Save / Reset buttons
  const btnRow = document.createElement('div');
  btnRow.style.cssText = 'display:flex;gap:8px;margin-top:4px;';

  const saveBtn = document.createElement('button');
  saveBtn.className = 'btn';
  saveBtn.textContent = 'Save Now';
  saveBtn.onclick = () => { saveGame(); notify('Game saved!'); };
  btnRow.appendChild(saveBtn);

  const resetBtn = document.createElement('button');
  resetBtn.className = 'btn danger';
  resetBtn.textContent = 'Hard Reset';
  resetBtn.onclick = () => showModal('Hard Reset?', 'This deletes ALL progress including prestige. Are you sure?', () => {
    resetGame();
    initMap();
    buildAllPanels();
    notify('Game reset.');
  });
  btnRow.appendChild(resetBtn);

  body.appendChild(btnRow);
}

// ── Colony Panel ──

function buildColonyPanel() {
  buildWorkersPanel();
  buildUpgradesPanel();
}

function buildWorkersPanel() {
  const body = document.getElementById('workers-panel-body');
  if (!body) return;
  body.innerHTML = '';

  for (const [id, def] of Object.entries(WORKER_DEFS)) {
    const count   = State.workers[id].count;
    const cost    = getWorkerCost(id);
    const afford  = canAfford(cost);

    // Hide dew/fungus workers until unlocks
    if (id === 'dewCollector'  && !State.upgrades['dewHarvesting'])    continue;
    if (id === 'fungusFarmer'  && !State.upgrades['fungusCultivation']) continue;

    const card = document.createElement('div');
    card.className = `card ${afford ? 'affordable' : 'unaffordable'}`;
    card.dataset.workerId = id;

    const icon = document.createElement('div');
    icon.className = 'card-icon';
    icon.style.background = `radial-gradient(circle at 35% 35%, ${def.colorB}, ${def.colorA})`;
    card.appendChild(icon);

    const info = document.createElement('div');
    info.className = 'card-info';
    let costStr = `${formatNum(cost.dirt)} dirt`;
    if (cost.chitin) costStr += ` + ${formatNum(cost.chitin)} chitin`;
    let incomeStr = [];
    if (def.dirtPerSec)    incomeStr.push(`+${def.dirtPerSec}/s dirt`);
    if (def.biomassPerSec) incomeStr.push(`+${def.biomassPerSec}/s bio`);
    if (def.fungiPerSec)   incomeStr.push(`+${def.fungiPerSec}/s fungi`);
    if (def.dewPerSec)     incomeStr.push(`+${def.dewPerSec}/s dew`);
    if (def.autoDigRate)   incomeStr.push(`auto-digs`);
    info.innerHTML = `
      <div class="card-name">${def.label}</div>
      <div class="card-desc">${def.desc}</div>
      <div class="card-desc" style="color:#5a9e5a">${incomeStr.join(' | ')}</div>
      <div class="card-cost ${afford ? '' : 'unaffordable'}">Cost: ${costStr}</div>
    `;
    card.appendChild(info);

    const right = document.createElement('div');
    right.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px;';

    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.textContent = 'Hire';
    btn.disabled = !afford;
    btn.onclick = () => {
      buyWorker(id);
      buildWorkersPanel();
      buildUpgradesPanel();
    };
    const owned = document.createElement('div');
    owned.className = 'card-owned';
    owned.textContent = `×${count}`;
    right.appendChild(owned);
    right.appendChild(btn);
    card.appendChild(right);

    // Lore hover/inspect
    const wLore = WORKER_LORE[id];
    if (wLore) {
      const content = () => ({
        title:    def.label,
        category: 'Worker',
        color:    def.colorB,
        lore:     wLore.lore,
        stats:    [{ label: 'Owned', value: `${State.workers[id].count}` }, ...(wLore.stats || [])],
        tip:      null,
        flavour:  wLore.flavour,
      });
      bindHoverInfo(card, content);
      card.style.cursor = 'pointer';
      card.addEventListener('click', (e) => {
        if (e.target.classList.contains('btn')) return;
        if (!window.matchMedia('(hover: hover)').matches) showInfoSheet(content());
      });
    }

    body.appendChild(card);
  }
}

function buildUpgradesPanel() {
  const body = document.getElementById('upgrades-panel-body');
  if (!body) return;
  body.innerHTML = '';

  let anyVisible = false;
  for (const def of UPGRADE_DEFS) {
    if (!isUpgradeVisible(def.id)) continue;
    anyVisible = true;
    const purchased = !!State.upgrades[def.id];
    const afford    = !purchased && canBuyUpgrade(def.id);

    const card = document.createElement('div');
    card.className = `card ${purchased ? 'purchased' : afford ? 'affordable' : 'unaffordable'}`;
    card.dataset.upgradeId = def.id;

    const icon = document.createElement('div');
    icon.className = 'card-icon';
    icon.style.background = purchased ? '#2a5a2a' : '#3a2a00';
    card.appendChild(icon);

    const info = document.createElement('div');
    info.className = 'card-info';
    const costStr = Object.entries(def.cost).map(([r,a]) => `${formatNum(a)} ${r}`).join(' + ');
    info.innerHTML = `
      <div class="card-name">${def.label}</div>
      <div class="card-desc">${def.desc}</div>
      <div class="card-cost ${afford||purchased ? '' : 'unaffordable'}">
        ${purchased ? '✓ Purchased' : 'Cost: ' + costStr}
      </div>
    `;
    card.appendChild(info);

    if (!purchased) {
      const btn = document.createElement('button');
      btn.className = 'btn';
      btn.textContent = 'Buy';
      btn.disabled = !afford;
      btn.onclick = () => { buyUpgrade(def.id); buildColonyPanel(); };
      card.appendChild(btn);
    }

    // Lore hover/inspect
    const uLore = UPGRADE_LORE[def.id];
    if (uLore) {
      const content = () => ({
        title:    def.label,
        category: purchased ? 'Upgrade — Purchased' : 'Upgrade',
        color:    purchased ? '#4a8a4a' : '#6a5000',
        lore:     uLore.lore,
        stats:    [{ label: 'Effect', value: uLore.effect }],
      });
      bindHoverInfo(card, content);
      card.style.cursor = 'pointer';
      card.addEventListener('click', (e) => {
        if (e.target.classList.contains('btn')) return;
        if (!window.matchMedia('(hover: hover)').matches) showInfoSheet(content());
      });
    }

    body.appendChild(card);
  }

  if (!anyVisible) {
    const hint = document.createElement('div');
    hint.className = 'card';
    hint.style.color = 'var(--text-dim)';
    hint.style.justifyContent = 'center';
    hint.textContent = 'Mine more resources to unlock upgrades.';
    body.appendChild(hint);
  }
}

// ── Skills Panel ──

function buildSkillsPanel() {
  const body = document.getElementById('skills-panel-body');
  if (!body) return;
  body.innerHTML = '';

  const rjEl = document.getElementById('rj-display');
  if (rjEl) rjEl.textContent = `(${formatNum(State.resources.royalJelly || 0)} RJ)`;

  const hint = document.createElement('div');
  hint.style.cssText = 'font-size:11px;color:var(--text-dim);text-align:center;margin-bottom:8px;';
  hint.textContent = 'Royal Jelly (RJ) earned by defeating enemies and reaching milestones.';
  body.appendChild(hint);

  const maxRow = Math.max(...SKILL_LAYOUT.map(s => s.row));
  const rows   = [];
  for (let r = 0; r <= maxRow; r++) rows.push([]);
  for (const node of SKILL_LAYOUT) rows[node.row].push(node);

  const tree = document.createElement('div');
  tree.className = 'skill-tree-container';

  for (let r = 0; r <= maxRow; r++) {
    const rowEl = document.createElement('div');
    rowEl.className = 'skill-row';

    for (const node of rows[r]) {
      const def       = SKILL_DEFS[node.id];
      const unlocked  = isSkillUnlocked(node.id);
      const available = isSkillAvailable(node.id);
      const costRJ    = def.cost.royalJelly || 0;
      const canBuy    = available && (State.resources.royalJelly || 0) >= costRJ;

      const el = document.createElement('div');
      el.className = `skill-node ${unlocked ? 'unlocked' : available ? 'available' : 'locked'}`;

      el.innerHTML = `
        <div class="skill-name">${def.label}</div>
        <div class="skill-cost">${unlocked ? '✓' : costRJ > 0 ? costRJ + ' RJ' : 'Free'}</div>
      `;
      el.title = def.desc;

      if (available && !unlocked) {
        el.onclick = () => {
          if (buySkill(node.id)) buildSkillsPanel();
        };
      }

      // Lore hover/inspect
      const sLore = SKILL_LORE[node.id];
      if (sLore) {
        const content = () => ({
          title:    def.label,
          category: unlocked ? 'Skill — Unlocked' : available ? 'Skill — Available' : 'Skill — Locked',
          color:    unlocked ? '#27ae60' : available ? '#d4a017' : '#555566',
          lore:     sLore.lore,
          stats:    [{ label: 'Cost', value: costRJ > 0 ? `${costRJ} Royal Jelly` : 'Free' }],
          tip:      unlocked ? null : available ? 'Click to unlock.' : 'Unlock the previous tier first.',
        });
        bindHoverInfo(el, content);
        el.addEventListener('click', (e) => {
          if (!window.matchMedia('(hover: hover)').matches && !available) {
            showInfoSheet(content());
          }
        });
      }

      rowEl.appendChild(el);
    }

    tree.appendChild(rowEl);

    if (r < maxRow) {
      const conn = document.createElement('div');
      conn.className = 'skill-connector';
      tree.appendChild(conn);
    }
  }

  body.appendChild(tree);

  const resetBtn = document.createElement('button');
  resetBtn.className = 'btn danger';
  resetBtn.style.cssText = 'width:100%;margin-top:16px;';
  resetBtn.textContent = 'Hard Reset';
  resetBtn.onclick = () => showModal(
    'Hard Reset?',
    'This deletes ALL progress including prestige. Are you sure?',
    () => {
      resetGame();
      initMap();
      initEntities();
      buildAllPanels();
      notify('Game reset.');
    }
  );
  body.appendChild(resetBtn);
}

// ── Swarm / Prestige Panel ──

let selectedBiome = 'soil';

function buildSwarmPanel() {
  const body = document.getElementById('swarm-panel-body');
  if (!body) return;
  body.innerHTML = '';

  const ep       = calcPrestigeEP();
  const canSwarm = canPrestige();
  const totalEP  = (State.prestige.totalEP || 0) + ep;
  const spentEP  = State.prestige.spentEP || 0;
  const freeEP   = totalEP - spentEP;

  // Summary
  const summary = document.createElement('div');
  summary.className = 'prestige-summary';
  summary.innerHTML = `
    <h3>New Queen Swarming</h3>
    <p>Abandon the current colony. Gain permanent Evolution Points.<br>
    All resources and workers reset, but mutations persist.</p>
    <div class="ep-preview">+${ep} Evolution Points</div>
    <p>You currently have <strong style="color:#FFB347">${formatNum(freeEP)} EP</strong> to spend on mutations.</p>
    <p style="margin-top:6px;font-size:10px;color:var(--text-dim)">
      EP formula: √(total dirt / 500). Mine more to earn more.
    </p>
  `;
  body.appendChild(summary);

  // Biome selector (only if unlocked options)
  const biomes = getAvailableBiomes();
  if (biomes.length > 1) {
    const biomeSection = document.createElement('div');
    biomeSection.innerHTML = `<div style="font-size:12px;color:var(--text-dim);margin-bottom:6px;">Select starting biome:</div>`;
    const biomeGrid = document.createElement('div');
    biomeGrid.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
    for (const biome of biomes) {
      const bc = document.createElement('div');
      bc.className = `biome-card ${selectedBiome === biome.id ? 'selected' : ''}`;
      bc.style.flex = '1 1 80px';
      bc.innerHTML = `<h4>${biome.label}</h4><p>${biome.desc}</p>`;
      bc.onclick = () => { selectedBiome = biome.id; buildSwarmPanel(); };
      biomeGrid.appendChild(bc);
    }
    biomeSection.appendChild(biomeGrid);
    body.appendChild(biomeSection);
  }

  // Swarm button
  const swarmBtn = document.createElement('button');
  swarmBtn.className = 'btn danger';
  swarmBtn.style.width = '100%';
  swarmBtn.textContent = canSwarm ? 'Swarm Now (New Queen)' : 'Need more progress to swarm';
  swarmBtn.disabled = !canSwarm;
  swarmBtn.onclick = () => {
    showModal(
      'Confirm Swarming?',
      `You will lose all current progress and gain ${ep} Evolution Points. This cannot be undone.`,
      () => {
        doPrestige(selectedBiome);
        buildAllPanels();
        saveGame();
      }
    );
  };
  body.appendChild(swarmBtn);

  // Mutations
  const mutTitle = document.createElement('div');
  mutTitle.style.cssText = 'font-size:13px;color:var(--accent);margin:12px 0 6px;font-weight:bold;';
  mutTitle.textContent = 'Mutations';
  body.appendChild(mutTitle);

  for (const def of MUTATION_DEFS) {
    const owned   = !!State.prestige.mutations[def.id];
    const canBuy  = !owned && freeEP >= def.cost;

    const mc = document.createElement('div');
    mc.className = `mutation-card ${owned ? 'owned' : ''}`;

    mc.innerHTML = `
      <div style="flex:1">
        <div class="card-name">${def.label}</div>
        <div class="card-desc">${def.desc}</div>
        <div class="card-cost ${canBuy||owned?'':'unaffordable'}">
          ${owned ? '✓ Active' : `Cost: ${def.cost} EP`}
        </div>
      </div>
    `;

    if (!owned) {
      const btn = document.createElement('button');
      btn.className = 'btn';
      btn.textContent = 'Get';
      btn.disabled = !canBuy;
      btn.onclick = () => { buyMutation(def.id); buildSwarmPanel(); };
      mc.appendChild(btn);
    }

    body.appendChild(mc);
  }
}

// ── Modal ──────────────────────────────────────────────────────────────────

function showModal(title, body, onConfirm) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').textContent  = body;
  document.getElementById('modal-overlay').classList.remove('hidden');

  const confirmBtn = document.getElementById('modal-confirm');
  const cancelBtn  = document.getElementById('modal-cancel');

  const cleanup = () => document.getElementById('modal-overlay').classList.add('hidden');

  const newConfirm = confirmBtn.cloneNode(true);
  confirmBtn.replaceWith(newConfirm);
  newConfirm.addEventListener('click', () => { cleanup(); onConfirm(); });
  cancelBtn.addEventListener('click', cleanup, { once: true });
}

// Expose for debugging
window.DigtorpState = State;
window.DigtorpSave  = saveGame;
