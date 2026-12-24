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
import {
  getBuildingName,
  getResourceName,
  getStatusLabel,
  getUnitName,
  t,
  translateDynamicText,
} from '../i18n.js';

import { getWorkerSpriteKey } from './SelectionPanel.js';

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

    const ic = this.sprites.icons;
    const nSword = getUnitName('swordsman');
    const nArcher = getUnitName('archer');
    const nGuard = getUnitName('royal_guard');
    container.innerHTML = `
      <div class="sheet-grid compact-5">
        <div class="stat-tile icon-stat-tile" data-tooltip="${getUnitName('king')}"><img class="stat-icon pixel-img" src="${ic.king || ic.crown}" alt="" /><div class="stat-value">${king ? '1' : '0'}</div></div>
        <div class="stat-tile icon-stat-tile" data-tooltip="${nGuard}"><img class="stat-icon pixel-img" src="${ic.royal_guard || ic.shield}" alt="" /><div class="stat-value">${guards}</div></div>
        <div class="stat-tile icon-stat-tile" data-tooltip="${nSword}"><img class="stat-icon pixel-img" src="${ic.swordsman}" alt="" /><div class="stat-value">${swords + elite}</div></div>
        <div class="stat-tile icon-stat-tile" data-tooltip="${nArcher}"><img class="stat-icon pixel-img" src="${ic.archer}" alt="" /><div class="stat-value">${archers}</div></div>
        <div class="stat-tile icon-stat-tile" data-tooltip="${t('pop')}"><img class="stat-icon pixel-img" src="${ic.pop}" alt="" /><div class="stat-value num-ltr">${popUsed}/${popCap}</div></div>
      </div>
      <div class="sheet-actions icon-action-strip">
        <div class="recruit-wrap">
          <button type="button" class="sel-icon-btn is-recruit ${canSword ? 'is-royal' : ''}" id="army-train-sword" data-tooltip="${t('trainUnit', { name: nSword })}" aria-label="${nSword}" ${canSword ? '' : 'disabled'}>
            <img class="pixel-img" src="${ic.swordsman}" alt="" />
            <span class="sel-cost-mini num-ltr"><img class="pixel-img" src="${ic.food}" alt="" />${UNIT_DEFS.swordsman.cost.food} <img class="pixel-img" src="${ic.gold}" alt="" />${UNIT_DEFS.swordsman.cost.gold}</span>
          </button>
          <button type="button" class="item-info-button recruit-info" data-info-kind="unit" data-info-id="swordsman" data-tooltip="${nSword}" aria-label="${nSword}"><img class="pixel-img" src="${ic.info}" alt="" /></button>
        </div>
        <div class="recruit-wrap">
          <button type="button" class="sel-icon-btn is-recruit ${canArcher ? 'is-royal' : ''}" id="army-train-archer" data-tooltip="${t('trainUnit', { name: nArcher })}" aria-label="${nArcher}" ${canArcher ? '' : 'disabled'}>
            <img class="pixel-img" src="${ic.archer}" alt="" />
            <span class="sel-cost-mini num-ltr"><img class="pixel-img" src="${ic.food}" alt="" />${UNIT_DEFS.archer.cost.food} <img class="pixel-img" src="${ic.gold}" alt="" />${UNIT_DEFS.archer.cost.gold}</span>
          </button>
          <button type="button" class="item-info-button recruit-info" data-info-kind="unit" data-info-id="archer" data-tooltip="${nArcher}" aria-label="${nArcher}"><img class="pixel-img" src="${ic.info}" alt="" /></button>
        </div>
        <div class="recruit-wrap">
          <button type="button" class="sel-icon-btn is-recruit ${canGuard ? 'is-royal' : ''}" id="army-train-guard" data-tooltip="${t('trainUnit', { name: nGuard })}" aria-label="${nGuard}" ${canGuard ? '' : 'disabled'}>
            <img class="pixel-img" src="${ic.royal_guard || ic.swordsman}" alt="" />
            <span class="sel-cost-mini num-ltr"><img class="pixel-img" src="${ic.food}" alt="" />${UNIT_DEFS.royal_guard.cost.food} <img class="pixel-img" src="${ic.gold}" alt="" />${UNIT_DEFS.royal_guard.cost.gold}</span>
          </button>
          <button type="button" class="item-info-button recruit-info" data-info-kind="unit" data-info-id="royal_guard" data-tooltip="${nGuard}" aria-label="${nGuard}"><img class="pixel-img" src="${ic.info}" alt="" /></button>
        </div>
        <button type="button" class="sel-icon-btn is-icon-only" id="army-sel-all" data-tooltip="${t('selectAll')}" aria-label="${t('selectAll')}"><img class="pixel-img" src="${ic.selectAll}" alt="" /></button>
        <button type="button" class="sel-icon-btn is-icon-only" id="army-sel-vis" data-tooltip="${t('selectVisible')}" aria-label="${t('selectVisible')}"><img class="pixel-img" src="${ic.selectVisible}" alt="" /></button>
        <button type="button" class="sel-icon-btn is-icon-only" id="army-cmd-move" data-tooltip="${t('move')}" aria-label="${t('move')}"><img class="pixel-img" src="${ic.move}" alt="" /></button>
        <button type="button" class="sel-icon-btn is-icon-only is-royal" id="army-cmd-attack" data-tooltip="${t('attack')}" aria-label="${t('attack')}"><img class="pixel-img" src="${ic.attack}" alt="" /></button>
        <button type="button" class="sel-icon-btn is-icon-only" id="army-cmd-stop" data-tooltip="${t('stop')}" aria-label="${t('stop')}"><img class="pixel-img" src="${ic.stop}" alt="" /></button>
        <button type="button" class="sel-icon-btn is-icon-only is-danger" id="army-call-raid" data-tooltip="${t('callRaid')}" aria-label="${t('callRaid')}"><img class="pixel-img" src="${ic.raidHorn}" alt="" /></button>
      </div>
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

    const ic = this.sprites.icons;
    const listHtml = g.workers
      .map((w) => {
        const info = getWorkerStatusInfo(w, g.buildings);
        const wSpriteKey = getWorkerSpriteKey(w, g.buildings);
        return `
          <div class="worker-row">
            <img class="pixel-img worker-row-icon" src="${ic[wSpriteKey] || ic.worker}" alt="" />
            <div class="worker-row-meta">
              <strong>${w.name}</strong>
            </div>
            <div class="worker-row-actions">
              <button type="button" class="sel-icon-btn is-icon-only is-mini" data-sel-worker="${w.id}" data-tooltip="${t('select')}" aria-label="${t('select')}"><img class="pixel-img" src="${ic.selectVisible}" alt="" /></button>
              ${info.busy ? `<button type="button" class="sel-icon-btn is-icon-only is-mini is-danger" data-cancel-worker="${w.id}" data-tooltip="${t('stop')}" aria-label="${t('stop')}"><img class="pixel-img" src="${ic.stop}" alt="" /></button>` : ''}
            </div>
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="sheet-grid compact-4">
        <div class="stat-tile icon-stat-tile" data-tooltip="${t('totalWorkers')}"><img class="stat-icon pixel-img" src="${ic.worker}" alt="" /><div class="stat-value">${sum.total}</div></div>
        <div class="stat-tile icon-stat-tile" data-tooltip="${t('freeWorkers')}"><img class="stat-icon pixel-img" src="${ic.check}" alt="" /><div class="stat-value">${sum.available}</div></div>
        <div class="stat-tile icon-stat-tile" data-tooltip="${t('employed')}"><img class="stat-icon pixel-img" src="${ic.woodcutter_unit || ic.axe}" alt="" /><div class="stat-value">${sum.employed}</div></div>
        <div class="stat-tile icon-stat-tile" data-tooltip="${t('buildingRepairing')}"><img class="stat-icon pixel-img" src="${ic.builder_unit || ic.hammer}" alt="" /><div class="stat-value">${sum.constructing + sum.repairing}</div></div>
      </div>
      <div class="sheet-actions icon-action-strip">
        <button type="button" class="sel-icon-btn is-recruit ${canRecruit ? 'is-royal' : ''}" id="wk-recruit" data-tooltip="${t('recruitWorker')}" aria-label="${t('recruitWorker')}" ${canRecruit ? '' : 'disabled'}>
          <img class="pixel-img" src="${ic.worker}" alt="" />
          <span class="sel-cost-mini num-ltr"><img class="pixel-img" src="${ic.gold}" alt="" />${WORKER_CONFIG.cost.gold} <img class="pixel-img" src="${ic.food}" alt="" />${WORKER_CONFIG.cost.food}${qLen > 0 ? ` [${qLen}]` : ''}</span>
        </button>
        <button type="button" class="sel-icon-btn is-icon-only ${g.autoRepairEnabled ? 'is-royal is-active' : ''}" id="wk-autorepair" data-tooltip="${g.autoRepairEnabled ? t('autoRepairOn') : t('autoRepairOff')}" aria-label="${t('autoRepair')}">
          <img class="pixel-img" src="${ic.autoRepair}" alt="" />
        </button>
        <button type="button" class="sel-icon-btn is-icon-only" id="wk-repair-mode" data-tooltip="${t('repairTool')}" aria-label="${t('repairTool')}">
          <img class="pixel-img" src="${ic.repair}" alt="" />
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

    const fmtRate = (v) => (v > 0 ? `+${Number.isInteger(v) ? v : v.toFixed(1)}${t('perMin')}` : `0${t('perMin')}`);

    const storageHtml = ['wood', 'stone', 'food', 'gold']
      .map((k) => {
        const cur = Math.floor(g.resources[k] || 0);
        const max = Math.max(1, cap[k] || 1);
        const pct = Math.min(100, Math.round((cur / max) * 100));
        const lbl = getResourceName(k);
        return `
          <div class="econ-res-card ${pct >= 100 ? 'is-full' : ''}">
            <div class="econ-res-head">
              <span><img class="pixel-img" src="${this.sprites.icons[k]}" alt="" />${lbl}</span>
              <span class="econ-rate num-ltr">${fmtRate(rates[k])}</span>
            </div>
            <div class="econ-res-val num-ltr">${cur} <small>/ ${max}</small></div>
            <div class="storage-bar"><div class="storage-bar-fill ${pct >= 95 ? 'is-full' : pct >= 75 ? 'is-high' : ''}" style="width:${pct}%"></div></div>
          </div>
        `;
      })
      .join('');

    const ic = this.sprites.icons;
    const wpHtml =
      workplaces.length > 0
        ? workplaces
            .map(
              (wp) => `
                <div class="econ-wp-row ${wp.warning ? 'has-warn' : ''}">
                  <img class="pixel-img econ-wp-icon" src="${ic[wp.type] || ''}" alt="" />
                  <div class="econ-wp-meta">
                    <strong>${getBuildingName(wp.type, wp.name)}</strong>
                    <span>${wp.built ? `${t('workersCount', { cur: wp.assigned, max: wp.max })} · <span class="num-ltr">${fmtRate(wp.rate)}</span> · ${translateDynamicText(wp.resourceLevel)}` : t('underConstruction')}</span>
                    ${wp.warning && wp.built ? `<em class="econ-wp-warn">${translateDynamicText(wp.warning)}</em>` : ''}
                  </div>
                  <button type="button" class="sel-icon-btn is-icon-only is-mini" data-focus-bldg="${wp.id}" data-tooltip="${t('open')}" aria-label="${t('open')}"><img class="pixel-img" src="${ic.selectVisible}" alt="" /></button>
                </div>
              `
            )
            .join('')
        : `<div class="econ-empty">${t('noProductionYet')}</div>`;

    container.innerHTML = `
      <div class="econ-res-grid">${storageHtml}</div>
      <div class="sheet-grid compact-5" style="margin-top:8px">
        <div class="stat-tile icon-stat-tile" data-tooltip="${t('pop')}"><img class="stat-icon pixel-img" src="${ic.pop}" alt="" /><div class="stat-value num-ltr">${popBreak.used}/${popBreak.cap}</div></div>
        <div class="stat-tile icon-stat-tile" data-tooltip="${t('workers')}"><img class="stat-icon pixel-img" src="${ic.worker}" alt="" /><div class="stat-value">${wSum.total}</div></div>
        <div class="stat-tile icon-stat-tile" data-tooltip="${t('freeWorkers')}"><img class="stat-icon pixel-img" src="${ic.check}" alt="" /><div class="stat-value">${wSum.available}</div></div>
        <div class="stat-tile icon-stat-tile" data-tooltip="${t('soldiers')}"><img class="stat-icon pixel-img" src="${ic.swordsman}" alt="" /><div class="stat-value">${popBreak.soldiers}</div></div>
        <div class="stat-tile icon-stat-tile" data-tooltip="${t('wave')}"><img class="stat-icon pixel-img" src="${ic.raidHorn}" alt="" /><div class="stat-value num-ltr">${g.waveNumber}/${RAID_WAVES.length}</div></div>
      </div>
      ${warnings.length > 0 ? `<div class="econ-warn-bar" style="margin-top:6px"><img class="pixel-img" src="${ic.warn}" alt="" />${t('economyAlerts', { count: warnings.length, name: warnings[0].name, reason: translateDynamicText(warnings[0].reason) })}</div>` : ''}
      <div class="econ-wp-list">${wpHtml}</div>
      <div class="sheet-actions icon-action-strip" style="margin-top:8px">
        <button type="button" class="sel-icon-btn is-icon-only" id="k-center" data-tooltip="${t('centerKeep')}" aria-label="${t('centerKeep')}"><img class="pixel-img" src="${ic.keep || ic.home}" alt="" /></button>
        <button type="button" class="sel-icon-btn is-icon-only" id="k-map" data-tooltip="${t('map')}" aria-label="${t('map')}"><img class="pixel-img" src="${ic.map}" alt="" /></button>
        ${market ? `<button type="button" class="sel-icon-btn is-icon-only is-royal" id="k-market" data-tooltip="${t('openMarket')}" aria-label="${t('openMarket')}"><img class="pixel-img" src="${ic.market}" alt="" /></button>` : `<button type="button" class="sel-icon-btn is-icon-only" id="k-build-market" data-tooltip="${getBuildingName('market')}" aria-label="${getBuildingName('market')}"><img class="pixel-img" src="${ic.market}" alt="" /></button>`}
        <button type="button" class="sel-icon-btn is-icon-only ${g.autoRepairEnabled ? 'is-royal is-active' : ''}" id="k-autorepair" data-tooltip="${g.autoRepairEnabled ? t('autoRepairOn') : t('autoRepairOff')}" aria-label="${t('autoRepair')}"><img class="pixel-img" src="${ic.autoRepair}" alt="" /></button>
        <button type="button" class="sel-icon-btn is-icon-only is-danger" id="k-restart" data-tooltip="${t('restart')}" aria-label="${t('restart')}"><img class="pixel-img" src="${ic.restart}" alt="" /></button>
      </div>
    `;

    document.getElementById('k-center').addEventListener('click', () => { g.centerOnKeep(); closeSheet(); });
    const kMap = document.getElementById('k-map');
    if (kMap && g.ui && typeof g.ui.toggleSheet === 'function') {
      kMap.addEventListener('click', () => g.ui.toggleSheet('map'));
    }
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
    const kBuildMarket = document.getElementById('k-build-market');
    if (kBuildMarket) {
      kBuildMarket.addEventListener('click', () => {
        closeSheet();
        g.openMarketOrBuild();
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
    const ic = this.sprites.icons;
    container.innerHTML = `
      <div class="map-panel-layout">
        <div class="minimap-wrap">
          <canvas id="minimap-canvas" class="minimap-canvas pixel-img" width="260" height="200" aria-label="Kingdom map overview"></canvas>
        </div>
        <div class="map-controls">
          <div class="map-legend">
            <span data-tooltip="${t('keep')}"><i class="lg-dot lg-keep"></i><img class="legend-icon pixel-img" src="${ic.keep}" alt="" /></span>
            <span data-tooltip="${t('buildings')}"><i class="lg-dot lg-bldg"></i><img class="legend-icon pixel-img" src="${ic.house}" alt="" /></span>
            <span data-tooltip="${t('soldiers')}"><i class="lg-dot lg-army"></i><img class="legend-icon pixel-img" src="${ic.swordsman}" alt="" /></span>
            <span data-tooltip="${t('workers')}"><i class="lg-dot lg-worker"></i><img class="legend-icon pixel-img" src="${ic.worker}" alt="" /></span>
            <span data-tooltip="${t('raiders')}"><i class="lg-dot lg-enemy"></i><img class="legend-icon pixel-img" src="${ic.attack}" alt="" /></span>
          </div>
          <div class="sheet-actions icon-action-strip">
            <button type="button" class="sel-icon-btn is-icon-only is-royal" id="map-keep" data-tooltip="${t('keep')}" aria-label="${t('keep')}"><img class="pixel-img" src="${ic.home}" alt="" /></button>
            <button type="button" class="sel-icon-btn is-icon-only" id="map-barracks" data-tooltip="${getBuildingName('barracks')}" aria-label="${getBuildingName('barracks')}"><img class="pixel-img" src="${ic.barracks}" alt="" /></button>
            <button type="button" class="sel-icon-btn is-icon-only" id="map-west" data-tooltip="${t('westGate')}" aria-label="${t('westGate')}"><img class="pixel-img" src="${ic.westGate}" alt="" /></button>
            <button type="button" class="sel-icon-btn is-icon-only" id="map-east" data-tooltip="${t('eastGate')}" aria-label="${t('eastGate')}"><img class="pixel-img" src="${ic.eastGate}" alt="" /></button>
          </div>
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
