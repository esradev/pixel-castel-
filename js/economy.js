// Crownhold — Modular Medieval Economy System
// ResourceManager, StorageManager, WorkplaceManager, ProductionManager,
// TradingManager, and EconomyManager.
// Pure ES6+ module. Zero external dependencies.

import { BUILDING_DEFS, TERRAIN, TILE_SIZE } from './config.js';
import { getBuildingCenter } from './buildings.js';
import { spawnParticles, spawnPopup } from './entities.js';
import { sound } from './audio.js';

// Keep holds a modest emergency reserve before dedicated storage is built.
export const KEEP_RESERVE_CAPACITY = {
  wood: 200,
  stone: 100,
  food: 150,
  gold: 2000,
  iron: 0,
};

export const STORAGE_BONUS = {
  stockpile: { wood: 500, stone: 500, food: 0, gold: 0, iron: 0 },
  granary: { wood: 0, stone: 0, food: 500, gold: 0, iron: 0 },
  market: { wood: 0, stone: 0, food: 0, gold: 1000, iron: 0 },
};

// Base production tables (units per minute) with diminishing returns per worker
export const PRODUCTION_TABLES = {
  woodcutter: {
    resource: 'wood',
    depositTerrain: TERRAIN.TREE,
    radiusTiles: 5.5,
    ratesByWorkers: [0, 5, 9, 12],
    batchSize: 2,
    missingReason: 'No resources nearby',
    profession: 'Woodcutter',
  },
  quarry: {
    resource: 'stone',
    depositTerrain: TERRAIN.ROCK,
    radiusTiles: 5.5,
    ratesByWorkers: [0, 4, 7, 10],
    batchSize: 2,
    missingReason: 'No stone deposits nearby',
    profession: 'Miner',
  },
  gold_mine: {
    resource: 'gold',
    depositTerrain: TERRAIN.GOLD,
    radiusTiles: 5.5,
    ratesByWorkers: [0, 2, 3.5, 5],
    batchSize: 1,
    missingReason: 'No gold deposits nearby',
    profession: 'Gold Miner',
  },
  farm: {
    resource: 'food',
    depositTerrain: null, // farmer works the farm plot physically
    radiusTiles: 0,
    ratesByWorkers: [0, 6, 10, 14],
    batchSize: 2,
    workTime: 2.8,
    missingReason: 'No assigned workers',
    profession: 'Farmer',
  },
};

export const TRADE_PRICES = {
  wood: { buy: 3, sell: 1, per: 10, label: 'Wood' },
  stone: { buy: 4, sell: 2, per: 10, label: 'Stone' },
  food: { buy: 2, sell: 1, per: 10, label: 'Food' },
};

export const TRADE_RESOURCES = ['wood', 'stone', 'food'];
export const TRADE_QUANTITIES = [10, 25, 50];

// ============================================================
// 1. StorageManager
// ============================================================
export const StorageManager = {
  getCapacities(buildings) {
    const cap = { ...KEEP_RESERVE_CAPACITY };
    let hasKeep = false;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (!b.built || b.hp <= 0) continue;
      if (b.type === 'keep') {
        hasKeep = true;
        continue;
      }
      const bonus = STORAGE_BONUS[b.type];
      if (bonus) {
        cap.wood += bonus.wood;
        cap.stone += bonus.stone;
        cap.food += bonus.food;
        cap.gold += bonus.gold;
        cap.iron += bonus.iron;
      }
    }
    if (!hasKeep) {
      cap.wood = Math.max(0, cap.wood - KEEP_RESERVE_CAPACITY.wood);
      cap.stone = Math.max(0, cap.stone - KEEP_RESERVE_CAPACITY.stone);
      cap.food = Math.max(0, cap.food - KEEP_RESERVE_CAPACITY.food);
    }
    return cap;
  },

  getAvailableSpace(resources, buildings, resource) {
    const cap = this.getCapacities(buildings);
    const cur = resources[resource] || 0;
    return Math.max(0, (cap[resource] || 0) - cur);
  },

  hasSpace(resources, buildings, resource, amount = 1) {
    return this.getAvailableSpace(resources, buildings, resource) >= amount;
  },

  findNearestStorage(buildings, fromX, fromY, resource) {
    const preferredTypes =
      resource === 'food'
        ? ['granary', 'keep']
        : resource === 'gold'
          ? ['market', 'keep']
          : ['stockpile', 'keep'];

    let best = null;
    let bestDist = Infinity;

    for (const type of preferredTypes) {
      for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i];
        if (!b.built || b.hp <= 0 || b.type !== type) continue;
        const c = getBuildingCenter(b);
        const d = Math.hypot(c.x - fromX, c.y - fromY);
        if (d < bestDist) {
          bestDist = d;
          best = b;
        }
      }
      if (best) return best;
    }
    return null;
  },

  getStorageBreakdown(buildings) {
    let stockpiles = 0;
    let granaries = 0;
    let markets = 0;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (!b.built || b.hp <= 0) continue;
      if (b.type === 'stockpile') stockpiles++;
      else if (b.type === 'granary') granaries++;
      else if (b.type === 'market') markets++;
    }
    return { stockpiles, granaries, markets };
  },
};

// ============================================================
// 2. ResourceManager (atomic, clamped, never negative/overflow)
// ============================================================
export const ResourceManager = {
  canAfford(resources, cost) {
    if (!cost) return true;
    for (const k of ['wood', 'stone', 'food', 'gold', 'iron']) {
      if ((resources[k] || 0) < (cost[k] || 0)) return false;
    }
    return true;
  },

  spendAtomic(resources, cost, onFlash) {
    if (!this.canAfford(resources, cost)) return false;
    for (const k of ['wood', 'stone', 'food', 'gold', 'iron']) {
      const amt = cost[k] || 0;
      if (amt > 0) {
        resources[k] = Math.max(0, (resources[k] || 0) - amt);
        if (onFlash) onFlash(k, 'spend');
      }
    }
    return true;
  },

  addAtomic(resources, buildings, resource, amount, onFlash) {
    if (amount <= 0) return 0;
    const space = StorageManager.getAvailableSpace(resources, buildings, resource);
    const actual = Math.min(amount, space);
    if (actual <= 0) return 0;
    resources[resource] = (resources[resource] || 0) + actual;
    if (onFlash) onFlash(resource, 'gain');
    return actual;
  },
};

// ============================================================
// 3. WorkplaceManager (unique worker assignments, zero double-booking)
// ============================================================
export const WorkplaceManager = {
  getAssignedWorkers(workers, buildingId) {
    return workers.filter((w) => w.workplaceId === buildingId);
  },

  getAvailableWorkers(workers) {
    return workers.filter((w) => !w.workplaceId && !w.taskBuildingId);
  },

  getMaxWorkers(building) {
    const def = BUILDING_DEFS[building.type];
    return (def && def.maxWorkers) || 0;
  },

  isProductionBuilding(buildingOrType) {
    const type = typeof buildingOrType === 'string' ? buildingOrType : buildingOrType.type;
    return Boolean(PRODUCTION_TABLES[type]);
  },

  assignWorker(game, building, specificWorkerId = null) {
    if (!building || !building.built || building.hp <= 0) {
      return { ok: false, reason: 'Building is not ready.' };
    }
    if (!this.isProductionBuilding(building)) {
      return { ok: false, reason: 'Not a production workplace.' };
    }
    const maxW = this.getMaxWorkers(building);
    const current = this.getAssignedWorkers(game.workers, building.id);
    if (current.length >= maxW) {
      return { ok: false, reason: 'Workplace is full.' };
    }

    let worker = null;
    if (specificWorkerId) {
      worker = game.workers.find((w) => w.id === specificWorkerId && !w.workplaceId);
    } else {
      // Pick closest unassigned worker (prefer IDLE / RETURNING_HOME)
      const c = getBuildingCenter(building);
      worker = game.workers
        .filter((w) => !w.workplaceId)
        .sort((a, b) => {
          const aBusy = a.taskBuildingId ? 1 : 0;
          const bBusy = b.taskBuildingId ? 1 : 0;
          if (aBusy !== bBusy) return aBusy - bBusy;
          return Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y);
        })[0];
    }

    if (!worker) {
      return { ok: false, reason: 'No available workers.' };
    }

    // Clear any construction/repair task and node reservation cleanly so worker is never double-booked
    if (game.world && game.world.releaseAllWorkerNodes) {
      game.world.releaseAllWorkerNodes(worker.id);
    }
    worker.taskBuildingId = null;
    worker.carrying = null;
    worker.carryingAmount = 0;
    worker.workplaceId = building.id;
    worker.workplaceType = building.type;
    worker.profession = PRODUCTION_TABLES[building.type].profession;
    worker.econPhase = 'to_workplace';
    worker.targetDeposit = null;
    worker.prodTimer = 0;
    worker.waitingReason = null;

    if (typeof game.sendWorkerToWorkplace === 'function') {
      game.sendWorkerToWorkplace(worker, building);
    }
    return { ok: true, worker };
  },

  removeWorker(game, building, specificWorkerId = null) {
    const assigned = this.getAssignedWorkers(game.workers, building.id);
    if (assigned.length === 0) {
      return { ok: false, reason: 'No workers assigned.' };
    }
    const worker = specificWorkerId
      ? assigned.find((w) => w.id === specificWorkerId)
      : assigned[assigned.length - 1];
    if (!worker) return { ok: false, reason: 'Worker not found.' };

    if (game.world && game.world.releaseAllWorkerNodes) {
      game.world.releaseAllWorkerNodes(worker.id);
    }
    worker.workplaceId = null;
    worker.workplaceType = null;
    worker.profession = null;
    worker.carrying = null;
    worker.carryingAmount = 0;
    worker.econPhase = null;
    worker.targetDeposit = null;
    worker.waitingReason = null;
    if (typeof game.sendWorkerHome === 'function') {
      game.sendWorkerHome(worker);
    }
    return { ok: true, worker };
  },

  clearBuildingWorkers(game, buildingId) {
    for (let i = 0; i < game.workers.length; i++) {
      const w = game.workers[i];
      if (w.workplaceId === buildingId) {
        if (game.world && game.world.releaseAllWorkerNodes) {
          game.world.releaseAllWorkerNodes(w.id);
        }
        w.workplaceId = null;
        w.workplaceType = null;
        w.profession = null;
        w.carrying = null;
        w.carryingAmount = 0;
        w.econPhase = null;
        w.targetDeposit = null;
        w.waitingReason = null;
        if (typeof game.sendWorkerHome === 'function') {
          game.sendWorkerHome(w);
        }
      }
    }
  },
};

// ============================================================
// 4. ProductionManager
// ============================================================
export const ProductionManager = {
  getTable(type) {
    return PRODUCTION_TABLES[type] || null;
  },

  getRatePerMin(building, workers) {
    const table = PRODUCTION_TABLES[building.type];
    if (!table || !building.built || building.hp <= 0) return 0;
    const count = Math.min(3, WorkplaceManager.getAssignedWorkers(workers, building.id).length);
    return table.ratesByWorkers[count] || 0;
  },

  getActiveRatePerMin(building, workers, world, resources, buildings) {
    const base = this.getRatePerMin(building, workers);
    if (base <= 0) return 0;
    const status = this.getBuildingStatus(building, workers, world, resources, buildings);
    return status.producing ? base : 0;
  },

  getBuildingStatus(building, workers, world, resources, buildings) {
    const table = PRODUCTION_TABLES[building.type];
    if (!table) return { producing: false, warning: null, resourceLevel: 'N/A', assigned: 0, max: 0 };
    const assigned = WorkplaceManager.getAssignedWorkers(workers, building.id).length;
    const max = WorkplaceManager.getMaxWorkers(building);

    if (!building.built) {
      return { producing: false, warning: 'Under construction', resourceLevel: 'Pending', assigned, max };
    }
    if (assigned <= 0) {
      return { producing: false, warning: 'No assigned workers', resourceLevel: 'Good', assigned, max };
    }

    if (table.depositTerrain !== null && world) {
      const nodes = world.getNearbyDeposits(
        table.depositTerrain,
        building.tx,
        building.ty,
        building.width,
        building.height,
        table.radiusTiles
      );
      if (nodes.length === 0) {
        return { producing: false, warning: table.missingReason, resourceLevel: 'Depleted', assigned, max };
      }
      const totalRes = nodes.reduce((s, n) => s + n.reserve, 0);
      const resourceLevel = totalRes >= 90 ? 'Rich' : totalRes >= 35 ? 'Good' : 'Low';
      if (!StorageManager.hasSpace(resources, buildings, table.resource, 1)) {
        return { producing: false, warning: 'Storage full', resourceLevel, assigned, max, deposits: nodes.length };
      }
      return { producing: true, warning: null, resourceLevel, assigned, max, deposits: nodes.length };
    }

    if (!StorageManager.hasSpace(resources, buildings, table.resource, 1)) {
      return { producing: false, warning: 'Storage full', resourceLevel: 'Ready', assigned, max };
    }
    return { producing: true, warning: null, resourceLevel: 'Good', assigned, max };
  },

  evaluatePlacement(def, tx, ty, world) {
    const table = PRODUCTION_TABLES[def.id];
    if (!table || table.depositTerrain === null) {
      return { ok: true, count: 0, potential: null, reason: '' };
    }
    const nodes = world.getNearbyDeposits(
      table.depositTerrain,
      tx,
      ty,
      def.width,
      def.height,
      table.radiusTiles
    );
    if (nodes.length === 0) {
      const name =
        table.depositTerrain === TERRAIN.TREE
          ? 'trees'
          : table.depositTerrain === TERRAIN.GOLD
            ? 'gold deposits'
            : 'stone deposits';
      return { ok: false, count: 0, potential: 'None', reason: `Must be placed near ${name}` };
    }
    const potential = nodes.length >= 4 ? 'Rich' : nodes.length >= 2 ? 'Good' : 'Fair';
    return { ok: true, count: nodes.length, potential, reason: '' };
  },

  // Production is strictly driven by physical workers traveling to resource nodes,
  // harvesting them, carrying the yield to storage, and depositing it.
  // This method only maintains live workplace status, warnings, and crop visuals.
  updateBuildingProduction(game, b) {
    const table = PRODUCTION_TABLES[b.type];
    if (!table || !b.built || b.hp <= 0 || game.isTitleMode) return;

    const assignedWorkers = WorkplaceManager.getAssignedWorkers(game.workers, b.id);
    const status = this.getBuildingStatus(b, game.workers, game.world, game.resources, game.buildings);
    b.econWarning = status.warning;
    b.resourceLevel = status.resourceLevel;
    // Reflect actual delivered rate if available, otherwise 0 when blocked/unassigned
    if (game.economy && typeof game.economy.getBuildingRatePerMin === 'function') {
      b.productionRatePerMin = game.economy.getBuildingRatePerMin(b.id, game.time);
    } else {
      b.productionRatePerMin = 0;
    }

    if (b.type === 'farm') {
      b.farmRipe = status.producing && assignedWorkers.length > 0;
    }
  },
};

// ============================================================
// 5. TradingManager (atomic Market buy/sell transactions)
// ============================================================
export const TradingManager = {
  hasBuiltMarket(buildings) {
    return buildings.some((b) => b.type === 'market' && b.built && b.hp > 0);
  },

  previewTrade(game, action, resource, quantity) {
    const info = TRADE_PRICES[resource];
    const qty = Math.max(0, Math.floor(Number(quantity) || 0));
    if (!info || qty <= 0) {
      return { ok: false, totalGold: 0, reason: 'Invalid trade selection.' };
    }
    if (!this.hasBuiltMarket(game.buildings)) {
      return { ok: false, totalGold: 0, reason: 'Build a Market first.' };
    }

    const unitPrice = action === 'buy' ? info.buy : info.sell;
    const totalGold = Math.max(1, Math.round((qty / info.per) * unitPrice));

    if (action === 'buy') {
      if ((game.resources.gold || 0) < totalGold) {
        return { ok: false, totalGold, reason: `Need ${totalGold} Gold.` };
      }
      const space = StorageManager.getAvailableSpace(game.resources, game.buildings, resource);
      if (space < qty) {
        return { ok: false, totalGold, reason: `Need ${qty} free ${info.label} storage.` };
      }
      return { ok: true, totalGold, reason: '' };
    }

    // SELL
    if ((game.resources[resource] || 0) < qty) {
      return { ok: false, totalGold, reason: `Not enough ${info.label} in storage.` };
    }
    const goldSpace = StorageManager.getAvailableSpace(game.resources, game.buildings, 'gold');
    if (goldSpace < totalGold) {
      return { ok: false, totalGold, reason: 'Gold treasury is full.' };
    }
    return { ok: true, totalGold, reason: '' };
  },

  executeTrade(game, action, resource, quantity) {
    const preview = this.previewTrade(game, action, resource, quantity);
    if (!preview.ok) {
      sound.playError();
      return { ok: false, reason: preview.reason };
    }

    const qty = Math.floor(Number(quantity));
    const { totalGold } = preview;
    const flash = (r, t) => game.markResourceFlash(r, t);
    const market = game.buildings.find((b) => b.type === 'market' && b.built && b.hp > 0);
    const mc = market ? getBuildingCenter(market) : null;

    if (action === 'buy') {
      if (!ResourceManager.spendAtomic(game.resources, { gold: totalGold }, flash)) {
        return { ok: false, reason: 'Insufficient gold.' };
      }
      ResourceManager.addAtomic(game.resources, game.buildings, resource, qty, flash);
      game.economy.recordFlow(resource, qty, 0);
      game.economy.recordFlow('gold', 0, totalGold);
      if (mc) spawnPopup(game.popups, mc.x, mc.y - 16, `+${qty} ${resource}`, '#9be884', 1.0);
      sound.playCoin();
      game.uiDirty = true;
      return { ok: true, totalGold, message: `Bought ${qty} ${TRADE_PRICES[resource].label} for ${totalGold} Gold.` };
    }

    // SELL
    if (!ResourceManager.spendAtomic(game.resources, { [resource]: qty }, flash)) {
      return { ok: false, reason: `Insufficient ${resource}.` };
    }
    ResourceManager.addAtomic(game.resources, game.buildings, 'gold', totalGold, flash);
    game.economy.recordFlow(resource, 0, qty);
    game.economy.recordFlow('gold', totalGold, 0);
    if (mc) spawnPopup(game.popups, mc.x, mc.y - 16, `+${totalGold}g`, '#f5d46e', 1.0);
    sound.playCoin();
    game.uiDirty = true;
    return { ok: true, totalGold, message: `Sold ${qty} ${TRADE_PRICES[resource].label} for ${totalGold} Gold.` };
  },
};

// ============================================================
// 6. EconomyManager (centralized coordinator & telemetry)
// ============================================================
export class EconomyManager {
  constructor() {
    this.incoming = { wood: 0, stone: 0, food: 0, gold: 0, iron: 0 };
    this.outgoing = { wood: 0, stone: 0, food: 0, gold: 0, iron: 0 };
    this.deliveries = []; // [{ resource, amount, buildingId, time }] rolling 60s window
    this.storageWarnCooldown = 0;
  }

  reset() {
    this.incoming = { wood: 0, stone: 0, food: 0, gold: 0, iron: 0 };
    this.outgoing = { wood: 0, stone: 0, food: 0, gold: 0, iron: 0 };
    this.deliveries = [];
    this.storageWarnCooldown = 0;
  }

  recordFlow(resource, inAmt = 0, outAmt = 0) {
    if (inAmt > 0) this.incoming[resource] = (this.incoming[resource] || 0) + inAmt;
    if (outAmt > 0) this.outgoing[resource] = (this.outgoing[resource] || 0) + outAmt;
  }

  recordDelivery(resource, amount, buildingId, gameTime) {
    if (!resource || amount <= 0) return;
    this.deliveries.push({ resource, amount, buildingId: buildingId || null, time: gameTime || 0 });
    this.pruneDeliveries(gameTime || 0);
  }

  pruneDeliveries(gameTime) {
    const cutoff = gameTime - 60;
    if (this.deliveries.length > 240 || (this.deliveries.length > 0 && this.deliveries[0].time < cutoff)) {
      this.deliveries = this.deliveries.filter((d) => d.time >= cutoff);
    }
  }

  getRecentRatePerMin(resource, gameTime) {
    this.pruneDeliveries(gameTime || 0);
    let total = 0;
    for (let i = 0; i < this.deliveries.length; i++) {
      if (this.deliveries[i].resource === resource) total += this.deliveries[i].amount;
    }
    return total;
  }

  getBuildingRatePerMin(buildingId, gameTime) {
    this.pruneDeliveries(gameTime || 0);
    let total = 0;
    for (let i = 0; i < this.deliveries.length; i++) {
      if (this.deliveries[i].buildingId === buildingId) total += this.deliveries[i].amount;
    }
    return total;
  }

  update(game, dt) {
    if (this.storageWarnCooldown > 0) this.storageWarnCooldown -= dt;
    this.pruneDeliveries(game.time || 0);
    for (let i = 0; i < game.buildings.length; i++) {
      const b = game.buildings[i];
      if (WorkplaceManager.isProductionBuilding(b)) {
        ProductionManager.updateBuildingProduction(game, b);
      }
    }
  }

  warnStorageFull(game, resource) {
    if (this.storageWarnCooldown > 0) return;
    this.storageWarnCooldown = 8.0;
    const needed = resource === 'food' ? 'Granary' : 'Stockpile';
    game.notify(`${resource.charAt(0).toUpperCase() + resource.slice(1)} storage full! Build a ${needed}.`, 'warn', 2600);
  }

  getTotalRatesPerMin(game) {
    const t = game.time || 0;
    return {
      wood: this.getRecentRatePerMin('wood', t),
      stone: this.getRecentRatePerMin('stone', t),
      food: this.getRecentRatePerMin('food', t),
      gold: this.getRecentRatePerMin('gold', t),
      iron: 0,
    };
  }

  getWarnings(game) {
    const list = [];
    for (let i = 0; i < game.buildings.length; i++) {
      const b = game.buildings[i];
      if (!WorkplaceManager.isProductionBuilding(b) || !b.built || b.hp <= 0) continue;
      const st = ProductionManager.getBuildingStatus(b, game.workers, game.world, game.resources, game.buildings);
      if (st.warning) {
        list.push({ id: b.id, name: b.name, reason: st.warning });
      }
    }
    return list;
  }

  getSnapshot(game) {
    const cap = StorageManager.getCapacities(game.buildings);
    const rates = this.getTotalRatesPerMin(game);
    const storageInfo = StorageManager.getStorageBreakdown(game.buildings);
    const workplaces = game.buildings
      .filter((b) => WorkplaceManager.isProductionBuilding(b) && b.hp > 0)
      .map((b) => {
        const st = ProductionManager.getBuildingStatus(b, game.workers, game.world, game.resources, game.buildings);
        const rate = this.getBuildingRatePerMin(b.id, game.time || 0);
        return {
          id: b.id,
          type: b.type,
          name: b.name,
          built: b.built,
          assigned: st.assigned,
          max: st.max,
          rate,
          warning: st.warning,
          resourceLevel: st.resourceLevel,
          producing: st.producing,
          deposits: st.deposits || 0,
        };
      });

    return {
      resources: { ...game.resources },
      capacity: cap,
      rates,
      incoming: { ...this.incoming },
      outgoing: { ...this.outgoing },
      storageInfo,
      workplaces,
      warnings: this.getWarnings(game),
    };
  }
}
