import { BUILDING_DEFS, UNIT_DEFS, WORKER_CONFIG } from '../config.js';

const RESOURCE_INFO = {
  wood: ['Wood', 'Timber gathered from nearby forests and used for buildings and defenses.'],
  stone: ['Stone', 'Masonry quarried from rocky deposits for sturdy structures.'],
  food: ['Food', 'Rations sustain your people and recruit new workers and soldiers.'],
  gold: ['Gold', 'Treasury used to recruit troops and trade for supplies.'],
  pop: ['Population', 'Houses increase capacity for workers and regular soldiers. Royal Guards are exempt.'],
};

export function getInfoDetails(kind, id) {
  if (kind === 'building') {
    const def = BUILDING_DEFS[id];
    if (!def) return null;
    const stats = [];
    if (def.maxWorkers) stats.push(['Workforce', `Up to ${def.maxWorkers}`]);
    if (def.productionInfo) stats.push(['Production', def.productionInfo]);
    if (def.placementReq) stats.push(['Requirement', def.placementReq]);
    if (def.placementReq && def.productionInfo) stats.push(['Limitation', 'Nearby resource deposits can be depleted']);
    if (def.popBonus) stats.push(['Capacity', `+${def.popBonus} population`]);
    stats.push(['Build time', `${def.buildTime}s`]);
    stats.push(['Cost', Object.entries(def.cost).filter(([, value]) => value > 0).map(([res, value]) => `${value} ${res}`).join(' · ') || 'Free']);
    return { name: def.name, description: def.description, icon: id, stats };
  }
  if (kind === 'unit') {
    const def = UNIT_DEFS[id];
    if (!def) return null;
    const stats = [
      ['Health', def.maxHp],
      ['Attack', def.damage],
      ['Defense', def.defense || 0],
      ['Speed', def.speed],
    ];
    if (def.attackRange) stats.push(['Attack range', `${def.attackRange}`]);
    const cost = Object.entries(def.cost || {}).filter(([, value]) => value > 0).map(([res, value]) => `${value} ${res}`).join(' · ');
    if (cost) stats.push(['Cost', cost]);
    return { name: def.name, description: def.description, icon: id, stats };
  }
  if (kind === 'resource') {
    const entry = RESOURCE_INFO[id];
    return entry ? { name: entry[0], description: entry[1], icon: id, stats: [] } : null;
  }
  if (kind === 'worker') {
    return {
      name: 'Worker',
      description: 'Workers build and repair structures, then gather resources for their assigned workplace.',
      icon: 'worker',
      stats: [['Workforce', `${WORKER_CONFIG.maxPerKingdom} per kingdom`], ['Movement', 'Can pass through open terrain']],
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
    this.root.querySelector('.info-modal-icon').src = this.sprites.icons[info.icon] || this.sprites.icons.worker;
    this.root.querySelector('.info-modal-title').textContent = info.name;
    this.root.querySelector('.info-modal-description').textContent = info.description;
    const stats = this.root.querySelector('.info-modal-stats');
    stats.replaceChildren(...info.stats.map(([label, value]) => {
      const row = document.createElement('div');
      row.className = 'info-stat';
      const key = document.createElement('span');
      key.textContent = label;
      const val = document.createElement('strong');
      val.textContent = String(value);
      row.append(key, val);
      return row;
    }));
    this.root.classList.remove('is-hidden');
    this.closeButton.focus();
  }

  hide() {
    this.root.classList.add('is-hidden');
  }
}
