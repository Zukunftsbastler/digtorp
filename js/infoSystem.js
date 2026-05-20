// Unified tooltip and info-sheet display system.
// Keeps all display logic separate from game logic.
// The content object shape: { title, category, color, lore, stats[], tip, flavour? }

let floatEl    = null;  // desktop floating tooltip
let sheetEl    = null;  // mobile/full-detail info sheet
let hoverTimer = null;
let sheetOpen  = false;

export function initInfoSystem() {
  floatEl = document.getElementById('float-tooltip');
  sheetEl = document.getElementById('info-sheet');

  if (sheetEl) {
    document.getElementById('info-sheet-close')?.addEventListener('click', hideInfoSheet);
    document.getElementById('info-sheet-backdrop')?.addEventListener('click', hideInfoSheet);
    sheetEl.addEventListener('click', e => e.stopPropagation());
  }
}

// ── Desktop floating tooltip ─────────────────────────────────────────────────

export function showFloatTooltip(content, cssX, cssY) {
  if (!floatEl) return;
  clearTimeout(hoverTimer);
  floatEl.innerHTML = buildTooltipHTML(content, false);
  positionFloat(cssX, cssY);
  floatEl.classList.add('visible');
}

export function scheduleFloatTooltip(content, cssX, cssY, delayMs = 400) {
  clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => showFloatTooltip(content, cssX, cssY), delayMs);
}

export function hideFloatTooltip() {
  clearTimeout(hoverTimer);
  if (floatEl) floatEl.classList.remove('visible');
}

function positionFloat(cssX, cssY) {
  if (!floatEl) return;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w  = floatEl.offsetWidth  || 220;
  const h  = floatEl.offsetHeight || 120;

  let x = cssX + 14;
  let y = cssY - 8;

  if (x + w > vw - 8) x = cssX - w - 10;
  if (y + h > vh - 8) y = cssY - h + 8;
  if (y < 8) y = 8;

  floatEl.style.left = x + 'px';
  floatEl.style.top  = y + 'px';
}

// ── Info sheet (mobile bottom-sheet / desktop modal) ─────────────────────────

export function showInfoSheet(content) {
  if (!sheetEl) return;
  hideFloatTooltip();
  sheetEl.innerHTML = buildInfoSheetHTML(content);
  document.getElementById('info-sheet-close-btn')?.addEventListener('click', hideInfoSheet);

  sheetEl.classList.add('open');
  document.getElementById('info-sheet-backdrop')?.classList.add('open');
  sheetOpen = true;
}

export function hideInfoSheet() {
  if (!sheetEl) return;
  sheetEl.classList.remove('open');
  document.getElementById('info-sheet-backdrop')?.classList.remove('open');
  sheetOpen = false;
}

export function isSheetOpen() {
  return sheetOpen;
}

// ── HTML builders ─────────────────────────────────────────────────────────────

function buildTooltipHTML(c, _full) {
  let html = '';

  if (c.category) {
    html += `<div class="ft-cat" style="color:${c.color || 'var(--accent)'}">${c.category}</div>`;
  }
  html += `<div class="ft-title">${c.title}</div>`;

  if (c.lore) {
    const snippet = c.lore.length > 140 ? c.lore.slice(0, 140) + '…' : c.lore;
    html += `<div class="ft-lore">${snippet}</div>`;
  }

  if (c.stats?.length) {
    html += '<div class="ft-stats">';
    for (const s of c.stats) {
      html += `<div class="ft-stat"><span class="ft-stat-label">${s.label}</span><span class="ft-stat-val" style="${s.color ? `color:${s.color}` : ''}">${s.value}</span></div>`;
    }
    html += '</div>';
  }

  if (c.tip) {
    html += `<div class="ft-tip">▸ ${c.tip}</div>`;
  }

  return html;
}

function buildInfoSheetHTML(c) {
  let html = `
    <div class="is-header">
      <div class="is-icon" style="background:${c.color || 'var(--bg3)'}"></div>
      <div class="is-titles">
        ${c.category ? `<div class="is-cat" style="color:${c.color || 'var(--accent)'}">${c.category}</div>` : ''}
        <div class="is-title">${c.title}</div>
      </div>
      <button class="is-close" id="info-sheet-close-btn">&#x2715;</button>
    </div>
    <div class="is-divider"></div>
  `;

  if (c.lore) {
    html += `<p class="is-lore">${c.lore}</p>`;
  }

  if (c.stats?.length) {
    html += '<div class="is-stats">';
    for (const s of c.stats) {
      html += `
        <div class="is-stat-row">
          <span class="is-stat-label">${s.label}</span>
          <span class="is-stat-val" style="${s.color ? `color:${s.color}` : ''}">${s.value}</span>
        </div>`;
    }
    html += '</div>';
  }

  if (c.flavour) {
    html += `<div class="is-flavour">${c.flavour}</div>`;
  }

  if (c.tip) {
    html += `<div class="is-tip"><strong>Tip:</strong> ${c.tip}</div>`;
  }

  return html;
}

// ── Convenience HTML-element hover ───────────────────────────────────────────

export function bindHoverInfo(el, contentFn) {
  if (window.matchMedia('(hover: hover)').matches) {
    el.addEventListener('mouseenter', (e) => {
      scheduleFloatTooltip(contentFn(), e.clientX, e.clientY, 320);
    });
    el.addEventListener('mousemove', (e) => {
      if (floatEl?.classList.contains('visible')) {
        positionFloat(e.clientX, e.clientY);
      }
    });
    el.addEventListener('mouseleave', hideFloatTooltip);
  }
}
