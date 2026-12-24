// Crownhold — Contextual Location Action Menu (Icon-First & Child-Friendly)
// Inspects terrain, nearby deposits, footprint legality, and affordability at the tapped tile.
// Never auto-constructs: choosing a building enters ghost placement mode pre-centered on the spot.

import { BUILD_ORDER, BUILDING_DEFS, TERRAIN, TILE_SIZE } from '../config.js';
import { getBuildingName, isRTL, t } from '../i18n.js';
import { renderCostChips } from './ResourceBar.js';

function checkTerrainAffordability(cost, resources) {
  if (!resources) return { affordable: true, missing: [] };
  const missing = [];
  for (const key of ['wood', 'stone', 'food', 'gold']) {
    const need = cost[key] || 0;
    if (need > 0 && (resources[key] || 0) < need) missing.push(key);
  }
  return { affordable: missing.length === 0, missing };
}

function scanNearbyContext(world, tx, ty, radius = 3) {
  let trees = 0;
  let stone = 0;
  let gold = 0;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const tile = world.getTile(tx + dx, ty + dy);
      if (tile === TERRAIN.TREE) trees++;
      else if (tile === TERRAIN.ROCK) stone++;
      else if (tile === TERRAIN.GOLD) gold++;
    }
  }
  return { trees, stone, gold };
}

/**
 * Pure helper evaluating which buildings are legally placeable near (tx, ty).
 * Filters out buildings whose terrain/deposit requirements fail, and flags
 * resource-blocked buildings as `affordable: false`.
 */
export function evaluateLocationActions(world, buildings, resources, tx, ty) {
  const centerTile = world.getTile(tx, ty);
  const nearby = scanNearbyContext(world, tx, ty, 3);
  const options = [];

  if (centerTile === TERRAIN.WATER) {
    return { nearby, options, isWater: true };
  }

  for (let i = 0; i < BUILD_ORDER.length; i++) {
    const id = BUILD_ORDER[i];
    const def = BUILDING_DEFS[id];
    if (!def || !def.buildable) continue;

    // Try direct tile first, then shifted 2x2 anchors so tapping near a resource edge still surfaces valid spots
    const offsets = def.width === 1 && def.height === 1
      ? [[0, 0]]
      : [[0, 0], [-1, 0], [0, -1], [-1, -1]];

    let validAnchor = null;
    for (let j = 0; j < offsets.length; j++) {
      const ax = tx + offsets[j][0];
      const ay = ty + offsets[j][1];
      const res = world.canPlaceBuilding(def, ax, ay, buildings, null);
      if (res.ok) {
        validAnchor = { tx: ax, ty: ay, count: res.count || 0 };
        break;
      }
    }

    if (!validAnchor) continue;

    const { affordable, missing } = checkTerrainAffordability(def.cost, resources);
    let priority = 0;
    if (id === 'woodcutter' && nearby.trees > 0) priority = 30;
    else if (id === 'quarry' && nearby.stone > 0) priority = 35;
    else if (id === 'gold_mine' && nearby.gold > 0) priority = 40;
    else if (id === 'house') priority = 20;
    else if (id === 'farm') priority = 15;
    else if (id === 'stockpile') priority = 14;
    else if (id === 'granary') priority = 12;
    else if (id === 'barracks') priority = 10;
    else if (id === 'watchtower') priority = 9;
    else if (id === 'market') priority = 8;
    else if (id === 'wall') priority = 6;

    options.push({
      id,
      def,
      anchorTx: validAnchor.tx,
      anchorTy: validAnchor.ty,
      nearbyCount: validAnchor.count,
      affordable,
      missing,
      priority,
    });
  }

  options.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    if (a.affordable !== b.affordable) return a.affordable ? -1 : 1;
    return 0;
  });

  return { nearby, options, isWater: false };
}

export class ContextMenu {
  constructor(game, sprites, el) {
    this.game = game;
    this.sprites = sprites;
    this.el = el;
    this.target = null; // { tx, ty, wx, wy }
    window.addEventListener('resize', () => this.updateScrollIndicators());
  }

  isOpen() {
    return Boolean(this.target && !this.el.classList.contains('is-hidden'));
  }

  open(tx, ty) {
    this.target = {
      tx,
      ty,
      wx: (tx + 0.5) * TILE_SIZE,
      wy: (ty + 0.5) * TILE_SIZE,
    };
    this.render();
  }

  close() {
    this.target = null;
    if (this.el) {
      this.el.classList.add('is-hidden');
      this.el.classList.remove('has-scroll-overflow', 'can-scroll-start', 'can-scroll-end');
    }
  }

  render() {
    if (!this.target || !this.el) {
      this.close();
      return;
    }

    const g = this.game;
    const { tx, ty, wx, wy } = this.target;
    const { nearby, options, isWater } = evaluateLocationActions(
      g.world,
      g.buildings,
      g.resources,
      tx,
      ty
    );

    if (isWater || options.length === 0) {
      this.close();
      return;
    }

    const ic = this.sprites.icons;
    const badges = [];
    if (nearby.trees > 0) badges.push(`<span class="ctx-env-badge"><img class="pixel-img" src="${ic.tree}" alt="" />${nearby.trees}</span>`);
    if (nearby.stone > 0) badges.push(`<span class="ctx-env-badge"><img class="pixel-img" src="${ic.depositStone}" alt="" />${nearby.stone}</span>`);
    if (nearby.gold > 0) badges.push(`<span class="ctx-env-badge"><img class="pixel-img" src="${ic.depositGold}" alt="" />${nearby.gold}</span>`);
    if (badges.length === 0) {
      badges.push(`<span class="ctx-env-badge"><img class="pixel-img" src="${ic.flag}" alt="" /></span>`);
    }

    const cardsHtml = options
      .map((opt) => {
        const { id, def, affordable, anchorTx, anchorTy } = opt;
        const bName = getBuildingName(id, def.name);

        return `
          <div class="ctx-card is-art-only ${affordable ? '' : 'is-disabled'}">
            <button
              type="button"
              class="ctx-card-btn"
              data-ctx-build="${id}"
              data-ctx-tx="${anchorTx}"
              data-ctx-ty="${anchorTy}"
              data-tooltip="${bName}"
              aria-label="${bName}"
              aria-disabled="${affordable ? 'false' : 'true'}"
            >
              <div class="ctx-card-art">
                <img class="pixel-img" src="${ic[id]}" alt="${bName}" />
              </div>
              <div class="ctx-cost-row">${renderCostChips(def.cost, g.resources, ic)}</div>
            </button>
            <button
              type="button"
              class="item-info-button ctx-info-btn"
              data-info-kind="building"
              data-info-id="${id}"
              data-tooltip="${bName}"
              aria-label="${bName}"
            ><img class="pixel-img" src="${ic.info}" alt="" /></button>
          </div>
        `;
      })
      .join('');

    this.el.innerHTML = `
      <div class="ctx-head">
        <div class="ctx-env-strip">${badges.join('')}</div>
        <button type="button" class="ctx-close-btn" id="ctx-close" data-tooltip="${t('close')}" aria-label="${t('close')}">
          <img class="pixel-img" src="${ic.close}" alt="" />
        </button>
      </div>
      <div class="ctx-grid">${cardsHtml}</div>
    `;

    this.el.classList.remove('is-hidden');
    this.position(wx, wy);

    const scroller = this.el.querySelector('.ctx-grid');
    if (scroller) {
      scroller.addEventListener('scroll', () => this.updateScrollIndicators(), { passive: true });
      scroller.addEventListener('wheel', (event) => this.onMenuWheel(event, scroller), { passive: false });
    }
    this.updateScrollIndicators();

    const closeBtn = this.el.querySelector('#ctx-close');
    if (closeBtn) closeBtn.addEventListener('click', () => this.close());

    this.el.querySelectorAll('[data-ctx-build]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-ctx-build');
        const ax = parseInt(btn.getAttribute('data-ctx-tx'), 10);
        const ay = parseInt(btn.getAttribute('data-ctx-ty'), 10);
        const ok = g.enterPlacementMode(id, ax, ay);
        if (ok) this.close();
      });
    });
  }

  onMenuWheel(event, scroller) {
    if (scroller.scrollWidth <= scroller.clientWidth + 1) return;

    const delta = event.shiftKey && event.deltaY !== 0
      ? event.deltaY
      : event.deltaX || event.deltaY;
    if (delta === 0) return;

    const direction = getComputedStyle(scroller).direction === 'rtl' ? -1 : 1;
    scroller.scrollBy({ left: delta * direction });
    event.preventDefault();
  }

  updateScrollIndicators() {
    if (!this.el) return;
    const scroller = this.el.querySelector('.ctx-grid');
    const cards = scroller ? scroller.querySelectorAll('.ctx-card') : [];
    const hasOverflow = Boolean(scroller && scroller.scrollWidth > scroller.clientWidth + 1);
    this.el.classList.toggle('has-scroll-overflow', hasOverflow);
    this.el.classList.remove('can-scroll-start', 'can-scroll-end');
    if (!hasOverflow || cards.length === 0) return;

    const bounds = scroller.getBoundingClientRect();
    const start = bounds.left + scroller.clientLeft;
    const end = start + scroller.clientWidth;
    const rtl = getComputedStyle(scroller).direction === 'rtl';
    const first = cards[0].getBoundingClientRect();
    const last = cards[cards.length - 1].getBoundingClientRect();
    const canScrollStart = rtl ? first.right > end + 1 : first.left < start - 1;
    const canScrollEnd = rtl ? last.left < start - 1 : last.right > end + 1;
    this.el.classList.toggle('can-scroll-start', canScrollStart);
    this.el.classList.toggle('can-scroll-end', canScrollEnd);
  }

  position(wx, wy) {
    if (!this.el) return;
    // Mobile (<680px) docks cleanly via logical inset-inline CSS rules above the bottom icon dock
    if (window.innerWidth < 680) {
      this.el.style.left = '';
      this.el.style.right = '';
      this.el.style.top = '';
      this.el.style.bottom = '';
      return;
    }

    const pt = this.game.renderer.worldToScreen(wx, wy, this.game.camera);
    const vv = window.visualViewport;
    const viewW = vv ? vv.width : window.innerWidth;
    const viewH = vv ? vv.height : window.innerHeight;
    const margin = 10;
    const topSafe = 58;
    const bottomSafe = 74;

    // Reset right edge so left/top inline positioning never conflicts with RTL rules
    this.el.style.right = 'auto';
    this.el.style.bottom = 'auto';
    this.el.style.left = '0px';
    this.el.style.top = '0px';

    // Prefer offsetWidth/offsetHeight so ctxPop scale transform does not skew clamping
    const w = Math.min(this.el.offsetWidth || 300, viewW - margin * 2);
    const h = Math.min(this.el.offsetHeight || 220, viewH - topSafe - bottomSafe);

    // Prefer opening toward the inline-end reading side (right in LTR, left in RTL),
    // flipping cleanly to the opposite side if that would overflow the viewport.
    let left;
    if (isRTL()) {
      left = pt.x - w - 18;
      if (left < margin) {
        left = pt.x + 18;
      }
    } else {
      left = pt.x + 18;
      if (left + w > viewW - margin) {
        left = pt.x - w - 18;
      }
    }
    left = Math.max(margin, Math.min(viewW - w - margin, left));

    let top = pt.y - h * 0.45;
    if (top + h > viewH - bottomSafe) {
      top = viewH - bottomSafe - h;
    }
    top = Math.max(topSafe, Math.min(viewH - h - margin, top));

    this.el.style.left = `${Math.round(left)}px`;
    this.el.style.right = 'auto';
    this.el.style.top = `${Math.round(top)}px`;
  }

  refreshPosition() {
    if (!this.isOpen() || !this.target) return;
    this.position(this.target.wx, this.target.wy);
  }
}
