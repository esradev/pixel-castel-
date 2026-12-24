// Crownhold — Worker System Facade (delegates to unified /js/sim/simulation.js)
// Single simulation architecture with clean backward-compatible exports.

import { NavigationSystem } from './sim/core.js';
import {
  ConstructionSystem,
  TaskSystem,
  UnitManager,
  WORKER_STATE,
  WORKER_STATES,
  createWorkerEntity,
  getWorkerDisplayStatus,
  resetWorkerIds,
} from './sim/simulation.js';

export { WORKER_STATE, WORKER_STATES, resetWorkerIds };

export function createWorker(x, y) {
  return createWorkerEntity(x, y);
}

export function findWorkerAtWorld(workers, wx, wy, radius = 15) {
  let best = null;
  let bestD = radius;
  for (let i = 0; i < workers.length; i++) {
    const w = workers[i];
    const d = Math.hypot(w.x - wx, w.y - (wy + 8));
    const dFeet = Math.hypot(w.x - wx, w.y - wy);
    const minD = Math.min(d, dFeet);
    if (minD <= bestD) {
      bestD = minD;
      best = w;
    }
  }
  return best;
}

export function getWorkerStatusInfo(worker, buildings = []) {
  return getWorkerDisplayStatus(worker, buildings);
}

export function setWorkerPathTo(worker, world, buildings, destX, destY) {
  const res = NavigationSystem.findPathDetailed(world, buildings, worker.x, worker.y, destX, destY);
  if (res.reachable && res.path) {
    worker.path = res.path;
    worker.targetX = res.goal.x;
    worker.targetY = res.goal.y;
    worker.navVersion = res.navVersion;
    return true;
  }
  worker.path = [];
  return false;
}

export function orderWorkerMove(game, worker, wx, wy) {
  return TaskSystem.orderWorkerMove(game, worker, wx, wy);
}

export function releaseWorkerTask(worker, world = null) {
  return TaskSystem.clearWorkerTask(worker, world);
}

export function countWorkersOnBuilding(workers, buildingId, activeOnly = false) {
  return ConstructionSystem.countWorkersOnBuilding(workers, buildingId, activeOnly);
}

export function sendWorkerToWorkplace(game, worker, building) {
  return TaskSystem.sendWorkerToWorkplace(game, worker, building);
}

export function sendWorkerHome(game, worker) {
  return TaskSystem.sendWorkerHome(game, worker);
}

export function assignWorkerToBuilding(game, worker, building, kind = 'build') {
  return ConstructionSystem.assignWorkerToBuilding(game, worker, building, kind);
}

export function getWorkerSummary(workers) {
  let available = 0;
  let employed = 0;
  let constructing = 0;
  let repairing = 0;
  let gathering = 0;
  let transporting = 0;
  let waiting = 0;

  for (let i = 0; i < workers.length; i++) {
    const w = workers[i];
    if (w.workplaceId) employed++;
    if (w.state === WORKER_STATE.CONSTRUCTING || (w.state === WORKER_STATE.MOVING && w.taskPhase === 'build')) {
      constructing++;
    } else if (w.state === WORKER_STATE.REPAIRING || (w.state === WORKER_STATE.MOVING && w.taskPhase === 'repair')) {
      repairing++;
    } else if (w.state === WORKER_STATE.TRANSPORTING) {
      transporting++;
    } else if (w.state === WORKER_STATE.GATHERING) {
      gathering++;
    } else if (w.state === WORKER_STATE.WAITING) {
      waiting++;
    } else if (!w.workplaceId) {
      available++;
    }
  }

  return {
    total: workers.length,
    available,
    employed,
    constructing,
    repairing,
    gathering,
    transporting,
    waiting,
  };
}

export function updateWorkers(game, dt, movementGrid = null) {
  // Unified simulation tick runs through UnitManager.update in game.js.
  // If called standalone by external tests/callers, advance workers safely here.
  const grid = movementGrid;
  if (grid) {
    UnitManager._updateWorkers(game, Math.min(0.05, Math.max(0, dt)), grid);
  } else {
    UnitManager.update(game, dt);
  }
}
