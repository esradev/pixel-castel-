// Crownhold — ResourceBar & Cost Chip UI Component
// Reads live game state directly; zero duplicated resource calculations.

import { computePopulationCap } from '../buildings.js';
import { getWorkerSummary } from '../workers.js';
import { StorageManager } from '../economy.js';

export function renderCostChips(cost, resources, icons) {
  const entries = [
    ['wood', cost.wood],
    ['stone', cost.stone],
    ['food', cost.food],
    ['gold', cost.gold],
  ].filter(([, val]) => val > 0);
  return entries
    .map(([k, val]) => {
      const short = (resources[k] || 0) < val ? 'is-short' : '';
      return `<span class="cost-chip ${short}"><img class="pixel-img" src="${icons[k]}" alt="${k}" />${val}</span>`;
    })
    .join('');
}

function fmtRate(val) {
  if (!val || val <= 0) return '';
  return `+${Number.isInteger(val) ? val : val.toFixed(1)}/m`;
}

export class ResourceBar {
  constructor(game, sprites, els) {
    this.game = game;
    this.sprites = sprites;
    this.els = els;
    this.expanded = false;
  }

  toggleExpand() {
    this.expanded = !this.expanded;
    if (this.els.resDetails) {
      this.els.resDetails.classList.toggle('is-hidden', !this.expanded);
    }
    this.sync();
  }

  flash(res, type) {
    const el = document.querySelector(`.res-item[data-res="${res}"]`);
    if (!el) return;
    const cls = type === 'gain' ? 'flash-gain' : 'flash-spend';
    el.classList.remove('flash-gain', 'flash-spend');
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), 280);
  }

  sync() {
    const g = this.game;
    const popCap = computePopulationCap(g.buildings);
    const popUsed = g.getPopulationUsed();
    const wSum = getWorkerSummary(g.workers);
    const milCount = g.units.filter((u) => u.team === 'player' && u.hp > 0).length;
    const cap = StorageManager.getCapacities(g.buildings);
    const rates = g.economy ? g.economy.getTotalRatesPerMin(g) : { wood: 0, stone: 0, food: 0, gold: 0 };
    const warnings = g.economy ? g.economy.getWarnings(g) : [];

    this.els.resWood.textContent = Math.floor(g.resources.wood);
    this.els.resStone.textContent = Math.floor(g.resources.stone);
    this.els.resFood.textContent = Math.floor(g.resources.food);
    this.els.resGold.textContent = Math.floor(g.resources.gold);

    const updateRate = (el, key) => {
      if (!el) return;
      const txt = fmtRate(rates[key]);
      el.textContent = txt;
      const parent = el.closest('.res-item');
      if (parent) {
        const isFull = cap[key] > 0 && (g.resources[key] || 0) >= cap[key];
        parent.classList.toggle('is-full', isFull);
      }
    };
    updateRate(this.els.rateWood, 'wood');
    updateRate(this.els.rateStone, 'stone');
    updateRate(this.els.rateFood, 'food');
    updateRate(this.els.rateGold, 'gold');

    if (this.els.resPop) this.els.resPop.textContent = `${popUsed}/${popCap}`;
    if (this.els.resWorkers) this.els.resWorkers.textContent = `${wSum.available}/${wSum.total}`;
    if (this.els.resMilitary) this.els.resMilitary.textContent = `${milCount}`;
    if (this.els.btnSpeed) {
      this.els.btnSpeed.textContent = `${g.gameSpeed}x`;
      this.els.btnSpeed.classList.toggle('is-fast', g.gameSpeed > 1);
    }

    if (this.els.resDetails && this.expanded) {
      const warnHtml = warnings.length > 0
        ? `<span class="res-detail-warn">${warnings.length} warning${warnings.length === 1 ? '' : 's'}</span>`
        : '';
      this.els.resDetails.innerHTML = `
        <span>Wood: <strong>${Math.floor(g.resources.wood)}/${cap.wood}</strong> ${rates.wood > 0 ? `(${fmtRate(rates.wood)})` : ''}</span>
        <span>Stone: <strong>${Math.floor(g.resources.stone)}/${cap.stone}</strong> ${rates.stone > 0 ? `(${fmtRate(rates.stone)})` : ''}</span>
        <span>Food: <strong>${Math.floor(g.resources.food)}/${cap.food}</strong> ${rates.food > 0 ? `(${fmtRate(rates.food)})` : ''}</span>
        <span>Gold: <strong>${Math.floor(g.resources.gold)}/${cap.gold}</strong> ${rates.gold > 0 ? `(${fmtRate(rates.gold)})` : ''}</span>
        <span>Pop: <strong>${popUsed}/${popCap}</strong></span>
        <span>Free Workers: <strong>${wSum.available}/${wSum.total}</strong></span>
        ${warnHtml}
      `;
    }
  }
}
