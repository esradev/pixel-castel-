// Crownhold — Medieval Worker System, Grid BFS Pathfinding & Task Manager
// Completely separate from soldiers.js. Handles construction hauling, building,
// repairs, ambient castle idling, and safe task cleanup.

import {
  BUILDING_DEFS,
  TILE_SIZE,
  WORKER_CONFIG,
} from './config.js';
import { spawnDust, spawnParticles, spawnPopup } from './entities.js';
import { sound } from './audio.js';
import { PRODUCTION_TABLES, ResourceManager, StorageManager } from './economy.js';
import { canOccupyPosition, canTraverseSegment, findGridPath } from './pathfinding.js';
import { createMovementGrid, moveWithAvoidance } from './movement.js';

let nextWorkerId = 1;

export function resetWorkerIds() {
  nextWorkerId = 1;
}

export const WORKER_STATES = {
  IDLE: 'IDLE',
  WALKING_TO_MATERIAL: 'WALKING_TO_MATERIAL',
  COLLECTING_MATERIAL: 'COLLECTING_MATERIAL',
  WALKING_TO_CONSTRUCTION: 'WALKING_TO_CONSTRUCTION',
  BUILDING: 'BUILDING',
  WALKING_TO_REPAIR: 'WALKING_TO_REPAIR',
  REPAIRING: 'REPAIRING',
  RETURNING_HOME: 'RETURNING_HOME',
  // Explicit realistic workplace & node-gathering loop
  WALKING_TO_WORKPLACE: 'WALKING_TO_WORKPLACE',
  MOVING_TO_RESOURCE: 'MOVING_TO_RESOURCE',
  WORKING: 'WORKING',
  COLLECTING: 'COLLECTING',
  RETURNING_TO_STORAGE: 'RETURNING_TO_STORAGE',
  DEPOSITING: 'DEPOSITING',
  RESTING: 'RESTING',
  WAITING_STORAGE_FULL: 'WAITING_STORAGE_FULL',
  // Aliases kept for compatibility with older checks
  ECON_WORKING: 'WORKING',
  ECON_COLLECTING: 'COLLECTING',
  WALKING_TO_STORAGE: 'RETURNING_TO_STORAGE',
};

const WORK_MODES = ['hammer', 'saw', 'place'];
const WORKER_NAMES = [
  'Alden', 'Bram', 'Cedric', 'Doran', 'Edric', 'Fulk', 'Garrick',
  'Hugh', 'Ivo', 'Jory', 'Kael', 'Leofric', 'Milo', 'Niles',
];

export function createWorker(x, y) {
  const idNum = nextWorkerId++;
  const name = WORKER_NAMES[(idNum - 1) % WORKER_NAMES.length];
  return {
    id: `w_${idNum}`,
    name,
    type: 'worker',
    variant: idNum % 3,
    x,
    y,
    collisionRadius: 5,
    facing: idNum % 2 === 0 ? 1 : -1,
    selected: false,
    state: WORKER_STATES.IDLE,
    taskBuildingId: null,
    carrying: null, // 'wood' | 'stone' | null
    slotIndex: idNum % 4,
    workMode: WORK_MODES[idNum % WORK_MODES.length],
    workModeTimer: 2.0 + Math.random() * 2.5,
    actionTimer: 0,
    particleTimer: 0.4 + Math.random() * 0.4,
    collectTimer: 0,
    idleTimer: 1.5 + Math.random() * 3.0,
    blinkTimer: 2.2 + Math.random() * 3.5,
    isBlinking: false,
    animTimer: Math.random() * 2.0,
    idlePhase: Math.random() * Math.PI * 2,
    dustTimer: 0.3,
    path: [], // array of {x, y} world waypoints
    pathFailed: false,
    pathStuckTimer: 0,
    pathRetryTimer: 0,
    targetX: x,
    targetY: y,
    // Economy employment fields
    workplaceId: null,
    workplaceType: null,
    profession: null,
    econPhase: null,
    targetDeposit: null, // { tx, ty, name, resource, typeId }
    waitingReason: null,
    carryingAmount: 0,
    prodTimer: 0,
    workTimer: 0,
    restTimer: 0,
    stuckTimer: 0,
    routeWarningShown: false,
    lastPosX: x,
    lastPosY: y,
  };
}

export function findWorkerAtWorld(workers, wx, wy, radius = 15) {
  let best = null;
  let bestDist = radius;
  for (let i = 0; i < workers.length; i++) {
    const w = workers[i];
    const d = Math.hypot(w.x - wx, w.y - 8 - wy);
    if (d <= bestDist) {
      bestDist = d;
      best = w;
    }
  }
  return best;
}

export function getWorkerStatusInfo(worker, buildings) {
  const workB = worker.workplaceId
    ? buildings.find((bd) => bd.id === worker.workplaceId && bd.hp > 0)
    : null;
  if (workB) {
    const prof = worker.profession || 'Worker';
    const nodeName = (worker.targetDeposit && worker.targetDeposit.name) || 'resource';
    switch (worker.state) {
      case WORKER_STATES.WALKING_TO_WORKPLACE:
        return { status: prof, task: `Heading to ${workB.name}`, dest: workB.name, busy: true };
      case WORKER_STATES.MOVING_TO_RESOURCE:
        return { status: 'Seeking', task: `Walking to ${nodeName}`, dest: nodeName, busy: true };
      case WORKER_STATES.WORKING:
        return {
          status: prof,
          task: workB.type === 'farm' ? `Harvesting ${workB.name}` : `Gathering ${nodeName}`,
          dest: nodeName,
          busy: true,
        };
      case WORKER_STATES.COLLECTING:
        return { status: 'Collecting', task: `Picking up ${worker.carrying || 'yield'}`, dest: nodeName, busy: true };
      case WORKER_STATES.RETURNING_TO_STORAGE:
        return {
          status: 'Transporting',
          task: `Carrying ${worker.carryingAmount || 1} ${worker.carrying || 'goods'}`,
          dest: 'Storage',
          busy: true,
        };
      case WORKER_STATES.DEPOSITING:
        return { status: 'Delivering', task: `Unloading ${worker.carrying || 'goods'}`, dest: 'Storage', busy: true };
      case WORKER_STATES.RESTING:
        return { status: 'Resting', task: 'Brief rest', dest: workB.name, busy: true };
      case WORKER_STATES.WAITING_STORAGE_FULL:
        return { status: 'Waiting', task: worker.waitingReason || 'Storage full', dest: workB.name, busy: true, warn: true };
      default:
        return {
          status: worker.waitingReason ? 'Idle' : prof,
          task: worker.waitingReason || `Assigned to ${workB.name}`,
          dest: workB.name,
          busy: !worker.waitingReason,
          warn: Boolean(worker.waitingReason),
        };
    }
  }

  const b = worker.taskBuildingId
    ? buildings.find((bd) => bd.id === worker.taskBuildingId && bd.hp > 0)
    : null;
  const bName = b ? b.name : 'Keep Courtyard';

  switch (worker.state) {
    case WORKER_STATES.WALKING_TO_MATERIAL:
      return { status: 'Fetching Supplies', task: `Hauling for ${bName}`, dest: 'Keep Depot', busy: true };
    case WORKER_STATES.COLLECTING_MATERIAL:
      return { status: 'Loading', task: `Gathering ${worker.pendingMaterial || 'wood'}`, dest: 'Keep Depot', busy: true };
    case WORKER_STATES.WALKING_TO_CONSTRUCTION:
      return { status: 'Walking to Site', task: `Build ${bName}`, dest: bName, busy: true };
    case WORKER_STATES.BUILDING:
      return { status: 'Constructing', task: `Building ${bName}`, dest: bName, busy: true };
    case WORKER_STATES.WALKING_TO_REPAIR:
      return { status: 'Walking to Repair', task: `Repair ${bName}`, dest: bName, busy: true };
    case WORKER_STATES.REPAIRING:
      return { status: 'Repairing', task: `Repairing ${bName}`, dest: bName, busy: true };
    case WORKER_STATES.RETURNING_HOME:
      return { status: 'Returning', task: 'Heading to Keep', dest: 'Keep Courtyard', busy: false };
    default:
      return { status: 'Available', task: 'Awaiting Orders', dest: 'Keep Courtyard', busy: false };
  }
}

// ============================================================
// GRID A* PATHFINDER (avoids water, buildings & walls)
// ============================================================
// Pick a clean walkable perimeter work spot around a building
function getPerimeterSlot(b, slotIndex) {
  const x0 = b.tx * TILE_SIZE;
  const x1 = (b.tx + b.width) * TILE_SIZE;
  const y0 = b.ty * TILE_SIZE;
  const y1 = (b.ty + b.height) * TILE_SIZE;
  const slots = [
    { x: (x0 + x1) * 0.5 - 10, y: y1 + 8, face: 1 },
    { x: (x0 + x1) * 0.5 + 10, y: y1 + 8, face: -1 },
    { x: x0 - 9, y: (y0 + y1) * 0.5 + 4, face: 1 },
    { x: x1 + 9, y: (y0 + y1) * 0.5 + 4, face: -1 },
    { x: (x0 + x1) * 0.5, y: y0 - 6, face: 1 },
  ];
  return slots[slotIndex % slots.length];
}

function getKeepHomeSpot(buildings, slotIndex = 0) {
  const keep = buildings.find((b) => b.type === 'keep' && b.hp > 0);
  if (!keep) return { x: 400, y: 340 };
  const cx = (keep.tx + keep.width * 0.5) * TILE_SIZE;
  const cy = (keep.ty + keep.height) * TILE_SIZE + 14;
  const offsets = [
    [-22, 2],
    [22, 2],
    [-12, 16],
    [14, 15],
    [-34, 10],
    [34, 10],
  ];
  const off = offsets[slotIndex % offsets.length];
  return { x: cx + off[0], y: cy + off[1] };
}

function getMaterialDepotSpot(buildings, material = 'wood') {
  const keep = buildings.find((b) => b.type === 'keep' && b.hp > 0);
  if (!keep) return { x: 360, y: 330 };
  const cx = (keep.tx + keep.width * 0.5) * TILE_SIZE;
  const bottomY = (keep.ty + keep.height) * TILE_SIZE + 10;
  return material === 'stone'
    ? { x: cx + 28, y: bottomY + 4 }
    : { x: cx - 28, y: bottomY + 4 };
}

export function setWorkerPathTo(worker, world, buildings, destX, destY) {
  const p = findGridPath(world, buildings, worker.x, worker.y, destX, destY);
  if (!p) {
    worker.path = [];
    worker.pathFailed = true;
    worker.pathRetryTimer = 1.2;
    worker.targetX = destX;
    worker.targetY = destY;
    return false;
  }
  if (p.length > 0 && canOccupyPosition(world, buildings, destX, destY, worker.collisionRadius)) {
    p[p.length - 1] = { x: destX, y: destY };
  }
  worker.path = p;
  worker.pathFailed = false;
  worker.pathStuckTimer = 0;
  worker.pathRetryTimer = 0;
  worker.targetX = destX;
  worker.targetY = destY;
  return true;
}

export function releaseWorkerTask(worker, world = null) {
  if (world && world.releaseAllWorkerNodes) {
    world.releaseAllWorkerNodes(worker.id);
  }
  worker.taskBuildingId = null;
  worker.carrying = null;
  worker.carryingAmount = 0;
  worker.targetDeposit = null;
  worker.waitingReason = null;
  worker.state = WORKER_STATES.IDLE;
  worker.path = [];
}

export function countWorkersOnBuilding(workers, buildingId, activeOnly = false) {
  let n = 0;
  for (let i = 0; i < workers.length; i++) {
    const w = workers[i];
    if (w.taskBuildingId !== buildingId) continue;
    if (activeOnly) {
      if (w.state === WORKER_STATES.BUILDING || w.state === WORKER_STATES.REPAIRING) n++;
    } else {
      n++;
    }
  }
  return n;
}

export function sendWorkerToWorkplace(game, worker, building) {
  if (game.world && game.world.releaseAllWorkerNodes) {
    game.world.releaseAllWorkerNodes(worker.id);
  }
  worker.taskBuildingId = null;
  worker.carrying = null;
  worker.carryingAmount = 0;
  worker.targetDeposit = null;
  worker.waitingReason = null;
  worker.state = WORKER_STATES.WALKING_TO_WORKPLACE;
  const slot = getPerimeterSlot(building, worker.slotIndex);
  setWorkerPathTo(worker, game.world, game.buildings, slot.x, slot.y);
}

export function sendWorkerHome(game, worker) {
  if (game.world && game.world.releaseAllWorkerNodes) {
    game.world.releaseAllWorkerNodes(worker.id);
  }
  worker.taskBuildingId = null;
  worker.carrying = null;
  worker.carryingAmount = 0;
  worker.targetDeposit = null;
  worker.waitingReason = null;
  worker.state = WORKER_STATES.RETURNING_HOME;
  const home = getKeepHomeSpot(game.buildings, worker.slotIndex);
  setWorkerPathTo(worker, game.world, game.buildings, home.x, home.y);
}

export function getWorkerSummary(workers) {
  let available = 0;
  let constructing = 0;
  let repairing = 0;
  let returning = 0;
  let employed = 0;
  let transporting = 0;
  let waiting = 0;
  for (let i = 0; i < workers.length; i++) {
    const w = workers[i];
    const s = w.state;
    if (w.workplaceId) {
      employed++;
      if (s === WORKER_STATES.WALKING_TO_STORAGE || s === WORKER_STATES.DEPOSITING) {
        transporting++;
      } else if (s === WORKER_STATES.WAITING_STORAGE_FULL) {
        waiting++;
      }
      continue;
    }
    if (s === WORKER_STATES.IDLE) {
      available++;
    } else if (s === WORKER_STATES.RETURNING_HOME) {
      available++;
      returning++;
    } else if (
      s === WORKER_STATES.BUILDING ||
      s === WORKER_STATES.WALKING_TO_CONSTRUCTION ||
      s === WORKER_STATES.WALKING_TO_MATERIAL ||
      s === WORKER_STATES.COLLECTING_MATERIAL
    ) {
      constructing++;
    } else if (s === WORKER_STATES.REPAIRING || s === WORKER_STATES.WALKING_TO_REPAIR) {
      repairing++;
    }
  }
  return {
    total: workers.length,
    available,
    constructing,
    repairing,
    returning,
    employed,
    transporting,
    waiting,
  };
}

// ============================================================
// LIGHTWEIGHT TASK MANAGER (Repair priority > Construction > Return home)
// ============================================================
function findBestTaskForWorker(game, worker) {
  const { buildings, workers } = game;

  // 1. Prioritize buildings requesting repair OR damaged buildings when auto-repair is ON
  let bestRepair = null;
  let bestRepairScore = Infinity;

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (!b.built || b.hp <= 0 || b.hp >= b.maxHp) continue;
    const needsRepair = b.repairRequested || (game.autoRepairEnabled && b.hp < b.maxHp * 0.96);
    if (!needsRepair) continue;

    const def = BUILDING_DEFS[b.type];
    const assigned = countWorkersOnBuilding(workers, b.id, false);
    if (assigned >= (def.maxWorkers || 3)) continue;

    const hpRatio = b.hp / b.maxHp;
    const score = (b.type === 'keep' ? -1.5 : 0) + hpRatio + assigned * 0.35;
    if (score < bestRepairScore) {
      bestRepairScore = score;
      bestRepair = b;
    }
  }

  if (bestRepair) {
    return { kind: 'repair', building: bestRepair };
  }

  // 2. Active construction sites needing workers (favor sites with fewer workers)
  let bestBuild = null;
  let bestBuildScore = Infinity;

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (b.built || b.hp <= 0) continue;
    const def = BUILDING_DEFS[b.type];
    const assigned = countWorkersOnBuilding(workers, b.id, false);
    if (assigned >= (def.maxWorkers || 3)) continue;

    const score = assigned * 1.4 - (b.buildProgress / Math.max(1, b.buildTime)) * 0.4;
    if (score < bestBuildScore) {
      bestBuildScore = score;
      bestBuild = b;
    }
  }

  if (bestBuild) {
    return { kind: 'build', building: bestBuild };
  }

  return null;
}

export function assignWorkerToBuilding(game, worker, building, kind = 'build') {
  const def = BUILDING_DEFS[building.type];
  worker.taskBuildingId = building.id;
  worker.slotIndex = countWorkersOnBuilding(game.workers, building.id, false) % 5;

  const mat = def.material === 'stone' ? 'stone' : 'wood';
  const depot = getMaterialDepotSpot(game.buildings, mat);
  worker.pendingKind = kind;
  worker.pendingMaterial = mat;

  // Walk to depot beside Keep first to visibly carry materials to the site!
  const distToDepot = Math.hypot(worker.x - depot.x, worker.y - depot.y);
  if (distToDepot < 24) {
    worker.carrying = mat;
    const slot = getPerimeterSlot(building, worker.slotIndex);
    worker.state = kind === 'repair' ? WORKER_STATES.WALKING_TO_REPAIR : WORKER_STATES.WALKING_TO_CONSTRUCTION;
    setWorkerPathTo(worker, game.world, game.buildings, slot.x, slot.y);
  } else {
    worker.state = WORKER_STATES.WALKING_TO_MATERIAL;
    setWorkerPathTo(worker, game.world, game.buildings, depot.x, depot.y);
  }
}

function stepAlongPath(worker, dt, speed, particles, world, buildings, movementGrid) {
  if (worker.pathFailed) {
    worker.pathRetryTimer = Math.max(0, worker.pathRetryTimer - dt);
    if (worker.pathRetryTimer === 0) {
      setWorkerPathTo(worker, world, buildings, worker.targetX, worker.targetY);
    }
    return false;
  }
  if (!worker.path || worker.path.length === 0) return true;
  const nextWaypoint = worker.path[0];
  if (!canOccupyPosition(world, buildings, nextWaypoint.x, nextWaypoint.y, worker.collisionRadius)) {
    setWorkerPathTo(worker, world, buildings, worker.targetX, worker.targetY);
    if (worker.pathFailed || worker.path.length === 0) return !worker.pathFailed;
  }
  while (
    worker.path.length > 1 &&
    canTraverseSegment(world, buildings, worker.x, worker.y, worker.path[1].x, worker.path[1].y, worker.collisionRadius)
  ) {
    worker.path.shift();
  }
  const wp = worker.path[0];
  const dx = wp.x - worker.x;
  const dy = wp.y - worker.y;
  const dist = Math.hypot(dx, dy);

  if (dist <= 4.5) {
    worker.path.shift();
    worker.pathStuckTimer = 0;
    return worker.path.length === 0;
  }

  const approachSpeed = Math.min(speed, dist * 5);
  const previousDistance = dist;
  const moved = moveWithAvoidance(
    worker,
    (dx / dist) * approachSpeed,
    (dy / dist) * approachSpeed,
    dt,
    world,
    buildings,
    movementGrid,
    dist
  );
  const remainingDistance = Math.hypot(wp.x - worker.x, wp.y - worker.y);
  if (moved && remainingDistance < previousDistance - 0.05) {
    worker.pathStuckTimer = 0;
  } else {
    worker.pathStuckTimer += dt;
    worker.pathRetryTimer = Math.max(0, worker.pathRetryTimer - dt);
    if (worker.pathStuckTimer >= 1.6 && worker.pathRetryTimer === 0) {
      setWorkerPathTo(worker, world, buildings, worker.targetX, worker.targetY);
      worker.pathRetryTimer = 0.45;
      worker.pathStuckTimer = 0;
    }
  }
  if (moved) {
    if (Math.abs(worker.moveVx) > 2) worker.facing = worker.moveVx >= 0 ? 1 : -1;
    worker.animTimer += dt * 7.5;
    worker.dustTimer -= dt;
    if (worker.dustTimer <= 0) {
      worker.dustTimer = 0.34 + Math.random() * 0.14;
      spawnDust(particles, worker.x, worker.y + 1);
    }
  } else {
    worker.animTimer = 0;
  }
  return false;
}

function pickBestApproachPoint(tx, ty, workerX, workerY) {
  const cx = (tx + 0.5) * TILE_SIZE;
  const cy = (ty + 0.5) * TILE_SIZE;
  const dx = workerX - cx;
  const dy = workerY - cy;
  const d = Math.hypot(dx, dy) || 1;
  return {
    x: cx + (dx / d) * 22,
    y: cy + (dy / d) * 22,
    face: cx >= workerX ? 1 : -1,
  };
}

function assignNextResourceJob(game, w, workB) {
  const table = PRODUCTION_TABLES[workB.type];
  if (!table) {
    w.state = WORKER_STATES.IDLE;
    return false;
  }

  // Release any stale reservation first
  if (w.targetDeposit && game.world && game.world.releaseNode) {
    game.world.releaseNode(w.targetDeposit.tx, w.targetDeposit.ty, w.id);
  }
  w.targetDeposit = null;

  // Check storage space before sending worker out to chop/mine
  if (!StorageManager.hasSpace(game.resources, game.buildings, table.resource, 1)) {
    w.state = WORKER_STATES.WAITING_STORAGE_FULL;
    w.waitingReason = 'Storage full';
    w.idleTimer = 1.4;
    if (game.economy) game.economy.warnStorageFull(game, table.resource);
    return false;
  }

  // Farm workers physically tend their own farm plot
  if (table.depositTerrain === null) {
    const fx = (workB.tx + 0.35 + (w.slotIndex % 3) * 0.65) * TILE_SIZE;
    const fy = (workB.ty + 0.45 + ((w.slotIndex + 1) % 2) * 0.85) * TILE_SIZE;
    w.targetDeposit = {
      tx: workB.tx,
      ty: workB.ty,
      name: `${workB.name} Plot`,
      resource: 'food',
      typeId: 'farm',
      workTime: table.workTime || 2.8,
      batchSize: table.batchSize || 2,
      isFarm: true,
    };
    w.waitingReason = null;
    w.state = WORKER_STATES.MOVING_TO_RESOURCE;
    setWorkerPathTo(w, game.world, game.buildings, fx, fy);
    return true;
  }

  const nearby = game.world.getNearbyDeposits(
    table.depositTerrain,
    workB.tx,
    workB.ty,
    workB.width,
    workB.height,
    table.radiusTiles
  );
  const candidate = nearby.find((node) => {
    if (node.reservedBy && node.reservedBy !== w.id) return false;
    const approach = pickBestApproachPoint(node.tx, node.ty, w.x, w.y);
    return Boolean(findGridPath(game.world, game.buildings, w.x, w.y, approach.x, approach.y));
  });

  if (!candidate) {
    // No unreserved non-depleted resource node nearby — return to workplace and mark status
    const allNearby = game.world.getNearbyDeposits(
      table.depositTerrain,
      workB.tx,
      workB.ty,
      workB.width,
      workB.height,
      table.radiusTiles
    );
    const unreserved = allNearby.some((node) => !node.reservedBy || node.reservedBy === w.id);
    w.waitingReason = allNearby.length > 0
      ? unreserved ? 'No reachable resource nearby' : 'Waiting for free resource'
      : table.missingReason;
    if (unreserved && !w.routeWarningShown && game.notify) {
      game.notify('No reachable resource node nearby.', 'warn', 2200);
      w.routeWarningShown = true;
    }
    w.state = WORKER_STATES.RESTING;
    w.restTimer = 2.0;
    const slot = getPerimeterSlot(workB, w.slotIndex);
    setWorkerPathTo(w, game.world, game.buildings, slot.x, slot.y);
    return false;
  }

  if (!game.world.reserveNode(candidate.tx, candidate.ty, w.id)) {
    w.waitingReason = 'Waiting for free resource';
    w.state = WORKER_STATES.RESTING;
    w.restTimer = 1.2;
    return false;
  }

  const info = game.world.getNodeInfo(candidate.tx, candidate.ty);
  w.routeWarningShown = false;
  const approach = pickBestApproachPoint(candidate.tx, candidate.ty, w.x, w.y);
  w.targetDeposit = {
    tx: candidate.tx,
    ty: candidate.ty,
    name: info ? info.name : candidate.name || table.resource,
    resource: table.resource,
    typeId: info ? info.typeId : null,
    workTime: info && info.def ? info.def.workTime : 2.6,
    batchSize: info && info.def ? info.def.batchSize : table.batchSize,
    isFarm: false,
  };
  w.waitingReason = null;
  w.state = WORKER_STATES.MOVING_TO_RESOURCE;
  w.stuckTimer = 0;
  w.lastPosX = w.x;
  w.lastPosY = w.y;
  setWorkerPathTo(w, game.world, game.buildings, approach.x, approach.y);
  return true;
}

export function updateWorkers(game, dt, movementGrid = null) {
  const { workers, buildings, world, particles } = game;
  const ownsMovementGrid = !movementGrid;
  movementGrid = movementGrid || createMovementGrid(workers.concat(game.units || []));

  for (let i = 0; i < workers.length; i++) {
    const w = workers[i];

    if (w.pathFailed) {
      w.pathFailed = false;
      w.path = [];
      w.waitingReason = 'No reachable route';
      if (game.notify) game.notify('A worker cannot reach its destination.', 'warn', 2200);
      if (w.workplaceId) {
        w.state = WORKER_STATES.WAITING_STORAGE_FULL;
        w.idleTimer = 2;
      } else {
        w.state = WORKER_STATES.IDLE;
        w.taskBuildingId = null;
      }
    }

    // Blink animation
    w.blinkTimer -= dt;
    if (w.blinkTimer <= 0) {
      if (w.isBlinking) {
        w.isBlinking = false;
        w.blinkTimer = 2.5 + Math.random() * 4.0;
      } else {
        w.isBlinking = true;
        w.blinkTimer = 0.14;
      }
    }

    // Validate assigned economy workplace still exists
    const workB = w.workplaceId
      ? buildings.find((b) => b.id === w.workplaceId && b.hp > 0)
      : null;
    if (w.workplaceId && !workB) {
      w.workplaceId = null;
      w.workplaceType = null;
      w.profession = null;
      w.carrying = null;
      w.carryingAmount = 0;
      w.waitingReason = null;
      w.state = WORKER_STATES.RETURNING_HOME;
      const home = getKeepHomeSpot(buildings, i);
      setWorkerPathTo(w, world, buildings, home.x, home.y);
    }

    // Validate existing construction/repair task building still exists
    let taskB = w.taskBuildingId
      ? buildings.find((b) => b.id === w.taskBuildingId && b.hp > 0)
      : null;

    if (w.taskBuildingId && !taskB) {
      releaseWorkerTask(w);
    }

    // If construction finished or repair reached full HP, release worker home!
    if (taskB) {
      if (
        (w.state === WORKER_STATES.BUILDING || w.state === WORKER_STATES.WALKING_TO_CONSTRUCTION || w.pendingKind === 'build') &&
        taskB.built
      ) {
        w.taskBuildingId = null;
        w.carrying = null;
        w.state = WORKER_STATES.RETURNING_HOME;
        const home = getKeepHomeSpot(buildings, i);
        setWorkerPathTo(w, world, buildings, home.x, home.y);
        taskB = null;
      } else if (
        (w.state === WORKER_STATES.REPAIRING || w.state === WORKER_STATES.WALKING_TO_REPAIR || w.pendingKind === 'repair') &&
        taskB.hp >= taskB.maxHp
      ) {
        taskB.repairRequested = false;
        w.taskBuildingId = null;
        w.carrying = null;
        w.state = WORKER_STATES.RETURNING_HOME;
        const home = getKeepHomeSpot(buildings, i);
        setWorkerPathTo(w, world, buildings, home.x, home.y);
        taskB = null;
      }
    }

    // Auto-assign UNEMPLOYED idle/returning workers when build/repair jobs exist
    if (
      !game.isTitleMode &&
      !w.workplaceId &&
      (w.state === WORKER_STATES.IDLE || w.state === WORKER_STATES.RETURNING_HOME)
    ) {
      const task = findBestTaskForWorker(game, w);
      if (task) {
        assignWorkerToBuilding(game, w, task.building, task.kind);
        taskB = task.building;
      }
    }

    // State Machine
    switch (w.state) {
      case WORKER_STATES.IDLE: {
        w.animTimer = 0;
        w.idleTimer -= dt;
        if (w.idleTimer <= 0) {
          w.idleTimer = 3.0 + Math.random() * 4.5;
          const home = getKeepHomeSpot(buildings, i);
          const tx = home.x + (Math.random() - 0.5) * 70;
          const ty = home.y + (Math.random() - 0.5) * 34;
          w.state = WORKER_STATES.RETURNING_HOME;
          setWorkerPathTo(w, world, buildings, tx, ty);
        }
        break;
      }

      case WORKER_STATES.RETURNING_HOME: {
        const arrived = stepAlongPath(w, dt, WORKER_CONFIG.speed * 0.72, particles, world, buildings, movementGrid);
        if (arrived) {
          w.state = WORKER_STATES.IDLE;
          w.animTimer = 0;
          w.idleTimer = 2.0 + Math.random() * 3.5;
        }
        break;
      }

      case WORKER_STATES.WALKING_TO_MATERIAL: {
        const arrived = stepAlongPath(w, dt, WORKER_CONFIG.speed, particles, world, buildings, movementGrid);
        if (arrived) {
          w.state = WORKER_STATES.COLLECTING_MATERIAL;
          w.collectTimer = 0.45;
          w.animTimer = 0;
        }
        break;
      }

      case WORKER_STATES.COLLECTING_MATERIAL: {
        w.collectTimer -= dt;
        if (w.collectTimer <= 0 && taskB) {
          w.carrying = w.pendingMaterial || 'wood';
          const slot = getPerimeterSlot(taskB, w.slotIndex);
          w.state =
            w.pendingKind === 'repair'
              ? WORKER_STATES.WALKING_TO_REPAIR
              : WORKER_STATES.WALKING_TO_CONSTRUCTION;
          setWorkerPathTo(w, world, buildings, slot.x, slot.y);
        }
        break;
      }

      case WORKER_STATES.WALKING_TO_CONSTRUCTION: {
        const arrived = stepAlongPath(w, dt, WORKER_CONFIG.carrySpeed, particles, world, buildings, movementGrid);
        if (arrived && taskB) {
          w.carrying = null;
          w.state = WORKER_STATES.BUILDING;
          w.animTimer = 0;
          const slot = getPerimeterSlot(taskB, w.slotIndex);
          w.facing = slot.face;
          w.workMode = WORK_MODES[(i + Math.floor(Math.random() * 3)) % WORK_MODES.length];
          w.workModeTimer = 2.2 + Math.random() * 2.0;
          spawnParticles(particles, w.x + w.facing * 6, w.y - 6, 4, '#d8bc89', 22, 0.35, 2);
        }
        break;
      }

      case WORKER_STATES.WALKING_TO_REPAIR: {
        const arrived = stepAlongPath(w, dt, WORKER_CONFIG.carrySpeed, particles, world, buildings, movementGrid);
        if (arrived && taskB) {
          w.carrying = null;
          w.state = WORKER_STATES.REPAIRING;
          w.animTimer = 0;
          const slot = getPerimeterSlot(taskB, w.slotIndex);
          w.facing = slot.face;
          w.workMode = 'repair';
          w.workModeTimer = 2.4;
          spawnParticles(particles, w.x + w.facing * 6, w.y - 6, 4, '#cfc0a7', 22, 0.35, 2);
        }
        break;
      }

      case WORKER_STATES.BUILDING:
      case WORKER_STATES.REPAIRING: {
        w.actionTimer += dt * 4.2;
        w.workModeTimer -= dt;
        if (w.workModeTimer <= 0 && taskB) {
          w.workModeTimer = 2.4 + Math.random() * 2.2;
          // Occasionally shift around building perimeter and switch work animation!
          w.slotIndex = (w.slotIndex + 1) % 4;
          const slot = getPerimeterSlot(taskB, w.slotIndex);
          w.facing = slot.face;
          if (w.state === WORKER_STATES.BUILDING) {
            w.workMode = WORK_MODES[(WORK_MODES.indexOf(w.workMode) + 1) % WORK_MODES.length];
          }
        }

        // Tactile wood chips, stone dust & hammer spark effects!
        w.particleTimer -= dt;
        if (w.particleTimer <= 0) {
          w.particleTimer = 0.55 + Math.random() * 0.45;
          const px = w.x + w.facing * 8;
          const py = w.y - 10;
          if (w.workMode === 'hammer' || w.workMode === 'repair') {
            spawnParticles(particles, px, py, 3, '#fff0b3', 28, 0.25, 1.5);
            spawnParticles(particles, px, py + 4, 2, '#b8a890', 18, 0.35, 2);
            if (!game.isTitleMode && Math.random() < 0.35) sound.playBuild();
          } else if (w.workMode === 'saw') {
            spawnParticles(particles, px, py + 3, 4, '#d1b07b', 22, 0.4, 1.5);
          } else {
            spawnParticles(particles, px, py + 6, 3, '#cfc0a7', 18, 0.4, 2);
          }
        }
        break;
      }

      // ============================================================
      // REALISTIC NODE-BASED WORKPLACE & PHYSICAL HAUL LOOP
      // Explicit states: MOVING_TO_RESOURCE -> WORKING -> COLLECTING
      //                  -> RETURNING_TO_STORAGE -> DEPOSITING -> RESTING
      // ============================================================
      case WORKER_STATES.WALKING_TO_WORKPLACE: {
        if (!workB) {
          w.state = WORKER_STATES.RETURNING_HOME;
          break;
        }
        const arrived = stepAlongPath(w, dt, WORKER_CONFIG.speed, particles, world, buildings, movementGrid);
        // Stuck recovery while walking to workplace
        if (Math.hypot(w.x - w.lastPosX, w.y - w.lastPosY) < 0.8) {
          w.stuckTimer = (w.stuckTimer || 0) + dt;
          if (w.stuckTimer > 2.4) {
            w.stuckTimer = 0;
            const slot = getPerimeterSlot(workB, w.slotIndex);
            setWorkerPathTo(w, world, buildings, slot.x, slot.y);
          }
        } else {
          w.stuckTimer = 0;
          w.lastPosX = w.x;
          w.lastPosY = w.y;
        }
        if (arrived) {
          assignNextResourceJob(game, w, workB);
        }
        break;
      }

      case WORKER_STATES.MOVING_TO_RESOURCE: {
        if (!workB || !w.targetDeposit) {
          if (workB) assignNextResourceJob(game, w, workB);
          else w.state = WORKER_STATES.RETURNING_HOME;
          break;
        }
        // Validate node is still available (unless farming)
        if (!w.targetDeposit.isFarm && !world.isNodeReady(w.targetDeposit.tx, w.targetDeposit.ty)) {
          world.releaseNode(w.targetDeposit.tx, w.targetDeposit.ty, w.id);
          w.targetDeposit = null;
          assignNextResourceJob(game, w, workB);
          break;
        }
        const arrived = stepAlongPath(w, dt, WORKER_CONFIG.speed, particles, world, buildings, movementGrid);
        // Stuck recovery during travel
        if (Math.hypot(w.x - w.lastPosX, w.y - w.lastPosY) < 0.8) {
          w.stuckTimer = (w.stuckTimer || 0) + dt;
          if (w.stuckTimer > 2.5) {
            w.stuckTimer = 0;
            const app = pickBestApproachPoint(w.targetDeposit.tx, w.targetDeposit.ty, w.x, w.y);
            setWorkerPathTo(w, world, buildings, app.x, app.y);
          }
        } else {
          w.stuckTimer = 0;
          w.lastPosX = w.x;
          w.lastPosY = w.y;
        }
        if (arrived) {
          w.state = WORKER_STATES.WORKING;
          w.workTimer = w.targetDeposit.workTime || 2.4;
          w.animTimer = 0;
          w.actionTimer = 0;
          const ncx = (w.targetDeposit.tx + 0.5) * TILE_SIZE;
          w.facing = ncx >= w.x ? 1 : -1;
        }
        break;
      }

      case WORKER_STATES.WORKING: {
        if (!workB || !w.targetDeposit) {
          if (workB) assignNextResourceJob(game, w, workB);
          else w.state = WORKER_STATES.RETURNING_HOME;
          break;
        }
        if (!w.targetDeposit.isFarm && !world.isNodeReady(w.targetDeposit.tx, w.targetDeposit.ty)) {
          world.releaseNode(w.targetDeposit.tx, w.targetDeposit.ty, w.id);
          w.targetDeposit = null;
          assignNextResourceJob(game, w, workB);
          break;
        }

        w.actionTimer += dt * 4.4;
        w.particleTimer -= dt;
        if (w.particleTimer <= 0) {
          w.particleTimer = 0.5 + Math.random() * 0.35;
          const ncx = (w.targetDeposit.tx + 0.5) * TILE_SIZE;
          const ncy = (w.targetDeposit.ty + 0.5) * TILE_SIZE;
          const res = w.targetDeposit.resource;
          if (res === 'wood') {
            spawnParticles(particles, ncx, ncy - 6, 4, '#9e6b3b', 26, 0.38, 1.8);
            if (!game.isTitleMode && Math.random() < 0.45) sound.playChop();
          } else if (res === 'stone') {
            spawnParticles(particles, ncx, ncy - 4, 4, '#cfc0a7', 26, 0.38, 1.8);
            if (!game.isTitleMode && Math.random() < 0.45) sound.playHit();
          } else if (res === 'gold') {
            spawnParticles(particles, ncx, ncy - 4, 4, '#f5d46e', 28, 0.4, 1.8);
            if (!game.isTitleMode && Math.random() < 0.45) sound.playHit();
          } else {
            spawnParticles(particles, w.x + w.facing * 5, w.y - 4, 2, '#d8c26b', 16, 0.3, 1.5);
          }
        }

        w.workTimer -= dt;
        if (w.workTimer <= 0) {
          w.state = WORKER_STATES.COLLECTING;
          w.collectTimer = 0.38;
        }
        break;
      }

      case WORKER_STATES.COLLECTING: {
        if (!workB || !w.targetDeposit) {
          if (workB) assignNextResourceJob(game, w, workB);
          else w.state = WORKER_STATES.RETURNING_HOME;
          break;
        }
        w.collectTimer -= dt;
        if (w.collectTimer <= 0) {
          const table = PRODUCTION_TABLES[workB.type];
          const res = w.targetDeposit.resource || (table && table.resource);
          const freeSpace = StorageManager.getAvailableSpace(game.resources, buildings, res);
          if (freeSpace <= 0) {
            w.state = WORKER_STATES.WAITING_STORAGE_FULL;
            w.waitingReason = 'Storage full';
            if (game.economy) game.economy.warnStorageFull(game, res);
            break;
          }

          let taken = 0;
          const desired = Math.min(w.targetDeposit.batchSize || 2, freeSpace);
          if (w.targetDeposit.isFarm) {
            taken = desired;
          } else {
            taken = world.extractDeposit(w.targetDeposit.tx, w.targetDeposit.ty, desired);
            if (taken > 0 && !world.isNodeReady(w.targetDeposit.tx, w.targetDeposit.ty)) {
              // Node fully depleted — release reservation and spawn felling/crumble burst
              world.releaseNode(w.targetDeposit.tx, w.targetDeposit.ty, w.id);
              const nx = (w.targetDeposit.tx + 0.5) * TILE_SIZE;
              const ny = (w.targetDeposit.ty + 0.5) * TILE_SIZE;
              const burstColor = res === 'gold' ? '#f5d46e' : res === 'stone' ? '#b8ad99' : '#6c9140';
              spawnParticles(particles, nx, ny - 6, 10, burstColor, 34, 0.55, 2.2);
            }
          }

          if (taken <= 0) {
            world.releaseNode(w.targetDeposit.tx, w.targetDeposit.ty, w.id);
            w.targetDeposit = null;
            assignNextResourceJob(game, w, workB);
            break;
          }

          // Keep reservation briefly while carrying back only if node still has yield; else release
          if (!w.targetDeposit.isFarm && !world.isNodeReady(w.targetDeposit.tx, w.targetDeposit.ty)) {
            w.targetDeposit = null;
          } else if (!w.targetDeposit.isFarm) {
            world.releaseNode(w.targetDeposit.tx, w.targetDeposit.ty, w.id);
          }

          w.carrying = res;
          w.carryingAmount = taken;

          const storage = StorageManager.findNearestStorage(buildings, w.x, w.y, res);
          if (!storage) {
            w.state = WORKER_STATES.WAITING_STORAGE_FULL;
            w.waitingReason = 'No storage building';
            break;
          }
          const sSlot = getPerimeterSlot(storage, w.slotIndex % 2);
          w.storageBuildingId = storage.id;
          w.state = WORKER_STATES.RETURNING_TO_STORAGE;
          w.stuckTimer = 0;
          w.lastPosX = w.x;
          w.lastPosY = w.y;
          setWorkerPathTo(w, world, buildings, sSlot.x, sSlot.y);
        }
        break;
      }

      case WORKER_STATES.RETURNING_TO_STORAGE: {
        const arrived = stepAlongPath(w, dt, WORKER_CONFIG.carrySpeed, particles, world, buildings, movementGrid);
        if (Math.hypot(w.x - w.lastPosX, w.y - w.lastPosY) < 0.8) {
          w.stuckTimer = (w.stuckTimer || 0) + dt;
          if (w.stuckTimer > 2.5) {
            w.stuckTimer = 0;
            const storage = StorageManager.findNearestStorage(buildings, w.x, w.y, w.carrying || 'wood');
            if (storage) {
              const sSlot = getPerimeterSlot(storage, w.slotIndex % 2);
              setWorkerPathTo(w, world, buildings, sSlot.x, sSlot.y);
            }
          }
        } else {
          w.stuckTimer = 0;
          w.lastPosX = w.x;
          w.lastPosY = w.y;
        }
        if (arrived) {
          w.state = WORKER_STATES.DEPOSITING;
          w.collectTimer = 0.28;
        }
        break;
      }

      case WORKER_STATES.DEPOSITING: {
        w.collectTimer -= dt;
        if (w.collectTimer <= 0) {
          const res = w.carrying;
          const amt = w.carryingAmount || 1;
          if (res && amt > 0) {
            const space = StorageManager.getAvailableSpace(game.resources, buildings, res);
            if (space <= 0) {
              // Keep carried bundle safe until storage has space!
              w.state = WORKER_STATES.WAITING_STORAGE_FULL;
              w.waitingReason = 'Storage full';
              w.idleTimer = 1.2;
              if (game.economy) game.economy.warnStorageFull(game, res);
              break;
            }
            const added = ResourceManager.addAtomic(
              game.resources,
              buildings,
              res,
              amt,
              (r, kind) => game.markResourceFlash && game.markResourceFlash(r, kind)
            );
            if (added > 0) {
              if (game.economy) {
                game.economy.recordFlow(res, added, 0);
                if (game.economy.recordDelivery) {
                  game.economy.recordDelivery(res, added, w.workplaceId, game.time || 0);
                }
              }
              const color =
                res === 'gold'
                  ? '#f5d46e'
                  : res === 'food'
                    ? '#d9e87a'
                    : res === 'stone'
                      ? '#d7d1c7'
                      : '#d2a266';
              spawnPopup(game.popups, w.x, w.y - 16, `+${added} ${res}`, color, 0.9);
              sound.playGather();
              game.uiDirty = true;
            }
          }
          w.carrying = null;
          w.carryingAmount = 0;
          w.storageBuildingId = null;

          if (workB) {
            w.state = WORKER_STATES.RESTING;
            w.restTimer = 0.65;
            w.animTimer = 0;
          } else {
            w.state = WORKER_STATES.RETURNING_HOME;
            const home = getKeepHomeSpot(buildings, i);
            setWorkerPathTo(w, world, buildings, home.x, home.y);
          }
        }
        break;
      }

      case WORKER_STATES.RESTING: {
        if (!workB) {
          w.state = WORKER_STATES.RETURNING_HOME;
          break;
        }
        w.restTimer -= dt;
        if (w.restTimer <= 0) {
          assignNextResourceJob(game, w, workB);
        }
        break;
      }

      case WORKER_STATES.WAITING_STORAGE_FULL: {
        if (!workB) {
          w.state = WORKER_STATES.RETURNING_HOME;
          break;
        }
        w.idleTimer -= dt;
        if (w.idleTimer <= 0) {
          w.idleTimer = 1.2;
          const table = PRODUCTION_TABLES[workB.type];
          const res = w.carrying || (table && table.resource);
          if (res && StorageManager.hasSpace(game.resources, buildings, res, 1)) {
            w.waitingReason = null;
            if (w.carrying && w.carryingAmount > 0) {
              const storage = StorageManager.findNearestStorage(buildings, w.x, w.y, res);
              if (storage) {
                const sSlot = getPerimeterSlot(storage, w.slotIndex % 2);
                w.state = WORKER_STATES.RETURNING_TO_STORAGE;
                setWorkerPathTo(w, world, buildings, sSlot.x, sSlot.y);
              }
            } else {
              assignNextResourceJob(game, w, workB);
            }
          }
          if (ownsMovementGrid) movementGrid.finish();
        }
        break;
      }
    }
  }
}
