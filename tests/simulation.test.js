// Crownhold — Comprehensive 16-Scenario Simulation Test Suite
// Covers navigation, collision, avoidance, gathering, construction, repair,
// storage reservation, depletion, combat, LOS, reservations, and death cleanup.

import assert from 'node:assert/strict';
import test from 'node:test';
import { NODE_TYPES, TERRAIN, TILE_SIZE } from '../js/config.js';
import { WorldMap } from '../js/world.js';
import { createBuilding, resetBuildingIds, updateBuildings } from '../js/buildings.js';
import { EconomyManager, StorageManager } from '../js/economy.js';
import {
  CollisionSystem,
  NavigationSystem,
} from '../js/sim/core.js';
import { InteractionSystem, ReservationSystem } from '../js/sim/interactions.js';
import {
  CombatSystem,
  ConstructionSystem,
  ResourceGatheringSystem,
  SOLDIER_STATE,
  TaskSystem,
  UnitManager,
  WORKER_STATE,
  createSoldierEntity,
  createWorkerEntity,
  resetUnitIds,
  resetWorkerIds,
} from '../js/sim/simulation.js';

function createCleanGame(overrides = {}) {
  resetBuildingIds();
  resetWorkerIds();
  resetUnitIds();
  const world = new WorldMap(1347);
  // Make a predictable flat meadow with no stray obstacles for controlled tests
  for (let y = 0; y < world.rows; y++) {
    for (let x = 0; x < world.cols; x++) {
      world.tiles[y][x] = TERRAIN.GRASS;
    }
  }
  world.nodeTypes.clear();
  world.nodeMaxReserves.clear();
  world.nodeReserves.clear();
  world.nodeReservations.clear();
  NavigationSystem.invalidate(world);
  ReservationSystem.reset(world);

  const keep = createBuilding('keep', 11, 7, true);
  const game = {
    world,
    buildings: [keep],
    workers: [],
    units: [],
    projectiles: [],
    particles: [],
    popups: [],
    ripples: [],
    corpses: [],
    resources: { wood: 10, stone: 10, food: 10, gold: 10, iron: 0 },
    economy: new EconomyManager(),
    autoRepairEnabled: false,
    isTitleMode: true,
    stats: { enemiesDefeated: 0, buildingsConstructed: 0, soldiersLost: 0 },
    time: 0,
    uiDirty: false,
    markResourceFlash() {},
    notify() {},
    ...overrides,
  };
  return game;
}

function addResourceTile(world, tx, ty, terrain, typeId, reserveOverride = null) {
  world.tiles[ty][tx] = terrain;
  const k = world.key(tx, ty);
  const def = NODE_TYPES[typeId];
  const amount = reserveOverride !== null ? reserveOverride : def.yield;
  world.nodeTypes.set(k, typeId);
  world.nodeMaxReserves.set(k, amount);
  world.nodeReserves.set(k, amount);
  NavigationSystem.invalidate(world);
}

function stepGame(game, seconds, stepBuildings = false) {
  const dt = 1 / 30;
  const steps = Math.ceil(seconds / dt);
  for (let i = 0; i < steps; i++) {
    game.time += dt;
    if (stepBuildings) updateBuildings(game, dt);
    UnitManager.update(game, dt);
  }
}

// ---------------------------------------------------------------------------
// 1. One worker collecting wood
// ---------------------------------------------------------------------------
test('1. one worker collects wood from a nearby tree and delivers to storage', () => {
  const game = createCleanGame();
  const hut = createBuilding('woodcutter', 15, 7, true);
  game.buildings.push(hut);
  addResourceTile(game.world, 18, 7, TERRAIN.TREE, 'medium_tree');
  const w = createWorkerEntity(15.5 * TILE_SIZE, 10 * TILE_SIZE);
  game.workers.push(w);
  TaskSystem.sendWorkerToWorkplace(game, w, hut);

  const startWood = game.resources.wood;
  stepGame(game, 18);

  assert.ok(game.resources.wood > startWood, `Expected wood > ${startWood}, got ${game.resources.wood}`);
  assert.ok(game.world.getDepositReserve(18, 7) < NODE_TYPES.medium_tree.yield);
});

// ---------------------------------------------------------------------------
// 2. Multiple workers collecting from different trees
// ---------------------------------------------------------------------------
test('2. multiple workers reserve and collect from different trees without overlap', () => {
  const game = createCleanGame();
  const hut = createBuilding('woodcutter', 15, 7, true);
  game.buildings.push(hut);
  addResourceTile(game.world, 18, 6, TERRAIN.TREE, 'large_tree');
  addResourceTile(game.world, 18, 8, TERRAIN.TREE, 'large_tree');
  addResourceTile(game.world, 18, 10, TERRAIN.TREE, 'large_tree');

  const workers = [
    createWorkerEntity(14.5 * TILE_SIZE, 9.8 * TILE_SIZE),
    createWorkerEntity(15.5 * TILE_SIZE, 9.8 * TILE_SIZE),
    createWorkerEntity(16.5 * TILE_SIZE, 9.8 * TILE_SIZE),
  ];
  for (const w of workers) {
    game.workers.push(w);
    TaskSystem.sendWorkerToWorkplace(game, w, hut);
  }

  stepGame(game, 2.5);

  const targeted = new Set();
  for (const w of workers) {
    if (w.targetDeposit) targeted.add(`${w.targetDeposit.tx},${w.targetDeposit.ty}`);
  }
  assert.equal(targeted.size, 3, `Expected 3 distinct trees targeted, got ${targeted.size}`);
});

// ---------------------------------------------------------------------------
// 3. One worker delivering resources to storage
// ---------------------------------------------------------------------------
test('3. worker carrying resources delivers atomically to accepting storage', () => {
  const game = createCleanGame();
  const stockpile = createBuilding('stockpile', 6, 7, true);
  game.buildings.push(stockpile);
  const w = createWorkerEntity(9 * TILE_SIZE, 8.5 * TILE_SIZE);
  w.carrying = 'wood';
  w.carryingAmount = 4;
  game.workers.push(w);

  const startWood = game.resources.wood;
  assert.equal(ResourceGatheringSystem.sendWorkerToStorage(game, w), true);
  assert.equal(w.state, WORKER_STATE.TRANSPORTING);

  stepGame(game, 10);

  assert.equal(game.resources.wood, startWood + 4);
  assert.equal(w.carryingAmount, 0);
  assert.equal(w.carrying, null);
});

// ---------------------------------------------------------------------------
// 4. Multiple workers approaching the same construction site
// ---------------------------------------------------------------------------
test('4. multiple workers occupy distinct slots and complete construction faster', () => {
  const game = createCleanGame();
  const site = createBuilding('house', 15, 11, false);
  game.buildings.push(site);
  NavigationSystem.invalidate(game.world);

  const w1 = createWorkerEntity(13 * TILE_SIZE, 11.5 * TILE_SIZE);
  const w2 = createWorkerEntity(14 * TILE_SIZE, 13 * TILE_SIZE);
  const w3 = createWorkerEntity(16.5 * TILE_SIZE, 11.5 * TILE_SIZE);
  game.workers.push(w1, w2, w3);

  stepGame(game, 12, true);

  assert.equal(site.built, true);
  assert.equal(site.hp, site.maxHp);
  // Check workers didn't pile onto exact same coordinate while working
  assert.ok(Math.hypot(w1.x - w2.x, w1.y - w2.y) >= 8 || Math.hypot(w1.x - w3.x, w1.y - w3.y) >= 8);
});

// ---------------------------------------------------------------------------
// 5. Workers repairing buildings
// ---------------------------------------------------------------------------
test('5. workers physically walk to and repair a damaged building', () => {
  const game = createCleanGame();
  const house = createBuilding('house', 16, 11, true);
  house.hp = Math.round(house.maxHp * 0.4);
  house.repairRequested = true;
  game.buildings.push(house);
  NavigationSystem.invalidate(game.world);

  const w = createWorkerEntity(13 * TILE_SIZE, 11.5 * TILE_SIZE);
  game.workers.push(w);

  stepGame(game, 12, true);

  assert.equal(house.hp, house.maxHp);
  assert.equal(house.repairRequested, false);
});

// ---------------------------------------------------------------------------
// 6. Ten soldiers moving to the same destination
// ---------------------------------------------------------------------------
test('6. ten soldiers move in formation to the same destination without overlapping', () => {
  const game = createCleanGame();
  const squad = [];
  for (let i = 0; i < 10; i++) {
    const s = createSoldierEntity('swordsman', (4 + (i % 5) * 0.8) * TILE_SIZE, (12 + Math.floor(i / 5) * 0.8) * TILE_SIZE);
    squad.push(s);
    game.units.push(s);
  }
  const dest = { x: 18 * TILE_SIZE, y: 12 * TILE_SIZE };
  CombatSystem.assignFormationMove(squad, dest.x, dest.y, game.world, game.buildings);

  stepGame(game, 16);

  for (let i = 0; i < squad.length; i++) {
    assert.ok(Math.hypot(squad[i].x - dest.x, squad[i].y - dest.y) < 75, `Soldier ${i} too far from dest`);
    for (let j = i + 1; j < squad.length; j++) {
      assert.ok(Math.hypot(squad[i].x - squad[j].x, squad[i].y - squad[j].y) >= 9.5, `Soldiers ${i} & ${j} overlapped`);
    }
  }
});

// ---------------------------------------------------------------------------
// 7. Soldiers moving through a forest
// ---------------------------------------------------------------------------
test('7. soldiers navigate reliably through a dense forest corridor', () => {
  const game = createCleanGame();
  for (let y = 10; y <= 16; y++) {
    for (let x = 10; x <= 14; x++) {
      // Leave a winding 1-tile forest path
      if ((x === 10 && y === 12) || (x === 11 && y === 12) || (x === 12 && y === 12) || (x === 12 && y === 13) || (x === 13 && y === 13) || (x === 14 && y === 13)) {
        continue;
      }
      addResourceTile(game.world, x, y, TERRAIN.TREE, 'medium_tree');
    }
  }
  const s = createSoldierEntity('swordsman', 8.5 * TILE_SIZE, 12.5 * TILE_SIZE);
  game.units.push(s);
  const goal = { x: 16.5 * TILE_SIZE, y: 13.5 * TILE_SIZE };
  CombatSystem.assignFormationMove([s], goal.x, goal.y, game.world, game.buildings);

  stepGame(game, 14);

  assert.ok(Math.hypot(s.x - goal.x, s.y - goal.y) < 16);
  assert.equal(CollisionSystem.canOccupy(game.world, game.buildings, s.x, s.y, s.collisionRadius), true);
});

// ---------------------------------------------------------------------------
// 8. Soldiers surrounding an enemy
// ---------------------------------------------------------------------------
test('8. multiple melee soldiers surround an enemy using distinct ring slots', () => {
  const game = createCleanGame();
  const enemy = createSoldierEntity('raider', 15 * TILE_SIZE, 14 * TILE_SIZE);
  enemy.hp = 500;
  enemy.maxHp = 500;
  game.units.push(enemy);

  const attackers = [];
  for (let i = 0; i < 4; i++) {
    const a = createSoldierEntity('swordsman', 11 * TILE_SIZE, (12.5 + i * 0.9) * TILE_SIZE);
    attackers.push(a);
    game.units.push(a);
  }
  CombatSystem.orderAttackTarget(attackers, enemy, game.world);

  stepGame(game, 6);

  // Verify enemy took melee damage and attackers spread out instead of stacking at one point
  assert.ok(enemy.hp < 500, 'Enemy should take damage from surrounding soldiers');
  let distinctPositions = 0;
  for (let i = 0; i < attackers.length; i++) {
    if (attackers[i].hp <= 0) continue;
    let farEnough = true;
    for (let j = i + 1; j < attackers.length; j++) {
      if (Math.hypot(attackers[i].x - attackers[j].x, attackers[i].y - attackers[j].y) < 9) farEnough = false;
    }
    if (farEnough) distinctPositions++;
  }
  assert.ok(distinctPositions >= 3, `Expected soldiers spread around enemy, got ${distinctPositions}`);
});

// ---------------------------------------------------------------------------
// 9. Archers attacking from range & checking LOS around a wall/building
// ---------------------------------------------------------------------------
test('9. archers fire from range with clear LOS and reposition around blocking walls', () => {
  const game = createCleanGame();
  // Put a solid wall directly between archer and enemy
  const wall1 = createBuilding('wall', 12, 13, true);
  const wall2 = createBuilding('wall', 12, 14, true);
  const wall3 = createBuilding('wall', 12, 15, true);
  game.buildings.push(wall1, wall2, wall3);
  NavigationSystem.invalidate(game.world);

  const archer = createSoldierEntity('archer', 10.5 * TILE_SIZE, 14.5 * TILE_SIZE);
  const enemy = createSoldierEntity('raider', 14.5 * TILE_SIZE, 14.5 * TILE_SIZE);
  enemy.speed = 0; // Keep target stationary so LOS check is verified cleanly
  game.units.push(archer, enemy);

  assert.equal(
    CollisionSystem.hasLineOfSight(game.world, game.buildings, archer.x, archer.y, enemy.x, enemy.y),
    false,
    'Solid wall should block archer LOS initially'
  );

  CombatSystem.orderAttackTarget([archer], enemy, game.world);
  stepGame(game, 8);

  assert.ok(enemy.hp < enemy.maxHp, 'Archer should move to a clear LOS firing spot and damage the enemy');
});

// ---------------------------------------------------------------------------
// 10. Units passing each other in narrow passages
// ---------------------------------------------------------------------------
test('10. units pass each other cleanly in a 1-tile-wide wall corridor', () => {
  const game = createCleanGame();
  // Two walls forming a narrow corridor along row y=14
  for (let x = 8; x <= 16; x++) {
    game.buildings.push(createBuilding('wall', x, 13, true));
    game.buildings.push(createBuilding('wall', x, 15, true));
  }
  NavigationSystem.invalidate(game.world);

  const w1 = createWorkerEntity(7.5 * TILE_SIZE, 14.5 * TILE_SIZE);
  const w2 = createWorkerEntity(17.5 * TILE_SIZE, 14.5 * TILE_SIZE);
  game.workers.push(w1, w2);

  TaskSystem.orderWorkerMove(game, w1, 17.5 * TILE_SIZE, 14.5 * TILE_SIZE);
  TaskSystem.orderWorkerMove(game, w2, 7.5 * TILE_SIZE, 14.5 * TILE_SIZE);

  stepGame(game, 18);

  assert.ok(w1.x > 16.5 * TILE_SIZE, `w1 failed to exit east end: x=${w1.x}`);
  assert.ok(w2.x < 8.5 * TILE_SIZE, `w2 failed to exit west end: x=${w2.x}`);
});

// ---------------------------------------------------------------------------
// 11. Units navigating around buildings and walls
// ---------------------------------------------------------------------------
test('11. units route around solid buildings and walls without clipping through them', () => {
  const game = createCleanGame();
  const barracks = createBuilding('barracks', 12, 12, true);
  const wall = createBuilding('wall', 14, 12, true);
  const wall2 = createBuilding('wall', 14, 13, true);
  game.buildings.push(barracks, wall, wall2);
  NavigationSystem.invalidate(game.world);

  const w = createWorkerEntity(10.5 * TILE_SIZE, 13 * TILE_SIZE);
  game.workers.push(w);
  const goal = { x: 16.5 * TILE_SIZE, y: 13 * TILE_SIZE };
  assert.equal(TaskSystem.orderWorkerMove(game, w, goal.x, goal.y).ok, true);

  for (let i = 0; i < 600; i++) {
    UnitManager.update(game, 1 / 30);
    assert.equal(CollisionSystem.canOccupy(game.world, game.buildings, w.x, w.y, w.collisionRadius), true);
  }
  assert.ok(Math.hypot(w.x - goal.x, w.y - goal.y) < 12);
});

// ---------------------------------------------------------------------------
// 12. Units receiving new commands while already moving
// ---------------------------------------------------------------------------
test('12. receiving a new command while moving preempts task and releases old reservations', () => {
  const game = createCleanGame();
  const hut = createBuilding('woodcutter', 15, 7, true);
  game.buildings.push(hut);
  addResourceTile(game.world, 18, 7, TERRAIN.TREE, 'medium_tree');

  const w = createWorkerEntity(15.5 * TILE_SIZE, 10 * TILE_SIZE);
  game.workers.push(w);
  TaskSystem.sendWorkerToWorkplace(game, w, hut);
  stepGame(game, 1.0);
  assert.ok(w.targetDeposit !== null);

  const oldTx = w.targetDeposit.tx;
  const oldTy = w.targetDeposit.ty;

  // Issue new player move order mid-trip
  const moveRes = TaskSystem.orderWorkerMove(game, w, 6 * TILE_SIZE, 14 * TILE_SIZE);
  assert.equal(moveRes.ok, true);
  assert.equal(w.targetDeposit, null);
  assert.equal(ReservationSystem.forWorld(game.world).isResourceNodeClaimedByOther(oldTx, oldTy, 'other'), false);

  stepGame(game, 12);
  assert.ok(Math.hypot(w.x - 6 * TILE_SIZE, w.y - 14 * TILE_SIZE) < 14);
});

// ---------------------------------------------------------------------------
// 13. Resource nodes becoming depleted
// ---------------------------------------------------------------------------
test('13. worker handles depleted shrub and cleanly switches to next available tree', () => {
  const game = createCleanGame();
  const hut = createBuilding('woodcutter', 15, 7, true);
  game.buildings.push(hut);
  addResourceTile(game.world, 17, 7, TERRAIN.TREE, 'shrub', 2);
  addResourceTile(game.world, 18, 8, TERRAIN.TREE, 'small_tree', 5);

  const w = createWorkerEntity(15.5 * TILE_SIZE, 9.8 * TILE_SIZE);
  game.workers.push(w);
  TaskSystem.sendWorkerToWorkplace(game, w, hut);

  stepGame(game, 25);

  assert.equal(game.world.getDepositReserve(17, 7), 0);
  assert.ok(game.world.getDepositReserve(18, 8) < 5, 'Worker should switch to next tree after shrub depletes');
});

// ---------------------------------------------------------------------------
// 14. Storage becoming full (capacity reservation + no destroyed resources)
// ---------------------------------------------------------------------------
test('14. full storage reserves capacity safely and never destroys carried resources', () => {
  const game = createCleanGame();
  const cap = StorageManager.getCapacities(game.buildings).wood;
  game.resources.wood = cap - 2;

  const w1 = createWorkerEntity(10 * TILE_SIZE, 10 * TILE_SIZE);
  w1.carrying = 'wood';
  w1.carryingAmount = 2;
  const w2 = createWorkerEntity(10 * TILE_SIZE, 11 * TILE_SIZE);
  w2.carrying = 'wood';
  w2.carryingAmount = 2;
  game.workers.push(w1, w2);

  assert.equal(ResourceGatheringSystem.sendWorkerToStorage(game, w1), true);
  // Second worker must see the 2 remaining slots are already claimed!
  assert.equal(ResourceGatheringSystem.sendWorkerToStorage(game, w2), false);
  assert.equal(w2.state, WORKER_STATE.WAITING);
  assert.equal(w2.waitReason, 'storage_full');
  assert.equal(w2.carryingAmount, 2, 'Carried resources must not be destroyed');

  stepGame(game, 8);
  assert.equal(game.resources.wood, cap);
  assert.equal(w2.carryingAmount, 2, 'Second worker still holds goods safely until room opens');
});

// ---------------------------------------------------------------------------
// 15. A unit dying while it has an active task
// ---------------------------------------------------------------------------
test('15. unit dying with an active task immediately releases all reservations', () => {
  const game = createCleanGame();
  const enemy = createSoldierEntity('raider', 16 * TILE_SIZE, 12 * TILE_SIZE);
  const attacker = createSoldierEntity('swordsman', 14 * TILE_SIZE, 12 * TILE_SIZE);
  game.units.push(enemy, attacker);

  const slot = InteractionSystem.pickMeleeSlot(game.world, game.buildings, attacker, enemy);
  assert.ok(slot);
  assert.equal(ReservationSystem.forWorld(game.world).isEnemySlotTaken(enemy.id, slot.key, 'other'), true);

  CombatSystem.applyDamageToUnit(game, enemy, attacker, 9999);
  assert.equal(attacker.hp, 0);
  assert.equal(ReservationSystem.forWorld(game.world).isEnemySlotTaken(enemy.id, slot.key, 'other'), false);
});

// ---------------------------------------------------------------------------
// 16. A target being destroyed while soldiers are moving toward it
// ---------------------------------------------------------------------------
test('16. destroyed target clears attacker references and releases enemy slot reservations', () => {
  const game = createCleanGame();
  const enemy = createSoldierEntity('raider', 19 * TILE_SIZE, 14 * TILE_SIZE);
  const s1 = createSoldierEntity('swordsman', 10 * TILE_SIZE, 14 * TILE_SIZE);
  const s2 = createSoldierEntity('archer', 9 * TILE_SIZE, 13 * TILE_SIZE);
  game.units.push(enemy, s1, s2);

  CombatSystem.orderAttackTarget([s1, s2], enemy, game.world);
  stepGame(game, 0.5);
  assert.equal(s1.targetUnitId, enemy.id);
  assert.equal(s2.targetUnitId, enemy.id);

  // Destroy target mid-approach
  CombatSystem.applyDamageToUnit(game, null, enemy, 9999);
  stepGame(game, 0.2);

  assert.equal(s1.targetUnitId, null);
  assert.equal(s2.targetUnitId, null);
  assert.equal(s1.state, SOLDIER_STATE.IDLE);
  assert.equal(s2.state, SOLDIER_STATE.IDLE);
  assert.equal(game.units.includes(enemy), false);
});
