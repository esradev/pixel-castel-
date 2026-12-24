// Crownhold — Unified Core Simulation Systems
// CollisionSystem, NavigationSystem (cached A* + binary heap), and AvoidanceSystem.
// Pure ES6+ module. Zero external dependencies.

import { MAP_COLS, MAP_ROWS, TERRAIN, TILE_SIZE } from '../config.js';

export const DEFAULT_UNIT_RADIUS = 5;
export const DEFAULT_GRID_CELL = 36;

export const NODE_COLLISION_RADIUS = {
  [TERRAIN.TREE]: 11,
  [TERRAIN.ROCK]: 12,
  [TERRAIN.GOLD]: 12,
};

const SQRT2 = Math.SQRT2;
const DIRS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQRT2],
  [1, -1, SQRT2],
  [-1, 1, SQRT2],
  [-1, -1, SQRT2],
];

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------
function getCols(world) {
  return (world && world.cols) || MAP_COLS;
}

function getRows(world) {
  return (world && world.rows) || MAP_ROWS;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function hashId(id) {
  if (!id) return 0;
  const s = String(id);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function distSqPointToRect(px, py, x0, y0, x1, y1) {
  const cx = px < x0 ? x0 : px > x1 ? x1 : px;
  const cy = py < y0 ? y0 : py > y1 ? y1 : py;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}

// ---------------------------------------------------------------------------
// CollisionSystem — Single source of truth for solid geometry & LOS
// ---------------------------------------------------------------------------
export const CollisionSystem = {
  getUnitRadius(unit) {
    if (!unit) return DEFAULT_UNIT_RADIUS;
    if (typeof unit.collisionRadius === 'number' && unit.collisionRadius > 0) {
      return unit.collisionRadius;
    }
    return unit.type === 'king' ? 6 : DEFAULT_UNIT_RADIUS;
  },

  isBuildingSolid(b) {
    if (!b || b.hp <= 0) return false;
    // Open gates are passable
    if (b.type === 'gate' && b.gateOpen) return false;
    // Farm plots are flat tilled fields — workers & units can walk across crops
    if (b.type === 'farm') return false;
    return true;
  },

  isTileBlocked(world, buildings, tx, ty) {
    const cols = getCols(world);
    const rows = getRows(world);
    if (tx < 0 || ty < 0 || tx >= cols || ty >= rows) return true;

    const tile = world.getTile ? world.getTile(tx, ty) : TERRAIN.GRASS;
    if (tile === TERRAIN.WATER || tile === TERRAIN.TREE || tile === TERRAIN.ROCK || tile === TERRAIN.GOLD) {
      return true;
    }

    if (buildings) {
      for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i];
        if (!CollisionSystem.isBuildingSolid(b)) continue;
        if (tx >= b.tx && tx < b.tx + b.width && ty >= b.ty && ty < b.ty + b.height) {
          return true;
        }
      }
    }

    // Support mock worlds in unit tests that override isTileBlockedForWalk directly
    if (world && !world.tiles && typeof world.isTileBlockedForWalk === 'function') {
      if (world.isTileBlockedForWalk(tx, ty, [])) return true;
    }

    return false;
  },

  getNodeCollisionRadius(world, tx, ty) {
    const tile = world.getTile ? world.getTile(tx, ty) : TERRAIN.GRASS;
    const base = NODE_COLLISION_RADIUS[tile] || 11;
    const info = world.getNodeInfo ? world.getNodeInfo(tx, ty) : null;
    if (!info) return base;
    if (info.reserve <= 0) return 0; // Stumps/depleted veins are flat walkable rubble
    if (tile === TERRAIN.TREE) {
      if (info.typeId === 'shrub') return 7;
      if (info.typeId === 'small_tree') return 9;
      if (info.typeId === 'dense_tree') return 13;
    }
    return base;
  },

  canOccupy(world, buildings, x, y, radius = DEFAULT_UNIT_RADIUS, options = null) {
    const cols = getCols(world);
    const rows = getRows(world);
    const maxW = cols * TILE_SIZE;
    const maxH = rows * TILE_SIZE;
    const ignoreBuildingId = options && options.ignoreBuildingId;
    const allowDepleted = Boolean(options && options.allowDepleted);

    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    if (x < radius || y < radius || x > maxW - radius || y > maxH - radius) return false;

    const rSq = radius * radius;
    const minTx = Math.max(0, Math.floor((x - radius - 2) / TILE_SIZE));
    const maxTx = Math.min(cols - 1, Math.floor((x + radius + 2) / TILE_SIZE));
    const minTy = Math.max(0, Math.floor((y - radius - 2) / TILE_SIZE));
    const maxTy = Math.min(rows - 1, Math.floor((y + radius + 2) / TILE_SIZE));

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const tile = world.getTile ? world.getTile(tx, ty) : TERRAIN.GRASS;
        if (tile === TERRAIN.WATER) {
          const x0 = tx * TILE_SIZE;
          const y0 = ty * TILE_SIZE;
          if (distSqPointToRect(x, y, x0, y0, x0 + TILE_SIZE, y0 + TILE_SIZE) < rSq) {
            return false;
          }
        } else if (tile === TERRAIN.TREE || tile === TERRAIN.ROCK || tile === TERRAIN.GOLD) {
          if (allowDepleted && world.getNodeInfo) {
            const info = world.getNodeInfo(tx, ty);
            if (info && info.reserve <= 0) continue;
          }
          const x0 = tx * TILE_SIZE;
          const y0 = ty * TILE_SIZE;
          const pad = tile === TERRAIN.TREE ? 2 : 1;
          if (distSqPointToRect(x, y, x0 + pad, y0 + pad, x0 + TILE_SIZE - pad, y0 + TILE_SIZE - pad) < rSq) {
            return false;
          }
        }
      }
    }

    if (buildings) {
      for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i];
        if (!CollisionSystem.isBuildingSolid(b)) continue;
        if (ignoreBuildingId && b.id === ignoreBuildingId) continue;
        const x0 = b.tx * TILE_SIZE;
        const y0 = b.ty * TILE_SIZE;
        const x1 = (b.tx + b.width) * TILE_SIZE;
        const y1 = (b.ty + b.height) * TILE_SIZE;
        if (distSqPointToRect(x, y, x0, y0, x1, y1) < rSq) {
          return false;
        }
      }
    }

    // Mock-world fallback
    if (world && !world.tiles && typeof world.isTileBlockedForWalk === 'function') {
      for (let ty = minTy; ty <= maxTy; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          if (!world.isTileBlockedForWalk(tx, ty, [])) continue;
          const x0 = tx * TILE_SIZE;
          const y0 = ty * TILE_SIZE;
          if (distSqPointToRect(x, y, x0, y0, x0 + TILE_SIZE, y0 + TILE_SIZE) < rSq) {
            return false;
          }
        }
      }
    }

    return true;
  },

  canTraverseSegment(world, buildings, x0, y0, x1, y1, radius = DEFAULT_UNIT_RADIUS, options = null) {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    if (dist < 0.001) return CollisionSystem.canOccupy(world, buildings, x1, y1, radius, options);
    const stepSize = Math.max(4, Math.min(8, radius * 0.95));
    const steps = Math.max(1, Math.ceil(dist / stepSize));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sx = x0 + (x1 - x0) * t;
      const sy = y0 + (y1 - y0) * t;
      if (!CollisionSystem.canOccupy(world, buildings, sx, sy, radius, options)) {
        return false;
      }
    }
    return true;
  },

  // Ranged Line-of-Sight: water does NOT block arrows; tall solid structures & rock ridges do.
  // Endpoints inside/adjacent to an ignored building (target or friendly wall) are allowed.
  hasLineOfSight(world, buildings, x0, y0, x1, y1, options = null) {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    if (dist < 18) return true;
    const ignoreBuildingIds = (options && options.ignoreBuildingIds) || null;
    const blockOnTrees = Boolean(options && options.blockOnTrees);
    const steps = Math.max(2, Math.ceil(dist / 8));
    // Skip tiny margin at both ends so shooters standing next to walls or hitting target edge succeed
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x0 + (x1 - x0) * t;
      const py = y0 + (y1 - y0) * t;
      const tx = Math.floor(px / TILE_SIZE);
      const ty = Math.floor(py / TILE_SIZE);
      const tile = world.getTile ? world.getTile(tx, ty) : TERRAIN.GRASS;
      if (tile === TERRAIN.ROCK) return false;
      if (blockOnTrees && tile === TERRAIN.TREE) return false;

      if (buildings) {
        for (let j = 0; j < buildings.length; j++) {
          const b = buildings[j];
          if (!CollisionSystem.isBuildingSolid(b)) continue;
          if (!b.built) continue; // Low scaffolding doesn't block arrows
          if (ignoreBuildingIds && ignoreBuildingIds.has(b.id)) continue;
          const bx0 = b.tx * TILE_SIZE;
          const by0 = b.ty * TILE_SIZE;
          const bx1 = (b.tx + b.width) * TILE_SIZE;
          const by1 = (b.ty + b.height) * TILE_SIZE;
          if (px >= bx0 && px <= bx1 && py >= by0 && py <= by1) {
            return false;
          }
        }
      }
    }
    return true;
  },

  findNearestFreePoint(world, buildings, x, y, radius = DEFAULT_UNIT_RADIUS, maxSearchRadius = 96) {
    const cols = getCols(world);
    const rows = getRows(world);
    const cx = clamp(x, radius, cols * TILE_SIZE - radius);
    const cy = clamp(y, radius, rows * TILE_SIZE - radius);
    if (CollisionSystem.canOccupy(world, buildings, cx, cy, radius)) {
      return { x: cx, y: cy };
    }
    for (let dist = 6; dist <= maxSearchRadius; dist += 6) {
      const samples = Math.max(8, Math.round((Math.PI * 2 * dist) / 9));
      for (let i = 0; i < samples; i++) {
        const a = (i / samples) * Math.PI * 2;
        const px = cx + Math.cos(a) * dist;
        const py = cy + Math.sin(a) * dist;
        if (CollisionSystem.canOccupy(world, buildings, px, py, radius)) {
          return { x: px, y: py };
        }
      }
    }
    return null;
  },

  // Gently push a unit out if a building was constructed on top of it or two units overlapped
  depentrateFromObstacles(actor, world, buildings) {
    const r = CollisionSystem.getUnitRadius(actor);
    if (CollisionSystem.canOccupy(world, buildings, actor.x, actor.y, r)) return false;
    const free = CollisionSystem.findNearestFreePoint(world, buildings, actor.x, actor.y, r, 72);
    if (free) {
      actor.x = free.x;
      actor.y = free.y;
      return true;
    }
    return false;
  },
};

// ---------------------------------------------------------------------------
// Binary Min-Heap for fast A* open set
// ---------------------------------------------------------------------------
class MinHeap {
  constructor() {
    this.ids = [];
    this.scores = [];
  }

  get size() {
    return this.ids.length;
  }

  push(id, score) {
    const ids = this.ids;
    const scores = this.scores;
    let i = ids.length;
    ids.push(id);
    scores.push(score);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (scores[p] <= score) break;
      ids[i] = ids[p];
      scores[i] = scores[p];
      i = p;
    }
    ids[i] = id;
    scores[i] = score;
  }

  pop() {
    const ids = this.ids;
    const scores = this.scores;
    const n = ids.length;
    if (n === 0) return -1;
    const top = ids[0];
    const lastId = ids.pop();
    const lastScore = scores.pop();
    if (n > 1) {
      let i = 0;
      const len = n - 1;
      while (true) {
        let smallest = i;
        const l = (i << 1) + 1;
        const r = l + 1;
        if (l < len && scores[l] < lastScore && scores[l] <= (r < len ? scores[r] : Infinity)) {
          smallest = l;
        } else if (r < len && scores[r] < lastScore) {
          smallest = r;
        }
        if (smallest === i) break;
        ids[i] = ids[smallest];
        scores[i] = scores[smallest];
        i = smallest;
      }
      ids[i] = lastId;
      scores[i] = lastScore;
    }
    return top;
  }
}

// ---------------------------------------------------------------------------
// NavigationSystem — Cached grid, version invalidation, binary-heap A*, LOS smoothing
// ---------------------------------------------------------------------------
const navCacheByWorld = new WeakMap();

function computeBuildingsFingerprint(buildings) {
  if (!buildings || buildings.length === 0) return 0;
  let hash = buildings.length | 0;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (!b || b.hp <= 0) continue;
    hash = Math.imul(hash ^ ((b.tx + 1) * 73856093), 19349663);
    hash ^= (b.ty + 1) * 83492791;
    hash ^= (b.width << 8) | (b.height << 4) | (b.gateOpen ? 1 : 0) | (b.type === 'farm' ? 2 : 0);
  }
  return hash >>> 0;
}

export const NavigationSystem = {
  invalidate(world) {
    if (!world || typeof world !== 'object') return;
    const entry = navCacheByWorld.get(world);
    if (entry) {
      entry.version++;
      entry.dirty = true;
      entry.pathCache.clear();
    }
  },

  getNavState(world, buildings) {
    const cols = getCols(world);
    const rows = getRows(world);
    const fp = computeBuildingsFingerprint(buildings);
    let entry = navCacheByWorld.get(world);

    if (!entry || entry.cols !== cols || entry.rows !== rows) {
      entry = {
        cols,
        rows,
        blocked: new Uint8Array(cols * rows),
        version: 1,
        fingerprint: -1,
        dirty: true,
        pathCache: new Map(),
      };
      if (world && typeof world === 'object') {
        navCacheByWorld.set(world, entry);
      }
    }

    // Also detect tile-map mutation (e.g. world.generate / loadSavedGame / tests)
    if (entry.dirty || entry.fingerprint !== fp || !world.tiles) {
      const blocked = entry.blocked;
      for (let ty = 0; ty < rows; ty++) {
        for (let tx = 0; tx < cols; tx++) {
          blocked[ty * cols + tx] = CollisionSystem.isTileBlocked(world, buildings, tx, ty) ? 1 : 0;
        }
      }
      entry.fingerprint = fp;
      entry.dirty = false;
      entry.version++;
      entry.pathCache.clear();
    }

    return entry;
  },

  getVersion(world, buildings) {
    return NavigationSystem.getNavState(world, buildings).version;
  },

  isWalkableTile(nav, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= nav.cols || ty >= nav.rows) return false;
    return nav.blocked[ty * nav.cols + tx] === 0;
  },

  findNearestWalkableTile(nav, tx, ty, maxRadius = 6) {
    const cx = clamp(tx, 0, nav.cols - 1);
    const cy = clamp(ty, 0, nav.rows - 1);
    if (NavigationSystem.isWalkableTile(nav, cx, cy)) return { tx: cx, ty: cy };
    for (let r = 1; r <= maxRadius; r++) {
      let best = null;
      let bestD = Infinity;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const nx = cx + dx;
          const ny = cy + dy;
          if (!NavigationSystem.isWalkableTile(nav, nx, ny)) continue;
          const d = dx * dx + dy * dy;
          if (d < bestD) {
            bestD = d;
            best = { tx: nx, ty: ny };
          }
        }
      }
      if (best) return best;
    }
    return null;
  },

  smoothPath(world, buildings, rawPath, startX, startY, radius) {
    if (!rawPath || rawPath.length <= 2) return rawPath;
    const out = [];
    let anchorX = startX;
    let anchorY = startY;
    let i = 0;
    while (i < rawPath.length) {
      let furthest = i;
      for (let j = rawPath.length - 1; j > i; j--) {
        if (CollisionSystem.canTraverseSegment(world, buildings, anchorX, anchorY, rawPath[j].x, rawPath[j].y, radius)) {
          furthest = j;
          break;
        }
      }
      const chosen = rawPath[furthest];
      out.push(chosen);
      anchorX = chosen.x;
      anchorY = chosen.y;
      i = furthest + 1;
    }
    return out;
  },

  findPathDetailed(world, buildings, startX, startY, goalX, goalY, options = null) {
    const opts = options || {};
    const radius = typeof opts.radius === 'number' ? opts.radius : DEFAULT_UNIT_RADIUS;
    const maxSnapTiles = typeof opts.maxSnapTiles === 'number' ? opts.maxSnapTiles : 5;
    const smooth = opts.smooth !== false;

    const nav = NavigationSystem.getNavState(world, buildings);
    const cols = nav.cols;
    const rows = nav.rows;

    const origStartTx = clamp(Math.floor(startX / TILE_SIZE), 0, cols - 1);
    const origStartTy = clamp(Math.floor(startY / TILE_SIZE), 0, rows - 1);
    const origGoalTx = clamp(Math.floor(goalX / TILE_SIZE), 0, cols - 1);
    const origGoalTy = clamp(Math.floor(goalY / TILE_SIZE), 0, rows - 1);

    const start = NavigationSystem.findNearestWalkableTile(nav, origStartTx, origStartTy, maxSnapTiles);
    if (!start) {
      return { path: null, reachable: false, snapped: false, goal: { x: goalX, y: goalY }, navVersion: nav.version };
    }

    const goalExactWalkable = NavigationSystem.isWalkableTile(nav, origGoalTx, origGoalTy);
    const goal = goalExactWalkable
      ? { tx: origGoalTx, ty: origGoalTy }
      : NavigationSystem.findNearestWalkableTile(nav, origGoalTx, origGoalTy, maxSnapTiles);

    if (!goal) {
      return { path: null, reachable: false, snapped: false, goal: { x: goalX, y: goalY }, navVersion: nav.version };
    }

    const exactWorldGoalOk = goalExactWalkable && CollisionSystem.canOccupy(world, buildings, goalX, goalY, radius);
    const finalGoalX = exactWorldGoalOk ? goalX : (goal.tx + 0.5) * TILE_SIZE;
    const finalGoalY = exactWorldGoalOk ? goalY : (goal.ty + 0.5) * TILE_SIZE;
    const snapped = !exactWorldGoalOk;

    if (start.tx === goal.tx && start.ty === goal.ty) {
      if (CollisionSystem.canTraverseSegment(world, buildings, startX, startY, finalGoalX, finalGoalY, radius)) {
        return {
          path: [{ x: finalGoalX, y: finalGoalY }],
          reachable: true,
          snapped,
          goal: { x: finalGoalX, y: finalGoalY },
          navVersion: nav.version,
        };
      }
    }

    // Fast path: straight line unobstructed
    if (
      Math.hypot(finalGoalX - startX, finalGoalY - startY) < TILE_SIZE * 5 &&
      CollisionSystem.canTraverseSegment(world, buildings, startX, startY, finalGoalX, finalGoalY, radius)
    ) {
      return {
        path: [{ x: finalGoalX, y: finalGoalY }],
        reachable: true,
        snapped,
        goal: { x: finalGoalX, y: finalGoalY },
        navVersion: nav.version,
      };
    }

    // Check tile-level path cache
    const cacheKey = `${nav.version}:${start.tx},${start.ty}->${goal.tx},${goal.ty}`;
    let tilePath = nav.pathCache.get(cacheKey);
    if (tilePath === undefined) {
      tilePath = NavigationSystem._runAStar(nav, start.tx, start.ty, goal.tx, goal.ty);
      if (nav.pathCache.size >= 256) {
        const firstKey = nav.pathCache.keys().next().value;
        nav.pathCache.delete(firstKey);
      }
      nav.pathCache.set(cacheKey, tilePath);
    }

    if (!tilePath) {
      return { path: null, reachable: false, snapped, goal: { x: finalGoalX, y: finalGoalY }, navVersion: nav.version };
    }

    const raw = tilePath.map((t) => ({ x: (t.tx + 0.5) * TILE_SIZE, y: (t.ty + 0.5) * TILE_SIZE }));
    if (raw.length > 0) {
      raw[raw.length - 1] = { x: finalGoalX, y: finalGoalY };
    } else {
      raw.push({ x: finalGoalX, y: finalGoalY });
    }

    const finalPath = smooth ? NavigationSystem.smoothPath(world, buildings, raw, startX, startY, radius) : raw;
    return {
      path: finalPath,
      reachable: true,
      snapped,
      goal: { x: finalGoalX, y: finalGoalY },
      navVersion: nav.version,
    };
  },

  _runAStar(nav, startTx, startTy, goalTx, goalTy) {
    const cols = nav.cols;
    const rows = nav.rows;
    const total = cols * rows;
    const blocked = nav.blocked;
    const startIdx = startTy * cols + startTx;
    const goalIdx = goalTy * cols + goalTx;

    const gScore = new Float32Array(total);
    gScore.fill(Infinity);
    const parent = new Int32Array(total);
    parent.fill(-1);
    const closed = new Uint8Array(total);
    const heap = new MinHeap();

    const octile = (x, y) => {
      const dx = Math.abs(x - goalTx);
      const dy = Math.abs(y - goalTy);
      return dx + dy + (SQRT2 - 2) * Math.min(dx, dy);
    };

    gScore[startIdx] = 0;
    heap.push(startIdx, octile(startTx, startTy));

    while (heap.size > 0) {
      const cur = heap.pop();
      if (closed[cur]) continue;
      if (cur === goalIdx) {
        const tiles = [];
        let p = cur;
        while (p !== -1 && p !== startIdx) {
          tiles.push({ tx: p % cols, ty: Math.floor(p / cols) });
          p = parent[p];
        }
        tiles.reverse();
        return tiles;
      }
      closed[cur] = 1;
      const cx = cur % cols;
      const cy = Math.floor(cur / cols);
      const curG = gScore[cur];

      for (let i = 0; i < DIRS.length; i++) {
        const dx = DIRS[i][0];
        const dy = DIRS[i][1];
        const cost = DIRS[i][2];
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const nIdx = ny * cols + nx;
        if (closed[nIdx] || blocked[nIdx]) continue;
        // Strict no-corner-cutting rule for diagonal moves
        if (dx !== 0 && dy !== 0) {
          if (blocked[cy * cols + nx] || blocked[ny * cols + cx]) continue;
        }
        const tentative = curG + cost;
        if (tentative < gScore[nIdx]) {
          gScore[nIdx] = tentative;
          parent[nIdx] = cur;
          heap.push(nIdx, tentative + octile(nx, ny));
        }
      }
    }

    return null;
  },

  findGridPath(world, buildings, startX, startY, goalX, goalY, maxSnapTiles = 5) {
    const res = NavigationSystem.findPathDetailed(world, buildings, startX, startY, goalX, goalY, {
      radius: DEFAULT_UNIT_RADIUS,
      maxSnapTiles,
      smooth: false,
    });
    return res.path;
  },
};

// ---------------------------------------------------------------------------
// AvoidanceSystem — Spatial hash grid, predictive steering, separation, yield
// ---------------------------------------------------------------------------
export const AvoidanceSystem = {
  createSpatialGrid(actors = [], cellSize = DEFAULT_GRID_CELL) {
    const cells = new Map();
    const list = [];
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (!a || (typeof a.hp === 'number' && a.hp <= 0)) continue;
      list.push(a);
      const cx = Math.floor(a.x / cellSize);
      const cy = Math.floor(a.y / cellSize);
      const k = `${cx},${cy}`;
      let bucket = cells.get(k);
      if (!bucket) {
        bucket = [];
        cells.set(k, bucket);
      }
      bucket.push(a);
    }

    return {
      cellSize,
      actors: list,
      cells,
      _entries: new Map(list.map((a) => [a, `${Math.floor(a.x / cellSize)},${Math.floor(a.y / cellSize)}`])),
      queryNear(x, y, radius, out = []) {
        out.length = 0;
        const minCx = Math.floor((x - radius) / cellSize);
        const maxCx = Math.floor((x + radius) / cellSize);
        const minCy = Math.floor((y - radius) / cellSize);
        const maxCy = Math.floor((y + radius) / cellSize);
        for (let cy = minCy; cy <= maxCy; cy++) {
          for (let cx = minCx; cx <= maxCx; cx++) {
            const bucket = cells.get(`${cx},${cy}`);
            if (!bucket) continue;
            for (let i = 0; i < bucket.length; i++) {
              out.push(bucket[i]);
            }
          }
        }
        return out;
      },
      updateActor(actor) {
        const nextKey = `${Math.floor(actor.x / cellSize)},${Math.floor(actor.y / cellSize)}`;
        const prevKey = this._entries.get(actor);
        if (prevKey === nextKey) return;
        if (prevKey) {
          const prevBucket = cells.get(prevKey);
          if (prevBucket) {
            const idx = prevBucket.indexOf(actor);
            if (idx >= 0) prevBucket.splice(idx, 1);
          }
        }
        let nextBucket = cells.get(nextKey);
        if (!nextBucket) {
          nextBucket = [];
          cells.set(nextKey, nextBucket);
        }
        nextBucket.push(actor);
        this._entries.set(actor, nextKey);
      },
      finish() {
        cells.clear();
        this._entries.clear();
        list.length = 0;
      },
    };
  },

  // Computes a smooth desired velocity combining target direction, separation & predictive avoidance
  steerAndMove(actor, desVx, desVy, dt, world, buildings, grid, remainingDist = Infinity) {
    const radius = CollisionSystem.getUnitRadius(actor);
    const desSpeed = Math.hypot(desVx, desVy);
    if (desSpeed < 0.001 || dt <= 0) {
      return { moved: false, blockedByUnit: false, blockedByObstacle: false, distMoved: 0 };
    }

    const dirX = desVx / desSpeed;
    const dirY = desVy / desSpeed;
    const lookRadius = Math.max(26, radius * 4.8);
    const neighbors = grid ? grid.queryNear(actor.x, actor.y, lookRadius, []) : [];

    // 1. Local separation + predictive head-on / crossing sidestep
    let sepX = 0;
    let sepY = 0;
    let avoidX = 0;
    let avoidY = 0;
    let blockedByUnit = false;
    const myHash = hashId(actor.id);

    for (let i = 0; i < neighbors.length; i++) {
      const other = neighbors[i];
      if (!other || other === actor) continue;
      if (typeof other.hp === 'number' && other.hp <= 0) continue;

      const otherR = CollisionSystem.getUnitRadius(other);
      const safeDist = radius + otherR + 0.5;
      const dx = actor.x - other.x;
      const dy = actor.y - other.y;
      const d = Math.hypot(dx, dy);

      // Immediate separation pressure when close or slightly overlapping
      if (d < safeDist * 1.45) {
        let nx = d > 0.001 ? dx / d : Math.cos((myHash % 360) * (Math.PI / 180));
        let ny = d > 0.001 ? dy / d : Math.sin((myHash % 360) * (Math.PI / 180));
        const push = d < safeDist ? 1.85 : (safeDist * 1.45 - d) / (safeDist * 0.45);
        sepX += nx * push * desSpeed * 0.85;
        sepY += ny * push * desSpeed * 0.85;
      }

      // Predictive avoidance when heading toward another unit ahead
      const toOtherX = -dx;
      const toOtherY = -dy;
      const forward = toOtherX * dirX + toOtherY * dirY;
      if (forward > -2 && forward < lookRadius) {
        const lateral = -dirY * toOtherX + dirX * toOtherY;
        const clearLat = safeDist + 4;
        if (Math.abs(lateral) < clearLat && d > 0.001) {
          const otherVx = other.vx || 0;
          const otherVy = other.vy || 0;
          const relVx = desVx - otherVx;
          const relVy = desVy - otherVy;
          const relSpeedSq = relVx * relVx + relVy * relVy;
          const ttc = relSpeedSq > 1 ? Math.max(0, (toOtherX * relVx + toOtherY * relVy) / relSpeedSq) : 0;

          if (ttc < 1.1 || forward < safeDist * 2.2) {
            // Deterministic right-hand / opposing side selection so units passing head-on never mirror-lock
            let side;
            if (Math.abs(lateral) > 2.2) {
              side = lateral > 0 ? -1 : 1; // steer away from whichever side the other unit sits on
            } else {
              // Symmetric head-on: BOTH steer to their own right-hand lane so opposing directions separate!
              side = 1;
            }
            const urgency = clamp(1 - forward / lookRadius, 0.2, 1.0);
            const perpX = -dirY * side;
            const perpY = dirX * side;
            avoidX += perpX * desSpeed * 1.45 * urgency;
            avoidY += perpY * desSpeed * 1.45 * urgency;
          }
        }
      }
    }

    // Combine desired velocity + gentle steering forces and clamp to max desired speed
    let steerVx = desVx + sepX + avoidX;
    let steerVy = desVy + sepY + avoidY;
    const steerMag = Math.hypot(steerVx, steerVy);
    if (steerMag > desSpeed * 1.15 && steerMag > 0.001) {
      const s = (desSpeed * 1.08) / steerMag;
      steerVx *= s;
      steerVy *= s;
    }

    // Candidate move vectors (steered, raw desired, perpendicular slides, axis slides)
    const perpLX = -dirY;
    const perpLY = dirX;
    const sidePref = (myHash & 1) === 0 ? 1 : -1;
    const candidates = [
      [steerVx, steerVy],
      [desVx, desVy],
      [dirX * desSpeed * 0.6 + perpLX * sidePref * desSpeed * 0.85, dirY * desSpeed * 0.6 + perpLY * sidePref * desSpeed * 0.85],
      [dirX * desSpeed * 0.6 - perpLX * sidePref * desSpeed * 0.85, dirY * desSpeed * 0.6 - perpLY * sidePref * desSpeed * 0.85],
      [perpLX * sidePref * desSpeed * 0.9, perpLY * sidePref * desSpeed * 0.9],
      [-perpLX * sidePref * desSpeed * 0.9, -perpLY * sidePref * desSpeed * 0.9],
      [desVx, 0],
      [0, desVy],
    ];

    const startX = actor.x;
    const startY = actor.y;
    let blockedByObstacle = false;

    // Gentle non-overlapping check against neighbors
    const isUnitFree = (nx, ny) => {
      for (let i = 0; i < neighbors.length; i++) {
        const other = neighbors[i];
        if (!other || other === actor) continue;
        if (typeof other.hp === 'number' && other.hp <= 0) continue;
        const otherR = CollisionSystem.getUnitRadius(other);
        const minDist = radius + otherR;
        const curD = Math.hypot(actor.x - other.x, actor.y - other.y);
        const nextD = Math.hypot(nx - other.x, ny - other.y);
        // Allow escaping if already overlapping, otherwise maintain hard minimum distance
        if (nextD < minDist && (curD >= minDist - 0.01 || nextD < curD)) {
          return false;
        }
      }
      return true;
    };

    for (let i = 0; i < candidates.length; i++) {
      const [cvx, cvy] = candidates[i];
      if (Math.hypot(cvx, cvy) < 0.01) continue;
      let stepX = cvx * dt;
      let stepY = cvy * dt;
      const stepLen = Math.hypot(stepX, stepY);
      if (Number.isFinite(remainingDist) && stepLen > remainingDist + 0.5) {
        const scale = Math.max(0, remainingDist) / stepLen;
        stepX *= scale;
        stepY *= scale;
      }
      const nx = startX + stepX;
      const ny = startY + stepY;

      if (!CollisionSystem.canOccupy(world, buildings, nx, ny, radius)) {
        if (i === 0) blockedByObstacle = true;
        continue;
      }
      if (!isUnitFree(nx, ny)) {
        if (i === 0) blockedByUnit = true;
        continue;
      }

      actor.x = nx;
      actor.y = ny;
      actor.vx = stepX / dt;
      actor.vy = stepY / dt;
      if (grid) grid.updateActor(actor);
      return {
        moved: true,
        blockedByUnit: false,
        blockedByObstacle: false,
        distMoved: Math.hypot(nx - startX, ny - startY),
      };
    }

    // Fully blocked this frame — bleed velocity cleanly so actor doesn't jitter
    actor.vx = 0;
    actor.vy = 0;
    return { moved: false, blockedByUnit, blockedByObstacle, distMoved: 0 };
  },
};
