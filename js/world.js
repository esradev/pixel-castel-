// Crownhold — Procedural Medieval World & Terrain System

import { GATHER_CONFIG, MAP_COLS, MAP_ROWS, NODE_TYPES, TERRAIN, TILE_SIZE } from './config.js';
import { ProductionManager } from './economy.js';

export const DEPOSIT_RESERVES = {
  [TERRAIN.TREE]: 10,
  [TERRAIN.ROCK]: 50,
  [TERRAIN.GOLD]: 45,
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class WorldMap {
  constructor(seed = 1347) {
    this.cols = MAP_COLS;
    this.rows = MAP_ROWS;
    this.seed = seed;
    this.tiles = [];
    this.variants = [];
    this.nodeCooldowns = new Map(); // kept for save compatibility
    this.nodeTypes = new Map(); // "x,y" -> NODE_TYPES key
    this.nodeMaxReserves = new Map(); // "x,y" -> initial max yield
    this.nodeReserves = new Map(); // "x,y" -> finite remaining units
    this.nodeReservations = new Map(); // "x,y" -> workerId (prevents two workers targeting same node)
    this.decorations = []; // non-blocking atmospheric props
    this.generate(seed);
  }

  key(x, y) {
    return `${x},${y}`;
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
  }

  getTile(x, y) {
    if (!this.inBounds(x, y)) return TERRAIN.WATER;
    return this.tiles[y][x];
  }

  getVariant(x, y) {
    if (!this.inBounds(x, y)) return 0;
    return this.variants[y][x];
  }

  getNodeType(x, y) {
    const t = this.getTile(x, y);
    if (t !== TERRAIN.TREE && t !== TERRAIN.ROCK && t !== TERRAIN.GOLD) return null;
    const k = this.key(x, y);
    if (this.nodeTypes.has(k)) return this.nodeTypes.get(k);
    return t === TERRAIN.TREE ? 'medium_tree' : t === TERRAIN.ROCK ? 'stone_medium' : 'gold_small';
  }

  getNodeInfo(x, y) {
    const typeId = this.getNodeType(x, y);
    if (!typeId) return null;
    const def = NODE_TYPES[typeId];
    if (!def) return null;
    const k = this.key(x, y);
    const maxReserve = this.nodeMaxReserves.has(k) ? this.nodeMaxReserves.get(k) : def.yield;
    const reserve = this.nodeReserves.has(k) ? Math.max(0, this.nodeReserves.get(k)) : maxReserve;
    return {
      tx: x,
      ty: y,
      typeId,
      def,
      name: def.name,
      resource: def.resource,
      reserve,
      maxReserve,
      ratio: maxReserve > 0 ? Math.max(0, Math.min(1, reserve / maxReserve)) : 0,
      reservedBy: this.nodeReservations.get(k) || null,
    };
  }

  getNodeVisualRatio(x, y) {
    const info = this.getNodeInfo(x, y);
    return info ? info.ratio : 0;
  }

  getDepositReserve(x, y) {
    const info = this.getNodeInfo(x, y);
    return info ? info.reserve : 0;
  }

  isNodeReady(x, y) {
    return this.getDepositReserve(x, y) > 0;
  }

  getNodeReservation(x, y) {
    return this.nodeReservations.get(this.key(x, y)) || null;
  }

  reserveNode(x, y, workerId) {
    if (!workerId || !this.isNodeReady(x, y)) return false;
    const k = this.key(x, y);
    const existing = this.nodeReservations.get(k);
    if (existing && existing !== workerId) return false;
    this.nodeReservations.set(k, workerId);
    return true;
  }

  releaseNode(x, y, workerId = null) {
    const k = this.key(x, y);
    if (!this.nodeReservations.has(k)) return;
    if (!workerId || this.nodeReservations.get(k) === workerId) {
      this.nodeReservations.delete(k);
    }
  }

  releaseAllWorkerNodes(workerId) {
    if (!workerId) return;
    for (const [k, owner] of this.nodeReservations) {
      if (owner === workerId) this.nodeReservations.delete(k);
    }
  }

  extractDeposit(x, y, amount = 1) {
    const t = this.getTile(x, y);
    if (t !== TERRAIN.TREE && t !== TERRAIN.ROCK && t !== TERRAIN.GOLD) return 0;
    const k = this.key(x, y);
    const cur = this.getDepositReserve(x, y);
    if (cur <= 0) {
      this.nodeReservations.delete(k);
      return 0;
    }
    const taken = Math.min(cur, Math.max(0, amount));
    const remaining = Math.max(0, cur - taken);
    this.nodeReserves.set(k, remaining);
    if (remaining <= 0) {
      this.nodeReservations.delete(k);
    }
    return taken;
  }

  getNearbyDeposits(terrainType, tx, ty, w, h, radiusTiles = 5.5) {
    const cx = tx + w * 0.5;
    const cy = ty + h * 0.5;
    const minX = Math.max(0, Math.floor(cx - radiusTiles - 1));
    const maxX = Math.min(this.cols - 1, Math.ceil(cx + radiusTiles + 1));
    const minY = Math.max(0, Math.floor(cy - radiusTiles - 1));
    const maxY = Math.min(this.rows - 1, Math.ceil(cy + radiusTiles + 1));
    const list = [];
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (this.tiles[y][x] !== terrainType) continue;
        const info = this.getNodeInfo(x, y);
        if (!info || info.reserve <= 0) continue;
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d <= radiusTiles) {
          list.push({
            tx: x,
            ty: y,
            reserve: info.reserve,
            maxReserve: info.maxReserve,
            typeId: info.typeId,
            name: info.name,
            reservedBy: info.reservedBy,
            dist: d,
          });
        }
      }
    }
    list.sort((a, b) => a.dist - b.dist);
    return list;
  }

  findBestAvailableNode(terrainType, tx, ty, w, h, radiusTiles = 5.5, workerId = null) {
    const list = this.getNearbyDeposits(terrainType, tx, ty, w, h, radiusTiles);
    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      if (!n.reservedBy || n.reservedBy === workerId) {
        return n;
      }
    }
    return null;
  }

  seedNodeReserves(rng = null) {
    const rand = rng || mulberry32((this.seed || 1347) + 991);
    this.nodeTypes.clear();
    this.nodeMaxReserves.clear();
    this.nodeReserves.clear();
    this.nodeReservations.clear();
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const t = this.tiles[y][x];
        const k = this.key(x, y);
        if (t === TERRAIN.TREE) {
          // If already marked as a shrub, keep it
          const r = rand();
          const typeId =
            r < 0.14
              ? 'shrub'
              : r < 0.36
                ? 'small_tree'
                : r < 0.68
                  ? 'medium_tree'
                  : r < 0.9
                    ? 'large_tree'
                    : 'dense_tree';
          const yieldVal = NODE_TYPES[typeId].yield;
          this.nodeTypes.set(k, typeId);
          this.nodeMaxReserves.set(k, yieldVal);
          this.nodeReserves.set(k, yieldVal);
        } else if (t === TERRAIN.ROCK) {
          const r = rand();
          const typeId = r < 0.3 ? 'stone_small' : r < 0.78 ? 'stone_medium' : 'stone_large';
          const yieldVal = NODE_TYPES[typeId].yield;
          this.nodeTypes.set(k, typeId);
          this.nodeMaxReserves.set(k, yieldVal);
          this.nodeReserves.set(k, yieldVal);
        } else if (t === TERRAIN.GOLD) {
          const typeId = rand() < 0.45 ? 'gold_large' : 'gold_small';
          const yieldVal = NODE_TYPES[typeId].yield;
          this.nodeTypes.set(k, typeId);
          this.nodeMaxReserves.set(k, yieldVal);
          this.nodeReserves.set(k, yieldVal);
        }
      }
    }
  }

  harvestNode(x, y) {
    // Read-only shim: manual tapping no longer grants free infinite resources
    const t = this.getTile(x, y);
    if (t === TERRAIN.TREE || t === TERRAIN.ROCK || t === TERRAIN.GOLD) {
      return null;
    }
    return null;
  }

  update(dt) {
    for (const [k, rem] of this.nodeCooldowns) {
      const next = rem - dt;
      if (next <= 0) this.nodeCooldowns.delete(k);
      else this.nodeCooldowns.set(k, next);
    }
  }

  generate(seed, mapId = 'mountain') {
    this.seed = seed;
    this.mapId = mapId;
    const rng = mulberry32(seed);
    this.tiles = [];
    this.variants = [];
    this.nodeCooldowns.clear();

    for (let y = 0; y < this.rows; y++) {
      const row = [];
      const vRow = [];
      for (let x = 0; x < this.cols; x++) {
        row.push(TERRAIN.GRASS);
        vRow.push(Math.floor(rng() * 6));
      }
      this.tiles.push(row);
      this.variants.push(vRow);
    }

    // Reserve clean plateau around starting kingdom (x: 9..16, y: 7..13) on ALL maps
    const isProtected = (x, y) => {
      if (x >= 8 && x <= 17 && y >= 6 && y <= 14) return true;
      if (Math.abs(y - 11) <= 1) return true;
      if (x >= 11 && x <= 14 && y <= 7) return true;
      if (x >= 9 && x <= 11 && y >= 14) return true;
      return false;
    };

    if (mapId === 'desert') {
      // Wide open desert dunes with a prominent turquoise oasis & dry spring
      const waterCoords = [
        // Eastern Oasis
        [19, 14], [20, 14], [21, 14], [22, 14],
        [18, 15], [19, 15], [20, 15], [21, 15], [22, 15], [23, 15],
        [18, 16], [19, 16], [20, 16], [21, 16], [22, 16], [23, 16],
        [19, 17], [20, 17], [21, 17], [22, 17],
        // Western Mirage Spring
        [3, 4], [4, 4], [5, 4],
        [2, 5], [3, 5], [4, 5], [5, 5],
        [3, 6], [4, 6],
      ];
      for (const [wx, wy] of waterCoords) {
        if (this.inBounds(wx, wy)) this.tiles[wy][wx] = TERRAIN.WATER;
      }

      // Sandy caravan roads
      for (let x = 0; x < this.cols; x++) {
        this.tiles[11][x] = TERRAIN.ROAD;
        if (x >= 9 && x <= 16) this.tiles[10][x] = TERRAIN.ROAD;
      }
      for (let y = 0; y <= 11; y++) {
        this.tiles[y][12] = TERRAIN.ROAD;
        this.tiles[y][13] = TERRAIN.ROAD;
      }
      for (let y = 11; y < this.rows; y++) this.tiles[y][10] = TERRAIN.ROAD;

      // Palm groves clustered mostly around oasis & spring
      const palmSpots = [
        [17, 14], [18, 13], [22, 13], [23, 14], [24, 15], [23, 17], [21, 18], [18, 17],
        [2, 4], [5, 3], [6, 4], [5, 6], [2, 6],
        [3, 15], [4, 16], [21, 4], [22, 5],
      ];
      for (const [tx, ty] of palmSpots) {
        if (this.inBounds(tx, ty) && !isProtected(tx, ty) && this.tiles[ty][tx] === TERRAIN.GRASS) {
          this.tiles[ty][tx] = TERRAIN.TREE;
          this.variants[ty][tx] = Math.floor(rng() * 4);
        }
      }

      // Sun-bleached sandstone outcrops
      const sandstone = [
        [6, 7], [7, 5], [18, 5], [19, 6], [20, 6], [23, 8], [24, 7],
        [4, 14], [5, 14], [6, 16], [14, 16], [15, 17], [9, 3], [16, 2], [2, 17],
      ];
      for (const [rx, ry] of sandstone) {
        if (this.inBounds(rx, ry) && !isProtected(rx, ry) && this.tiles[ry][rx] === TERRAIN.GRASS) {
          this.tiles[ry][rx] = TERRAIN.ROCK;
        }
      }
    } else if (mapId === 'snow') {
      // Winding frozen glacial river curving across left & right flanks (ford bridges stay ROAD!)
      const river = [
        [2, 0], [3, 0], [3, 1], [4, 1], [4, 2], [4, 3], [5, 3], [5, 4], [5, 5], [6, 5], [6, 6],
        [4, 14], [4, 15], [5, 15], [5, 16], [5, 17], [6, 17], [6, 18], [7, 18], [7, 19],
        [20, 0], [21, 0], [20, 1], [21, 1], [20, 2], [20, 3], [21, 3], [21, 4], [22, 4],
        [19, 14], [20, 14], [21, 14], [19, 15], [20, 15], [21, 15], [22, 15],
        [19, 16], [20, 16], [21, 16], [22, 16], [23, 16], [20, 17], [21, 17], [22, 17],
        [21, 18], [22, 18], [22, 19],
      ];
      for (const [wx, wy] of river) {
        if (this.inBounds(wx, wy) && !isProtected(wx, wy)) this.tiles[wy][wx] = TERRAIN.WATER;
      }

      // Trodden snowy roads crossing the frozen frontier
      for (let x = 0; x < this.cols; x++) {
        this.tiles[11][x] = TERRAIN.ROAD;
        if (x >= 9 && x <= 16) this.tiles[10][x] = TERRAIN.ROAD;
      }
      for (let y = 0; y <= 11; y++) {
        this.tiles[y][12] = TERRAIN.ROAD;
        this.tiles[y][13] = TERRAIN.ROAD;
      }
      for (let y = 11; y < this.rows; y++) this.tiles[y][10] = TERRAIN.ROAD;
      for (let y = 9; y <= 11; y++) this.tiles[y][8] = TERRAIN.ROAD;

      // Dense frostbound pine forests framing northern & outer flanks
      const pineClusters = [
        [1, 1, 2.3], [7, 2, 2.4], [17, 2, 2.6], [23, 3, 2.8],
        [1, 8, 2.4], [24, 8, 2.2], [2, 15, 2.5], [15, 17, 2.5],
        [17, 5, 1.9], [7, 16, 1.8], [1, 18, 2.1], [24, 13, 2.0],
      ];
      for (const [cx, cy, radius] of pineClusters) {
        for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) {
          for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
            if (!this.inBounds(x, y) || isProtected(x, y)) continue;
            if (this.tiles[y][x] !== TERRAIN.GRASS) continue;
            const d = Math.hypot(x - cx, y - cy);
            if (d <= radius && rng() < 0.78 - d * 0.14) {
              this.tiles[y][x] = TERRAIN.TREE;
              this.variants[y][x] = Math.floor(rng() * 4);
            }
          }
        }
      }

      // Frost-capped boulders
      const iceRocks = [
        [7, 7], [18, 7], [19, 8], [6, 13], [17, 14], [9, 3], [15, 3],
        [14, 16], [23, 12], [3, 13],
      ];
      for (const [rx, ry] of iceRocks) {
        if (this.inBounds(rx, ry) && !isProtected(rx, ry) && this.tiles[ry][rx] === TERRAIN.GRASS) {
          this.tiles[ry][rx] = TERRAIN.ROCK;
        }
      }
    } else {
      // Highland Fortress — winding alpine roads, stream, lush valley, granite cliff chokepoints
      for (let x = 0; x < this.cols; x++) {
        this.tiles[11][x] = TERRAIN.ROAD;
        if (x >= 9 && x <= 16) this.tiles[10][x] = TERRAIN.ROAD;
      }
      for (let y = 0; y <= 11; y++) {
        this.tiles[y][12] = TERRAIN.ROAD;
        this.tiles[y][13] = TERRAIN.ROAD;
      }
      for (let y = 11; y < this.rows; y++) this.tiles[y][10] = TERRAIN.ROAD;
      for (let y = 9; y <= 11; y++) this.tiles[y][8] = TERRAIN.ROAD;

      // Alpine pond & spring
      const waterCoords = [
        [19, 15], [20, 15], [21, 15], [22, 15],
        [18, 16], [19, 16], [20, 16], [21, 16], [22, 16], [23, 16],
        [18, 17], [19, 17], [20, 17], [21, 17], [22, 17], [23, 17], [24, 17],
        [19, 18], [20, 18], [21, 18], [22, 18], [23, 18],
        [20, 19], [21, 19], [22, 19],
        [3, 3], [4, 3], [5, 3],
        [2, 4], [3, 4], [4, 4], [5, 4],
        [3, 5], [4, 5],
      ];
      for (const [wx, wy] of waterCoords) {
        if (this.inBounds(wx, wy)) this.tiles[wy][wx] = TERRAIN.WATER;
      }

      // Natural granite cliff ridges creating dramatic highland chokepoints
      const cliffRidges = [
        // Northwest crag
        [6, 6], [7, 5], [7, 6], [6, 7],
        // Northeast ridge
        [18, 5], [19, 5], [19, 6], [20, 6], [21, 6], [21, 7],
        // Southwest wall rock
        [4, 13], [5, 13], [5, 14], [6, 14],
        // Southeast overlook
        [16, 15], [17, 14], [17, 15],
        // North ridge flankers
        [9, 2], [10, 2], [10, 3], [15, 2], [16, 2], [15, 3],
        [2, 17], [3, 17], [23, 9], [24, 9],
      ];
      for (const [rx, ry] of cliffRidges) {
        if (this.inBounds(rx, ry) && this.tiles[ry][rx] === TERRAIN.GRASS && !isProtected(rx, ry)) {
          this.tiles[ry][rx] = TERRAIN.ROCK;
        }
      }

      // Alpine pine & oak clusters
      const treeClusters = [
        [1, 1, 2.2], [7, 2, 2.0], [18, 2, 2.4], [23, 3, 2.6],
        [2, 8, 2.2], [23, 8, 1.8], [3, 15, 2.3], [14, 17, 2.2],
        [24, 13, 1.8], [16, 4, 1.6], [6, 17, 1.8],
      ];
      for (const [cx, cy, radius] of treeClusters) {
        for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) {
          for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
            if (!this.inBounds(x, y) || isProtected(x, y)) continue;
            if (this.tiles[y][x] !== TERRAIN.GRASS) continue;
            const d = Math.hypot(x - cx, y - cy);
            if (d <= radius && rng() < 0.72 - d * 0.14) {
              this.tiles[y][x] = TERRAIN.TREE;
              this.variants[y][x] = Math.floor(rng() * 4);
            }
          }
        }
      }
    }

    // Guarantee accessible starter wood & stone nodes right near the kingdom edge on every map
    const nearbyTrees = [[7, 8], [7, 9], [18, 8], [18, 12], [11, 15], [14, 15]];
    for (const [tx, ty] of nearbyTrees) {
      if (this.inBounds(tx, ty) && this.tiles[ty][tx] === TERRAIN.GRASS) {
        this.tiles[ty][tx] = TERRAIN.TREE;
        this.variants[ty][tx] = Math.floor(rng() * 4);
      }
    }
    const nearbyRocks = [[17, 7], [17, 8], [8, 14], [14, 5]];
    for (const [rx, ry] of nearbyRocks) {
      if (this.inBounds(rx, ry) && this.tiles[ry][rx] === TERRAIN.GRASS) {
        this.tiles[ry][rx] = TERRAIN.ROCK;
      }
    }

    // Rare Gold Deposits (4–5 per map, including 1 reachable near the starting frontier)
    const goldSpotsByMap = {
      desert: [[18, 6], [6, 4], [22, 6], [4, 15], [15, 16]],
      snow: [[18, 6], [6, 4], [22, 6], [3, 14], [16, 16]],
      mountain: [[18, 6], [6, 5], [22, 5], [3, 14], [15, 16]],
    };
    const goldSpots = goldSpotsByMap[mapId] || goldSpotsByMap.mountain;
    for (const [gx, gy] of goldSpots) {
      if (!this.inBounds(gx, gy)) continue;
      const t = this.tiles[gy][gx];
      if (t !== TERRAIN.WATER && t !== TERRAIN.ROAD) {
        this.tiles[gy][gx] = TERRAIN.GOLD;
        this.variants[gy][gx] = Math.floor(rng() * 3);
      }
    }

    // Initialize finite deposit reserves across the generated map
    this.seedNodeReserves();

    // Hand-dressed non-blocking medieval props (filtered off water tiles)
    const rawDecos = [
      { kind: 'campfireLogs', x: 13.7 * TILE_SIZE, y: 13.2 * TILE_SIZE },
      { kind: 'barrels', x: 10.6 * TILE_SIZE, y: 12.6 * TILE_SIZE },
      { kind: 'barrels', x: 14.3 * TILE_SIZE, y: 10.0 * TILE_SIZE },
      { kind: 'haystack', x: 17.3 * TILE_SIZE, y: 9.2 * TILE_SIZE },
      { kind: 'haystack', x: 17.1 * TILE_SIZE, y: 10.0 * TILE_SIZE },
      { kind: 'signpost', x: 18.2 * TILE_SIZE, y: 10.7 * TILE_SIZE },
      { kind: 'signpost', x: 6.4 * TILE_SIZE, y: 10.7 * TILE_SIZE },
      { kind: 'bush', x: 18.2 * TILE_SIZE, y: 15.6 * TILE_SIZE },
      { kind: 'bush', x: 6.1 * TILE_SIZE, y: 4.5 * TILE_SIZE },
      { kind: 'bush', x: 8.6 * TILE_SIZE, y: 8.4 * TILE_SIZE },
      { kind: 'bush', x: 15.8 * TILE_SIZE, y: 12.8 * TILE_SIZE },
      { kind: 'bush', x: 9.1 * TILE_SIZE, y: 13.5 * TILE_SIZE },
    ];
    this.decorations = rawDecos.filter((d) => {
      if (mapId === 'desert' && d.kind === 'bush') return false;
      if (mapId === 'snow' && d.kind === 'haystack') return false;
      const t = this.getTile(Math.floor(d.x / TILE_SIZE), Math.floor(d.y / TILE_SIZE));
      return t !== TERRAIN.WATER;
    }).map((decoration) => ({ ...decoration, solid: false, collisionRadius: 0 }));
  }

  getRoadMask(x, y) {
    let m = 0;
    if (this.getTile(x, y - 1) === TERRAIN.ROAD) m |= 1;
    if (this.getTile(x + 1, y) === TERRAIN.ROAD) m |= 2;
    if (this.getTile(x, y + 1) === TERRAIN.ROAD) m |= 4;
    if (this.getTile(x - 1, y) === TERRAIN.ROAD) m |= 8;
    return m;
  }

  isTileBlockedForWalk(tx, ty, buildings) {
    const t = this.getTile(tx, ty);
    if (t === TERRAIN.WATER || t === TERRAIN.TREE || t === TERRAIN.ROCK || t === TERRAIN.GOLD) return true;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.hp <= 0) continue;
      if (b.type === 'gate' && b.gateOpen) continue;
      if (b.type === 'farm') continue;
      if (tx >= b.tx && tx < b.tx + b.width && ty >= b.ty && ty < b.ty + b.height) {
        return true;
      }
    }
    return false;
  }

  canPlaceBuilding(def, tx, ty, buildings, resources) {
    if (!def) return { ok: false, reason: 'Invalid building', potential: null, count: 0 };
    if (tx < 0 || ty < 0 || tx + def.width > this.cols || ty + def.height > this.rows) {
      return { ok: false, reason: 'Outside kingdom map', potential: null, count: 0 };
    }
    for (let y = ty; y < ty + def.height; y++) {
      for (let x = tx; x < tx + def.width; x++) {
        const tile = this.getTile(x, y);
        if (tile === TERRAIN.WATER) return { ok: false, reason: 'Cannot build on water', potential: null, count: 0 };
        if (tile === TERRAIN.TREE) return { ok: false, reason: 'Blocked by trees', potential: null, count: 0 };
        if (tile === TERRAIN.ROCK) return { ok: false, reason: 'Blocked by stone', potential: null, count: 0 };
        if (tile === TERRAIN.GOLD) return { ok: false, reason: 'Blocked by gold vein', potential: null, count: 0 };
      }
    }
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.hp <= 0) continue;
      const overlap =
        tx < b.tx + b.width &&
        tx + def.width > b.tx &&
        ty < b.ty + b.height &&
        ty + def.height > b.ty;
      if (overlap) return { ok: false, reason: 'Tile occupied', potential: null, count: 0 };
    }
    const econEval = ProductionManager.evaluatePlacement(def, tx, ty, this);
    if (!econEval.ok) {
      return { ok: false, reason: econEval.reason, potential: econEval.potential, count: 0 };
    }
    if (resources) {
      if (
        resources.wood < (def.cost.wood || 0) ||
        resources.stone < (def.cost.stone || 0) ||
        resources.gold < (def.cost.gold || 0) ||
        resources.food < (def.cost.food || 0)
      ) {
        return { ok: false, reason: 'Not enough resources', potential: econEval.potential, count: econEval.count };
      }
    }
    return { ok: true, reason: '', potential: econEval.potential, count: econEval.count };
  }

  getKeepWorldCenter(buildings) {
    const keep = buildings.find((b) => b.type === 'keep' && b.hp > 0);
    if (keep) {
      return {
        x: (keep.tx + keep.width / 2) * TILE_SIZE,
        y: (keep.ty + keep.height / 2) * TILE_SIZE,
      };
    }
    return { x: (this.cols / 2) * TILE_SIZE, y: (this.rows / 2) * TILE_SIZE };
  }

  getRaidSpawnPoint(waveIndex, rngOffset = 0) {
    // Alternate approaches along the dirt roads leading into the valley
    const lanes = [
      { x: (this.cols - 1) * TILE_SIZE + 12, y: 11.5 * TILE_SIZE }, // East King's Road
      { x: 12.5 * TILE_SIZE, y: 14 }, // North Road
      { x: 14, y: 11.5 * TILE_SIZE }, // West King's Road
      { x: 10.5 * TILE_SIZE, y: (this.rows - 1) * TILE_SIZE + 10 }, // South Road
    ];
    const lane = lanes[waveIndex % lanes.length];
    return {
      x: lane.x + Math.cos(rngOffset * 6.28) * 14,
      y: lane.y + Math.sin(rngOffset * 6.28) * 14,
    };
  }
}
