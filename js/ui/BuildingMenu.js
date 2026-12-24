// Crownhold — Categorized Medieval BuildingMenu & BuildingCard Component

import { BUILD_CATEGORIES, BUILD_ORDER, BUILDING_DEFS } from '../config.js';
import { getBuildingName, t } from '../i18n.js';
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
      economy: ic.woodcutter,
      storage: ic.stockpile,
      trade: ic.market,
      military: ic.barracks,
    };

    const tabsHtml = BUILD_CATEGORIES.map((cat) => {
      const lbl = t(`cat_${cat.id}`);
      return `<button type="button" class="cat-tab is-icon ${this.activeCategory === cat.id ? 'is-active' : ''}" data-cat="${cat.id}" data-tooltip="${lbl}" aria-label="${lbl}"><img class="pixel-img" src="${catIcons[cat.id] || ic.allGrid}" alt="" /></button>`;
    }).join('');

    const filteredIds = BUILD_ORDER.filter((id) => {
      if (this.activeCategory === 'all') return true;
      return BUILDING_DEFS[id].category === this.activeCategory;
    });

    const cardsHtml = filteredIds
      .map((id) => {
        const def = BUILDING_DEFS[id];
        const bName = getBuildingName(id, def.name);
        const canAfford = g.canAfford(def.cost);

        return `
          <article class="build-card is-art-only ${canAfford ? '' : 'is-unaffordable'}">
            <button type="button" class="build-card-action" data-build="${id}" data-tooltip="${bName}" aria-label="${bName}">
              <div class="build-card-art">
                <img class="pixel-img" src="${ic[id]}" alt="${bName}" />
              </div>
              <div class="cost-row">${renderCostChips(def.cost, g.resources, ic)}</div>
            </button>
            <button type="button" class="item-info-button" data-info-kind="building" data-info-id="${id}" data-tooltip="${bName}" aria-label="${bName}"><img class="pixel-img" src="${ic.info}" alt="" /></button>
          </article>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="cat-tab-row" role="tablist" aria-label="${t('buildings')}">${tabsHtml}</div>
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
