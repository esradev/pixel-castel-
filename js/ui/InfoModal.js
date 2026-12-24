import { BUILDING_DEFS, UNIT_DEFS, WORKER_CONFIG } from '../config.js';
import {
  getBuildingDesc,
  getBuildingName,
  getBuildingProd,
  getBuildingReq,
  getResourceName,
  getUnitDesc,
  getUnitName,
  t,
} from '../i18n.js';

export function getInfoDetails(kind, id) {
  if (kind === 'building') {
    const def = BUILDING_DEFS[id];
    if (!def) return null;
    const stats = [];
    if (def.maxWorkers) stats.push({ icon: 'worker', label: t('stat_workers'), value: `${def.requiredWorkers || 0}–${def.maxWorkers}` });
    if (def.popBonus) stats.push({ icon: 'pop', label: t('stat_cap'), value: `+${def.popBonus}` });
    if (def.attackDamage) stats.push({ icon: 'attack', label: t('stat_dmg'), value: `${def.attackDamage}` });
    if (def.productionInfo) {
      stats.push({
        icon: id === 'farm' ? 'food' : id === 'quarry' ? 'stone' : id === 'gold_mine' ? 'gold' : id === 'woodcutter' ? 'wood' : 'chest',
        label: t('stat_output'),
        value: getBuildingProd(id, def.productionInfo),
      });
    }
    if (def.placementReq) {
      stats.push({
        icon: id === 'woodcutter' ? 'tree' : id === 'quarry' ? 'depositStone' : id === 'gold_mine' ? 'depositGold' : 'flag',
        label: t('stat_site'),
        value: getBuildingReq(id, def.placementReq),
      });
    }
    if (def.buildTime) stats.push({ icon: 'hammer', label: t('stat_build'), value: `${def.buildTime}${t('secShort')}` });
    const cost = Object.entries(def.cost || {}).filter(([, value]) => value > 0);
    return {
      name: getBuildingName(id, def.name),
      description: getBuildingDesc(id, def.description),
      icon: id,
      stats,
      cost,
    };
  }
  if (kind === 'unit') {
    const def = UNIT_DEFS[id];
    if (!def) return null;
    const stats = [
      { icon: 'shield', label: t('stat_hp'), value: `${def.maxHp}` },
      { icon: 'attack', label: t('stat_atk'), value: `${def.damage}` },
      { icon: 'hold', label: t('stat_def'), value: `${def.defense || 0}` },
      { icon: 'move', label: t('stat_spd'), value: `${def.speed}` },
    ];
    if (def.attackRange && def.attackRange > 32) {
      stats.push({ icon: 'patrol', label: t('stat_rng'), value: `${Math.round(def.attackRange / 32)}` });
    }
    const cost = Object.entries(def.cost || {}).filter(([, value]) => value > 0);
    return {
      name: getUnitName(id, def.name),
      description: getUnitDesc(id, def.description),
      icon: id,
      stats,
      cost,
    };
  }
  if (kind === 'resource') {
    if (!['wood', 'stone', 'food', 'gold', 'pop'].includes(id)) return null;
    return {
      name: getResourceName(id),
      description: t(`resDesc_${id}`),
      icon: id,
      stats: [],
      cost: [],
    };
  }
  if (kind === 'worker') {
    return {
      name: getUnitName('worker', 'Worker'),
      description: getUnitDesc('worker', 'Builds, repairs, gathers, and hauls resources.'),
      icon: 'worker',
      stats: [{ icon: 'pop', label: t('stat_max'), value: `${WORKER_CONFIG.maxPerKingdom}` }],
      cost: Object.entries(WORKER_CONFIG.cost).filter(([, value]) => value > 0),
    };
  }
  return null;
}

export class InfoModal {
  constructor(root, sprites) {
    this.root = root;
    this.sprites = sprites;
    this.card = root.querySelector('.info-modal-card');
    this.closeButton = root.querySelector('[data-info-close]');
    this.closeButton.addEventListener('click', () => this.hide());
    this.root.addEventListener('click', (event) => {
      if (event.target === this.root) this.hide();
    });
    this.card.addEventListener('click', (event) => event.stopPropagation());
    window.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || this.root.classList.contains('is-hidden')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      this.hide();
    }, true);
  }

  show(info) {
    const ic = this.sprites.icons;
    this.root.querySelector('.info-modal-icon').src = ic[info.icon] || ic.worker;
    this.root.querySelector('.info-modal-title').textContent = info.name;
    this.root.querySelector('.info-modal-description').textContent = info.description;

    const statsEl = this.root.querySelector('.info-modal-stats');
    const nodes = [];

    if (info.cost && info.cost.length > 0) {
      const costRow = document.createElement('div');
      costRow.className = 'info-cost-strip';
      for (const [res, val] of info.cost) {
        const chip = document.createElement('span');
        chip.className = 'info-cost-chip';
        const img = document.createElement('img');
        img.className = 'pixel-img';
        img.src = ic[res] || ic.gold;
        img.alt = res;
        chip.append(img, document.createTextNode(String(val)));
        costRow.append(chip);
      }
      nodes.push(costRow);
    }

    for (const s of info.stats || []) {
      const row = document.createElement('div');
      row.className = 'info-stat';
      const left = document.createElement('span');
      left.className = 'info-stat-left';
      if (s.icon && ic[s.icon]) {
        const img = document.createElement('img');
        img.className = 'pixel-img info-stat-icon';
        img.src = ic[s.icon];
        img.alt = '';
        left.append(img);
      }
      left.append(document.createTextNode(s.label));
      const val = document.createElement('strong');
      val.textContent = String(s.value);
      row.append(left, val);
      nodes.push(row);
    }

    statsEl.replaceChildren(...nodes);
    this.root.classList.remove('is-hidden');
    this.closeButton.focus();
  }

  hide() {
    this.root.classList.add('is-hidden');
  }
}
