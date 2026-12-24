// Crownhold — Context-Sensitive SelectionPanel Component
// Renders specialized panels for Keep, House, Farm, Barracks, Watchtower, Wall,
// Construction Sites, Workers, and Soldiers.

import {
  BUILDING_DEFS,
  COMMAND_MODES,
  UNIT_DEFS,
  WORKER_CONFIG,
  getWorkerEfficiency,
} from '../config.js';
import { computePopulationCap, computeRepairCost, getConstructionStage } from '../buildings.js';
import { countWorkersOnBuilding, getWorkerStatusInfo, getWorkerSummary } from '../workers.js';
import { getSoldierStatus } from '../soldiers.js';
import {
  PRODUCTION_TABLES,
  StorageManager,
  TRADE_PRICES,
  TRADE_QUANTITIES,
  TRADE_RESOURCES,
  TradingManager,
  WorkplaceManager,
} from '../economy.js';

export class SelectionPanel {
  constructor(game, sprites, el) {
    this.game = game;
    this.sprites = sprites;
    this.el = el;
    this.marketAction = 'buy';
    this.marketResource = 'wood';
    this.marketQty = 10;
    this.marketConfirmPending = false;
  }

  hide() {
    this.el.classList.add('is-hidden');
  }

  render() {
    const g = this.game;
    const selectedUnits = g.units.filter((u) => u.selected && u.hp > 0);
    const selectedB = g.selectedBuildingId
      ? g.buildings.find((b) => b.id === g.selectedBuildingId && b.hp > 0)
      : null;
    const selectedW = g.selectedWorkerId
      ? g.workers.find((w) => w.id === g.selectedWorkerId)
      : null;

    if (selectedB) {
      this.renderBuilding(selectedB);
      return;
    }
    if (selectedW) {
      this.renderWorker(selectedW);
      return;
    }
    if (selectedUnits.length > 0) {
      this.renderSoldiers(selectedUnits);
      return;
    }
    this.hide();
  }

  renderBuilding(b) {
    const g = this.game;
    const def = BUILDING_DEFS[b.type];
    const hpPct = Math.round((b.hp / b.maxHp) * 100);
    const hpClass = !b.built ? 'is-build' : hpPct < 30 ? 'is-low' : hpPct < 60 ? 'is-mid' : '';
    const stage = !b.built ? getConstructionStage(b) : null;
    const barLabel = !b.built
      ? `${stage.label} · ${stage.pct}%`
      : `HP ${Math.round(b.hp)} / ${b.maxHp}`;
    const barWidth = !b.built ? stage.pct : hpPct;

    let extraHtml = '';
    let actions = '';

    // 1. Under Construction Site
    if (!b.built) {
      const assigned = countWorkersOnBuilding(g.workers, b.id, false);
      const active = countWorkersOnBuilding(g.workers, b.id, true);
      const maxW = def.maxWorkers || 3;
      const remaining = Math.max(0, b.buildTime - b.buildProgress);
      const eff = getWorkerEfficiency(active);
      const etaText =
        eff > 0 ? `${Math.ceil(remaining / eff)}s left` : assigned > 0 ? 'Walking...' : 'Waiting';
      extraHtml = `
        <div class="sel-worker-strip">
          <span class="worker-chip"><img class="pixel-img" src="${this.sprites.icons.hammer}" alt="" /><strong id="sel-constr-stage">${stage.label}</strong></span>
          <span class="worker-chip"><img class="pixel-img" src="${this.sprites.icons.worker}" alt="" /><strong id="sel-constr-workers">${assigned}/${maxW}</strong></span>
          <span class="worker-chip" id="sel-constr-eta">${etaText}</span>
        </div>
      `;
      actions += `<button type="button" class="wood-btn danger small" id="sel-demolish">Cancel Site (+50%)</button>`;
      actions += `<button type="button" class="wood-btn small" id="sel-close">Close</button>`;
    } else {
      // 2. Completed Buildings (specialized per type)
      if (b.type === 'keep') {
        const wSum = getWorkerSummary(g.workers);
        const popCap = computePopulationCap(g.buildings);
        const popUsed = g.getPopulationUsed();
        const cap = StorageManager.getCapacities(g.buildings);
        const qCount = b.trainQueue.length;
        const qPct = qCount > 0 ? Math.min(100, Math.round((b.trainProgress / WORKER_CONFIG.trainTime) * 100)) : 0;
        extraHtml = `
          <div class="worker-mgmt">
            <div class="worker-stat"><span class="worker-stat-label">Pop</span><strong id="kw-pop">${popUsed}/${popCap}</strong></div>
            <div class="worker-stat"><span class="worker-stat-label">Workers</span><strong id="kw-total">${wSum.total}</strong></div>
            <div class="worker-stat"><span class="worker-stat-label">Free</span><strong id="kw-free">${wSum.available}</strong></div>
            <div class="worker-stat"><span class="worker-stat-label">Employed</span><strong id="kw-build">${wSum.employed}</strong></div>
          </div>
          <div class="sel-worker-strip">
            <span class="worker-chip">Reserve: ${Math.floor(g.resources.wood)}/${cap.wood}W · ${Math.floor(g.resources.stone)}/${cap.stone}S · ${Math.floor(g.resources.food)}/${cap.food}F</span>
          </div>
          ${
            qCount > 0
              ? `<div class="queue-strip"><img class="pixel-img" src="${this.sprites.icons.worker}" alt="" />Recruiting (${qCount}) · <span id="kw-queue-pct">${qPct}%</span><div class="queue-mini-bar"><div class="queue-mini-fill" id="kw-queue-fill" style="width:${qPct}%"></div></div></div>`
              : ''
          }
        `;
        const pendingTotal = g.workers.length + b.trainQueue.length;
        const popFull = popUsed >= popCap;
        const canRecruit =
          !popFull &&
          pendingTotal < WORKER_CONFIG.maxPerKingdom &&
          g.canAfford(WORKER_CONFIG.cost) &&
          b.trainQueue.length < 5;
        actions += `
          <button type="button" class="wood-btn royal small" id="sel-recruit-worker" ${canRecruit ? '' : 'disabled'}>
            <img class="btn-icon pixel-img" src="${this.sprites.icons.worker}" alt="" />${popFull ? 'Pop Cap Full (Build House)' : `Recruit (${WORKER_CONFIG.cost.gold}G ${WORKER_CONFIG.cost.food}F)`}
          </button>
          <button type="button" class="wood-btn ${g.autoRepairEnabled ? 'royal' : ''} small" id="sel-toggle-autorepair">
            <img class="btn-icon pixel-img" src="${this.sprites.icons.repair}" alt="" />Auto-Repair: ${g.autoRepairEnabled ? 'On' : 'Off'}
          </button>
          <button type="button" class="wood-btn small" id="sel-open-workers">Manage</button>
        `;
      } else if (b.type === 'house') {
        extraHtml = `
          <div class="sel-worker-strip">
            <span class="worker-chip"><img class="pixel-img" src="${this.sprites.icons.pop}" alt="" />+${def.popBonus} Population Cap</span>
            <span class="worker-chip">Shared: Workers &amp; Soldiers</span>
          </div>
        `;
      } else if (PRODUCTION_TABLES[b.type]) {
        const table = PRODUCTION_TABLES[b.type];
        const assignedList = WorkplaceManager.getAssignedWorkers(g.workers, b.id);
        const maxW = WorkplaceManager.getMaxWorkers(b);
        const freeWorkers = g.workers.filter((w) => !w.workplaceId);
        const status = g.economy
          ? g.economy.getSnapshot(g).workplaces.find((wp) => wp.id === b.id)
          : null;
        const activeRate = status ? status.rate : 0;
        const warnText = status ? status.warning : b.econWarning;
        const resLevel = status ? status.resourceLevel : b.resourceLevel || 'Good';
        const resIcon = this.sprites.icons[table.resource] || this.sprites.icons.wood;
        const rateStr = `${Number.isInteger(activeRate) ? activeRate : activeRate.toFixed(1)}/min`;
        const crewDetails = assignedList.length > 0
          ? assignedList
              .map((w) => {
                const ws = getWorkerStatusInfo(w, g.buildings);
                return `${w.name}: ${ws.task}`;
              })
              .join(' · ')
          : 'No worker assigned';

        extraHtml = `
          <div class="sel-worker-strip">
            <span class="worker-chip"><img class="pixel-img" src="${this.sprites.icons.worker}" alt="" /><strong>${assignedList.length}/${maxW}</strong> ${table.profession}${assignedList.length === 1 ? '' : 's'}</span>
            <span class="worker-chip"><img class="pixel-img" src="${resIcon}" alt="" /><strong>${rateStr}</strong></span>
            <span class="worker-chip">Deposits: <strong>${resLevel}</strong>${status && typeof status.deposits === 'number' ? ` (${status.deposits})` : ''}</span>
            <span class="worker-chip">Free: <strong>${freeWorkers.length}</strong></span>
          </div>
          ${warnText ? `<div class="econ-warn-bar">${warnText}</div>` : ''}
          <div class="sel-worker-names">${crewDetails}${b.readyOutput > 0 ? ` · Ready: ${b.readyOutput}` : ''}</div>
        `;
        actions += `
          <button type="button" class="wood-btn royal small" id="sel-wp-assign" ${assignedList.length < maxW && freeWorkers.length > 0 ? '' : 'disabled'}>+ Assign Worker</button>
          <button type="button" class="wood-btn small" id="sel-wp-remove" ${assignedList.length > 0 ? '' : 'disabled'}>− Remove Worker</button>
        `;
      } else if (b.type === 'stockpile' || b.type === 'granary') {
        const cap = StorageManager.getCapacities(g.buildings);
        const econ = g.economy;
        const keys = b.type === 'stockpile' ? ['wood', 'stone'] : ['food'];
        const barsHtml = keys
          .map((k) => {
            const cur = Math.floor(g.resources[k] || 0);
            const max = Math.max(1, cap[k] || 1);
            const pct = Math.min(100, Math.round((cur / max) * 100));
            const label = k.charAt(0).toUpperCase() + k.slice(1);
            const inTot = econ ? Math.round(econ.incoming[k] || 0) : 0;
            const outTot = econ ? Math.round(econ.outgoing[k] || 0) : 0;
            return `
              <div class="storage-row">
                <div class="storage-row-head">
                  <span><img class="pixel-img" src="${this.sprites.icons[k]}" alt="" />${label}</span>
                  <strong>${cur} / ${max} (${pct}%)</strong>
                </div>
                <div class="storage-bar"><div class="storage-bar-fill ${pct >= 95 ? 'is-full' : pct >= 75 ? 'is-high' : ''}" style="width:${pct}%"></div></div>
                <div class="storage-flow">In: +${inTot} · Out: −${outTot} · Free: ${Math.max(0, max - cur)}</div>
              </div>
            `;
          })
          .join('');
        extraHtml = `<div class="storage-box">${barsHtml}</div>`;
      } else if (b.type === 'market') {
        const preview = TradingManager.previewTrade(g, this.marketAction, this.marketResource, this.marketQty);
        const info = TRADE_PRICES[this.marketResource];
        const isLarge = this.marketQty >= 50 || preview.totalGold >= 15;
        const cap = StorageManager.getCapacities(g.buildings);
        const curStock = Math.floor(g.resources[this.marketResource] || 0);
        const curGold = Math.floor(g.resources.gold || 0);
        const resTabs = TRADE_RESOURCES.map((r) => {
          const p = TRADE_PRICES[r];
          const price = this.marketAction === 'buy' ? `${p.buy}g` : `${p.sell}g`;
          return `<button type="button" class="trade-chip ${this.marketResource === r ? 'is-active' : ''}" data-trade-res="${r}">
            <img class="pixel-img" src="${this.sprites.icons[r]}" alt="" />${p.label} (${price}/${p.per})
          </button>`;
        }).join('');
        const qtyBtns = TRADE_QUANTITIES.map(
          (q) => `<button type="button" class="trade-qty ${this.marketQty === q ? 'is-active' : ''}" data-trade-qty="${q}">${q}</button>`
        ).join('');
        extraHtml = `
          <div class="market-ui">
            <div class="market-mode-row">
              <button type="button" class="trade-tab ${this.marketAction === 'buy' ? 'is-active is-buy' : ''}" data-trade-act="buy">Buy</button>
              <button type="button" class="trade-tab ${this.marketAction === 'sell' ? 'is-active is-sell' : ''}" data-trade-act="sell">Sell</button>
              <span class="market-gold"><img class="pixel-img" src="${this.sprites.icons.gold}" alt="" />${curGold}/${cap.gold}g</span>
            </div>
            <div class="market-res-row">${resTabs}</div>
            <div class="market-qty-row">
              <span class="market-label">Qty</span>
              ${qtyBtns}
              <input type="number" id="market-custom-qty" class="market-input" min="1" max="500" value="${this.marketQty}" aria-label="Custom trade quantity" />
            </div>
            <div class="market-summary">
              <span>${this.marketAction === 'buy' ? 'Cost' : 'Receive'}: <strong>${preview.totalGold} Gold</strong></span>
              <span>Stock: <strong>${curStock}/${cap[this.marketResource]}</strong> ${info.label}</span>
            </div>
            ${!preview.ok ? `<div class="econ-warn-bar">${preview.reason}</div>` : ''}
          </div>
        `;
        if (this.marketConfirmPending && preview.ok) {
          actions += `
            <button type="button" class="wood-btn royal small" id="market-confirm-yes">Confirm ${this.marketAction === 'buy' ? 'Buy' : 'Sell'} (${preview.totalGold}g)</button>
            <button type="button" class="wood-btn small" id="market-confirm-no">Cancel</button>
          `;
        } else {
          actions += `
            <button type="button" class="wood-btn royal small" id="market-execute" ${preview.ok ? '' : 'disabled'}>
              ${this.marketAction === 'buy' ? 'Buy' : 'Sell'} ${this.marketQty} ${info.label} (${preview.totalGold}g)${isLarge ? '…' : ''}
            </button>
          `;
        }
      } else if (b.type === 'barracks') {
        const popBreak = g.getPopulationBreakdown();
        const popCap = popBreak.cap;
        const popUsed = popBreak.used;
        const popFull = popUsed >= popCap;
        const qCount = b.trainQueue.length;
        const qPct = qCount > 0 ? Math.min(100, Math.round((b.trainProgress / UNIT_DEFS[b.trainQueue[0]].trainTime) * 100)) : 0;
        extraHtml = `
          <div class="sel-worker-strip">
            <span class="worker-chip"><img class="pixel-img" src="${this.sprites.icons.army}" alt="" />Army: <strong>${popBreak.regularSoldiers}</strong> (+${popBreak.royalRetinue} Royal)</span>
            <span class="worker-chip"><img class="pixel-img" src="${this.sprites.icons.pop}" alt="" />Pop: <strong>${popUsed}/${popCap}</strong></span>
            ${qCount > 0 ? `<span class="worker-chip">Queue: ${qCount} (${qPct}%)</span>` : '<span class="worker-chip">Ready</span>'}
          </div>
          ${popFull ? '<div class="econ-warn-bar">House pop cap reached. Build a House for regular troops.</div>' : ''}
        `;
        const canSword = !popFull && g.canAfford(UNIT_DEFS.swordsman.cost);
        const canArcher = !popFull && g.canAfford(UNIT_DEFS.archer.cost);
        const canElite = !popFull && g.canAfford(UNIT_DEFS.elite_swordsman.cost);
        const canGuard = g.canAfford(UNIT_DEFS.royal_guard.cost);
        actions += `
          <button type="button" class="wood-btn royal small" id="sel-train-sword" ${canSword ? '' : 'disabled'}>
            <img class="btn-icon pixel-img" src="${this.sprites.icons.swordsman}" alt="" />Swordsman (${UNIT_DEFS.swordsman.cost.food}F ${UNIT_DEFS.swordsman.cost.gold}G)
          </button>
          <button type="button" class="item-info-button" data-info-kind="unit" data-info-id="swordsman" aria-label="About swordsmen">!</button>
          <button type="button" class="wood-btn royal small" id="sel-train-archer" ${canArcher ? '' : 'disabled'}>
            <img class="btn-icon pixel-img" src="${this.sprites.icons.archer}" alt="" />Archer (${UNIT_DEFS.archer.cost.food}F ${UNIT_DEFS.archer.cost.gold}G)
          </button>
          <button type="button" class="item-info-button" data-info-kind="unit" data-info-id="archer" aria-label="About archers">!</button>
          <button type="button" class="wood-btn small" id="sel-train-elite" ${canElite ? '' : 'disabled'}>
            <img class="btn-icon pixel-img" src="${this.sprites.icons.elite_swordsman || this.sprites.icons.swordsman}" alt="" />Elite (${UNIT_DEFS.elite_swordsman.cost.food}F ${UNIT_DEFS.elite_swordsman.cost.gold}G)
          </button>
          <button type="button" class="item-info-button" data-info-kind="unit" data-info-id="elite_swordsman" aria-label="About elite swordsmen">!</button>
          <button type="button" class="wood-btn small" id="sel-train-guard" ${canGuard ? '' : 'disabled'}>
            <img class="btn-icon pixel-img" src="${this.sprites.icons.royal_guard || this.sprites.icons.swordsman}" alt="" />Guard (${UNIT_DEFS.royal_guard.cost.food}F ${UNIT_DEFS.royal_guard.cost.gold}G)
          </button>
          <button type="button" class="item-info-button" data-info-kind="unit" data-info-id="royal_guard" aria-label="About Royal Guards">!</button>
        `;
      } else if (b.type === 'watchtower') {
        extraHtml = `
          <div class="sel-worker-strip">
            <span class="worker-chip"><img class="pixel-img" src="${this.sprites.icons.attack}" alt="" />DMG ${def.attackDamage}</span>
            <span class="worker-chip">Range ${Math.round(def.attackRange / 32)}t</span>
            <span class="worker-chip">Status: Guarding</span>
          </div>
        `;
      } else if (b.type === 'wall') {
        extraHtml = `
          <div class="sel-worker-strip">
            <span class="worker-chip"><img class="pixel-img" src="${this.sprites.icons.shield}" alt="" />Stone Fortification</span>
          </div>
        `;
      }

      // Repair controls for damaged buildings
      if (b.hp < b.maxHp) {
        const repAssigned = countWorkersOnBuilding(g.workers, b.id, false);
        const repActive = countWorkersOnBuilding(g.workers, b.id, true);
        const alreadyRepairing = b.repairRequested || (g.autoRepairEnabled && repAssigned > 0);
        if (alreadyRepairing) {
          extraHtml += `
            <div class="sel-worker-strip">
              <span class="worker-chip"><img class="pixel-img" src="${this.sprites.icons.repair}" alt="" /><strong id="sel-repair-status">${repActive > 0 ? `Repairing (${repActive})` : `Worker assigned (${repAssigned})`}</strong></span>
            </div>
          `;
          actions += `<button type="button" class="wood-btn small" id="sel-repair" disabled><img class="btn-icon pixel-img" src="${this.sprites.icons.repair}" alt="" />Repairing</button>`;
        } else {
          const repCost = computeRepairCost(b);
          const canRep = g.canAfford(repCost);
          const costParts = [];
          if (repCost.wood > 0) costParts.push(`${repCost.wood}W`);
          if (repCost.stone > 0) costParts.push(`${repCost.stone}S`);
          actions += `<button type="button" class="wood-btn ${canRep ? 'royal' : ''} small" id="sel-repair" ${canRep ? '' : 'disabled'}><img class="btn-icon pixel-img" src="${this.sprites.icons.repair}" alt="" />Repair (${costParts.join(' ')})</button>`;
        }
      }

      if (b.type !== 'keep') {
        actions += `<button type="button" class="wood-btn danger small" id="sel-demolish">Remove (+50%)</button>`;
      }
      actions += `<button type="button" class="wood-btn small" id="sel-close">Close</button>`;
    }

    this.el.innerHTML = `
      <div class="sel-top">
        <div class="sel-portrait"><img class="pixel-img" src="${this.sprites.icons[b.type]}" alt="${b.name}" /></div>
        <div class="sel-meta">
          <div class="sel-title-row">
            <h3 class="sel-name">${b.name}</h3>
            <button type="button" class="item-info-button sel-info-button" data-info-kind="building" data-info-id="${b.type}" aria-label="More about ${b.name}">!</button>
            <span class="sel-sub">${b.built ? `Lv. ${b.level}` : 'Construction Site'}</span>
          </div>
          <div class="hp-bar-wrap">
            <div class="hp-bar-fill ${hpClass}" style="width:${barWidth}%"></div>
            <span class="hp-bar-label">${barLabel}</span>
          </div>
        </div>
      </div>
      <p class="sel-desc">${def.description}</p>
      ${extraHtml}
      <div class="sel-actions">${actions}</div>
    `;
    this.el.classList.remove('is-hidden');

    const bind = (id, fn) => {
      const node = document.getElementById(id);
      if (node) node.addEventListener('click', fn);
    };
    bind('sel-recruit-worker', () => g.recruitWorker(b));
    bind('sel-toggle-autorepair', () => g.toggleAutoRepair());
    bind('sel-open-workers', () => g.ui.toggleSheet('workers'));
    bind('sel-train-sword', () => g.queueUnit(b, 'swordsman'));
    bind('sel-train-archer', () => g.queueUnit(b, 'archer'));
    bind('sel-train-elite', () => g.queueUnit(b, 'elite_swordsman'));
    bind('sel-train-guard', () => g.queueUnit(b, 'royal_guard'));
    bind('sel-wp-assign', () => g.assignWorkerToBuildingWorkplace(b));
    bind('sel-wp-remove', () => g.removeWorkerFromWorkplace(b));
    bind('sel-repair', () => g.repairBuilding(b));
    bind('sel-demolish', () => g.demolishBuilding(b));
    bind('sel-close', () => g.clearSelection());

    // Market trading bindings
    this.el.querySelectorAll('[data-trade-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.marketAction = btn.getAttribute('data-trade-act');
        this.marketConfirmPending = false;
        this.renderBuilding(b);
      });
    });
    this.el.querySelectorAll('[data-trade-res]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.marketResource = btn.getAttribute('data-trade-res');
        this.marketConfirmPending = false;
        this.renderBuilding(b);
      });
    });
    this.el.querySelectorAll('[data-trade-qty]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.marketQty = parseInt(btn.getAttribute('data-trade-qty'), 10) || 10;
        this.marketConfirmPending = false;
        this.renderBuilding(b);
      });
    });
    const customInput = document.getElementById('market-custom-qty');
    if (customInput) {
      customInput.addEventListener('change', () => {
        this.marketQty = Math.max(1, Math.min(500, Math.floor(Number(customInput.value) || 10)));
        this.marketConfirmPending = false;
        this.renderBuilding(b);
      });
    }
    bind('market-execute', () => {
      const preview = TradingManager.previewTrade(g, this.marketAction, this.marketResource, this.marketQty);
      if (!preview.ok) {
        g.notify(preview.reason, 'warn', 1700);
        return;
      }
      if (this.marketQty >= 50 || preview.totalGold >= 15) {
        this.marketConfirmPending = true;
        this.renderBuilding(b);
      } else {
        g.executeTrade(this.marketAction, this.marketResource, this.marketQty);
      }
    });
    bind('market-confirm-yes', () => {
      this.marketConfirmPending = false;
      g.executeTrade(this.marketAction, this.marketResource, this.marketQty);
    });
    bind('market-confirm-no', () => {
      this.marketConfirmPending = false;
      this.renderBuilding(b);
    });
  }

  renderWorker(w) {
    const g = this.game;
    const info = getWorkerStatusInfo(w, g.buildings);
    this.el.innerHTML = `
      <div class="sel-top">
        <div class="sel-portrait"><img class="pixel-img" src="${this.sprites.icons.worker}" alt="${w.name}" /></div>
        <div class="sel-meta">
          <div class="sel-title-row">
            <h3 class="sel-name">${w.name}</h3>
            <button type="button" class="item-info-button sel-info-button" data-info-kind="worker" data-info-id="worker" aria-label="More about workers">!</button>
            <span class="sel-sub">${info.status}</span>
          </div>
          <div class="sel-worker-strip" style="margin-top:4px">
            <span class="worker-chip"><img class="pixel-img" src="${this.sprites.icons.hammer}" alt="" />${info.task}</span>
            <span class="worker-chip">Dest: ${info.dest}</span>
          </div>
        </div>
      </div>
      <div class="sel-actions">
        <button type="button" class="wood-btn royal small" id="w-assign">Assign Job</button>
        <button type="button" class="wood-btn small" id="w-cancel" ${info.busy ? '' : 'disabled'}>Cancel Task</button>
        <button type="button" class="wood-btn small" id="w-list">All Workers</button>
        <button type="button" class="wood-btn small" id="sel-close">Close</button>
      </div>
    `;
    this.el.classList.remove('is-hidden');

    document.getElementById('w-assign').addEventListener('click', () => g.assignWorkerToNearestJob(w.id));
    document.getElementById('w-cancel').addEventListener('click', () => g.cancelWorkerTask(w.id));
    document.getElementById('w-list').addEventListener('click', () => g.ui.toggleSheet('workers'));
    document.getElementById('sel-close').addEventListener('click', () => g.clearSelection());
  }

  renderSoldiers(selectedUnits) {
    const g = this.game;
    const first = selectedUnits[0];
    const totalHp = selectedUnits.reduce((s, u) => s + u.hp, 0);
    const totalMax = selectedUnits.reduce((s, u) => s + u.maxHp, 0);
    const hpPct = Math.round((totalHp / totalMax) * 100);
    const hpClass = hpPct < 30 ? 'is-low' : hpPct < 60 ? 'is-mid' : '';
    const isSingleKing = selectedUnits.length === 1 && first.type === 'king';
    const isSingleGuard = selectedUnits.length === 1 && first.type === 'royal_guard';
    const label = selectedUnits.length === 1 ? first.name : `${selectedUnits.length} Soldiers`;

    let statusText = '';
    let extraHtml = '';
    if (isSingleKing) {
      const escortCount = g.units.filter((u) => u.type === 'royal_guard' && u.hp > 0).length;
      statusText = getSoldierStatus(first);
      extraHtml = `
        <div class="sel-worker-strip">
          <span class="worker-chip">DMG <strong>${first.damage}</strong></span>
          <span class="worker-chip">DEF <strong>${first.defense || 0}</strong></span>
          <span class="worker-chip">Escort: <strong>${escortCount} Guards</strong></span>
          <span class="worker-chip">Defeat if the King falls</span>
        </div>
      `;
    } else if (isSingleGuard) {
      statusText = 'Protecting the King';
      extraHtml = `
        <div class="sel-worker-strip">
          <span class="worker-chip">DMG <strong>${first.damage}</strong></span>
          <span class="worker-chip">DEF <strong>${first.defense || 0}</strong></span>
          <span class="worker-chip">Role: <strong>Royal Bodyguard</strong></span>
        </div>
      `;
    } else if (selectedUnits.length === 1) {
      statusText = `${getSoldierStatus(first)} · DMG ${first.damage} · DEF ${first.defense || 0}`;
    } else {
      const counts = [];
      const nKing = selectedUnits.filter((u) => u.type === 'king').length;
      const nGuard = selectedUnits.filter((u) => u.type === 'royal_guard').length;
      const nElite = selectedUnits.filter((u) => u.type === 'elite_swordsman').length;
      const nSword = selectedUnits.filter((u) => u.type === 'swordsman').length;
      const nArcher = selectedUnits.filter((u) => u.type === 'archer').length;
      if (nKing) counts.push('King');
      if (nGuard) counts.push(`${nGuard} Grd`);
      if (nElite) counts.push(`${nElite} Elt`);
      if (nSword) counts.push(`${nSword} Swd`);
      if (nArcher) counts.push(`${nArcher} Arc`);
      statusText = counts.join(' · ');
    }

    this.el.innerHTML = `
      <div class="sel-top">
        <div class="sel-portrait"><img class="pixel-img" src="${this.sprites.icons[first.type] || this.sprites.icons.swordsman}" alt="${label}" /></div>
        <div class="sel-meta">
          <div class="sel-title-row">
            <h3 class="sel-name">${label}${isSingleKing ? ' · Sovereign' : isSingleGuard ? ' · Elite' : ''}</h3>
            <button type="button" class="item-info-button sel-info-button" data-info-kind="unit" data-info-id="${first.type}" aria-label="More about ${first.name}">!</button>
            <span class="sel-sub">${statusText}</span>
          </div>
          <div class="hp-bar-wrap">
            <div class="hp-bar-fill ${hpClass}" style="width:${hpPct}%"></div>
            <span class="hp-bar-label">HP ${Math.round(totalHp)} / ${totalMax}</span>
          </div>
        </div>
      </div>
      ${extraHtml}
      <div class="sel-actions">
        <button type="button" class="wood-btn small" id="sel-cmd-move"><img class="btn-icon pixel-img" src="${this.sprites.icons.move}" alt="" />Move</button>
        <button type="button" class="wood-btn royal small" id="sel-cmd-attack"><img class="btn-icon pixel-img" src="${this.sprites.icons.attack}" alt="" />Attack</button>
        <button type="button" class="wood-btn small" id="sel-cmd-stop"><img class="btn-icon pixel-img" src="${this.sprites.icons.stop}" alt="" />Stop</button>
        <button type="button" class="wood-btn small" id="sel-guard"><img class="btn-icon pixel-img" src="${this.sprites.icons.shield}" alt="" />Return</button>
        <button type="button" class="wood-btn small" id="sel-deselect">Close</button>
      </div>
    `;
    this.el.classList.remove('is-hidden');

    document.getElementById('sel-cmd-move').addEventListener('click', () => g.setCommandMode(COMMAND_MODES.MOVE));
    document.getElementById('sel-cmd-attack').addEventListener('click', () => g.setCommandMode(COMMAND_MODES.ATTACK));
    document.getElementById('sel-cmd-stop').addEventListener('click', () => g.stopSelectedSoldiers());
    document.getElementById('sel-guard').addEventListener('click', () => g.rallyToKeep());
    document.getElementById('sel-deselect').addEventListener('click', () => g.clearSelection());
  }

  updateBarsOnly() {
    const fill = this.el.querySelector('.hp-bar-fill');
    const label = this.el.querySelector('.hp-bar-label');
    const g = this.game;

    const selectedB = g.selectedBuildingId
      ? g.buildings.find((b) => b.id === g.selectedBuildingId && b.hp > 0)
      : null;

    if (selectedB && fill && label) {
      const def = BUILDING_DEFS[selectedB.type];
      if (!selectedB.built) {
        const stage = getConstructionStage(selectedB);
        fill.style.width = `${stage.pct}%`;
        fill.className = 'hp-bar-fill is-build';
        label.textContent = `${stage.label} · ${stage.pct}%`;
        const elStage = document.getElementById('sel-constr-stage');
        const elW = document.getElementById('sel-constr-workers');
        const elEta = document.getElementById('sel-constr-eta');
        const assigned = countWorkersOnBuilding(g.workers, selectedB.id, false);
        const active = countWorkersOnBuilding(g.workers, selectedB.id, true);
        if (elStage) elStage.textContent = stage.label;
        if (elW) elW.textContent = `${assigned}/${def.maxWorkers || 3}`;
        if (elEta) {
          const eff = getWorkerEfficiency(active);
          const remaining = Math.max(0, selectedB.buildTime - selectedB.buildProgress);
          elEta.textContent =
            eff > 0 ? `${Math.ceil(remaining / eff)}s left` : assigned > 0 ? 'Walking...' : 'Waiting';
        }
      } else {
        const pct = Math.round((selectedB.hp / selectedB.maxHp) * 100);
        fill.style.width = `${pct}%`;
        fill.className = `hp-bar-fill ${pct < 30 ? 'is-low' : pct < 60 ? 'is-mid' : ''}`;
        label.textContent = `HP ${Math.round(selectedB.hp)} / ${selectedB.maxHp}`;

        if (selectedB.type === 'keep') {
          const wSum = getWorkerSummary(g.workers);
          const popCap = computePopulationCap(g.buildings);
          const popUsed = g.getPopulationUsed();
          const set = (id, v) => { const n = document.getElementById(id); if (n) n.textContent = v; };
          set('kw-pop', `${popUsed}/${popCap}`);
          set('kw-total', wSum.total);
          set('kw-free', wSum.available);
          set('kw-build', wSum.employed);
          const qPctEl = document.getElementById('kw-queue-pct');
          const qFillEl = document.getElementById('kw-queue-fill');
          if (qPctEl && qFillEl && selectedB.trainQueue.length > 0) {
            const qp = Math.min(100, Math.round((selectedB.trainProgress / WORKER_CONFIG.trainTime) * 100));
            qPctEl.textContent = `${qp}%`;
            qFillEl.style.width = `${qp}%`;
          }
        } else if (selectedB.hp < selectedB.maxHp) {
          const repStatusEl = document.getElementById('sel-repair-status');
          if (repStatusEl) {
            const repActive = countWorkersOnBuilding(g.workers, selectedB.id, true);
            const repAssigned = countWorkersOnBuilding(g.workers, selectedB.id, false);
            repStatusEl.textContent =
              repActive > 0 ? `Repairing (${repActive})` : `Worker assigned (${repAssigned})`;
          }
        }
      }
      return;
    }

    const selectedUnits = g.units.filter((u) => u.selected && u.hp > 0);
    if (selectedUnits.length > 0 && fill && label) {
      const totalHp = selectedUnits.reduce((s, u) => s + u.hp, 0);
      const totalMax = selectedUnits.reduce((s, u) => s + u.maxHp, 0);
      const pct = Math.round((totalHp / totalMax) * 100);
      fill.style.width = `${pct}%`;
      fill.className = `hp-bar-fill ${pct < 30 ? 'is-low' : pct < 60 ? 'is-mid' : ''}`;
      label.textContent = `HP ${Math.round(totalHp)} / ${totalMax}`;
    } else if (!g.selectedWorkerId) {
      this.hide();
    }
  }
}
