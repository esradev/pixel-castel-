// Crownhold — Contextual, Icon-First SelectionPanel Component
// Playable without reading: large pixel-art icons, progress/storage bars, state symbols,
// and only the actions each selected entity truly supports.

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
import { WORKER_STATE } from '../sim/simulation.js';
import {
  PRODUCTION_TABLES,
  StorageManager,
  TRADE_PRICES,
  TRADE_QUANTITIES,
  TRADE_RESOURCES,
  TradingManager,
  WorkplaceManager,
} from '../economy.js';
import {
  getBuildingName,
  getNodeName,
  getResourceName,
  getStatusLabel,
  getUnitName,
  t,
  translateDynamicText,
} from '../i18n.js';
import { renderCostChips } from './ResourceBar.js';

function getWorkerTaskIconKey(w, buildings) {
  if (w.carrying && w.carrying.amount > 0) return 'box';
  if (w.state === WORKER_STATE.CONSTRUCTING || w.taskPhase === 'build') return 'hammer';
  if (w.state === WORKER_STATE.REPAIRING || w.taskPhase === 'repair') return 'repair';
  if (w.state === WORKER_STATE.TRANSPORTING) return 'box';
  if (w.state === WORKER_STATE.RETURNING) return 'returnHome';
  if (w.workplaceId) {
    const wp = buildings.find((b) => b.id === w.workplaceId);
    if (wp) {
      if (wp.type === 'woodcutter') return 'axe';
      if (wp.type === 'quarry' || wp.type === 'gold_mine') return 'pickaxe';
      if (wp.type === 'farm') return 'wheat';
    }
  }
  if (w.state === WORKER_STATE.GATHERING) {
    if (w.targetResource === 'wood') return 'axe';
    if (w.targetResource === 'stone' || w.targetResource === 'gold') return 'pickaxe';
    if (w.targetResource === 'food') return 'wheat';
  }
  if (w.state === WORKER_STATE.MOVING) return 'move';
  return 'worker';
}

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
    if (g.selectedDeposit) {
      this.renderDeposit(g.selectedDeposit);
      return;
    }
    if (selectedUnits.length > 0) {
      this.renderSoldiers(selectedUnits);
      return;
    }
    this.hide();
  }

  renderHeader(iconSrc, name, extraBadgeHtml, barHtml, infoAttrs = '') {
    const ic = this.sprites.icons;
    return `
      <div class="sel-top">
        <div class="sel-portrait" data-tooltip="${name}"><img class="pixel-img" src="${iconSrc}" alt="${name}" />${extraBadgeHtml || ''}</div>
        <div class="sel-meta">
          <div class="sel-title-row">
            <h3 class="sel-name">${name}</h3>
            ${infoAttrs ? `<button type="button" class="item-info-button sel-info-button" ${infoAttrs} data-tooltip="${name}" aria-label="${name}"><img class="pixel-img" src="${ic.info}" alt="" /></button>` : ''}
            <button type="button" class="ctx-close-btn sel-close-icon" id="sel-close" data-tooltip="${t('close')}" aria-label="${t('close')}">
              <img class="pixel-img" src="${ic.close}" alt="" />
            </button>
          </div>
          ${barHtml || ''}
        </div>
      </div>
    `;
  }

  actionBtn(id, iconKey, label, cls = '', disabled = false) {
    const ic = this.sprites.icons;
    return `
      <button type="button" class="sel-icon-btn is-icon-only ${cls}" id="${id}" ${disabled ? 'disabled' : ''} data-tooltip="${label}" aria-label="${label}">
        <img class="pixel-img" src="${ic[iconKey] || ic.worker}" alt="" />
      </button>
    `;
  }

  renderDeposit(dep) {
    const g = this.game;
    const info = g.world.getNodeInfo(dep.tx, dep.ty);
    if (!info) {
      this.hide();
      return;
    }
    const ic = this.sprites.icons;
    const pct = info.maxReserve > 0 ? Math.round((info.reserve / info.maxReserve) * 100) : 0;
    const gatherers = g.workers.filter(
      (w) => w.targetDeposit && w.targetDeposit.tx === dep.tx && w.targetDeposit.ty === dep.ty
    );
    const resIconKey = info.resource === 'wood' ? 'tree' : info.resource === 'stone' ? 'depositStone' : 'depositGold';
    const condIcon = info.reserve > 0 ? ic.check : ic.blocked;
    const gatherHtml = gatherers.length > 0
      ? gatherers.map(() => `<span class="worker-chip"><img class="pixel-img" src="${ic.worker}" alt="" /></span>`).join('')
      : `<span class="worker-chip is-muted"><img class="pixel-img" src="${ic.worker}" alt="" />0</span>`;

    const barHtml = `
      <div class="hp-bar-wrap">
        <div class="hp-bar-fill ${pct < 25 ? 'is-low' : pct < 55 ? 'is-mid' : ''}" style="width:${pct}%"></div>
        <span class="hp-bar-label">${info.reserve} / ${info.maxReserve}</span>
      </div>
    `;

    const depTitle = getNodeName(info.typeId || info.type || info.id || '', info.name);
    this.el.innerHTML = `
      ${this.renderHeader(ic[resIconKey] || ic[info.resource], depTitle, `<img class="sel-portrait-badge pixel-img" src="${condIcon}" alt="" />`, barHtml)}
      <div class="sel-worker-strip">
        <span class="worker-chip"><img class="pixel-img" src="${ic[info.resource]}" alt="" /><strong>${info.reserve}</strong></span>
        ${gatherHtml}
      </div>
    `;
    this.el.classList.remove('is-hidden');
    const closeBtn = document.getElementById('sel-close');
    if (closeBtn) closeBtn.addEventListener('click', () => g.clearSelection());
  }

  renderBuilding(b) {
    const g = this.game;
    const ic = this.sprites.icons;
    const def = BUILDING_DEFS[b.type];
    const hpPct = Math.round((b.hp / b.maxHp) * 100);
    const hpClass = !b.built ? 'is-build' : hpPct < 30 ? 'is-low' : hpPct < 60 ? 'is-mid' : '';
    const stage = !b.built ? getConstructionStage(b) : null;
    const barLabel = !b.built ? `${stage.pct}%` : `${Math.round(b.hp)} / ${b.maxHp}`;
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
      const etaText = eff > 0 ? `${Math.ceil(remaining / eff)}s` : '—';
      extraHtml = `
        <div class="sel-worker-strip">
          <span class="worker-chip"><img class="pixel-img" src="${ic.hammer}" alt="" /><strong id="sel-constr-stage">${stage.pct}%</strong></span>
          <span class="worker-chip"><img class="pixel-img" src="${ic.worker}" alt="" /><strong id="sel-constr-workers">${assigned}/${maxW}</strong></span>
          <span class="worker-chip" id="sel-constr-eta">${etaText}</span>
        </div>
      `;
      actions += this.actionBtn('sel-demolish', 'demolish', t('cancel'), 'is-danger');
    } else {
      // 2. Completed Buildings (only actions each building truly supports)
      if (b.type === 'keep') {
        const wSum = getWorkerSummary(g.workers);
        const popCap = computePopulationCap(g.buildings);
        const popUsed = g.getPopulationUsed();
        const cap = StorageManager.getCapacities(g.buildings);
        const qCount = b.trainQueue.length;
        const qPct = qCount > 0 ? Math.min(100, Math.round((b.trainProgress / WORKER_CONFIG.trainTime) * 100)) : 0;

        extraHtml = `
          <div class="sel-stat-grid">
            <span class="worker-chip"><img class="pixel-img" src="${ic.pop}" alt="" /><strong id="kw-pop">${popUsed}/${popCap}</strong></span>
            <span class="worker-chip"><img class="pixel-img" src="${ic.worker}" alt="" /><strong id="kw-total">${wSum.total}</strong></span>
            <span class="worker-chip"><img class="pixel-img" src="${ic.check}" alt="" /><strong id="kw-free">${wSum.available}</strong></span>
            <span class="worker-chip"><img class="pixel-img" src="${ic.chest}" alt="" /><strong>${Math.floor(g.resources.wood)}/${cap.wood}</strong></span>
          </div>
          ${
            qCount > 0
              ? `<div class="queue-strip"><img class="pixel-img" src="${ic.worker}" alt="" /><strong>${qCount}</strong><span id="kw-queue-pct">${qPct}%</span><div class="queue-mini-bar"><div class="queue-mini-fill" id="kw-queue-fill" style="width:${qPct}%"></div></div></div>`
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
          <button type="button" class="sel-icon-btn is-royal" id="sel-recruit-worker" data-tooltip="${t('recruitWorker')}" aria-label="${t('recruitWorker')}" ${canRecruit ? '' : 'disabled'}>
            <img class="pixel-img" src="${ic.worker}" alt="" />
            <span class="sel-cost-mini">${renderCostChips(WORKER_CONFIG.cost, g.resources, ic)}</span>
          </button>
          ${this.actionBtn('sel-toggle-autorepair', 'autoRepair', g.autoRepairEnabled ? t('autoRepairOn') : t('autoRepairOff'), g.autoRepairEnabled ? 'is-royal is-active' : '')}
          ${this.actionBtn('sel-open-workers', 'pop', t('workers'))}
        `;
      } else if (b.type === 'house') {
        extraHtml = `
          <div class="sel-worker-strip">
            <span class="worker-chip" data-tooltip="${t('pop')}"><img class="pixel-img" src="${ic.pop}" alt="" /><strong>+${def.popBonus}</strong></span>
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
        const warnTextRaw = status ? status.warning : b.econWarning;
        const warnText = warnTextRaw ? translateDynamicText(warnTextRaw) : '';
        const resIcon = ic[table.resource] || ic.wood;
        const depIconKey = b.type === 'woodcutter' ? 'tree' : b.type === 'quarry' ? 'depositStone' : b.type === 'gold_mine' ? 'depositGold' : 'wheat';
        const rateStr = `${Number.isInteger(activeRate) ? activeRate : activeRate.toFixed(1)}${t('perMinShort')}`;
        const workerDots = Array.from({ length: maxW }, (_, i) => {
          const filled = i < assignedList.length;
          return `<span class="wp-slot-dot ${filled ? 'is-filled' : ''}"><img class="pixel-img" src="${ic.worker}" alt="" /></span>`;
        }).join('');

        extraHtml = `
          <div class="sel-worker-strip">
            <div class="wp-slot-row" data-tooltip="${t('workersCount', { cur: assignedList.length, max: maxW })}">${workerDots}</div>
            <span class="worker-chip" data-tooltip="${t('outputRate')}"><img class="pixel-img" src="${resIcon}" alt="" /><strong class="num-ltr">${rateStr}</strong></span>
            ${status && typeof status.deposits === 'number' ? `<span class="worker-chip" data-tooltip="${t('nearbyDeposits')}"><img class="pixel-img" src="${ic[depIconKey]}" alt="" /><strong>${status.deposits}</strong></span>` : ''}
          </div>
          ${warnText ? `<div class="econ-warn-bar" data-tooltip="${warnText}"><img class="pixel-img" src="${ic.warn}" alt="" />${warnText}</div>` : ''}
        `;
        actions += this.actionBtn('sel-wp-assign', 'plus', t('assignWorker'), 'is-royal', !(assignedList.length < maxW && freeWorkers.length > 0));
        actions += this.actionBtn('sel-wp-remove', 'minus', t('removeWorker'), '', !(assignedList.length > 0));
      } else if (b.type === 'stockpile' || b.type === 'granary') {
        const cap = StorageManager.getCapacities(g.buildings);
        const keys = b.type === 'stockpile' ? ['wood', 'stone'] : ['food'];
        const barsHtml = keys
          .map((k) => {
            const cur = Math.floor(g.resources[k] || 0);
            const max = Math.max(1, cap[k] || 1);
            const pct = Math.min(100, Math.round((cur / max) * 100));
            return `
              <div class="storage-row">
                <div class="storage-row-head">
                  <span><img class="pixel-img" src="${ic[k]}" alt="" /></span>
                  <strong>${cur} / ${max}</strong>
                </div>
                <div class="storage-bar"><div class="storage-bar-fill ${pct >= 95 ? 'is-full' : pct >= 75 ? 'is-high' : ''}" style="width:${pct}%"></div></div>
              </div>
            `;
          })
          .join('');
        extraHtml = `<div class="storage-box">${barsHtml}</div>`;
      } else if (b.type === 'market') {
        const preview = TradingManager.previewTrade(g, this.marketAction, this.marketResource, this.marketQty);
        const curGold = Math.floor(g.resources.gold || 0);
        const resTabs = TRADE_RESOURCES.map((r) => {
          const p = TRADE_PRICES[r];
          const price = this.marketAction === 'buy' ? `${p.buy}` : `${p.sell}`;
          return `<button type="button" class="trade-chip ${this.marketResource === r ? 'is-active' : ''}" data-trade-res="${r}">
            <img class="pixel-img" src="${ic[r]}" alt="${r}" />${price}<img class="mini-gold pixel-img" src="${ic.gold}" alt="" />
          </button>`;
        }).join('');
        const qtyBtns = TRADE_QUANTITIES.map(
          (q) => `<button type="button" class="trade-qty ${this.marketQty === q ? 'is-active' : ''}" data-trade-qty="${q}">${q}</button>`
        ).join('');
        extraHtml = `
          <div class="market-ui">
            <div class="market-mode-row">
              <button type="button" class="trade-tab is-icon ${this.marketAction === 'buy' ? 'is-active is-buy' : ''}" data-trade-act="buy" data-tooltip="${t('buy')}" aria-label="${t('buy')}">
                <img class="pixel-img" src="${ic.buyIcon}" alt="" />
              </button>
              <button type="button" class="trade-tab is-icon ${this.marketAction === 'sell' ? 'is-active is-sell' : ''}" data-trade-act="sell" data-tooltip="${t('sell')}" aria-label="${t('sell')}">
                <img class="pixel-img" src="${ic.sellIcon}" alt="" />
              </button>
              <span class="market-gold" data-tooltip="${t('gold')}"><img class="pixel-img" src="${ic.gold}" alt="" /><span class="num-ltr">${curGold}</span></span>
            </div>
            <div class="market-res-row">${resTabs}</div>
            <div class="market-qty-row">${qtyBtns}</div>
          </div>
        `;
        if (this.marketConfirmPending && preview.ok) {
          actions += this.actionBtn('market-confirm-yes', 'check', `${t('confirm')} (${preview.totalGold})`, 'is-royal');
          actions += this.actionBtn('market-confirm-no', 'close', t('cancel'));
        } else {
          const tradeTip = t('tradeAction', {
            action: this.marketAction === 'buy' ? t('buy') : t('sell'),
            qty: this.marketQty,
            resource: getResourceName(this.marketResource),
          });
          actions += `
            <button type="button" class="sel-icon-btn is-royal" id="market-execute" data-tooltip="${tradeTip}" aria-label="${tradeTip}" ${preview.ok ? '' : 'disabled'}>
              <img class="pixel-img" src="${this.marketAction === 'buy' ? ic.buyIcon : ic.sellIcon}" alt="" />
              <span class="sel-cost-mini num-ltr"><img class="pixel-img" src="${ic[this.marketResource]}" alt="" />${this.marketQty} · ${preview.totalGold}<img class="pixel-img" src="${ic.gold}" alt="" /></span>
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
            <span class="worker-chip"><img class="pixel-img" src="${ic.pop}" alt="" /><strong>${popUsed}/${popCap}</strong></span>
            ${qCount > 0 ? `<div class="queue-strip" style="margin:0;flex:1"><img class="pixel-img" src="${ic[b.trainQueue[0]] || ic.swordsman}" alt="" /><strong>${qCount}</strong><div class="queue-mini-bar"><div class="queue-mini-fill" style="width:${qPct}%"></div></div></div>` : ''}
          </div>
        `;
        const recruits = [
          { id: 'sel-train-sword', type: 'swordsman', enabled: !popFull && g.canAfford(UNIT_DEFS.swordsman.cost) },
          { id: 'sel-train-archer', type: 'archer', enabled: !popFull && g.canAfford(UNIT_DEFS.archer.cost) },
          { id: 'sel-train-elite', type: 'elite_swordsman', enabled: !popFull && g.canAfford(UNIT_DEFS.elite_swordsman.cost) },
          { id: 'sel-train-guard', type: 'royal_guard', enabled: g.canAfford(UNIT_DEFS.royal_guard.cost) },
        ];
        actions += recruits
          .map((r) => {
            const uName = getUnitName(r.type, UNIT_DEFS[r.type].name);
            return `
            <div class="recruit-wrap">
              <button type="button" class="sel-icon-btn is-recruit ${r.enabled ? 'is-royal' : ''}" id="${r.id}" data-tooltip="${uName}" aria-label="${uName}" ${r.enabled ? '' : 'disabled'}>
                <img class="pixel-img" src="${ic[r.type] || ic.swordsman}" alt="${uName}" />
                <span class="sel-cost-mini">${renderCostChips(UNIT_DEFS[r.type].cost, g.resources, ic)}</span>
              </button>
              <button type="button" class="item-info-button recruit-info" data-info-kind="unit" data-info-id="${r.type}" data-tooltip="${uName}" aria-label="${uName}"><img class="pixel-img" src="${ic.info}" alt="" /></button>
            </div>
          `;
          })
          .join('');
      } else if (b.type === 'watchtower') {
        extraHtml = `
          <div class="sel-worker-strip">
            <span class="worker-chip"><img class="pixel-img" src="${ic.attack}" alt="" /><strong>${def.attackDamage}</strong></span>
            <span class="worker-chip"><img class="pixel-img" src="${ic.patrol}" alt="" /><strong>${Math.round(def.attackRange / 32)}</strong></span>
          </div>
        `;
      } else if (b.type === 'wall') {
        extraHtml = `
          <div class="sel-worker-strip">
            <span class="worker-chip"><img class="pixel-img" src="${ic.shield}" alt="" /><strong>${b.maxHp}</strong></span>
          </div>
        `;
      }

      // Repair button appears ONLY when the building is damaged
      if (b.hp < b.maxHp) {
        const repAssigned = countWorkersOnBuilding(g.workers, b.id, false);
        const repActive = countWorkersOnBuilding(g.workers, b.id, true);
        const alreadyRepairing = b.repairRequested || (g.autoRepairEnabled && repAssigned > 0);
        if (alreadyRepairing) {
          actions += `<button type="button" class="sel-icon-btn is-icon-only is-active" id="sel-repair" data-tooltip="${t('repairing')}" aria-label="${t('repairing')}" disabled><img class="pixel-img" src="${ic.repair}" alt="" /><span class="sel-badge-num" id="sel-repair-status">${repActive > 0 ? repActive : repAssigned}</span></button>`;
        } else {
          const repCost = computeRepairCost(b);
          const canRep = g.canAfford(repCost);
          actions += `
            <button type="button" class="sel-icon-btn ${canRep ? 'is-royal' : ''}" id="sel-repair" data-tooltip="${t('repair')}" aria-label="${t('repair')}" ${canRep ? '' : 'disabled'}>
              <img class="pixel-img" src="${ic.repair}" alt="" />
              <span class="sel-cost-mini">${renderCostChips(repCost, g.resources, ic)}</span>
            </button>
          `;
        }
      }

      // Demolish button (never on Keep)
      if (b.type !== 'keep') {
        actions += this.actionBtn('sel-demolish', 'demolish', t('demolish'), 'is-danger');
      }
    }

    const barHtml = `
      <div class="hp-bar-wrap">
        <div class="hp-bar-fill ${hpClass}" style="width:${barWidth}%"></div>
        <span class="hp-bar-label num-ltr">${barLabel}</span>
      </div>
    `;

    this.el.innerHTML = `
      ${this.renderHeader(ic[b.type], getBuildingName(b.type, b.name), '', barHtml, `data-info-kind="building" data-info-id="${b.type}"`)}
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
    const ic = this.sprites.icons;
    const info = getWorkerStatusInfo(w, g.buildings);
    const taskIconKey = getWorkerTaskIconKey(w, g.buildings);
    const wp = w.workplaceId ? g.buildings.find((b) => b.id === w.workplaceId) : null;
    const hasBuildSite = g.buildings.some((b) => !b.built && b.hp > 0);
    const hasDamaged = g.buildings.some((b) => b.built && b.hp < b.maxHp);
    const carryAmount = w.carrying && w.carrying.amount > 0 ? w.carrying.amount : 0;
    const carryRes = w.carrying ? w.carrying.resource : null;

    const statusBadge = `<img class="sel-portrait-badge pixel-img" src="${ic[taskIconKey] || ic.worker}" alt="" />`;

    const wStatus = getStatusLabel(info.status);
    const chipsHtml = `
      <div class="sel-worker-strip" style="margin-top:4px">
        <span class="worker-chip" data-tooltip="${wStatus}"><img class="pixel-img" src="${ic[taskIconKey] || ic.worker}" alt="" /></span>
        ${wp ? `<span class="worker-chip" data-tooltip="${getBuildingName(wp.type, wp.name)}"><img class="pixel-img" src="${ic[wp.type] || ic.keep}" alt="" /></span>` : ''}
        ${carryAmount > 0 && carryRes ? `<span class="worker-chip" data-tooltip="${t('carrying', { amount: carryAmount })}"><img class="pixel-img" src="${ic.box}" alt="" /><img class="pixel-img" src="${ic[carryRes] || ic.wood}" alt="" /><strong>${carryAmount}</strong></span>` : ''}
      </div>
    `;

    let actions = '';
    actions += this.actionBtn('w-move', 'move', t('move'), 'is-royal');
    actions += this.actionBtn('w-assign', 'axe', t('gatherJob'));
    if (hasBuildSite) actions += this.actionBtn('w-build', 'hammer', t('build'));
    if (hasDamaged) actions += this.actionBtn('w-repair', 'repair', t('repair'));
    actions += this.actionBtn('w-cancel', 'stop', t('stop'), '', !info.busy);

    this.el.innerHTML = `
      ${this.renderHeader(ic.worker, w.name, statusBadge, chipsHtml, `data-info-kind="worker" data-info-id="worker"`)}
      <div class="sel-actions">${actions}</div>
    `;
    this.el.classList.remove('is-hidden');

    const bind = (id, fn) => {
      const node = document.getElementById(id);
      if (node) node.addEventListener('click', fn);
    };
    bind('w-move', () => g.setCommandMode(COMMAND_MODES.MOVE));
    bind('w-assign', () => g.assignWorkerToNearestJob(w.id));
    bind('w-build', () => g.assignWorkerToBuild(w.id));
    bind('w-repair', () => g.assignWorkerToRepair(w.id));
    bind('w-cancel', () => g.cancelWorkerTask(w.id));
    bind('sel-close', () => g.clearSelection());
  }

  renderSoldiers(selectedUnits) {
    const g = this.game;
    const ic = this.sprites.icons;
    const first = selectedUnits[0];
    const totalHp = selectedUnits.reduce((s, u) => s + u.hp, 0);
    const totalMax = selectedUnits.reduce((s, u) => s + u.maxHp, 0);
    const hpPct = Math.round((totalHp / totalMax) * 100);
    const hpClass = hpPct < 30 ? 'is-low' : hpPct < 60 ? 'is-mid' : '';
    const isSingleKing = selectedUnits.length === 1 && first.type === 'king';
    const isSingleGuard = selectedUnits.length === 1 && first.type === 'royal_guard';
    const label = selectedUnits.length === 1 ? first.name : `${selectedUnits.length}`;

    let badgeHtml = '';
    let extraHtml = '';

    if (isSingleKing) {
      const escortCount = g.units.filter((u) => u.type === 'royal_guard' && u.hp > 0).length;
      badgeHtml = `<img class="sel-portrait-badge pixel-img" src="${ic.crown}" alt="" />`;
      extraHtml = `
        <div class="sel-worker-strip">
          <span class="worker-chip" data-tooltip="${t('royalGuardEscort')}"><img class="pixel-img" src="${ic.royal_guard || ic.shield}" alt="" /><strong>${escortCount}</strong></span>
        </div>
      `;
    } else if (isSingleGuard) {
      const guardStatus = getStatusLabel(getSoldierStatus(first));
      badgeHtml = `<img class="sel-portrait-badge pixel-img" src="${ic.crown}" alt="" />`;
      extraHtml = `
        <div class="sel-worker-strip">
          <span class="worker-chip" data-tooltip="${guardStatus}"><img class="pixel-img" src="${ic.shield}" alt="" /></span>
        </div>
      `;
    } else if (selectedUnits.length > 1) {
      const types = ['king', 'royal_guard', 'elite_swordsman', 'swordsman', 'archer'];
      const pills = types
        .map((tKey) => {
          const n = selectedUnits.filter((u) => u.type === tKey).length;
          return n > 0 ? `<span class="worker-chip" data-tooltip="${getUnitName(tKey, UNIT_DEFS[tKey]?.name || tKey)}"><img class="pixel-img" src="${ic[tKey] || ic.swordsman}" alt="" /><strong>${n}</strong></span>` : '';
        })
        .filter(Boolean)
        .join('');
      extraHtml = `<div class="sel-worker-strip">${pills}</div>`;
    }

    const barHtml = `
      <div class="hp-bar-wrap">
        <div class="hp-bar-fill ${hpClass}" style="width:${hpPct}%"></div>
        <span class="hp-bar-label num-ltr">${Math.round(totalHp)} / ${totalMax}</span>
      </div>
    `;

    let actions = '';
    if (isSingleKing) {
      actions += this.actionBtn('sel-cmd-move', 'move', t('move'), 'is-royal');
      actions += this.actionBtn('sel-cmd-defend', 'shield', t('defend'));
      actions += this.actionBtn('sel-cmd-hold', 'hold', t('hold'));
      actions += this.actionBtn('sel-guard', 'protect', t('protectKeep'));
    } else {
      actions += this.actionBtn('sel-cmd-move', 'move', t('move'));
      actions += this.actionBtn('sel-cmd-attack', 'attack', t('attack'), 'is-royal');
      actions += this.actionBtn('sel-cmd-defend', 'shield', t('defend'));
      actions += this.actionBtn('sel-cmd-patrol', 'patrol', t('patrol'));
      actions += this.actionBtn('sel-cmd-hold', 'hold', t('hold'));
      actions += this.actionBtn('sel-cmd-stop', 'stop', t('stop'));
    }

    const unitTitle = selectedUnits.length === 1 ? getUnitName(first.type, first.name) : `${selectedUnits.length}`;
    this.el.innerHTML = `
      ${this.renderHeader(ic[first.type] || ic.swordsman, unitTitle, badgeHtml, barHtml, `data-info-kind="unit" data-info-id="${first.type}"`)}
      ${extraHtml}
      <div class="sel-actions">${actions}</div>
    `;
    this.el.classList.remove('is-hidden');

    const bind = (id, fn) => {
      const node = document.getElementById(id);
      if (node) node.addEventListener('click', fn);
    };
    bind('sel-cmd-move', () => g.setCommandMode(COMMAND_MODES.MOVE));
    bind('sel-cmd-attack', () => g.setCommandMode(COMMAND_MODES.ATTACK));
    bind('sel-cmd-defend', () => g.defendSelectedSoldiers());
    bind('sel-cmd-patrol', () => g.setCommandMode(COMMAND_MODES.PATROL));
    bind('sel-cmd-hold', () => g.holdSelectedSoldiers());
    bind('sel-cmd-stop', () => g.stopSelectedSoldiers());
    bind('sel-guard', () => g.rallyToKeep());
    bind('sel-close', () => g.clearSelection());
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
        label.textContent = `${stage.pct}%`;
        const elStage = document.getElementById('sel-constr-stage');
        const elW = document.getElementById('sel-constr-workers');
        const elEta = document.getElementById('sel-constr-eta');
        const assigned = countWorkersOnBuilding(g.workers, selectedB.id, false);
        const active = countWorkersOnBuilding(g.workers, selectedB.id, true);
        if (elStage) elStage.textContent = `${stage.pct}%`;
        if (elW) elW.textContent = `${assigned}/${def.maxWorkers || 3}`;
        if (elEta) {
          const eff = getWorkerEfficiency(active);
          const remaining = Math.max(0, selectedB.buildTime - selectedB.buildProgress);
          elEta.textContent = eff > 0 ? `${Math.ceil(remaining / eff)}s` : '—';
        }
      } else {
        const pct = Math.round((selectedB.hp / selectedB.maxHp) * 100);
        fill.style.width = `${pct}%`;
        fill.className = `hp-bar-fill ${pct < 30 ? 'is-low' : pct < 60 ? 'is-mid' : ''}`;
        label.textContent = `${Math.round(selectedB.hp)} / ${selectedB.maxHp}`;

        if (selectedB.type === 'keep') {
          const wSum = getWorkerSummary(g.workers);
          const popCap = computePopulationCap(g.buildings);
          const popUsed = g.getPopulationUsed();
          const set = (id, v) => { const n = document.getElementById(id); if (n) n.textContent = v; };
          set('kw-pop', `${popUsed}/${popCap}`);
          set('kw-total', wSum.total);
          set('kw-free', wSum.available);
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
            repStatusEl.textContent = String(repActive > 0 ? repActive : repAssigned);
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
      label.textContent = `${Math.round(totalHp)} / ${totalMax}`;
    } else if (g.selectedDeposit) {
      const info = g.world.getNodeInfo(g.selectedDeposit.tx, g.selectedDeposit.ty);
      if (info && fill && label) {
        const pct = info.maxReserve > 0 ? Math.round((info.reserve / info.maxReserve) * 100) : 0;
        fill.style.width = `${pct}%`;
        fill.className = `hp-bar-fill ${pct < 25 ? 'is-low' : pct < 55 ? 'is-mid' : ''}`;
        label.textContent = `${info.reserve} / ${info.maxReserve}`;
      }
    } else if (!g.selectedWorkerId) {
      this.hide();
    }
  }
}
