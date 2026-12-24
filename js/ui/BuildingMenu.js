// Crownhold — Categorized Medieval BuildingMenu & BuildingCard Component

import { BUILD_CATEGORIES, BUILD_ORDER, BUILDING_DEFS } from '../config.js';
import { renderCostChips } from './ResourceBar.js';

export class BuildingMenu {
  constructor(game, sprites) {
    this.game = game;
    this.sprites = sprites;
    this.activeCategory = 'all';
  }

  render(container, onRerender) {
    const g = this.game;

    const ic = this.sprites.icons;
    const catIcons = {
      all: ic.allGrid,
      residential: ic.house,
      economy: ic.axe,
      storage: ic.chest,
      trade: ic.market,
      military: ic.swordsman,
    };

    const tabsHtml = BUILD_CATEGORIES.map(
      (cat) =>
        `<button type="button" class="cat-tab is-icon ${this.activeCategory === cat.id ? 'is-active' : ''}" data-cat="${cat.id}" data-tooltip="${cat.label}" aria-label="${cat.label}"><img class="pixel-img" src="${catIcons[cat.id] || ic.allGrid}" alt="" /></button>`
    ).join('');

    const filteredIds = BUILD_ORDER.filter((id) => {
      if (this.activeCategory === 'all') return true;
      return BUILDING_DEFS[id].category === this.activeCategory;
    });

    const cardsHtml = filteredIds
      .map((id) => {
        const def = BUILDING_DEFS[id];
        const canAfford = g.canAfford(def.cost);
        const badges = [];
        if (def.requiredWorkers > 0) {
          badges.push(`<span class="ctx-meta-chip" data-tooltip="Workers"><img class="pixel-img" src="${ic.worker}" alt="" />${def.requiredWorkers}</span>`);
        }
        if (def.popBonus > 0) {
          badges.push(`<span class="ctx-meta-chip" data-tooltip="Population"><img class="pixel-img" src="${ic.pop}" alt="" />+${def.popBonus}</span>`);
        }
        if (id === 'woodcutter') badges.push(`<span class="ctx-meta-chip" data-tooltip="Forest"><img class="pixel-img" src="${ic.tree}" alt="" /></span>`);
        if (id === 'quarry') badges.push(`<span class="ctx-meta-chip" data-tooltip="Stone Deposit"><img class="pixel-img" src="${ic.depositStone}" alt="" /></span>`);
        if (id === 'gold_mine') badges.push(`<span class="ctx-meta-chip" data-tooltip="Gold Deposit"><img class="pixel-img" src="${ic.depositGold}" alt="" /></span>`);
        if (id === 'stockpile' || id === 'granary') badges.push(`<span class="ctx-meta-chip" data-tooltip="Storage"><img class="pixel-img" src="${ic.chest}" alt="" /></span>`);

        return `
          <article class="build-card ${canAfford ? '' : 'is-unaffordable'}">
            <button type="button" class="build-card-action" data-build="${id}" data-tooltip="${def.name}" aria-label="${def.name}">
              <div class="build-card-top">
                <div class="build-card-art">
                  <img class="pixel-img" src="${ic[id]}" alt="${def.name}" />
                </div>
                <span class="ctx-state-dot ${canAfford ? 'is-ok' : 'is-short'}">
                  <img class="pixel-img" src="${canAfford ? ic.check : ic.blocked}" alt="" />
                </span>
              </div>
              <div class="ctx-card-meta">${badges.join('')}</div>
              <div class="cost-row">${renderCostChips(def.cost, g.resources, ic)}</div>
            </button>
            <button type="button" class="item-info-button" data-info-kind="building" data-info-id="${id}" data-tooltip="${def.name}" aria-label="${def.name}"><img class="pixel-img" src="${ic.info}" alt="" /></button>
          </article>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="cat-tab-row" role="tablist" aria-label="Categories">${tabsHtml}</div>
      <div class="card-scroller">${cardsHtml}</div>
    `;

    container.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeCategory = btn.getAttribute('data-cat');
        onRerender();
      });
    });

    container.querySelectorAll('[data-build]').forEach((btn) => {
      btn.addEventListener('click', () => {
        g.enterPlacementMode(btn.getAttribute('data-build'));
      });
    });
  }
}
