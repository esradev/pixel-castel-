// Crownhold — Unified InteractionSystem & ReservationSystem
// Manages multi-slot interaction points (resources, buildings, enemies) and
// expiring reservations so units never crowd one side, overcommit storage,
// or leave dangling locks on death/cancellation/destruction.

import { TERRAIN, TILE_SIZE } from '../config.js';
import { CollisionSystem, DEFAULT_UNIT_RADIUS, NavigationSystem } from './core.js';

const RESERVATION_TTL_SECONDS = 30;

// ---------------------------------------------------------------------------
// ReservationSystem — Clean per-world reservation registry
// ---------------------------------------------------------------------------
class WorldReservationRegistry {
  constructor() {
    this.resourceSlots = new Map();   // "tx,ty" -> Map<slotKey, { ownerId, expiresAt }>
    this.buildingSlots = new Map();   // buildingId -> Map<slotKey, { ownerId, purpose, expiresAt }>
    this.enemySlots = new Map();      // enemyId -> Map<slotKey, { ownerId, expiresAt }>
    this.storageClaims = new Map();   // workerId -> { resource, amount, buildingId, expiresAt }
    this.ownerIndex = new Map();      // ownerId -> Set<cleanupFn>
    this.now = 0;
  }

  tick(dt) {
    this.now += Math.max(0, dt);
    this._pruneMapOfSlots(this.resourceSlots);
    this._pruneMapOfSlots(this.buildingSlots);
    this._pruneMapOfSlots(this.enemySlots);
    for (const [workerId, claim] of this.storageClaims) {
      if (claim.expiresAt <= this.now) {
        this.storageClaims.delete(workerId);
      }
    }
  }

  _pruneMapOfSlots(container) {
    for (const [targetKey, slotMap] of container) {
      for (const [slotKey, entry] of slotMap) {
        if (entry.expiresAt <= this.now) {
          slotMap.delete(slotKey);
        }
      }
      if (slotMap.size === 0) container.delete(targetKey);
    }
  }

  clearAll() {
    this.resourceSlots.clear();
    this.buildingSlots.clear();
    this.enemySlots.clear();
    this.storageClaims.clear();
    this.ownerIndex.clear();
    this.now = 0;
  }

  releaseOwner(ownerId) {
    if (!ownerId) return;
    for (const [targetKey, slotMap] of this.resourceSlots) {
      for (const [slotKey, entry] of slotMap) {
        if (entry.ownerId === ownerId) slotMap.delete(slotKey);
      }
      if (slotMap.size === 0) this.resourceSlots.delete(targetKey);
    }
    for (const [bId, slotMap] of this.buildingSlots) {
      for (const [slotKey, entry] of slotMap) {
        if (entry.ownerId === ownerId) slotMap.delete(slotKey);
      }
      if (slotMap.size === 0) this.buildingSlots.delete(bId);
    }
    for (const [eId, slotMap] of this.enemySlots) {
      for (const [slotKey, entry] of slotMap) {
        if (entry.ownerId === ownerId) slotMap.delete(slotKey);
      }
      if (slotMap.size === 0) this.enemySlots.delete(eId);
    }
    this.storageClaims.delete(ownerId);
    this.ownerIndex.delete(ownerId);
  }

  releaseTargetBuilding(buildingId) {
    this.buildingSlots.delete(buildingId);
    for (const [workerId, claim] of this.storageClaims) {
      if (claim.buildingId === buildingId) this.storageClaims.delete(workerId);
    }
  }

  releaseTargetEnemy(enemyId) {
    this.enemySlots.delete(enemyId);
  }

  releaseTargetNode(tx, ty) {
    this.resourceSlots.delete(`${tx},${ty}`);
  }

  reserveResourceSlot(tx, ty, slotKey, ownerId, ttl = RESERVATION_TTL_SECONDS) {
    const nodeKey = `${tx},${ty}`;
    let slotMap = this.resourceSlots.get(nodeKey);
    if (!slotMap) {
      slotMap = new Map();
      this.resourceSlots.set(nodeKey, slotMap);
    }
    const existing = slotMap.get(slotKey);
    if (existing && existing.ownerId !== ownerId && existing.expiresAt > this.now) {
      return false;
    }
    slotMap.set(slotKey, { ownerId, expiresAt: this.now + ttl });
    return true;
  }

  isResourceNodeClaimedByOther(tx, ty, ownerId, maxPerNode = 1) {
    const slotMap = this.resourceSlots.get(`${tx},${ty}`);
    if (!slotMap) return false;
    let others = 0;
    for (const entry of slotMap.values()) {
      if (entry.expiresAt > this.now && entry.ownerId !== ownerId) others++;
    }
    return others >= maxPerNode;
  }

  getResourceNodeOwners(tx, ty) {
    const slotMap = this.resourceSlots.get(`${tx},${ty}`);
    if (!slotMap) return [];
    const owners = [];
    for (const entry of slotMap.values()) {
      if (entry.expiresAt > this.now) owners.push(entry.ownerId);
    }
    return owners;
  }

  reserveBuildingSlot(buildingId, slotKey, ownerId, purpose = 'work', ttl = RESERVATION_TTL_SECONDS) {
    let slotMap = this.buildingSlots.get(buildingId);
    if (!slotMap) {
      slotMap = new Map();
      this.buildingSlots.set(buildingId, slotMap);
    }
    const existing = slotMap.get(slotKey);
    if (existing && existing.ownerId !== ownerId && existing.expiresAt > this.now) {
      return false;
    }
    slotMap.set(slotKey, { ownerId, purpose, expiresAt: this.now + ttl });
    return true;
  }

  getBuildingSlotOwners(buildingId, purpose = null) {
    const slotMap = this.buildingSlots.get(buildingId);
    if (!slotMap) return [];
    const list = [];
    for (const entry of slotMap.values()) {
      if (entry.expiresAt > this.now && (!purpose || entry.purpose === purpose)) {
        list.push(entry.ownerId);
      }
    }
    return list;
  }

  isBuildingSlotTaken(buildingId, slotKey, ownerId) {
    const slotMap = this.buildingSlots.get(buildingId);
    if (!slotMap) return false;
    const existing = slotMap.get(slotKey);
    return Boolean(existing && existing.ownerId !== ownerId && existing.expiresAt > this.now);
  }

  reserveEnemySlot(enemyId, slotKey, ownerId, ttl = 12) {
    let slotMap = this.enemySlots.get(enemyId);
    if (!slotMap) {
      slotMap = new Map();
      this.enemySlots.set(enemyId, slotMap);
    }
    const existing = slotMap.get(slotKey);
    if (existing && existing.ownerId !== ownerId && existing.expiresAt > this.now) {
      return false;
    }
    slotMap.set(slotKey, { ownerId, expiresAt: this.now + ttl });
    return true;
  }

  isEnemySlotTaken(enemyId, slotKey, ownerId) {
    const slotMap = this.enemySlots.get(enemyId);
    if (!slotMap) return false;
    const existing = slotMap.get(slotKey);
    return Boolean(existing && existing.ownerId !== ownerId && existing.expiresAt > this.now);
  }

  claimStorageCapacity(workerId, resource, amount, buildingId, ttl = RESERVATION_TTL_SECONDS) {
    if (!workerId || !resource || amount <= 0) return;
    this.storageClaims.set(workerId, {
      resource,
      amount,
      buildingId,
      expiresAt: this.now + ttl,
    });
  }

  releaseStorageClaim(workerId) {
    this.storageClaims.delete(workerId);
  }

  getReservedStorageAmount(resource, excludeWorkerId = null) {
    let total = 0;
    for (const [wid, claim] of this.storageClaims) {
      if (wid === excludeWorkerId) continue;
      if (claim.expiresAt > this.now && claim.resource === resource) {
        total += claim.amount;
      }
    }
    return total;
  }

  refreshOwner(ownerId, ttl = RESERVATION_TTL_SECONDS) {
    const nextExp = this.now + ttl;
    for (const slotMap of this.resourceSlots.values()) {
      for (const entry of slotMap.values()) {
        if (entry.ownerId === ownerId) entry.expiresAt = nextExp;
      }
    }
    for (const slotMap of this.buildingSlots.values()) {
      for (const entry of slotMap.values()) {
        if (entry.ownerId === ownerId) entry.expiresAt = nextExp;
      }
    }
    for (const slotMap of this.enemySlots.values()) {
      for (const entry of slotMap.values()) {
        if (entry.ownerId === ownerId) entry.expiresAt = nextExp;
      }
    }
    const sc = this.storageClaims.get(ownerId);
    if (sc) sc.expiresAt = nextExp;
  }

  getDebugSnapshot() {
    const resNodes = [];
    for (const [k, slotMap] of this.resourceSlots) {
      const [tx, ty] = k.split(',').map(Number);
      resNodes.push({ tx, ty, count: slotMap.size });
    }
    const workSlots = [];
    for (const [bId, slotMap] of this.buildingSlots) {
      for (const [slotKey, entry] of slotMap) {
        workSlots.push({ buildingId: bId, slotKey, ownerId: entry.ownerId, purpose: entry.purpose });
      }
    }
    return { resNodes, workSlots };
  }
}

const registryByWorld = new WeakMap();

export const ReservationSystem = {
  forWorld(world) {
    if (!world) return new WorldReservationRegistry();
    let reg = registryByWorld.get(world);
    if (!reg) {
      reg = new WorldReservationRegistry();
      registryByWorld.set(world, reg);
    }
    return reg;
  },

  reset(world) {
    const reg = registryByWorld.get(world);
    if (reg) reg.clearAll();
  },

  tick(world, dt) {
    ReservationSystem.forWorld(world).tick(dt);
  },

  releaseOwner(world, ownerId) {
    ReservationSystem.forWorld(world).releaseOwner(ownerId);
    if (world && typeof world.releaseAllWorkerNodes === 'function') {
      world.releaseAllWorkerNodes(ownerId);
    }
  },

  releaseBuilding(world, buildingId) {
    ReservationSystem.forWorld(world).releaseTargetBuilding(buildingId);
  },

  releaseEnemy(world, enemyId) {
    ReservationSystem.forWorld(world).releaseTargetEnemy(enemyId);
  },

  releaseNode(world, tx, ty) {
    ReservationSystem.forWorld(world).releaseTargetNode(tx, ty);
    if (world && typeof world.releaseNode === 'function') {
      world.releaseNode(tx, ty);
    }
  },
};

// ---------------------------------------------------------------------------
// InteractionSystem — Valid, reachable interaction slots around every target
// ---------------------------------------------------------------------------
export const InteractionSystem = {
  // Multiple evenly-spaced harvest positions around a tree / rock / gold tile
  getResourceSlots(world, buildings, tx, ty, radius = DEFAULT_UNIT_RADIUS) {
    const cx = (tx + 0.5) * TILE_SIZE;
    const cy = (ty + 0.5) * TILE_SIZE;
    const dist = TILE_SIZE * 0.5 + radius + 5; // 26px — cleanly outside solid tile box
    const diagDist = Math.round(dist * 1.05);
    const candidates = [
      { key: 'S', x: cx, y: cy + dist },
      { key: 'W', x: cx - dist, y: cy },
      { key: 'E', x: cx + dist, y: cy },
      { key: 'N', x: cx, y: cy - dist },
      { key: 'SW', x: cx - diagDist * 0.72, y: cy + diagDist * 0.72 },
      { key: 'SE', x: cx + diagDist * 0.72, y: cy + diagDist * 0.72 },
      { key: 'NW', x: cx - diagDist * 0.72, y: cy - diagDist * 0.72 },
      { key: 'NE', x: cx + diagDist * 0.72, y: cy - diagDist * 0.72 },
    ];
    const valid = [];
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (CollisionSystem.canOccupy(world, buildings, c.x, c.y, radius)) {
        valid.push(c);
      }
    }
    return valid;
  },

  // Select best unreserved AND reachable interaction slot on a resource tile
  pickResourceSlot(world, buildings, actor, tx, ty, maxWorkersOnNode = 1) {
    const radius = CollisionSystem.getUnitRadius(actor);
    const reg = ReservationSystem.forWorld(world);
    if (reg.isResourceNodeClaimedByOther(tx, ty, actor.id, maxWorkersOnNode)) {
      return null;
    }
    const slots = InteractionSystem.getResourceSlots(world, buildings, tx, ty, radius);
    if (slots.length === 0) return null;

    // Sort by distance from actor
    slots.sort((a, b) => Math.hypot(a.x - actor.x, a.y - actor.y) - Math.hypot(b.x - actor.x, b.y - actor.y));

    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      const nav = NavigationSystem.findPathDetailed(world, buildings, actor.x, actor.y, slot.x, slot.y, {
        radius,
        maxSnapTiles: 2,
      });
      if (nav.reachable && nav.path && !nav.snapped) {
        return { ...slot, path: nav.path, navVersion: nav.navVersion };
      }
    }
    // Second pass: accept snapped close slot if tile-center tolerance still reaches node
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      const nav = NavigationSystem.findPathDetailed(world, buildings, actor.x, actor.y, slot.x, slot.y, {
        radius,
        maxSnapTiles: 2,
      });
      if (nav.reachable && nav.path) {
        return { ...slot, path: nav.path, navVersion: nav.navVersion };
      }
    }
    return null;
  },

  // Interaction slots around a building's footprint perimeter (works for build, repair, delivery, entrance)
  getBuildingSlots(world, buildings, b, purpose = 'work', radius = DEFAULT_UNIT_RADIUS) {
    if (!b) return [];
    // Farms are walkable tilled fields — give rich interior work plots!
    if (b.type === 'farm' && purpose === 'farm') {
      const x0 = b.tx * TILE_SIZE;
      const y0 = b.ty * TILE_SIZE;
      return [
        { key: 'F0', x: x0 + 18, y: y0 + 20 },
        { key: 'F1', x: x0 + 46, y: y0 + 20 },
        { key: 'F2', x: x0 + 32, y: y0 + 46 },
        { key: 'F3', x: x0 + 18, y: y0 + 48 },
        { key: 'F4', x: x0 + 46, y: y0 + 48 },
      ].filter((s) => CollisionSystem.canOccupy(world, buildings, s.x, s.y, radius));
    }

    const x0 = b.tx * TILE_SIZE;
    const y0 = b.ty * TILE_SIZE;
    const x1 = (b.tx + b.width) * TILE_SIZE;
    const y1 = (b.ty + b.height) * TILE_SIZE;
    const pad = radius + 6; // 11px clearance cleanly outside building collision AABB
    const w = x1 - x0;
    const h = y1 - y0;

    const candidates = [];
    // Prefer South entrance first
    const stepsX = Math.max(1, b.width);
    const stepsY = Math.max(1, b.height);
    for (let i = 0; i < stepsX; i++) {
      const sx = x0 + ((i + 0.5) / stepsX) * w;
      candidates.push({ key: `S${i}`, x: sx, y: y1 + pad });
    }
    for (let i = 0; i < stepsY; i++) {
      const sy = y0 + ((i + 0.5) / stepsY) * h;
      candidates.push({ key: `W${i}`, x: x0 - pad, y: sy });
      candidates.push({ key: `E${i}`, x: x1 + pad, y: sy });
    }
    for (let i = 0; i < stepsX; i++) {
      const sx = x0 + ((i + 0.5) / stepsX) * w;
      candidates.push({ key: `N${i}`, x: sx, y: y0 - pad });
    }
    // Corner fallback slots
    candidates.push(
      { key: 'SW', x: x0 - pad, y: y1 + pad },
      { key: 'SE', x: x1 + pad, y: y1 + pad },
      { key: 'NW', x: x0 - pad, y: y0 - pad },
      { key: 'NE', x: x1 + pad, y: y0 - pad }
    );

    const valid = [];
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (CollisionSystem.canOccupy(world, buildings, c.x, c.y, radius)) {
        valid.push(c);
      }
    }
    return valid;
  },

  pickBuildingSlot(world, buildings, actor, b, purpose = 'work') {
    const radius = CollisionSystem.getUnitRadius(actor);
    const reg = ReservationSystem.forWorld(world);
    const slots = InteractionSystem.getBuildingSlots(world, buildings, b, purpose, radius);
    if (slots.length === 0) return null;

    // Prefer unreserved slots, sorted by distance
    const free = slots.filter((s) => !reg.isBuildingSlotTaken(b.id, `${purpose}:${s.key}`, actor.id));
    const pool = free.length > 0 ? free : slots;
    pool.sort((a, c) => Math.hypot(a.x - actor.x, a.y - actor.y) - Math.hypot(c.x - actor.x, c.y - actor.y));

    for (let i = 0; i < pool.length; i++) {
      const slot = pool[i];
      const nav = NavigationSystem.findPathDetailed(world, buildings, actor.x, actor.y, slot.x, slot.y, {
        radius,
        maxSnapTiles: 2,
      });
      if (nav.reachable && nav.path) {
        return {
          ...slot,
          slotKey: `${purpose}:${slot.key}`,
          path: nav.path,
          navVersion: nav.navVersion,
        };
      }
    }
    return null;
  },

  // Distributed melee ring around an enemy so multiple soldiers surround instead of clumping
  pickMeleeSlot(world, buildings, attacker, target) {
    const radius = CollisionSystem.getUnitRadius(attacker);
    const targetR = CollisionSystem.getUnitRadius(target);
    const reg = ReservationSystem.forWorld(world);
    const ringDist = Math.max(radius + targetR + 4, (attacker.attackRange || 20) - 3);
    const slotCount = 8;
    const candidates = [];
    for (let i = 0; i < slotCount; i++) {
      const angle = (i / slotCount) * Math.PI * 2;
      const x = target.x + Math.cos(angle) * ringDist;
      const y = target.y + Math.sin(angle) * ringDist;
      if (CollisionSystem.canOccupy(world, buildings, x, y, radius)) {
        candidates.push({
          key: `M${i}`,
          x,
          y,
          taken: reg.isEnemySlotTaken(target.id, `M${i}`, attacker.id),
          dist: Math.hypot(x - attacker.x, y - attacker.y),
        });
      }
    }
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => (a.taken === b.taken ? a.dist - b.dist : a.taken ? 1 : -1));
    const chosen = candidates[0];
    reg.reserveEnemySlot(target.id, chosen.key, attacker.id, 10);
    return chosen;
  },

  // Find a valid ranged firing position within attackRange that has clear Line of Sight
  findRangedFiringPosition(world, buildings, attacker, target) {
    const radius = CollisionSystem.getUnitRadius(attacker);
    const range = attacker.attackRange || 140;
    const idealDist = Math.max(48, range * 0.78);
    const dists = [idealDist, range * 0.58, range * 0.9];
    const angles = 12;
    let best = null;
    let bestScore = Infinity;

    for (let di = 0; di < dists.length; di++) {
      const r = dists[di];
      for (let ai = 0; ai < angles; ai++) {
        const a = (ai / angles) * Math.PI * 2;
        const px = target.x + Math.cos(a) * r;
        const py = target.y + Math.sin(a) * r;
        if (!CollisionSystem.canOccupy(world, buildings, px, py, radius)) continue;
        if (!CollisionSystem.hasLineOfSight(world, buildings, px, py, target.x, target.y)) continue;
        const d = Math.hypot(px - attacker.x, py - attacker.y);
        if (d < bestScore) {
          bestScore = d;
          best = { x: px, y: py };
        }
      }
    }
    return best;
  },

  // Quick check whether an actor is within interaction distance of a building perimeter
  isNearBuilding(actor, b, tolerance = 20) {
    if (!b) return false;
    const x0 = b.tx * TILE_SIZE;
    const y0 = b.ty * TILE_SIZE;
    const x1 = (b.tx + b.width) * TILE_SIZE;
    const y1 = (b.ty + b.height) * TILE_SIZE;
    const cx = Math.max(x0, Math.min(x1, actor.x));
    const cy = Math.max(y0, Math.min(y1, actor.y));
    return Math.hypot(actor.x - cx, actor.y - cy) <= tolerance;
  },

  // Quick check whether an actor is within harvest distance of a resource tile
  isNearNode(actor, tx, ty, tolerance = 32) {
    const cx = (tx + 0.5) * TILE_SIZE;
    const cy = (ty + 0.5) * TILE_SIZE;
    return Math.hypot(actor.x - cx, actor.y - cy) <= tolerance;
  },

  isValidWoodNode(world, tx, ty) {
    return world.getTile(tx, ty) === TERRAIN.TREE && world.isNodeReady(tx, ty);
  },
};
