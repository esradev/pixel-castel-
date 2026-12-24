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

    const tabsHtml = BUILD_CATEGORIES.map(
      (cat) =>
        `<button type="button" class="cat-tab ${this.activeCategory === cat.id ? 'is-active' : ''}" data-cat="${cat.id}">${cat.label}</button>`
    ).join('');

    const filteredIds = BUILD_ORDER.filter((id) => {
      if (this.activeCategory === 'all') return true;
      return BUILDING_DEFS[id].category === this.activeCategory;
    });

    const cardsHtml = filteredIds
      .map((id) => {
        const def = BUILDING_DEFS[id];
        const canAfford = g.canAfford(def.cost);
        const footprint = `${def.width}x${def.height}`;
        const metaLine = [
          def.productionInfo || '',
          def.placementReq ? `Req: ${def.placementReq}` : '',
        ]
          .filter(Boolean)
          .join(' · ');
        return `
          <article class="build-card ${canAfford ? '' : 'is-unaffordable'}">
            <button type="button" class="build-card-action" data-build="${id}" title="${def.name} (${footprint})">
              <div class="build-card-top">
              <div class="build-card-art">
                <img class="pixel-img" src="${this.sprites.icons[id]}" alt="${def.name}" />
              </div>
              <div class="build-card-status ${canAfford ? 'is-ready' : 'is-short'}">
                ${canAfford ? 'Ready' : 'Low'}
              </div>
              </div>
              <div class="build-card-name">${def.name} <span class="build-footprint">${footprint}</span></div>
              <div class="build-card-desc">${def.description}</div>
              ${metaLine ? `<div class="build-card-req">${metaLine}</div>` : ''}
              <div class="cost-row">${renderCostChips(def.cost, g.resources, this.sprites.icons)}</div>
            </button>
            <button type="button" class="item-info-button" data-info-kind="building" data-info-id="${id}" aria-label="More about ${def.name}" title="More information">!</button>
          </article>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="cat-tab-row" role="tablist" aria-label="Building categories">${tabsHtml}</div>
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
