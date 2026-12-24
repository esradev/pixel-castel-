// Crownhold — ResourceBar & Cost Chip UI Component
// Reads live game state directly; zero duplicated resource calculations.

import { computePopulationCap } from '../buildings.js';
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
      const short = (resources[k] || 0) < val;
      return `<span class="cost-chip ${short ? 'is-short' : ''}"><img class="pixel-img" src="${icons[k]}" alt="${k}" />${val}${short ? '!' : ''}</span>`;
    })
    .join('');
}

export class ResourceBar {
  constructor(game, sprites, els) {
    this.game = game;
    this.sprites = sprites;
    this.els = els;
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
    const cap = StorageManager.getCapacities(g.buildings);

    if (this.els.resWood) this.els.resWood.textContent = Math.floor(g.resources.wood);
    if (this.els.resStone) this.els.resStone.textContent = Math.floor(g.resources.stone);
    if (this.els.resFood) this.els.resFood.textContent = Math.floor(g.resources.food);
    if (this.els.resGold) this.els.resGold.textContent = Math.floor(g.resources.gold);
    if (this.els.resPop) this.els.resPop.textContent = `${popUsed}/${popCap}`;

    for (const key of ['wood', 'stone', 'food', 'gold']) {
      const item = document.querySelector(`.res-item[data-res="${key}"]`);
      if (item) {
        item.classList.toggle('is-full', cap[key] > 0 && (g.resources[key] || 0) >= cap[key]);
      }
    }
    const popItem = document.querySelector('.res-item[data-res="pop"]');
    if (popItem) {
      popItem.classList.toggle('is-full', popUsed >= popCap);
    }

    if (this.els.btnSpeed) {
      this.els.btnSpeed.textContent = `${g.gameSpeed}x`;
      this.els.btnSpeed.classList.toggle('is-fast', g.gameSpeed > 1);
    }
  }
}
