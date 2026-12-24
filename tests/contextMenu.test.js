import test from 'node:test';
import assert from 'node:assert/strict';
import { TERRAIN, BUILDING_DEFS } from '../js/config.js';
import { evaluateLocationActions } from '../js/ui/ContextMenu.js';

function makeFlatWorld(cols = 14, rows = 14) {
  const tiles = new Array(cols * rows).fill(TERRAIN.GRASS);
  return {
    cols,
    rows,
    tiles,
    getTile(x, y) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) return TERRAIN.WATER;
      return tiles[y * cols + x];
    },
    setTile(x, y, val) {
      if (x >= 0 && y >= 0 && x < cols && y < rows) tiles[y * cols + x] = val;
    },
    getNodeInfo(x, y) {
      const t = this.getTile(x, y);
      if (t === TERRAIN.TREE) return { resource: 'wood', reserve: 20, maxReserve: 20, name: 'Tree' };
      if (t === TERRAIN.ROCK) return { resource: 'stone', reserve: 50, maxReserve: 50, name: 'Rock' };
      if (t === TERRAIN.GOLD) return { resource: 'gold', reserve: 35, maxReserve: 35, name: 'Gold' };
      return null;
    },
    canPlaceBuilding(def, tx, ty, buildings) {
      if (!def || tx < 0 || ty < 0 || tx + def.width > cols || ty + def.height > rows) {
        return { ok: false, reason: 'Outside' };
      }
      for (let y = ty; y < ty + def.height; y++) {
        for (let x = tx; x < tx + def.width; x++) {
          if (this.getTile(x, y) !== TERRAIN.GRASS && this.getTile(x, y) !== TERRAIN.ROAD) {
            return { ok: false, reason: 'Blocked' };
          }
        }
      }
      for (const b of buildings) {
        if (tx < b.tx + b.width && tx + def.width > b.tx && ty < b.ty + b.height && ty + def.height > b.ty) {
          return { ok: false, reason: 'Occupied' };
        }
      }
      const needTile =
        def.id === 'woodcutter' ? TERRAIN.TREE
        : def.id === 'quarry' ? TERRAIN.ROCK
        : def.id === 'gold_mine' ? TERRAIN.GOLD
        : null;
      if (needTile !== null) {
        let count = 0;
        for (let y = ty - 3; y <= ty + def.height + 2; y++) {
          for (let x = tx - 3; x <= tx + def.width + 2; x++) {
            if (this.getTile(x, y) === needTile) count++;
          }
        }
        if (count === 0) return { ok: false, reason: 'No deposit', count: 0 };
        return { ok: true, reason: '', count };
      }
      return { ok: true, reason: '', count: 0 };
    },
  };
}

test('Open terrain shows legal buildings and hides deposit-locked workplaces', () => {
  const world = makeFlatWorld();
  const res = evaluateLocationActions(world, [], { wood: 500, stone: 500, food: 500, gold: 500 }, 6, 6);
  const ids = res.options.map((o) => o.id);
  assert.equal(res.isWater, false);
  assert.ok(ids.includes('house'));
  assert.ok(ids.includes('farm'));
  assert.ok(ids.includes('barracks'));
  assert.ok(!ids.includes('woodcutter'));
  assert.ok(!ids.includes('quarry'));
  assert.ok(!ids.includes('gold_mine'));
});

test('Forest location surfaces Woodcutter Hut first', () => {
  const world = makeFlatWorld();
  world.setTile(8, 6, TERRAIN.TREE);
  const res = evaluateLocationActions(world, [], { wood: 500, stone: 500, food: 500, gold: 500 }, 5, 5);
  assert.equal(res.options[0].id, 'woodcutter');
  assert.equal(res.options[0].affordable, true);
});

test('Stone and Gold deposits surface Quarry and Gold Mine', () => {
  const world = makeFlatWorld();
  world.setTile(8, 6, TERRAIN.ROCK);
  world.setTile(3, 6, TERRAIN.GOLD);
  const stoneRes = evaluateLocationActions(world, [], { wood: 500, stone: 500, food: 500, gold: 500 }, 7, 6);
  assert.ok(stoneRes.options.some((o) => o.id === 'quarry'));

  const goldRes = evaluateLocationActions(world, [], { wood: 500, stone: 500, food: 500, gold: 500 }, 4, 6);
  assert.ok(goldRes.options.some((o) => o.id === 'gold_mine'));
});

test('Water tile returns no buildable options', () => {
  const world = makeFlatWorld();
  world.setTile(5, 5, TERRAIN.WATER);
  const res = evaluateLocationActions(world, [], { wood: 500, stone: 500, food: 500, gold: 500 }, 5, 5);
  assert.equal(res.isWater, true);
  assert.equal(res.options.length, 0);
});

test('Insufficient resources keep legal buildings visible but marked unaffordable', () => {
  const world = makeFlatWorld();
  const res = evaluateLocationActions(world, [], { wood: 0, stone: 0, food: 0, gold: 0 }, 6, 6);
  const house = res.options.find((o) => o.id === 'house');
  assert.ok(house);
  assert.equal(house.affordable, false);
  assert.ok(house.missing.includes('wood'));
  assert.ok(house.missing.includes('gold'));
  assert.equal(house.def.cost.wood, BUILDING_DEFS.house.cost.wood);
});
