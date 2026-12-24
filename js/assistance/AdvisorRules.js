// Crownhold — Pure Kingdom Advisor Recommendation Rules
// Priority tiers:
//   1 = Immediate threats & critical problems
//   2 = Essential resource shortages
//   3 = Missing basic production buildings
//   4 = Worker & storage management
//   5 = Population & food development
//   6 = Economic expansion
//   7 = Military preparation
//   8 = Optional improvements

import { BUILDING_DEFS, UNIT_DEFS, WORKER_CONFIG } from '../config.js';
import { computePopulationCap } from '../buildings.js';
import { StorageManager } from '../economy.js';

function canAffordCost(resources, cost) {
  if (!resources || !cost) return false;
  return (
    (resources.wood || 0) >= (cost.wood || 0) &&
    (resources.stone || 0) >= (cost.stone || 0) &&
    (resources.food || 0) >= (cost.food || 0) &&
    (resources.gold || 0) >= (cost.gold || 0)
  );
}

function canAffordBuilding(resources, type) {
  const def = BUILDING_DEFS[type];
  if (!def || !def.buildable) return false;
  return canAffordCost(resources, def.cost);
}

export function extractKingdomContext(game) {
  const buildings = (game.buildings || []).filter((b) => b.hp > 0);
  const units = (game.units || []).filter((u) => u.hp > 0);
  const workers = game.workers || [];
  const resources = game.resources || { wood: 0, stone: 0, food: 0, gold: 0 };
  const cap = StorageManager.getCapacities(buildings);

  const countBuilding = (type) => buildings.filter((b) => b.type === type).length;
  const builtCount = (type) => buildings.filter((b) => b.type === type && b.built).length;
  const enemies = units.filter((u) => u.team === 'enemy');
  const playerSoldiers = units.filter((u) => u.team === 'player');
  const king = playerSoldiers.find((u) => u.type === 'king') || null;
  const keep = buildings.find((b) => b.type === 'keep') || null;
  const damagedBuilding = buildings.find((b) => b.built && b.hp < b.maxHp * 0.72 && !b.repairRequested) || null;

  const idleWorkers = workers.filter((w) => !w.workplaceId && w.state === 'IDLE');
  const openWorkplaces = buildings.filter((b) => {
    if (!b.built) return false;
    if (!['woodcutter', 'quarry', 'gold_mine', 'farm'].includes(b.type)) return false;
    const assigned = workers.filter((w) => w.workplaceId === b.id).length;
    const maxW = (BUILDING_DEFS[b.type] && BUILDING_DEFS[b.type].maxWorkers) || 0;
    return assigned < maxW;
  });

  const popCap = typeof computePopulationCap === 'function' ? computePopulationCap(buildings) : 3;
  const popUsed = typeof game.getPopulationUsed === 'function'
    ? game.getPopulationUsed()
    : workers.length + playerSoldiers.filter((u) => u.type !== 'king' && u.type !== 'royal_guard').length;

  return {
    buildings,
    units,
    workers,
    resources,
    cap,
    enemies,
    playerSoldiers,
    king,
    keep,
    damagedBuilding,
    idleWorkers,
    openWorkplaces,
    popCap,
    popUsed,
    waveNumber: game.waveNumber || 1,
    hasWoodcutter: countBuilding('woodcutter') > 0,
    hasFarm: countBuilding('farm') > 0,
    hasQuarry: countBuilding('quarry') > 0,
    hasGoldMine: countBuilding('gold_mine') > 0,
    hasMarket: builtCount('market') > 0 || countBuilding('market') > 0,
    hasBuiltMarket: builtCount('market') > 0,
    hasBarracks: countBuilding('barracks') > 0,
    hasBuiltBarracks: builtCount('barracks') > 0,
    hasWatchtower: countBuilding('watchtower') > 0,
    hasWall: countBuilding('wall') > 0,
    houseCount: countBuilding('house'),
    woodRatio: cap.wood > 0 ? (resources.wood || 0) / cap.wood : 0,
    stoneRatio: cap.stone > 0 ? (resources.stone || 0) / cap.stone : 0,
    foodRatio: cap.food > 0 ? (resources.food || 0) / cap.food : 0,
  };
}

/**
 * Evaluate all Advisor rules against `game` and return valid recommendations sorted by priority (1 = most urgent).
 */
export function evaluateAdvisorRules(game) {
  if (!game) return [];
  const ctx = extractKingdomContext(game);
  const recs = [];

  const push = (rule) => {
    recs.push({
      id: rule.id,
      priority: rule.priority,
      icon: rule.icon,
      textKey: rule.textKey,
      severity: rule.priority <= 1 ? 'critical' : rule.priority <= 2 ? 'warn' : 'info',
      action: rule.action || null,
    });
  };

  // --- PRIORITY 1: Immediate threats & critical problems ---
  if (ctx.enemies.length > 0) {
    push({
      id: 'enemy_approaching',
      priority: 1,
      icon: 'attack',
      textKey: 'adv_enemyApproaching',
      action: { type: 'focusEntity', kind: 'enemy', id: ctx.enemies[0].id },
    });
  }
  if (ctx.king && ctx.king.hp < ctx.king.maxHp * 0.55) {
    push({
      id: 'king_in_danger',
      priority: 1,
      icon: 'king',
      textKey: 'adv_kingDanger',
      action: { type: 'focusEntity', kind: 'unit', id: ctx.king.id },
    });
  }
  if (ctx.keep && ctx.keep.hp < ctx.keep.maxHp * 0.65) {
    push({
      id: 'keep_damaged',
      priority: 1,
      icon: 'repair',
      textKey: 'adv_keepDamaged',
      action: { type: 'focusBuilding', id: ctx.keep.id },
    });
  }

  // --- PRIORITY 2: Essential resource shortages ---
  if ((ctx.resources.food || 0) < 30 && !ctx.hasFarm) {
    if (canAffordBuilding(ctx.resources, 'farm')) {
      push({
        id: 'low_food',
        priority: 2,
        icon: 'farm',
        textKey: 'adv_lowFood',
        action: { type: 'placeBuilding', buildingType: 'farm' },
      });
    } else if (ctx.hasBuiltMarket && (ctx.resources.gold || 0) >= 15) {
      push({
        id: 'low_food_buy',
        priority: 2,
        icon: 'market',
        textKey: 'adv_lowFood',
        action: { type: 'openMarket' },
      });
    }
  }
  if ((ctx.resources.wood || 0) < 30 && !ctx.hasWoodcutter && canAffordBuilding(ctx.resources, 'woodcutter')) {
    push({
      id: 'low_wood',
      priority: 2,
      icon: 'woodcutter',
      textKey: 'adv_lowWood',
      action: { type: 'placeBuilding', buildingType: 'woodcutter' },
    });
  }
  if ((ctx.resources.stone || 0) < 20 && !ctx.hasQuarry && canAffordBuilding(ctx.resources, 'quarry')) {
    push({
      id: 'low_stone',
      priority: 2,
      icon: 'quarry',
      textKey: 'adv_lowStone',
      action: { type: 'placeBuilding', buildingType: 'quarry' },
    });
  }

  // --- PRIORITY 3: Missing basic production buildings ---
  if (!ctx.hasWoodcutter && canAffordBuilding(ctx.resources, 'woodcutter')) {
    push({
      id: 'build_woodcutter',
      priority: 3,
      icon: 'woodcutter',
      textKey: 'adv_buildWoodcutter',
      action: { type: 'placeBuilding', buildingType: 'woodcutter' },
    });
  }
  if (!ctx.hasFarm && canAffordBuilding(ctx.resources, 'farm')) {
    push({
      id: 'build_farm',
      priority: 3,
      icon: 'farm',
      textKey: 'adv_buildFarm',
      action: { type: 'placeBuilding', buildingType: 'farm' },
    });
  }

  // --- PRIORITY 4: Worker & storage management ---
  if (ctx.idleWorkers.length > 0 && ctx.openWorkplaces.length > 0) {
    push({
      id: 'idle_workers',
      priority: 4,
      icon: 'worker',
      textKey: 'adv_idleWorkers',
      action: { type: 'openSheet', tab: 'workers' },
    });
  }
  if ((ctx.woodRatio >= 0.85 || ctx.stoneRatio >= 0.85) && canAffordBuilding(ctx.resources, 'stockpile')) {
    push({
      id: 'storage_full_wood_stone',
      priority: 4,
      icon: 'stockpile',
      textKey: 'adv_storageWoodFull',
      action: { type: 'placeBuilding', buildingType: 'stockpile' },
    });
  }
  if (ctx.foodRatio >= 0.85 && canAffordBuilding(ctx.resources, 'granary')) {
    push({
      id: 'storage_full_food',
      priority: 4,
      icon: 'granary',
      textKey: 'adv_storageFoodFull',
      action: { type: 'placeBuilding', buildingType: 'granary' },
    });
  }
  if (ctx.damagedBuilding && ctx.damagedBuilding.type !== 'keep') {
    push({
      id: 'damaged_building',
      priority: 4,
      icon: 'repair',
      textKey: 'adv_repairDamaged',
      action: { type: 'focusBuilding', id: ctx.damagedBuilding.id },
    });
  }

  // --- PRIORITY 5: Population & housing development ---
  if (ctx.popUsed >= ctx.popCap && canAffordBuilding(ctx.resources, 'house')) {
    push({
      id: 'build_house',
      priority: 5,
      icon: 'house',
      textKey: 'adv_buildHouse',
      action: { type: 'placeBuilding', buildingType: 'house' },
    });
  }

  // --- PRIORITY 6: Economic expansion ---
  if (!ctx.hasQuarry && canAffordBuilding(ctx.resources, 'quarry')) {
    push({
      id: 'build_quarry',
      priority: 6,
      icon: 'quarry',
      textKey: 'adv_buildQuarry',
      action: { type: 'placeBuilding', buildingType: 'quarry' },
    });
  }
  if (!ctx.hasGoldMine && canAffordBuilding(ctx.resources, 'gold_mine')) {
    push({
      id: 'build_gold_mine',
      priority: 6,
      icon: 'gold_mine',
      textKey: 'adv_buildGoldMine',
      action: { type: 'placeBuilding', buildingType: 'gold_mine' },
    });
  }
  if (!ctx.hasMarket && ctx.hasWoodcutter && ctx.hasFarm && canAffordBuilding(ctx.resources, 'market')) {
    push({
      id: 'build_market',
      priority: 6,
      icon: 'market',
      textKey: 'adv_buildMarket',
      action: { type: 'placeBuilding', buildingType: 'market' },
    });
  }

  // --- PRIORITY 7: Military preparation ---
  if (!ctx.hasBarracks && canAffordBuilding(ctx.resources, 'barracks')) {
    push({
      id: 'build_barracks',
      priority: 7,
      icon: 'barracks',
      textKey: 'adv_buildBarracks',
      action: { type: 'placeBuilding', buildingType: 'barracks' },
    });
  }
  if (
    ctx.hasBuiltBarracks &&
    ctx.playerSoldiers.length < 9 &&
    ctx.popUsed < ctx.popCap &&
    (canAffordCost(ctx.resources, UNIT_DEFS.swordsman.cost) || canAffordCost(ctx.resources, UNIT_DEFS.archer.cost))
  ) {
    push({
      id: 'train_soldiers',
      priority: 7,
      icon: 'swordsman',
      textKey: 'adv_trainSoldiers',
      action: { type: 'openSheet', tab: 'army' },
    });
  }
  if (!ctx.hasWatchtower && ctx.waveNumber >= 2 && canAffordBuilding(ctx.resources, 'watchtower')) {
    push({
      id: 'build_watchtower',
      priority: 7,
      icon: 'watchtower',
      textKey: 'adv_buildWatchtower',
      action: { type: 'placeBuilding', buildingType: 'watchtower' },
    });
  }

  // --- PRIORITY 8: Optional improvements ---
  if (
    ctx.workers.length < 8 &&
    ctx.popUsed < ctx.popCap &&
    canAffordCost(ctx.resources, WORKER_CONFIG.cost)
  ) {
    push({
      id: 'recruit_worker',
      priority: 8,
      icon: 'worker',
      textKey: 'adv_recruitWorker',
      action: { type: 'openSheet', tab: 'workers' },
    });
  }
  if (!ctx.hasWall && (ctx.hasBarracks || ctx.hasWatchtower) && canAffordBuilding(ctx.resources, 'wall')) {
    push({
      id: 'build_wall',
      priority: 8,
      icon: 'wall',
      textKey: 'adv_buildWall',
      action: { type: 'placeBuilding', buildingType: 'wall' },
    });
  }
  if (ctx.hasBuiltMarket && (ctx.woodRatio >= 0.85 || ctx.stoneRatio >= 0.85 || ctx.foodRatio >= 0.85)) {
    push({
      id: 'trade_surplus',
      priority: 8,
      icon: 'market',
      textKey: 'adv_tradeSurplus',
      action: { type: 'openMarket' },
    });
  }

  recs.sort((a, b) => a.priority - b.priority);
  return recs;
}
