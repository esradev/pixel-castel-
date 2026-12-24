// Crownhold — Army, Workers, Kingdom & Live Map Management Panels

import {
  BUILDING_DEFS,
  COMMAND_MODES,
  RAID_WAVES,
  TILE_SIZE,
  UNIT_DEFS,
  WORKER_CONFIG,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../config.js';
import { computePopulationCap } from '../buildings.js';
import { getWorkerStatusInfo, getWorkerSummary } from '../workers.js';

export class ManagementPanels {
  constructor(game, sprites) {
    this.game = game;
    this.sprites = sprites;
  }

  renderArmy(container, closeSheet, rerender) {
    const g = this.game;
    const playerUnits = g.units.filter((u) => u.team === 'player' && u.hp > 0);
    const king = playerUnits.find((u) => u.type === 'king');
    const guards = playerUnits.filter((u) => u.type === 'royal_guard').length;
    const elite = playerUnits.filter((u) => u.type === 'elite_swordsman').length;
    const swords = playerUnits.filter((u) => u.type === 'swordsman').length;
    const archers = playerUnits.filter((u) => u.type === 'archer').length;
    const popCap = computePopulationCap(g.buildings);
    const popUsed = g.getPopulationUsed();
    const hasBarracks = g.buildings.some((b) => b.type === 'barracks' && b.built && b.hp > 0);
    const canSword = hasBarracks && g.canAfford(UNIT_DEFS.swordsman.cost) && popUsed < popCap;
    const canArcher = hasBarracks && g.canAfford(UNIT_DEFS.archer.cost) && popUsed < popCap;
    const canGuard = hasBarracks && g.canAfford(UNIT_DEFS.royal_guard.cost);

    container.innerHTML = `
      <div class="sheet-grid compact-5">
        <div class="stat-tile"><div class="stat-label">King</div><div class="stat-value">${king ? 'Alive' : 'Fallen'}</div></div>
        <div class="stat-tile"><div class="stat-label">Royal Grd</div><div class="stat-value">${guards}</div></div>
        <div class="stat-tile"><div class="stat-label">Swordsmen</div><div class="stat-value">${swords + elite}</div></div>
        <div class="stat-tile"><div class="stat-label">Archers</div><div class="stat-value">${archers}</div></div>
        <div class="stat-tile"><div class="stat-label">Total</div><div class="stat-value">${playerUnits.length}</div></div>
      </div>
      <div class="sheet-actions">
        <button type="button" class="wood-btn royal small" id="army-train-sword" ${canSword ? '' : 'disabled'}>
          <img class="btn-icon pixel-img" src="${this.sprites.icons.swordsman}" alt="" />+ Swordsman (${UNIT_DEFS.swordsman.cost.food}F ${UNIT_DEFS.swordsman.cost.gold}G)
        </button>
        <button type="button" class="item-info-button" data-info-kind="unit" data-info-id="swordsman" aria-label="About swordsmen">!</button>
        <button type="button" class="wood-btn royal small" id="army-train-archer" ${canArcher ? '' : 'disabled'}>
          <img class="btn-icon pixel-img" src="${this.sprites.icons.archer}" alt="" />+ Archer (${UNIT_DEFS.archer.cost.food}F ${UNIT_DEFS.archer.cost.gold}G)
        </button>
        <button type="button" class="item-info-button" data-info-kind="unit" data-info-id="archer" aria-label="About archers">!</button>
        <button type="button" class="wood-btn small" id="army-train-guard" ${canGuard ? '' : 'disabled'}>
          <img class="btn-icon pixel-img" src="${this.sprites.icons.royal_guard || this.sprites.icons.swordsman}" alt="" />+ Guard (${UNIT_DEFS.royal_guard.cost.food}F ${UNIT_DEFS.royal_guard.cost.gold}G)
        </button>
        <button type="button" class="item-info-button" data-info-kind="unit" data-info-id="royal_guard" aria-label="About Royal Guards">!</button>
        <button type="button" class="wood-btn small" id="army-sel-all">Select All</button>
        <button type="button" class="wood-btn small" id="army-sel-vis">Select Visible</button>
        <button type="button" class="wood-btn small" id="army-cmd-move"><img class="btn-icon pixel-img" src="${this.sprites.icons.move}" alt="" />Move</button>
        <button type="button" class="wood-btn small" id="army-cmd-attack"><img class="btn-icon pixel-img" src="${this.sprites.icons.attack}" alt="" />Attack</button>
        <button type="button" class="wood-btn small" id="army-cmd-stop"><img class="btn-icon pixel-img" src="${this.sprites.icons.stop}" alt="" />Stop</button>
        <button type="button" class="wood-btn danger small" id="army-call-raid">Call Raid Now</button>
      </div>
      <p class="sheet-note">${hasBarracks ? 'Pop ' + popUsed + '/' + popCap + ' (House = +3 Pop; Royal Retinue exempt) · Use Move/Attack or right-click.' : 'Build a Barracks first to train new soldiers. Your Royal Retinue guards the King.'}</p>
    `;

    const bind = (id, fn) => document.getElementById(id).addEventListener('click', fn);
    bind('army-train-sword', () => { g.queueUnitFromAnyBarracks('swordsman'); rerender(); });
    bind('army-train-archer', () => { g.queueUnitFromAnyBarracks('archer'); rerender(); });
    bind('army-train-guard', () => { g.queueUnitFromAnyBarracks('royal_guard'); rerender(); });
    bind('army-sel-all', () => { g.selectUnitsByFilter(() => true); closeSheet(); });
    bind('army-sel-vis', () => { g.selectVisibleSoldiers(); closeSheet(); });
    bind('army-cmd-move', () => {
      if (!g.units.some((u) => u.selected)) g.selectUnitsByFilter(() => true);
      g.setCommandMode(COMMAND_MODES.MOVE);
      closeSheet();
    });
    bind('army-cmd-attack', () => {
      if (!g.units.some((u) => u.selected)) g.selectUnitsByFilter(() => true);
      g.setCommandMode(COMMAND_MODES.ATTACK);
      closeSheet();
    });
    bind('army-cmd-stop', () => {
      if (!g.units.some((u) => u.selected)) g.selectUnitsByFilter(() => true);
      g.stopSelectedSoldiers();
      rerender();
    });
    bind('army-call-raid', () => { g.triggerRaidNow(); closeSheet(); });
  }

  renderWorkers(container, closeSheet, rerender) {
    const g = this.game;
    const sum = getWorkerSummary(g.workers);
    const keep = g.buildings.find((b) => b.type === 'keep' && b.hp > 0);
    const qLen = keep ? keep.trainQueue.length : 0;
    const canRecruit =
      keep &&
      g.workers.length + qLen < WORKER_CONFIG.maxPerKingdom &&
      g.canAfford(WORKER_CONFIG.cost) &&
      qLen < 5;

    const listHtml = g.workers
      .map((w) => {
        const info = getWorkerStatusInfo(w, g.buildings);
        return `
          <div class="worker-row">
            <img class="pixel-img worker-row-icon" src="${this.sprites.icons.worker}" alt="" />
            <div class="worker-row-meta">
              <strong>${w.name}</strong>
              <span>${info.status} · ${info.task}</span>
            </div>
            <div class="worker-row-actions">
              <button type="button" class="wood-btn small" data-sel-worker="${w.id}">Select</button>
              <button type="button" class="wood-btn danger small" data-cancel-worker="${w.id}" ${info.busy ? '' : 'disabled'}>Cancel</button>
            </div>
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="sheet-grid compact-5">
        <div class="stat-tile"><div class="stat-label">Total</div><div class="stat-value">${sum.total}</div></div>
        <div class="stat-tile"><div class="stat-label">Free</div><div class="stat-value">${sum.available}</div></div>
        <div class="stat-tile"><div class="stat-label">Employed</div><div class="stat-value">${sum.employed}</div></div>
        <div class="stat-tile"><div class="stat-label">Hauling</div><div class="stat-value">${sum.transporting}</div></div>
        <div class="stat-tile"><div class="stat-label">Build/Rep</div><div class="stat-value">${sum.constructing + sum.repairing}</div></div>
      </div>
      <div class="sheet-actions">
        <button type="button" class="wood-btn royal small" id="wk-recruit" ${canRecruit ? '' : 'disabled'}>
          <img class="btn-icon pixel-img" src="${this.sprites.icons.worker}" alt="" />Recruit (${WORKER_CONFIG.cost.gold}G ${WORKER_CONFIG.cost.food}F)${qLen > 0 ? ` [${qLen}]` : ''}
        </button>
        <button type="button" class="wood-btn ${g.autoRepairEnabled ? 'royal' : ''} small" id="wk-autorepair">
          <img class="btn-icon pixel-img" src="${this.sprites.icons.repair}" alt="" />Auto-Repair: ${g.autoRepairEnabled ? 'On' : 'Off'}
        </button>
        <button type="button" class="wood-btn small" id="wk-repair-mode">
          <img class="btn-icon pixel-img" src="${this.sprites.icons.hammer}" alt="" />Repair Tool
        </button>
      </div>
      <div class="worker-list">${listHtml}</div>
    `;

    document.getElementById('wk-recruit').addEventListener('click', () => {
      g.recruitWorker(keep);
      rerender();
    });
    document.getElementById('wk-autorepair').addEventListener('click', () => {
      g.toggleAutoRepair();
      rerender();
    });
    document.getElementById('wk-repair-mode').addEventListener('click', () => {
      g.setCommandMode(COMMAND_MODES.REPAIR);
      closeSheet();
    });
    container.querySelectorAll('[data-sel-worker]').forEach((btn) => {
      btn.addEventListener('click', () => {
        g.selectWorker(btn.getAttribute('data-sel-worker'));
        closeSheet();
      });
    });
    container.querySelectorAll('[data-cancel-worker]').forEach((btn) => {
      btn.addEventListener('click', () => {
        g.cancelWorkerTask(btn.getAttribute('data-cancel-worker'));
        rerender();
      });
    });
  }

  renderKingdom(container, closeSheet, rerender) {
    const g = this.game;
    const popBreak = g.getPopulationBreakdown();
    const wSum = getWorkerSummary(g.workers);
    const snap = g.economy ? g.economy.getSnapshot(g) : null;
    const cap = snap ? snap.capacity : { wood: 200, stone: 100, food: 150, gold: 2000 };
    const rates = snap ? snap.rates : { wood: 0, stone: 0, food: 0, gold: 0 };
    const warnings = snap ? snap.warnings : [];
    const workplaces = snap ? snap.workplaces : [];
    const market = g.buildings.find((b) => b.type === 'market' && b.built && b.hp > 0);

    const fmtRate = (v) => (v > 0 ? `+${Number.isInteger(v) ? v : v.toFixed(1)}/min` : '0/min');

    const storageHtml = ['wood', 'stone', 'food', 'gold']
      .map((k) => {
        const cur = Math.floor(g.resources[k] || 0);
        const max = Math.max(1, cap[k] || 1);
        const pct = Math.min(100, Math.round((cur / max) * 100));
        const lbl = k.charAt(0).toUpperCase() + k.slice(1);
        return `
          <div class="econ-res-card ${pct >= 100 ? 'is-full' : ''}">
            <div class="econ-res-head">
              <span><img class="pixel-img" src="${this.sprites.icons[k]}" alt="" />${lbl}</span>
              <span class="econ-rate">${fmtRate(rates[k])}</span>
            </div>
            <div class="econ-res-val">${cur} <small>/ ${max}</small></div>
            <div class="storage-bar"><div class="storage-bar-fill ${pct >= 95 ? 'is-full' : pct >= 75 ? 'is-high' : ''}" style="width:${pct}%"></div></div>
          </div>
        `;
      })
      .join('');

    const wpHtml =
      workplaces.length > 0
        ? workplaces
            .map(
              (wp) => `
                <div class="econ-wp-row ${wp.warning ? 'has-warn' : ''}">
                  <img class="pixel-img econ-wp-icon" src="${this.sprites.icons[wp.type] || ''}" alt="" />
                  <div class="econ-wp-meta">
                    <strong>${wp.name}</strong>
                    <span>${wp.built ? `${wp.assigned}/${wp.max} workers · ${fmtRate(wp.rate)} · ${wp.resourceLevel}` : 'Under construction'}</span>
                    ${wp.warning && wp.built ? `<em class="econ-wp-warn">${wp.warning}</em>` : ''}
                  </div>
                  <button type="button" class="wood-btn small" data-focus-bldg="${wp.id}">Open</button>
                </div>
              `
            )
            .join('')
        : '<div class="econ-empty">No production buildings yet. Build a Woodcutter\'s Hut, Quarry, Farm, or Gold Mine.</div>';

    container.innerHTML = `
      <div class="econ-res-grid">${storageHtml}</div>
      <div class="sheet-grid compact-5" style="margin-top:8px">
        <div class="stat-tile"><div class="stat-label">Pop</div><div class="stat-value">${popBreak.used}/${popBreak.cap}</div></div>
        <div class="stat-tile"><div class="stat-label">Workers</div><div class="stat-value">${wSum.total}</div></div>
        <div class="stat-tile"><div class="stat-label">Free</div><div class="stat-value">${wSum.available}</div></div>
        <div class="stat-tile"><div class="stat-label">Soldiers</div><div class="stat-value">${popBreak.soldiers}</div></div>
        <div class="stat-tile"><div class="stat-label">Wave</div><div class="stat-value">${g.waveNumber}/${RAID_WAVES.length}</div></div>
      </div>
      ${warnings.length > 0 ? `<div class="econ-warn-bar" style="margin-top:6px">${warnings.length} Economy Alert${warnings.length === 1 ? '' : 's'}: ${warnings[0].name} — ${warnings[0].reason}</div>` : ''}
      <div class="econ-wp-list">${wpHtml}</div>
      <div class="sheet-actions" style="margin-top:8px">
        <button type="button" class="wood-btn small" id="k-center">Center Keep</button>
        ${market ? `<button type="button" class="wood-btn royal small" id="k-market">Open Market</button>` : ''}
        <button type="button" class="wood-btn ${g.autoRepairEnabled ? 'royal' : ''} small" id="k-autorepair">Auto-Repair: ${g.autoRepairEnabled ? 'On' : 'Off'}</button>
        <button type="button" class="wood-btn danger small" id="k-restart">Restart</button>
      </div>
    `;

    document.getElementById('k-center').addEventListener('click', () => { g.centerOnKeep(); closeSheet(); });
    const kMarket = document.getElementById('k-market');
    if (kMarket && market) {
      kMarket.addEventListener('click', () => {
        g.selectedBuildingId = market.id;
        g.selectedWorkerId = null;
        g.camera.x = (market.tx + market.width * 0.5) * TILE_SIZE;
        g.camera.y = (market.ty + market.height * 0.5) * TILE_SIZE;
        g.clampCamera();
        closeSheet();
      });
    }
    document.getElementById('k-autorepair').addEventListener('click', () => {
      g.toggleAutoRepair();
      if (rerender) rerender();
    });
    document.getElementById('k-restart').addEventListener('click', () => { closeSheet(); g.restartGame(); });
    container.querySelectorAll('[data-focus-bldg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-focus-bldg');
        const b = g.buildings.find((o) => o.id === id && o.hp > 0);
        if (b) {
          g.selectedBuildingId = b.id;
          g.selectedWorkerId = null;
          g.camera.x = (b.tx + b.width * 0.5) * TILE_SIZE;
          g.camera.y = (b.ty + b.height * 0.5) * TILE_SIZE;
          g.clampCamera();
          closeSheet();
        }
      });
    });
  }

  renderMap(container, closeSheet) {
    const g = this.game;
    container.innerHTML = `
      <div class="map-panel-layout">
        <div class="minimap-wrap">
          <canvas id="minimap-canvas" class="minimap-canvas pixel-img" width="260" height="200" aria-label="Kingdom map overview"></canvas>
        </div>
        <div class="map-controls">
          <div class="map-legend">
            <span><i class="lg-dot lg-keep"></i>Keep</span>
            <span><i class="lg-dot lg-bldg"></i>Buildings</span>
            <span><i class="lg-dot lg-army"></i>Soldiers</span>
            <span><i class="lg-dot lg-worker"></i>Workers</span>
            <span><i class="lg-dot lg-enemy"></i>Raiders</span>
          </div>
          <div class="sheet-actions">
            <button type="button" class="wood-btn royal small" id="map-keep">Keep</button>
            <button type="button" class="wood-btn small" id="map-barracks">Barracks</button>
            <button type="button" class="wood-btn small" id="map-west">West Gate</button>
            <button type="button" class="wood-btn small" id="map-east">East Gate</button>
          </div>
          <p class="sheet-note">Tap or click anywhere on the parchment map to jump your camera there.</p>
        </div>
      </div>
    `;

    const mini = document.getElementById('minimap-canvas');
    g.renderer.renderMinimap(mini, g);
    mini.addEventListener('pointerdown', (e) => {
      const rect = mini.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      g.camera.x = nx * WORLD_WIDTH;
      g.camera.y = ny * WORLD_HEIGHT;
      g.clampCamera();
      g.renderer.renderMinimap(mini, g);
    });

    document.getElementById('map-keep').addEventListener('click', () => { g.centerOnKeep(); closeSheet(); });
    document.getElementById('map-barracks').addEventListener('click', () => {
      const br = g.buildings.find((b) => b.type === 'barracks' && b.hp > 0);
      if (br) {
        g.camera.x = (br.tx + br.width * 0.5) * TILE_SIZE;
        g.camera.y = (br.ty + br.height * 0.5) * TILE_SIZE;
        g.clampCamera();
      }
      closeSheet();
    });
    document.getElementById('map-west').addEventListener('click', () => {
      g.camera.x = 6 * TILE_SIZE;
      g.camera.y = 9 * TILE_SIZE;
      g.clampCamera();
      closeSheet();
    });
    document.getElementById('map-east').addEventListener('click', () => {
      g.camera.x = 20 * TILE_SIZE;
      g.camera.y = 9 * TILE_SIZE;
      g.clampCamera();
      closeSheet();
    });
  }
}
