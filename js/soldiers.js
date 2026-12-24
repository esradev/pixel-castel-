// Crownhold — Soldiers & Combat Facade (delegates to unified /js/sim/simulation.js)
// Single simulation architecture with clean backward-compatible exports.

import {
  CombatSystem,
  SOLDIER_STATE,
  UnitManager,
  createSoldierEntity,
  getSoldierDisplayStatus,
  resetUnitIds,
} from './sim/simulation.js';

export { SOLDIER_STATE, resetUnitIds };

export function createUnit(type, x, y, diffDef = null) {
  return createSoldierEntity(type, x, y, diffDef);
}

export function assignFormationMove(units, destX, destY, world = null, buildings = [], mode = 'move') {
  return CombatSystem.assignFormationMove(units, destX, destY, world, buildings, mode);
}

export function orderAttackTarget(units, enemy, world = null) {
  return CombatSystem.orderAttackTarget(units, enemy, world);
}

export function orderPatrol(units, destX, destY, world = null, buildings = []) {
  return CombatSystem.orderPatrol(units, destX, destY, world, buildings);
}

export function orderDefend(units, world = null) {
  return CombatSystem.orderDefend(units, world);
}

export function findUnitAtWorld(units, wx, wy, team = 'player', radius = 15) {
  let best = null;
  let bestD = radius;
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (u.hp <= 0 || u.team !== team) continue;
    const dBody = Math.hypot(u.x - wx, u.y - (wy + 8));
    const dFeet = Math.hypot(u.x - wx, u.y - wy);
    const minD = Math.min(dBody, dFeet);
    if (minD <= bestD) {
      bestD = minD;
      best = u;
    }
  }
  return best;
}

export function stopUnits(units, world = null) {
  return CombatSystem.stopUnits(units, world);
}

export function getSoldierStatus(u) {
  return getSoldierDisplayStatus(u);
}

export function updateUnits(game, dt, movementGrid = null) {
  // Unified simulation tick runs through UnitManager.update in game.js.
  // If called standalone by external tests/callers, advance soldiers + projectiles safely here.
  const grid = movementGrid;
  if (grid) {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    UnitManager._updateSoldiers(game, safeDt, grid);
    UnitManager._updateProjectiles(game, safeDt);
  } else {
    UnitManager.update(game, dt);
  }
}
