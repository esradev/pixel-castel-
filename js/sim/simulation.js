// Crownhold — Unified Unit Simulation Engine
// Explicit state machines, MovementSystem, TaskSystem, ResourceGatheringSystem,
// ConstructionSystem, CombatSystem, and UnitManager.
// Pure ES6+ module. Zero external dependencies.

import {
  BUILDING_DEFS,
  NODE_TYPES,
  TERRAIN,
  TILE_SIZE,
  UNIT_DEFS,
  WORKER_CONFIG,
  computeMitigatedDamage,
  getWorkerEfficiency,
} from '../config.js';
import { getBuildingCenter } from '../buildings.js';
import { PRODUCTION_TABLES, ResourceManager, StorageManager } from '../economy.js';
import { spawnArrow, spawnCorpse, spawnParticles, spawnPopup } from '../entities.js';
import { sound } from '../audio.js';
import {
  AvoidanceSystem,
  CollisionSystem,
  DEFAULT_UNIT_RADIUS,
  NavigationSystem,
} from './core.js';
import { InteractionSystem, ReservationSystem } from './interactions.js';

// ---------------------------------------------------------------------------
// Explicit Unit States (internal constants — never shown raw in UI)
// ---------------------------------------------------------------------------
export const WORKER_STATE = Object.freeze({
  IDLE: 'IDLE',
  MOVING: 'MOVING',
  GATHERING: 'GATHERING',
  TRANSPORTING: 'TRANSPORTING',
  CONSTRUCTING: 'CONSTRUCTING',
  REPAIRING: 'REPAIRING',
  WAITING: 'WAITING',
  RETURNING: 'RETURNING',
});

export const SOLDIER_STATE = Object.freeze({
  IDLE: 'IDLE',
  MOVING: 'MOVING',
  FOLLOWING: 'FOLLOWING',
  ATTACKING: 'ATTACKING',
  DEFENDING: 'DEFENDING',
  PATROLLING: 'PATROLLING',
  RETREATING: 'RETREATING',
  WAITING: 'WAITING',
});

// Compatibility state alias map for existing renderer & UI modules
export const WORKER_STATES = Object.freeze({
  IDLE: 'IDLE',
  MOVING: 'MOVING',
  GATHERING: 'GATHERING',
  TRANSPORTING: 'TRANSPORTING',
  CONSTRUCTING: 'CONSTRUCTING',
  REPAIRING: 'REPAIRING',
  WAITING: 'WAITING',
  RETURNING: 'RETURNING',
  // Legacy aliases mapped onto explicit states + sub-phase checks
  WALKING_TO_MATERIAL: 'MOVING',
  COLLECTING_MATERIAL: 'GATHERING',
  WALKING_TO_CONSTRUCTION: 'MOVING',
  BUILDING: 'CONSTRUCTING',
  WALKING_TO_REPAIR: 'MOVING',
  RETURNING_HOME: 'RETURNING',
  WALKING_TO_WORKPLACE: 'MOVING',
  MOVING_TO_RESOURCE: 'MOVING',
  WORKING: 'GATHERING',
  COLLECTING: 'GATHERING',
  RETURNING_TO_STORAGE: 'TRANSPORTING',
  WALKING_TO_STORAGE: 'TRANSPORTING',
  DEPOSITING: 'TRANSPORTING',
  RESTING: 'WAITING',
  WAITING_STORAGE_FULL: 'WAITING',
});

const WORKER_NAMES = [
  'Alden', 'Bram', 'Cedric', 'Doran', 'Edric', 'Finn', 'Gareth', 'Hal',
  'Ivo', 'Joren', 'Kael', 'Leo', 'Milo', 'Nolan', 'Orin', 'Piers',
  'Rowan', 'Simon', 'Tomas', 'Ulric',
];

let nextWorkerId = 1;
let nextUnitId = 1;

export function resetWorkerIds() {
  nextWorkerId = 1;
}

export function resetUnitIds() {
  nextUnitId = 1;
}

export function createWorkerEntity(x, y) {
  const idNum = nextWorkerId++;
  return {
    id: `w_${idNum}`,
    kind: 'worker',
    name: WORKER_NAMES[(idNum - 1) % WORKER_NAMES.length],
    x,
    y,
    vx: 0,
    vy: 0,
    speed: WORKER_CONFIG.speed,
    carrySpeed: WORKER_CONFIG.carrySpeed,
    collisionRadius: DEFAULT_UNIT_RADIUS,
    state: WORKER_STATE.IDLE,
    task: null, // { kind, phase, buildingId, nodeTx, nodeTy, slotKey, destX, destY, label }
    taskPhase: null, // 'haul_material' | 'build' | 'repair' | 'to_workplace' | 'to_node' | 'gather' | 'to_storage' | 'deposit' | 'player_move' | 'rest' | 'storage_full' | 'home'
    taskBuildingId: null,
    workplaceId: null,
    workplaceType: null,
    targetX: null,
    targetY: null,
    path: [],
    navVersion: 0,
    targetDeposit: null, // { tx, ty, terrain, typeId, name, batchSize, workTime }
    targetStorageId: null,
    carrying: null, // 'wood' | 'stone' | 'gold' | 'food' | null
    carryingAmount: 0,
    pendingKind: null, // 'build' | 'repair'
    workMode: 'hammer', // 'hammer' | 'saw' | 'place'
    facing: 1,
    variant: idNum % 2,
    selected: false,
    animTimer: 0,
    actionTimer: 0,
    workProgress: 0,
    workDuration: 0,
    waitTimer: 0,
    waitReason: null, // 'storage_full' | 'rest' | 'retry' | 'unreachable'
    stuckTimer: 0,
    recoveryCount: 0,
    progressX: x,
    progressY: y,
    idlePhase: Math.random() * Math.PI * 2,
    blinkTimer: 1.8 + Math.random() * 2.8,
    isBlinking: false,
    depositTimer: 0,
    pendingMaterial: null,
    isStuck: false,
    lastCommandFeedback: null,
  };
}

export function createSoldierEntity(type, x, y, diffDef = null) {
  const def = UNIT_DEFS[type];
  const isEnemy = def.team === 'enemy';
  const hpMult = isEnemy && diffDef ? diffDef.enemyHpMult : 1;
  const dmgMult = isEnemy && diffDef ? diffDef.enemyDmgMult : 1;
  const spdMult = isEnemy && diffDef ? diffDef.enemySpeedMult : 1;
  const aggroMult = isEnemy && diffDef ? diffDef.enemyAggroMult : 1;
  const maxHp = Math.round(def.maxHp * hpMult);

  return {
    id: `u_${nextUnitId++}`,
    kind: 'soldier',
    type,
    name: def.name,
    team: def.team,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: maxHp,
    maxHp,
    damage: Math.round(def.damage * dmgMult),
    defense: def.defense || 0,
    speed: def.speed * spdMult,
    attackRange: def.attackRange,
    aggroRange: def.aggroRange * aggroMult,
    attackCooldown: def.attackCooldown,
    attackTimer: 0,
    bountyGold: def.bountyGold || 0,
    collisionRadius: type === 'king' ? 6 : DEFAULT_UNIT_RADIUS,
    state: SOLDIER_STATE.IDLE,
    stance: type === 'royal_guard' ? 'guard_king' : 'normal', // normal | hold | defend | patrol | guard_king
    selected: false,
    targetX: null,
    targetY: null,
    path: [],
    navVersion: 0,
    targetUnitId: null,
    targetBuildingId: null,
    patrolPoints: null,
    patrolIndex: 0,
    defendCenter: null,
    guardingKingId: null,
    formationSlot: 0,
    facing: isEnemy ? -1 : 1,
    variant: Math.random() < 0.5 ? 0 : 1,
    animTimer: 0,
    attackAnimTimer: 0,
    attackDuration: 0.34,
    attackHitApplied: false,
    attackPendingTargetId: null,
    attackPendingBuildingId: null,
    hurtAnimTimer: 0,
    blockAnimTimer: 0,
    idlePhase: Math.random() * Math.PI * 2,
    blinkTimer: 1.5 + Math.random() * 3.0,
    isBlinking: false,
    repathTimer: 0,
    stuckTimer: 0,
    recoveryCount: 0,
    progressX: x,
    progressY: y,
    isStuck: false,
    moveIntent: null, // 'move' | 'attack_move' | 'patrol' | 'defend' | 'retreat' | null
    _navDestKey: '',
  };
}

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------
function getKeep(buildings) {
  return buildings ? buildings.find((b) => b.type === 'keep' && b.hp > 0) || null : null;
}

function getKeepFrontPoint(world, buildings, actor) {
  const keep = getKeep(buildings);
  if (keep) {
    const slot = InteractionSystem.pickBuildingSlot(world, buildings, actor, keep, 'home');
    if (slot) return { x: slot.x, y: slot.y, path: slot.path, navVersion: slot.navVersion };
    const c = getBuildingCenter(keep);
    const free = CollisionSystem.findNearestFreePoint(world, buildings, c.x, (keep.ty + keep.height) * TILE_SIZE + 12);
    if (free) return free;
  }
  return { x: 12.5 * TILE_SIZE, y: 11.2 * TILE_SIZE };
}

function setWorkerState(worker, nextState, phase = null) {
  worker.state = nextState;
  if (phase !== null) worker.taskPhase = phase;
}

function setSoldierState(unit, nextState) {
  unit.state = nextState;
}

function setUnitVisualPath(actor, goalX, goalY, world, buildings, opts = null) {
  const radius = CollisionSystem.getUnitRadius(actor);
  const res = NavigationSystem.findPathDetailed(world, buildings, actor.x, actor.y, goalX, goalY, {
    radius,
    maxSnapTiles: (opts && opts.maxSnapTiles) || 5,
    smooth: true,
  });
  if (res.reachable && res.path && res.path.length > 0) {
    actor.path = res.path;
    actor.targetX = res.goal.x;
    actor.targetY = res.goal.y;
    actor.navVersion = res.navVersion;
    actor.stuckTimer = 0;
    actor.isStuck = false;
    actor.progressX = actor.x;
    actor.progressY = actor.y;
    return res;
  }
  actor.path = [];
  return res;
}

function updateBlink(actor, dt) {
  actor.blinkTimer -= dt;
  if (actor.blinkTimer <= 0) {
    if (actor.isBlinking) {
      actor.isBlinking = false;
      actor.blinkTimer = 2.0 + Math.random() * 3.2;
    } else {
      actor.isBlinking = true;
      actor.blinkTimer = 0.14;
    }
  }
}

// ---------------------------------------------------------------------------
// MovementSystem — Unified path-following, smoothing, accel/decel & recovery
// ---------------------------------------------------------------------------
export const MovementSystem = {
  stepAlongPath(actor, speed, dt, world, buildings, grid, arrivalRadius = 5) {
    if (!actor.path || actor.path.length === 0) {
      actor.vx *= 0.6;
      actor.vy *= 0.6;
      return { arrived: true, moved: false, failed: false, recoveryNeeded: false };
    }

    const radius = CollisionSystem.getUnitRadius(actor);
    const navVer = NavigationSystem.getVersion(world, buildings);

    // Refresh stale path if map obstacles changed (building built/destroyed, gate toggled)
    const dest = actor.path[actor.path.length - 1];
    if (actor.navVersion && actor.navVersion !== navVer && dest) {
      const updated = NavigationSystem.findPathDetailed(world, buildings, actor.x, actor.y, dest.x, dest.y, {
        radius,
        maxSnapTiles: 5,
      });
      if (updated.reachable && updated.path) {
        actor.path = updated.path;
        actor.targetX = updated.goal.x;
        actor.targetY = updated.goal.y;
        actor.navVersion = updated.navVersion;
      } else {
        actor.path = [];
        return { arrived: false, moved: false, failed: true, recoveryNeeded: true };
      }
    }

    // Dynamic line-of-sight shortcutting
    while (
      actor.path.length > 1 &&
      CollisionSystem.canTraverseSegment(world, buildings, actor.x, actor.y, actor.path[1].x, actor.path[1].y, radius)
    ) {
      actor.path.shift();
    }

    // Drop reached waypoints
    while (actor.path.length > 0) {
      const wp = actor.path[0];
      const isLast = actor.path.length === 1;
      const dist = Math.hypot(wp.x - actor.x, wp.y - actor.y);
      const tol = isLast ? arrivalRadius : Math.max(7, radius + 3);
      if (dist <= tol) {
        actor.path.shift();
      } else {
        break;
      }
    }

    if (actor.path.length === 0) {
      actor.vx = 0;
      actor.vy = 0;
      actor.stuckTimer = 0;
      actor.recoveryCount = 0;
      actor.isStuck = false;
      return { arrived: true, moved: false, failed: false, recoveryNeeded: false };
    }

    const wp = actor.path[0];
    const dx = wp.x - actor.x;
    const dy = wp.y - actor.y;
    const dist = Math.hypot(dx, dy);
    const isLast = actor.path.length === 1;

    // Smooth deceleration on final approach to eliminate arrival oscillation
    const finalDist = isLast ? dist : Math.hypot(dest.x - actor.x, dest.y - actor.y);
    const desiredSpeed = finalDist < 18 ? Math.max(12, speed * (finalDist / 18)) : speed;
    const desVx = (dx / Math.max(0.001, dist)) * desiredSpeed;
    const desVy = (dy / Math.max(0.001, dist)) * desiredSpeed;

    // Smooth velocity blending (delta-time independent acceleration/deceleration)
    const accel = Math.min(1, dt * 11);
    const curVx = typeof actor.vx === 'number' ? actor.vx : 0;
    const curVy = typeof actor.vy === 'number' ? actor.vy : 0;
    const targetVx = curVx + (desVx - curVx) * accel;
    const targetVy = curVy + (desVy - curVy) * accel;
    const blendMag = Math.hypot(targetVx, targetVy);
    const cmdVx = blendMag > 4 ? targetVx : desVx;
    const cmdVy = blendMag > 4 ? targetVy : desVy;

    const moveRes = AvoidanceSystem.steerAndMove(
      actor,
      cmdVx,
      cmdVy,
      dt,
      world,
      buildings,
      grid,
      isLast ? dist : Infinity
    );

    if (moveRes.moved && moveRes.distMoved > 0.08) {
      actor.facing = dx < -0.5 ? -1 : dx > 0.5 ? 1 : actor.facing;
      actor.animTimer = (actor.animTimer || 0) + dt * 7.5;
    }

    // Stuck & deadlock detection (anchor-based so circling in place is caught too!)
    const progressDist = Math.hypot(actor.x - (actor.progressX || actor.x), actor.y - (actor.progressY || actor.y));
    if (progressDist >= 5) {
      actor.progressX = actor.x;
      actor.progressY = actor.y;
      actor.stuckTimer = 0;
      actor.isStuck = false;
    } else {
      actor.stuckTimer = (actor.stuckTimer || 0) + dt;
    }

    if (actor.stuckTimer >= 0.42) {
      actor.isStuck = true;
      actor.recoveryCount = (actor.recoveryCount || 0) + 1;
      actor.stuckTimer = 0;

      if (actor.recoveryCount <= 2) {
        // Stage 1: Repath around newly blocking units or obstacles
        const repath = NavigationSystem.findPathDetailed(world, buildings, actor.x, actor.y, dest.x, dest.y, {
          radius,
          maxSnapTiles: 5,
        });
        if (repath.reachable && repath.path) {
          actor.path = repath.path;
          actor.targetX = repath.goal.x;
          actor.targetY = repath.goal.y;
          actor.navVersion = repath.navVersion;
        }
        return { arrived: false, moved: moveRes.moved, failed: false, recoveryNeeded: false };
      }

      // Stage 2: Escalate to TaskSystem for alternate slot / node / brief wait
      actor.path = [];
      return { arrived: false, moved: moveRes.moved, failed: true, recoveryNeeded: true };
    }

    // Check immediate arrival after step
    if (isLast && Math.hypot(wp.x - actor.x, wp.y - actor.y) <= arrivalRadius) {
      actor.path.shift();
      actor.vx = 0;
      actor.vy = 0;
      actor.stuckTimer = 0;
      actor.recoveryCount = 0;
      actor.isStuck = false;
      return { arrived: true, moved: moveRes.moved, failed: false, recoveryNeeded: false };
    }

    return { arrived: false, moved: moveRes.moved, failed: false, recoveryNeeded: false };
  },
};

// ---------------------------------------------------------------------------
// TaskSystem — Single active task per unit, safe reservation lifecycle
// ---------------------------------------------------------------------------
export const TaskSystem = {
  clearWorkerTask(worker, world = null) {
    if (world) {
      ReservationSystem.releaseOwner(world, worker.id);
    }
    worker.task = null;
    worker.taskPhase = null;
    worker.taskBuildingId = null;
    worker.targetDeposit = null;
    worker.targetStorageId = null;
    worker.pendingKind = null;
    worker.pendingMaterial = null;
    worker.path = [];
    worker.targetX = null;
    worker.targetY = null;
    worker.workProgress = 0;
    worker.workDuration = 0;
    worker.waitTimer = 0;
    worker.waitReason = null;
    worker.stuckTimer = 0;
    worker.recoveryCount = 0;
    worker.isStuck = false;
    worker.manualHold = false;
    setWorkerState(worker, WORKER_STATE.IDLE, null);
  },

  orderWorkerMove(game, worker, wx, wy) {
    const world = game.world;
    const buildings = game.buildings;
    const radius = CollisionSystem.getUnitRadius(worker);
    const res = NavigationSystem.findPathDetailed(world, buildings, worker.x, worker.y, wx, wy, {
      radius,
      maxSnapTiles: 5,
    });
    if (!res.reachable || !res.path) {
      worker.lastCommandFeedback = { kind: 'unreachable', x: wx, y: wy, time: game.time || 0 };
      return { ok: false, reason: 'Destination unreachable.' };
    }

    TaskSystem.clearWorkerTask(worker, world);
    worker.manualHold = true;
    worker.task = { kind: 'move', destX: res.goal.x, destY: res.goal.y };
    worker.path = res.path;
    worker.targetX = res.goal.x;
    worker.targetY = res.goal.y;
    worker.navVersion = res.navVersion;
    worker.lastCommandFeedback = { kind: res.snapped ? 'snapped' : 'move', x: res.goal.x, y: res.goal.y, time: game.time || 0 };
    setWorkerState(worker, WORKER_STATE.MOVING, 'player_move');
    return { ok: true, snapped: res.snapped, goal: res.goal };
  },

  sendWorkerHome(game, worker) {
    TaskSystem.clearWorkerTask(worker, game.world);
    const dest = getKeepFrontPoint(game.world, game.buildings, worker);
    if (dest.path) {
      worker.path = dest.path;
      worker.targetX = dest.x;
      worker.targetY = dest.y;
      worker.navVersion = dest.navVersion || NavigationSystem.getVersion(game.world, game.buildings);
    } else {
      setUnitVisualPath(worker, dest.x, dest.y, game.world, game.buildings);
    }
    worker.task = { kind: 'return_home', destX: dest.x, destY: dest.y };
    setWorkerState(worker, WORKER_STATE.RETURNING, 'home');
  },

  sendWorkerToWorkplace(game, worker, building) {
    if (!worker || !building || !building.built || building.hp <= 0) return false;
    TaskSystem.clearWorkerTask(worker, game.world);
    worker.workplaceId = building.id;
    worker.workplaceType = building.type;
    worker.taskBuildingId = building.id;

    const purpose = building.type === 'farm' ? 'farm' : 'work';
    const slot = InteractionSystem.pickBuildingSlot(game.world, game.buildings, worker, building, purpose);
    if (!slot) {
      setWorkerState(worker, WORKER_STATE.WAITING, 'retry');
      worker.waitTimer = 1.0;
      return false;
    }
    ReservationSystem.forWorld(game.world).reserveBuildingSlot(building.id, slot.slotKey, worker.id, purpose);
    worker.task = { kind: 'workplace', buildingId: building.id, slotKey: slot.slotKey, destX: slot.x, destY: slot.y };
    worker.path = slot.path;
    worker.targetX = slot.x;
    worker.targetY = slot.y;
    worker.navVersion = slot.navVersion;
    setWorkerState(worker, WORKER_STATE.MOVING, 'to_workplace');
    return true;
  },
};

// ---------------------------------------------------------------------------
// ResourceGatheringSystem — Physical node gather → capacity reserve → storage
// ---------------------------------------------------------------------------
export const ResourceGatheringSystem = {
  getAcceptingStorageBuildings(buildings, resource) {
    const allowed = StorageManager.getAllowedStorageTypes ? StorageManager.getAllowedStorageTypes(resource) : null;
    return buildings.filter((b) => {
      if (!b || !b.built || b.hp <= 0) return false;
      if (allowed) return allowed.includes(b.type);
      if (resource === 'food') return b.type === 'granary' || b.type === 'keep';
      if (resource === 'wood' || resource === 'stone') return b.type === 'stockpile' || b.type === 'keep';
      return b.type === 'keep';
    });
  },

  getCapacityFor(buildings, resource) {
    const caps = StorageManager.getCapacities(buildings);
    return (caps && typeof caps[resource] === 'number' ? caps[resource] : 0);
  },

  hasFreeStorageIncludingClaims(game, resource, amount = 1, excludeWorkerId = null) {
    const cap = ResourceGatheringSystem.getCapacityFor(game.buildings, resource);
    const cur = game.resources[resource] || 0;
    const claimed = ReservationSystem.forWorld(game.world).getReservedStorageAmount(resource, excludeWorkerId);
    return cur + claimed + amount <= cap + 0.001;
  },

  getRemainingStorageIncludingClaims(game, resource, excludeWorkerId = null) {
    const cap = ResourceGatheringSystem.getCapacityFor(game.buildings, resource);
    const cur = game.resources[resource] || 0;
    const claimed = ReservationSystem.forWorld(game.world).getReservedStorageAmount(resource, excludeWorkerId);
    return Math.max(0, Math.floor(cap - (cur + claimed)));
  },

  findBestStorageFor(game, worker, resource) {
    const list = ResourceGatheringSystem.getAcceptingStorageBuildings(game.buildings, resource);
    if (list.length === 0) return null;
    const sorted = [...list].sort((a, b) => {
      const ca = getBuildingCenter(a);
      const cb = getBuildingCenter(b);
      return Math.hypot(ca.x - worker.x, ca.y - worker.y) - Math.hypot(cb.x - worker.x, cb.y - worker.y);
    });
    for (let i = 0; i < sorted.length; i++) {
      const b = sorted[i];
      const slot = InteractionSystem.pickBuildingSlot(game.world, game.buildings, worker, b, 'delivery');
      if (slot) return { building: b, slot };
    }
    return null;
  },

  sendWorkerToStorage(game, worker) {
    const resType = worker.carrying;
    const amount = worker.carryingAmount || 0;
    if (!resType || amount <= 0) {
      return ResourceGatheringSystem.assignNextJob(game, worker);
    }

    const freeSpace = ResourceGatheringSystem.getRemainingStorageIncludingClaims(game, resType, worker.id);
    if (freeSpace <= 0) {
      // Never lose or destroy carried resources! Wait cleanly until storage space opens.
      ReservationSystem.forWorld(game.world).releaseStorageClaim(worker.id);
      worker.waitReason = 'storage_full';
      worker.waitTimer = 1.1;
      worker.path = [];
      setWorkerState(worker, WORKER_STATE.WAITING, 'storage_full');
      return false;
    }

    const target = ResourceGatheringSystem.findBestStorageFor(game, worker, resType);
    if (!target) {
      worker.waitReason = 'storage_full';
      worker.waitTimer = 1.2;
      worker.path = [];
      setWorkerState(worker, WORKER_STATE.WAITING, 'storage_full');
      return false;
    }

    const claimAmt = Math.min(amount, freeSpace);
    const reg = ReservationSystem.forWorld(game.world);
    reg.claimStorageCapacity(worker.id, resType, claimAmt, target.building.id, 30);
    reg.reserveBuildingSlot(target.building.id, target.slot.slotKey, worker.id, 'delivery', 30);

    worker.targetStorageId = target.building.id;
    worker.task = {
      kind: 'deliver',
      buildingId: target.building.id,
      slotKey: target.slot.slotKey,
      resource: resType,
      amount,
      destX: target.slot.x,
      destY: target.slot.y,
    };
    worker.path = target.slot.path;
    worker.targetX = target.slot.x;
    worker.targetY = target.slot.y;
    worker.navVersion = target.slot.navVersion;
    worker.waitReason = null;
    setWorkerState(worker, WORKER_STATE.TRANSPORTING, 'to_storage');
    return true;
  },

  assignNextJob(game, worker) {
    if (!worker.workplaceId) {
      TaskSystem.sendWorkerHome(game, worker);
      return false;
    }
    const workB = game.buildings.find((b) => b.id === worker.workplaceId && b.built && b.hp > 0);
    if (!workB) {
      worker.workplaceId = null;
      worker.workplaceType = null;
      TaskSystem.sendWorkerHome(game, worker);
      return false;
    }
    const table = PRODUCTION_TABLES[workB.type];
    if (!table) {
      TaskSystem.sendWorkerHome(game, worker);
      return false;
    }

    // If still carrying from an interrupted trip, deliver it first!
    if (worker.carrying && worker.carryingAmount > 0) {
      return ResourceGatheringSystem.sendWorkerToStorage(game, worker);
    }

    // Check if storage has room before starting another harvest cycle
    if (!ResourceGatheringSystem.hasFreeStorageIncludingClaims(game, table.resource, 1, worker.id)) {
      worker.waitReason = 'storage_full';
      worker.waitTimer = 1.2;
      worker.path = [];
      workB.econWarning = 'Storage full';
      setWorkerState(worker, WORKER_STATE.WAITING, 'storage_full');
      return false;
    }

    // Farm: walk to an unreserved interior crop plot
    if (workB.type === 'farm') {
      ReservationSystem.releaseOwner(game.world, worker.id);
      const slot = InteractionSystem.pickBuildingSlot(game.world, game.buildings, worker, workB, 'farm');
      if (!slot) {
        worker.waitReason = 'retry';
        worker.waitTimer = 1.0;
        setWorkerState(worker, WORKER_STATE.WAITING, 'retry');
        return false;
      }
      ReservationSystem.forWorld(game.world).reserveBuildingSlot(workB.id, slot.slotKey, worker.id, 'farm');
      worker.taskBuildingId = workB.id;
      worker.targetDeposit = null;
      worker.workMode = 'place';
      worker.workDuration = Math.max(2.0, table.workTime || 2.8);
      worker.workProgress = 0;
      worker.task = {
        kind: 'farm',
        buildingId: workB.id,
        slotKey: slot.slotKey,
        destX: slot.x,
        destY: slot.y,
      };
      worker.path = slot.path;
      worker.targetX = slot.x;
      worker.targetY = slot.y;
      worker.navVersion = slot.navVersion;
      setWorkerState(worker, WORKER_STATE.MOVING, 'to_node');
      return true;
    }

    // Wood / Stone / Gold: find closest unreserved, reachable natural deposit node
    ReservationSystem.releaseOwner(game.world, worker.id);
    const radiusTiles = table.radiusTiles || 5.5;
    const candidates = game.world.getNearbyDeposits(table.depositTerrain, workB.tx, workB.ty, workB.width, workB.height, radiusTiles);
    if (candidates.length === 0) {
      workB.econWarning = 'Deposits depleted';
      worker.waitReason = 'rest';
      worker.waitTimer = 1.8;
      worker.path = [];
      setWorkerState(worker, WORKER_STATE.WAITING, 'rest');
      return false;
    }

    const reg = ReservationSystem.forWorld(game.world);
    for (let i = 0; i < candidates.length; i++) {
      const node = candidates[i];
      if (!game.world.isNodeReady(node.tx, node.ty)) continue;
      if (reg.isResourceNodeClaimedByOther(node.tx, node.ty, worker.id, 1)) continue;
      const slot = InteractionSystem.pickResourceSlot(game.world, game.buildings, worker, node.tx, node.ty, 1);
      if (!slot) continue;

      const info = game.world.getNodeInfo(node.tx, node.ty);
      const def = (info && info.def) || NODE_TYPES.medium_tree;
      reg.reserveResourceSlot(node.tx, node.ty, slot.key, worker.id, 30);
      if (typeof game.world.reserveNode === 'function') {
        game.world.reserveNode(node.tx, node.ty, worker.id);
      }

      worker.taskBuildingId = workB.id;
      worker.targetDeposit = {
        tx: node.tx,
        ty: node.ty,
        terrain: table.depositTerrain,
        resource: table.resource,
        typeId: info ? info.typeId : 'medium_tree',
        name: info ? info.name : 'Resource Node',
        batchSize: Math.max(1, def.batchSize || 2),
        workTime: Math.max(1.2, def.workTime || 2.4),
      };
      worker.workMode = table.resource === 'wood' ? 'saw' : 'hammer';
      worker.workDuration = worker.targetDeposit.workTime;
      worker.workProgress = 0;
      worker.task = {
        kind: `${table.resource}_gather`,
        buildingId: workB.id,
        nodeTx: node.tx,
        nodeTy: node.ty,
        slotKey: slot.key,
        destX: slot.x,
        destY: slot.y,
      };
      worker.path = slot.path;
      worker.targetX = slot.x;
      worker.targetY = slot.y;
      worker.navVersion = slot.navVersion;
      worker.waitReason = null;
      if (workB.econWarning === 'Deposits depleted') workB.econWarning = null;
      setWorkerState(worker, WORKER_STATE.MOVING, 'to_node');
      return true;
    }

    // All nearby nodes are currently reserved or temporarily blocked — wait briefly and retry
    worker.waitReason = 'retry';
    worker.waitTimer = 0.9;
    worker.path = [];
    setWorkerState(worker, WORKER_STATE.WAITING, 'retry');
    return false;
  },
};

// ---------------------------------------------------------------------------
// ConstructionSystem — Blueprint & repair slot allocation + active work count
// ---------------------------------------------------------------------------
export const ConstructionSystem = {
  countWorkersOnBuilding(workers, buildingId, activeOnly = false) {
    let n = 0;
    for (let i = 0; i < workers.length; i++) {
      const w = workers[i];
      if (w.taskBuildingId !== buildingId) continue;
      if (activeOnly) {
        if (w.state === WORKER_STATE.CONSTRUCTING || w.state === WORKER_STATE.REPAIRING) n++;
      } else {
        if (
          w.state === WORKER_STATE.CONSTRUCTING ||
          w.state === WORKER_STATE.REPAIRING ||
          w.taskPhase === 'haul_material' ||
          w.taskPhase === 'build' ||
          w.taskPhase === 'repair' ||
          w.pendingKind === 'build' ||
          w.pendingKind === 'repair'
        ) {
          n++;
        }
      }
    }
    return n;
  },

  assignWorkerToBuilding(game, worker, building, kind = 'build') {
    if (!worker || !building || building.hp <= 0) return false;
    TaskSystem.clearWorkerTask(worker, game.world);
    worker.taskBuildingId = building.id;
    worker.pendingKind = kind;
    const def = BUILDING_DEFS[building.type];
    worker.workMode = def && def.material === 'wood' ? 'saw' : 'hammer';

    const purpose = kind === 'repair' ? 'repair' : 'build';
    const slot = InteractionSystem.pickBuildingSlot(game.world, game.buildings, worker, building, purpose);
    if (!slot) {
      worker.waitReason = 'retry';
      worker.waitTimer = 0.8;
      setWorkerState(worker, WORKER_STATE.WAITING, 'retry');
      return false;
    }

    ReservationSystem.forWorld(game.world).reserveBuildingSlot(building.id, slot.slotKey, worker.id, purpose, 30);
    worker.task = {
      kind,
      buildingId: building.id,
      slotKey: slot.slotKey,
      destX: slot.x,
      destY: slot.y,
    };
    worker.path = slot.path;
    worker.targetX = slot.x;
    worker.targetY = slot.y;
    worker.navVersion = slot.navVersion;
    setWorkerState(worker, WORKER_STATE.MOVING, kind);
    return true;
  },

  autoAssignIdleWorkers(game) {
    const { buildings, workers } = game;
    const freeWorkers = workers.filter(
      (w) =>
        !w.workplaceId &&
        !w.manualHold &&
        (w.state === WORKER_STATE.IDLE || (w.state === WORKER_STATE.RETURNING && w.taskPhase === 'home'))
    );
    if (freeWorkers.length === 0) return;

    // 1. Construction sites needing workers
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.built || b.hp <= 0) continue;
      const maxW = (BUILDING_DEFS[b.type] && BUILDING_DEFS[b.type].maxWorkers) || 3;
      const assigned = ConstructionSystem.countWorkersOnBuilding(workers, b.id, false);
      if (assigned >= maxW) continue;
      // Sort free workers by closeness to this site
      freeWorkers.sort((a, c) => {
        const cb = getBuildingCenter(b);
        return Math.hypot(a.x - cb.x, a.y - cb.y) - Math.hypot(c.x - cb.x, c.y - cb.y);
      });
      const needed = Math.min(maxW - assigned, freeWorkers.length);
      let taken = 0;
      for (let k = 0; k < freeWorkers.length && taken < needed; k++) {
        const w = freeWorkers[k];
        if (w.taskBuildingId && w.taskBuildingId !== b.id) continue;
        if (ConstructionSystem.assignWorkerToBuilding(game, w, b, 'build')) {
          taken++;
        }
      }
      // Remove assigned from pool
      for (let k = freeWorkers.length - 1; k >= 0; k--) {
        if (freeWorkers[k].taskBuildingId) freeWorkers.splice(k, 1);
      }
      if (freeWorkers.length === 0) return;
    }

    // 2. Repair requests (or auto-repair when enabled)
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (!b.built || b.hp <= 0 || b.hp >= b.maxHp) continue;
      if (!b.repairRequested && !game.autoRepairEnabled) continue;
      const assigned = ConstructionSystem.countWorkersOnBuilding(workers, b.id, false);
      if (assigned >= 2) continue;
      const w = freeWorkers.shift();
      if (!w) return;
      ConstructionSystem.assignWorkerToBuilding(game, w, b, 'repair');
    }
  },
};

// ---------------------------------------------------------------------------
// CombatSystem — Melee surround slots, ranged LOS, hit-frame damage, King AI
// ---------------------------------------------------------------------------
export const CombatSystem = {
  findUnitById(units, id) {
    if (!id) return null;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.id === id && u.hp > 0) return u;
    }
    return null;
  },

  findNearestEnemy(unit, units, maxRange) {
    let best = null;
    let bestD = maxRange;
    for (let i = 0; i < units.length; i++) {
      const o = units[i];
      if (o.hp <= 0 || o.team === unit.team) continue;
      const d = Math.hypot(o.x - unit.x, o.y - unit.y);
      if (d <= bestD) {
        bestD = d;
        best = o;
      }
    }
    return best;
  },

  findNearestTargetBuilding(unit, buildings) {
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.hp <= 0) continue;
      const c = getBuildingCenter(b);
      const d = Math.hypot(c.x - unit.x, c.y - unit.y);
      const priority = b.type === 'keep' ? 0.85 : 1.0;
      if (d * priority < bestD) {
        bestD = d * priority;
        best = b;
      }
    }
    return best;
  },

  assignFormationMove(units, wx, wy, world, buildings, mode = 'move') {
    if (!units || units.length === 0) return;
    const cols = Math.ceil(Math.sqrt(units.length));
    const spacing = 18;
    const radius = DEFAULT_UNIT_RADIUS;

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      ReservationSystem.releaseOwner(world, u.id);
      const row = Math.floor(i / cols);
      const col = i % cols;
      const ox = (col - (cols - 1) / 2) * spacing;
      const oy = (row - (Math.ceil(units.length / cols) - 1) / 2) * spacing;

      let goal = { x: wx + ox, y: wy + oy };
      if (!CollisionSystem.canOccupy(world, buildings, goal.x, goal.y, radius)) {
        const free = CollisionSystem.findNearestFreePoint(world, buildings, goal.x, goal.y, radius, 64)
          || CollisionSystem.findNearestFreePoint(world, buildings, wx, wy, radius, 72);
        if (free) goal = free;
      }

      u.targetUnitId = null;
      u.targetBuildingId = null;
      u.attackPendingTargetId = null;
      u.attackPendingBuildingId = null;
      u.moveIntent = mode;
      u.stance = mode === 'defend' ? 'defend' : u.type === 'royal_guard' ? 'guard_king' : 'normal';
      if (mode === 'defend') u.defendCenter = { x: goal.x, y: goal.y };
      const res = setUnitVisualPath(u, goal.x, goal.y, world, buildings);
      if (res.reachable) {
        setSoldierState(u, mode === 'retreat' ? SOLDIER_STATE.RETREATING : SOLDIER_STATE.MOVING);
      } else {
        setSoldierState(u, SOLDIER_STATE.WAITING);
      }
    }
  },

  orderAttackTarget(units, enemy, world) {
    if (!units || !enemy) return;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      ReservationSystem.releaseOwner(world, u.id);
      u.targetUnitId = enemy.id;
      u.targetBuildingId = null;
      u.targetX = null;
      u.targetY = null;
      u.path = [];
      u.moveIntent = 'attack';
      setSoldierState(u, SOLDIER_STATE.ATTACKING);
    }
  },

  orderPatrol(units, destX, destY, world, buildings) {
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      ReservationSystem.releaseOwner(world, u.id);
      u.patrolPoints = [
        { x: u.x, y: u.y },
        { x: destX, y: destY },
      ];
      u.patrolIndex = 1;
      u.targetUnitId = null;
      u.targetBuildingId = null;
      u.stance = 'patrol';
      u.moveIntent = 'patrol';
      setUnitVisualPath(u, destX, destY, world, buildings);
      setSoldierState(u, SOLDIER_STATE.PATROLLING);
    }
  },

  orderDefend(units, world) {
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      ReservationSystem.releaseOwner(world, u.id);
      u.targetUnitId = null;
      u.targetBuildingId = null;
      u.path = [];
      u.defendCenter = { x: u.x, y: u.y };
      u.stance = 'defend';
      u.moveIntent = null;
      setSoldierState(u, SOLDIER_STATE.DEFENDING);
    }
  },

  stopUnits(units, world = null) {
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (world) ReservationSystem.releaseOwner(world, u.id);
      u.targetUnitId = null;
      u.targetBuildingId = null;
      u.targetX = null;
      u.targetY = null;
      u.path = [];
      u.patrolPoints = null;
      u.moveIntent = null;
      u.stance = 'hold';
      u.vx = 0;
      u.vy = 0;
      u.attackPendingTargetId = null;
      u.attackPendingBuildingId = null;
      setSoldierState(u, SOLDIER_STATE.IDLE);
    }
  },

  applyDamageToUnit(game, attacker, target, rawDmg) {
    if (!target || target.hp <= 0) return false;
    const dmg = computeMitigatedDamage(rawDmg, target.defense || 0);
    target.hp -= dmg;
    target.hurtAnimTimer = 0.22;
    if (target.hp <= 0) {
      target.hp = 0;
      CombatSystem.handleUnitDeath(game, target);
      return true;
    }
    return false;
  },

  handleUnitDeath(game, unit) {
    ReservationSystem.releaseOwner(game.world, unit.id);
    ReservationSystem.releaseEnemy(game.world, unit.id);

    // Clear references from any attacker targeting the fallen unit immediately
    if (game.units) {
      for (let i = 0; i < game.units.length; i++) {
        const o = game.units[i];
        if (o.targetUnitId === unit.id) {
          o.targetUnitId = null;
          o.path = [];
          o.attackPendingTargetId = null;
          if (o.state === SOLDIER_STATE.ATTACKING) setSoldierState(o, SOLDIER_STATE.IDLE);
        }
      }
    }

    if (game.corpses) spawnCorpse(game.corpses, unit);
    if (game.particles) spawnParticles(game.particles, unit.x, unit.y - 8, 8, unit.team === 'enemy' ? '#b5342a' : '#5a94d6', 36, 0.45, 2);

    if (unit.team === 'enemy') {
      if (game.stats) game.stats.enemiesDefeated = (game.stats.enemiesDefeated || 0) + 1;
      if (unit.bountyGold && game.resources) {
        const added = ResourceManager.addAtomic(game.resources, game.buildings, 'gold', unit.bountyGold);
        if (game.economy && game.economy.recordFlow && added > 0) game.economy.recordFlow('gold', added, 0);
        if (game.popups && added > 0) spawnPopup(game.popups, unit.x, unit.y - 20, `+${added}g`, '#f5d46e', 0.9);
      }
    } else if (unit.type === 'king') {
      game.kingFallen = true;
    } else if (game.stats) {
      game.stats.soldiersLost = (game.stats.soldiersLost || 0) + 1;
    }
  },
};

// ---------------------------------------------------------------------------
// UnitManager — Unified update tick for workers & soldiers
// ---------------------------------------------------------------------------
export const UnitManager = {
  update(game, dt) {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    if (safeDt <= 0) return;

    const { world, buildings, workers, units } = game;
    ReservationSystem.tick(world, safeDt);

    // Keep obstacle cache fresh
    NavigationSystem.getNavState(world, buildings);

    // Auto-assign idle workers to construction / repair sites
    ConstructionSystem.autoAssignIdleWorkers(game);

    const actors = workers.concat(units.filter((u) => u.hp > 0));
    const grid = AvoidanceSystem.createSpatialGrid(actors);

    UnitManager._updateWorkers(game, safeDt, grid);
    UnitManager._updateSoldiers(game, safeDt, grid);
    UnitManager._updateProjectiles(game, safeDt);

    grid.finish();

    // Remove dead units and guarantee their reservations are released
    for (let i = units.length - 1; i >= 0; i--) {
      const u = units[i];
      if (u.hp <= 0) {
        ReservationSystem.releaseOwner(world, u.id);
        ReservationSystem.releaseEnemy(world, u.id);
        units.splice(i, 1);
      }
    }
  },

  _updateProjectiles(game, dt) {
    const { projectiles, units, particles } = game;
    if (!projectiles || projectiles.length === 0) return;

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      const liveTarget = CombatSystem.findUnitById(units, p.targetId);
      if (liveTarget) {
        p.targetX = liveTarget.x;
        p.targetY = liveTarget.y - 6;
      }
      p.progress += dt / Math.max(0.05, p.duration || 0.25);
      p.x = p.startX + (p.targetX - p.startX) * Math.min(1, p.progress);
      p.y = p.startY + (p.targetY - p.startY) * Math.min(1, p.progress);

      if (p.progress >= 1) {
        if (liveTarget && liveTarget.team !== p.team && liveTarget.hp > 0) {
          CombatSystem.applyDamageToUnit(game, null, liveTarget, p.damage);
          if (particles) spawnParticles(particles, liveTarget.x, liveTarget.y - 6, 4, '#f5d46e', 24, 0.25, 1.5);
        }
        projectiles.splice(i, 1);
      }
    }
  },

  _updateWorkers(game, dt, grid) {
    const { world, buildings, workers, particles, popups } = game;

    for (let i = 0; i < workers.length; i++) {
      const w = workers[i];
      updateBlink(w, dt);
      CollisionSystem.depentrateFromObstacles(w, world, buildings);

      // Keep active reservations alive
      if (w.state !== WORKER_STATE.IDLE) {
        ReservationSystem.forWorld(world).refreshOwner(w.id);
      }

      // Cancel build/repair tasks if building was destroyed or already finished
      if (w.taskBuildingId && (w.taskPhase === 'build' || w.taskPhase === 'repair')) {
        const b = buildings.find((o) => o.id === w.taskBuildingId && o.hp > 0);
        if (!b || (w.taskPhase === 'build' && b.built) || (w.taskPhase === 'repair' && b.hp >= b.maxHp)) {
          TaskSystem.clearWorkerTask(w, world);
          if (w.workplaceId) ResourceGatheringSystem.assignNextJob(game, w);
          else TaskSystem.sendWorkerHome(game, w);
          continue;
        }
      }

      switch (w.state) {
        case WORKER_STATE.IDLE: {
          w.vx = 0;
          w.vy = 0;
          if (w.workplaceId && !w.manualHold) {
            ResourceGatheringSystem.assignNextJob(game, w);
          }
          break;
        }

        case WORKER_STATE.WAITING: {
          w.vx = 0;
          w.vy = 0;
          w.waitTimer -= dt;
          if (w.waitTimer <= 0) {
            if (w.waitReason === 'storage_full' && w.carrying && w.carryingAmount > 0) {
              ResourceGatheringSystem.sendWorkerToStorage(game, w);
            } else if (w.workplaceId) {
              ResourceGatheringSystem.assignNextJob(game, w);
            } else if (w.taskBuildingId && (w.pendingKind === 'build' || w.pendingKind === 'repair')) {
              const b = buildings.find((o) => o.id === w.taskBuildingId && o.hp > 0);
              if (b) ConstructionSystem.assignWorkerToBuilding(game, w, b, w.pendingKind);
              else TaskSystem.sendWorkerHome(game, w);
            } else {
              setWorkerState(w, WORKER_STATE.IDLE, null);
            }
          }
          break;
        }

        case WORKER_STATE.RETURNING: {
          const mv = MovementSystem.stepAlongPath(w, w.speed, dt, world, buildings, grid, 6);
          if (mv.arrived || mv.failed) {
            TaskSystem.clearWorkerTask(w, world);
          }
          break;
        }

        case WORKER_STATE.MOVING: {
          const spd = w.carrying ? w.carrySpeed : w.speed;
          const mv = MovementSystem.stepAlongPath(w, spd, dt, world, buildings, grid, 6);

          if (mv.arrived) {
            if (w.taskPhase === 'player_move') {
              w.task = null;
              w.taskPhase = null;
              setWorkerState(w, WORKER_STATE.IDLE, null);
            } else if (w.taskPhase === 'build') {
              const b = buildings.find((o) => o.id === w.taskBuildingId && o.hp > 0);
              if (b && !b.built) {
                const c = getBuildingCenter(b);
                w.facing = c.x < w.x ? -1 : 1;
                w.actionTimer = 0;
                setWorkerState(w, WORKER_STATE.CONSTRUCTING, 'build');
              } else {
                TaskSystem.clearWorkerTask(w, world);
              }
            } else if (w.taskPhase === 'repair') {
              const b = buildings.find((o) => o.id === w.taskBuildingId && o.hp > 0);
              if (b && b.hp < b.maxHp) {
                const c = getBuildingCenter(b);
                w.facing = c.x < w.x ? -1 : 1;
                w.actionTimer = 0;
                setWorkerState(w, WORKER_STATE.REPAIRING, 'repair');
              } else {
                TaskSystem.clearWorkerTask(w, world);
              }
            } else if (w.taskPhase === 'to_workplace') {
              ResourceGatheringSystem.assignNextJob(game, w);
            } else if (w.taskPhase === 'to_node') {
              if (w.targetDeposit) {
                const cx = (w.targetDeposit.tx + 0.5) * TILE_SIZE;
                w.facing = cx < w.x ? -1 : 1;
              }
              w.workProgress = 0;
              w.actionTimer = 0;
              setWorkerState(w, WORKER_STATE.GATHERING, 'gather');
            }
          } else if (mv.failed) {
            // Escalated recovery: pick alternate slot or node instead of freezing!
            if (w.taskPhase === 'build' || w.taskPhase === 'repair') {
              const b = buildings.find((o) => o.id === w.taskBuildingId && o.hp > 0);
              if (b) {
                if (InteractionSystem.isNearBuilding(w, b, 24)) {
                  setWorkerState(w, w.taskPhase === 'repair' ? WORKER_STATE.REPAIRING : WORKER_STATE.CONSTRUCTING, w.taskPhase);
                } else {
                  ConstructionSystem.assignWorkerToBuilding(game, w, b, w.taskPhase);
                }
              } else {
                TaskSystem.clearWorkerTask(w, world);
              }
            } else if (w.taskPhase === 'to_node') {
              if (w.targetDeposit && InteractionSystem.isNearNode(w, w.targetDeposit.tx, w.targetDeposit.ty, 36)) {
                setWorkerState(w, WORKER_STATE.GATHERING, 'gather');
              } else {
                w.waitReason = 'retry';
                w.waitTimer = 0.6;
                ReservationSystem.releaseOwner(world, w.id);
                setWorkerState(w, WORKER_STATE.WAITING, 'retry');
              }
            } else if (w.taskPhase === 'player_move') {
              w.task = null;
              setWorkerState(w, WORKER_STATE.IDLE, null);
            } else {
              w.waitReason = 'retry';
              w.waitTimer = 0.8;
              setWorkerState(w, WORKER_STATE.WAITING, 'retry');
            }
          }
          break;
        }

        case WORKER_STATE.CONSTRUCTING:
        case WORKER_STATE.REPAIRING: {
          w.vx = 0;
          w.vy = 0;
          w.actionTimer += dt * 5.2;
          const b = buildings.find((o) => o.id === w.taskBuildingId && o.hp > 0);
          if (!b || (w.state === WORKER_STATE.CONSTRUCTING && b.built) || (w.state === WORKER_STATE.REPAIRING && b.hp >= b.maxHp)) {
            TaskSystem.clearWorkerTask(w, world);
            if (w.workplaceId) ResourceGatheringSystem.assignNextJob(game, w);
            else TaskSystem.sendWorkerHome(game, w);
          } else if (Math.random() < dt * 2.4 && particles) {
            const c = getBuildingCenter(b);
            spawnParticles(particles, c.x + (Math.random() - 0.5) * 18, c.y, 1, w.workMode === 'saw' ? '#d4b27a' : '#d7cfc2', 18, 0.3, 1.5);
          }
          break;
        }

        case WORKER_STATE.GATHERING: {
          w.vx = 0;
          w.vy = 0;
          w.actionTimer += dt * 4.8;
          w.workProgress += dt;

          const workB = buildings.find((o) => o.id === w.workplaceId && o.built && o.hp > 0);
          if (!workB) {
            TaskSystem.clearWorkerTask(w, world);
            break;
          }
          const table = PRODUCTION_TABLES[workB.type];
          if (!table) {
            TaskSystem.clearWorkerTask(w, world);
            break;
          }

          // Re-check natural node didn't get depleted by something else
          if (w.targetDeposit && !world.isNodeReady(w.targetDeposit.tx, w.targetDeposit.ty)) {
            ReservationSystem.releaseNode(world, w.targetDeposit.tx, w.targetDeposit.ty);
            ResourceGatheringSystem.assignNextJob(game, w);
            break;
          }

          // Visual wood chips / stone sparks
          if (w.targetDeposit && Math.random() < dt * 2.8 && particles) {
            const nx = (w.targetDeposit.tx + 0.5) * TILE_SIZE;
            const ny = (w.targetDeposit.ty + 0.5) * TILE_SIZE;
            const col = table.resource === 'wood' ? '#c99f62' : table.resource === 'gold' ? '#f5d46e' : '#cfc0a7';
            spawnParticles(particles, nx, ny - 4, 1, col, 20, 0.28, 1.5);
          }

          if (w.workProgress >= Math.max(0.8, w.workDuration || 2.2)) {
            w.workProgress = 0;
            if (w.targetDeposit) {
              const taken = world.extractDeposit(w.targetDeposit.tx, w.targetDeposit.ty, w.targetDeposit.batchSize || 2);
              ReservationSystem.releaseNode(world, w.targetDeposit.tx, w.targetDeposit.ty);
              if (taken > 0) {
                w.carrying = table.resource;
                w.carryingAmount = taken;
                if (table.resource === 'wood') sound.playChop && sound.playChop();
                ResourceGatheringSystem.sendWorkerToStorage(game, w);
              } else {
                ResourceGatheringSystem.assignNextJob(game, w);
              }
            } else {
              // Farm harvest batch
              w.carrying = 'food';
              w.carryingAmount = table.batchSize || 3;
              workB.farmRipe = true;
              ResourceGatheringSystem.sendWorkerToStorage(game, w);
            }
          }
          break;
        }

        case WORKER_STATE.TRANSPORTING: {
          const spd = w.carrySpeed;
          const mv = MovementSystem.stepAlongPath(w, spd, dt, world, buildings, grid, 7);
          const storageB = buildings.find((o) => o.id === w.targetStorageId && o.built && o.hp > 0);
          const arrivedAtStorage = mv.arrived || (storageB && InteractionSystem.isNearBuilding(w, storageB, 22));

          if (arrivedAtStorage) {
            if (w.carrying && w.carryingAmount > 0) {
              const cap = ResourceGatheringSystem.getCapacityFor(buildings, w.carrying);
              const cur = game.resources[w.carrying] || 0;
              const room = Math.max(0, cap - cur);
              const depositAmt = Math.min(w.carryingAmount, room);

              if (depositAmt > 0) {
                game.resources[w.carrying] = cur + depositAmt;
                if (game.economy && game.economy.recordFlow) game.economy.recordFlow(w.carrying, depositAmt, 0);
                if (game.economy && game.economy.recordDelivery) game.economy.recordDelivery(w.carrying, depositAmt, w.workplaceId, game.time || 0);
                if (typeof game.emit === 'function') game.emit('resourceDelivered', { resource: w.carrying, amount: depositAmt, buildingId: w.workplaceId });
                if (game.markResourceFlash) game.markResourceFlash(w.carrying, 'gain');
                if (popups) {
                  const lbl = `+${depositAmt} ${w.carrying}`;
                  spawnPopup(popups, w.x, w.y - 18, lbl, '#a8f09c', 0.85);
                }
                w.carryingAmount -= depositAmt;
                game.uiDirty = true;
              }

              ReservationSystem.forWorld(world).releaseStorageClaim(w.id);
              ReservationSystem.releaseOwner(world, w.id);

              if (w.carryingAmount > 0) {
                // Partial deposit — keep remainder safely and try another storage or wait!
                ResourceGatheringSystem.sendWorkerToStorage(game, w);
              } else {
                w.carrying = null;
                w.carryingAmount = 0;
                w.targetStorageId = null;
                if (w.workplaceId) ResourceGatheringSystem.assignNextJob(game, w);
                else TaskSystem.sendWorkerHome(game, w);
              }
            } else {
              ReservationSystem.releaseOwner(world, w.id);
              if (w.workplaceId) ResourceGatheringSystem.assignNextJob(game, w);
              else TaskSystem.sendWorkerHome(game, w);
            }
          } else if (mv.failed) {
            ReservationSystem.releaseOwner(world, w.id);
            if (!ResourceGatheringSystem.sendWorkerToStorage(game, w)) {
              w.waitReason = 'storage_full';
              w.waitTimer = 1.0;
              setWorkerState(w, WORKER_STATE.WAITING, 'storage_full');
            }
          }
          break;
        }
      }
    }
  },

  _updateSoldiers(game, dt, grid) {
    const { world, buildings, units, projectiles } = game;
    const king = units.find((u) => u.type === 'king' && u.hp > 0) || null;

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.hp <= 0) continue;

      if (u.attackTimer > 0) u.attackTimer = Math.max(0, u.attackTimer - dt);
      if (u.hurtAnimTimer > 0) u.hurtAnimTimer = Math.max(0, u.hurtAnimTimer - dt);
      if (u.blockAnimTimer > 0) u.blockAnimTimer = Math.max(0, u.blockAnimTimer - dt);
      if (u.repathTimer > 0) u.repathTimer = Math.max(0, u.repathTimer - dt);
      updateBlink(u, dt);
      CollisionSystem.depentrateFromObstacles(u, world, buildings);

      // Process attack animation hit frame (damage applied at valid swing moment!)
      if (u.attackAnimTimer > 0) {
        u.attackAnimTimer = Math.max(0, u.attackAnimTimer - dt);
        const progress = 1 - u.attackAnimTimer / (u.attackDuration || 0.34);
        if (!u.attackHitApplied && progress >= 0.42) {
          u.attackHitApplied = true;
          const isRanged = u.attackRange > 45;
          if (u.attackPendingTargetId) {
            const t = CombatSystem.findUnitById(units, u.attackPendingTargetId);
            if (t) {
              if (isRanged) {
                spawnArrow(projectiles, u.x, u.y - 16, t, u.damage, u.team, 215);
                sound.playBow && sound.playBow();
              } else {
                const d = Math.hypot(t.x - u.x, t.y - u.y);
                if (d <= u.attackRange + 14) {
                  CombatSystem.applyDamageToUnit(game, u, t, u.damage);
                  sound.playSword && sound.playSword();
                }
              }
            }
          } else if (u.attackPendingBuildingId) {
            const b = buildings.find((o) => o.id === u.attackPendingBuildingId && o.hp > 0);
            if (b) {
              b.hp = Math.max(0, b.hp - u.damage);
              b.hitFlash = 0.14;
              if (b.type === 'keep') game.shakeTimer = 0.16;
              sound.playSword && sound.playSword();
            }
          }
          u.attackPendingTargetId = null;
          u.attackPendingBuildingId = null;
        }
      }

      // Refresh active enemy-slot reservation
      if (u.targetUnitId) {
        ReservationSystem.forWorld(world).refreshOwner(u.id, 10);
      }

      // Clear dead target immediately
      let target = CombatSystem.findUnitById(units, u.targetUnitId);
      if (u.targetUnitId && !target) {
        ReservationSystem.releaseOwner(world, u.id);
        u.targetUnitId = null;
        u.path = [];
        if (u.state === SOLDIER_STATE.ATTACKING) setSoldierState(u, SOLDIER_STATE.IDLE);
      }

      // Player MOVE / RETREAT orders take priority
      if (u.state === SOLDIER_STATE.MOVING || u.state === SOLDIER_STATE.RETREATING) {
        const mv = MovementSystem.stepAlongPath(u, u.speed, dt, world, buildings, grid, 6);
        if (mv.arrived || mv.failed) {
          u.moveIntent = null;
          if (u.stance === 'defend') setSoldierState(u, SOLDIER_STATE.DEFENDING);
          else setSoldierState(u, SOLDIER_STATE.IDLE);
        }
        continue;
      }

      // PATROL between two points, engaging enemies in range
      if (u.state === SOLDIER_STATE.PATROLLING && !target && u.patrolPoints && u.patrolPoints.length >= 2) {
        const nearby = CombatSystem.findNearestEnemy(u, units, u.aggroRange);
        if (nearby) {
          u.targetUnitId = nearby.id;
          target = nearby;
        } else {
          const mv = MovementSystem.stepAlongPath(u, u.speed, dt, world, buildings, grid, 7);
          if (mv.arrived || mv.failed) {
            u.patrolIndex = (u.patrolIndex + 1) % u.patrolPoints.length;
            const pt = u.patrolPoints[u.patrolIndex];
            setUnitVisualPath(u, pt.x, pt.y, world, buildings);
          }
          continue;
        }
      }

      // Auto-acquire enemies based on stance
      if (!target && u.stance !== 'hold') {
        const searchRange = u.stance === 'defend' ? Math.min(u.aggroRange, 110) : u.aggroRange;
        const autoTarget = CombatSystem.findNearestEnemy(u, units, searchRange);
        if (autoTarget) {
          if (u.stance !== 'defend' || !u.defendCenter || Math.hypot(autoTarget.x - u.defendCenter.x, autoTarget.y - u.defendCenter.y) <= 130) {
            u.targetUnitId = autoTarget.id;
            target = autoTarget;
          }
        }
      }

      // Royal Guard protection AI: escort King when no enemy threatens
      if (!target && u.type === 'royal_guard' && king && u.team === 'player') {
        const threatNearKing = CombatSystem.findNearestEnemy(king, units, 145);
        if (threatNearKing) {
          u.targetUnitId = threatNearKing.id;
          target = threatNearKing;
        } else {
          const angle = ((u.formationSlot || 0) / 5) * Math.PI * 2 + Math.PI * 0.5;
          const escX = king.x + Math.cos(angle) * 26;
          const escY = king.y + Math.sin(angle) * 20;
          const dEsc = Math.hypot(escX - u.x, escY - u.y);
          if (dEsc > 16) {
            if (!u.path || u.path.length === 0 || u.repathTimer <= 0) {
              setUnitVisualPath(u, escX, escY, world, buildings);
              u.repathTimer = 0.6;
            }
            setSoldierState(u, SOLDIER_STATE.FOLLOWING);
            MovementSystem.stepAlongPath(u, u.speed, dt, world, buildings, grid, 8);
            continue;
          } else {
            u.vx = 0;
            u.vy = 0;
            setSoldierState(u, SOLDIER_STATE.FOLLOWING);
            continue;
          }
        }
      }

      // Engage unit target (with distributed melee ring OR ranged LOS check!)
      if (target) {
        const dist = Math.hypot(target.x - u.x, target.y - u.y);
        const isRanged = u.attackRange > 45;
        const hasLOS = !isRanged || CollisionSystem.hasLineOfSight(world, buildings, u.x, u.y, target.x, target.y);

        if (dist <= u.attackRange && hasLOS) {
          u.vx = 0;
          u.vy = 0;
          u.path = [];
          u.facing = target.x < u.x ? -1 : 1;
          setSoldierState(u, SOLDIER_STATE.ATTACKING);

          if (u.attackTimer <= 0) {
            u.attackTimer = u.attackCooldown;
            u.attackAnimTimer = u.attackDuration || 0.34;
            u.attackHitApplied = false;
            u.attackPendingTargetId = target.id;
            u.attackPendingBuildingId = null;
          }
          continue;
        }

        // Hold stance only attacks enemies in range & LOS without chasing
        if (u.stance === 'hold') {
          u.vx = 0;
          u.vy = 0;
          continue;
        }

        // Move into valid melee slot or ranged LOS firing position
        setSoldierState(u, SOLDIER_STATE.ATTACKING);
        if (!u.path || u.path.length === 0 || u.repathTimer <= 0) {
          u.repathTimer = 0.45;
          let goal = null;
          if (isRanged) {
            goal = InteractionSystem.findRangedFiringPosition(world, buildings, u, target);
          } else {
            goal = InteractionSystem.pickMeleeSlot(world, buildings, u, target);
          }
          if (goal) {
            setUnitVisualPath(u, goal.x, goal.y, world, buildings);
          } else {
            setUnitVisualPath(u, target.x, target.y, world, buildings);
          }
        }
        const mv = MovementSystem.stepAlongPath(u, u.speed, dt, world, buildings, grid, isRanged ? 8 : 5);
        if (mv.failed) {
          u.repathTimer = 0;
        }
        continue;
      }

      // Enemy raiders advance on nearest player building when no soldier target is active
      if (u.team === 'enemy') {
        let tb = u.targetBuildingId ? buildings.find((b) => b.id === u.targetBuildingId && b.hp > 0) : null;
        if (!tb) {
          tb = CombatSystem.findNearestTargetBuilding(u, buildings);
          u.targetBuildingId = tb ? tb.id : null;
        }
        if (tb) {
          const isRanged = u.attackRange > 45;
          const bCenter = getBuildingCenter(tb);
          const nearDist = InteractionSystem.isNearBuilding(u, tb, isRanged ? u.attackRange : Math.max(22, u.attackRange + 4));
          const ignoreSet = new Set([tb.id]);
          const hasLOS = !isRanged || CollisionSystem.hasLineOfSight(world, buildings, u.x, u.y, bCenter.x, bCenter.y, { ignoreBuildingIds: ignoreSet });

          if (nearDist && hasLOS) {
            u.vx = 0;
            u.vy = 0;
            u.path = [];
            u.facing = bCenter.x < u.x ? -1 : 1;
            setSoldierState(u, SOLDIER_STATE.ATTACKING);
            if (u.attackTimer <= 0) {
              u.attackTimer = u.attackCooldown;
              u.attackAnimTimer = u.attackDuration || 0.34;
              u.attackHitApplied = false;
              u.attackPendingTargetId = null;
              u.attackPendingBuildingId = tb.id;
            }
          } else {
            if (!u.path || u.path.length === 0 || u.repathTimer <= 0) {
              u.repathTimer = 0.65;
              const slot = InteractionSystem.pickBuildingSlot(world, buildings, u, tb, 'attack');
              if (slot) {
                u.path = slot.path;
                u.targetX = slot.x;
                u.targetY = slot.y;
                u.navVersion = slot.navVersion;
              } else {
                setUnitVisualPath(u, bCenter.x, bCenter.y, world, buildings);
              }
            }
            MovementSystem.stepAlongPath(u, u.speed, dt, world, buildings, grid, 8);
          }
          continue;
        }
      }

      // Return to defend anchor if drifted
      if (u.stance === 'defend' && u.defendCenter) {
        const d = Math.hypot(u.defendCenter.x - u.x, u.defendCenter.y - u.y);
        if (d > 18) {
          if (!u.path || u.path.length === 0 || u.repathTimer <= 0) {
            setUnitVisualPath(u, u.defendCenter.x, u.defendCenter.y, world, buildings);
            u.repathTimer = 0.6;
          }
          MovementSystem.stepAlongPath(u, u.speed, dt, world, buildings, grid, 6);
          continue;
        }
        setSoldierState(u, SOLDIER_STATE.DEFENDING);
      } else {
        setSoldierState(u, SOLDIER_STATE.IDLE);
      }
      u.vx = 0;
      u.vy = 0;
    }
  },
};

// ---------------------------------------------------------------------------
// Player-friendly display helpers (zero raw internal state names exposed!)
// ---------------------------------------------------------------------------
export function getWorkerDisplayStatus(worker, buildings = []) {
  const b = worker.taskBuildingId ? buildings.find((o) => o.id === worker.taskBuildingId) : null;
  const wp = worker.workplaceId ? buildings.find((o) => o.id === worker.workplaceId) : null;
  const bName = b ? b.name : wp ? wp.name : 'Keep';
  const busy = worker.state !== WORKER_STATE.IDLE;

  if (worker.state === WORKER_STATE.WAITING && worker.waitReason === 'storage_full') {
    return { status: 'Waiting', task: 'Storage full', dest: bName, busy: true };
  }
  if (worker.state === WORKER_STATE.CONSTRUCTING) {
    return { status: 'Building', task: `Constructing ${bName}`, dest: bName, busy: true };
  }
  if (worker.state === WORKER_STATE.REPAIRING) {
    return { status: 'Repairing', task: `Repairing ${bName}`, dest: bName, busy: true };
  }
  if (worker.state === WORKER_STATE.GATHERING) {
    const what = worker.targetDeposit ? worker.targetDeposit.name : 'Crops';
    return { status: 'Gathering', task: `Harvesting ${what}`, dest: what, busy: true };
  }
  if (worker.state === WORKER_STATE.TRANSPORTING) {
    const amt = worker.carryingAmount || 0;
    const res = worker.carrying || 'goods';
    return { status: 'Hauling', task: `Delivering ${amt} ${res}`, dest: 'Storage', busy: true };
  }
  if (worker.state === WORKER_STATE.RETURNING) {
    return { status: 'Returning', task: 'Returning to Keep', dest: 'Keep', busy: true };
  }
  if (worker.state === WORKER_STATE.MOVING) {
    if (worker.taskPhase === 'player_move') return { status: 'Moving', task: 'Heading to destination', dest: 'Map point', busy: true };
    if (worker.taskPhase === 'build') return { status: 'Moving', task: `Going to build ${bName}`, dest: bName, busy: true };
    if (worker.taskPhase === 'repair') return { status: 'Moving', task: `Going to repair ${bName}`, dest: bName, busy: true };
    if (worker.taskPhase === 'to_node') {
      const what = worker.targetDeposit ? worker.targetDeposit.name : 'workplace';
      return { status: 'Moving', task: `Heading to ${what}`, dest: what, busy: true };
    }
    return { status: 'Moving', task: `Going to ${bName}`, dest: bName, busy: true };
  }
  if (worker.state === WORKER_STATE.WAITING) {
    return { status: 'Waiting', task: 'Finding a clear spot', dest: bName, busy: Boolean(worker.workplaceId) };
  }
  if (wp) return { status: 'Assigned', task: `Working at ${wp.name}`, dest: wp.name, busy: true };
  return { status: 'Idle', task: 'Ready for orders', dest: 'Keep', busy };
}

export function getSoldierDisplayStatus(unit) {
  switch (unit.state) {
    case SOLDIER_STATE.ATTACKING: return 'Engaging enemy';
    case SOLDIER_STATE.MOVING: return 'Moving';
    case SOLDIER_STATE.FOLLOWING: return 'Escorting King';
    case SOLDIER_STATE.DEFENDING: return 'Defending post';
    case SOLDIER_STATE.PATROLLING: return 'Patrolling';
    case SOLDIER_STATE.RETREATING: return 'Falling back';
    case SOLDIER_STATE.WAITING: return 'Waiting';
    default: return unit.stance === 'hold' ? 'Holding position' : 'Ready';
  }
}

export { getWorkerEfficiency };
