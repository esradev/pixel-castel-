import assert from 'node:assert/strict';
import test from 'node:test';
import { TERRAIN, TILE_SIZE } from '../js/config.js';
import { createMovementGrid, moveWithAvoidance } from '../js/movement.js';
import { canOccupyPosition, canTraverseSegment, findGridPath } from '../js/pathfinding.js';

function makeWorld(blockedTiles = new Set()) {
  return {
    isTileBlockedForWalk(x, y) {
      return blockedTiles.has(`${x},${y}`);
    },
    getTile(x, y) {
      return blockedTiles.has(`${x},${y}`) ? TERRAIN.WATER : TERRAIN.GRASS;
    },
    getNodeInfo() {
      return null;
    },
  };
}

function moveActors(actors, targets, world, maxFrames = 900) {
  const dt = 1 / 60;
  for (let frame = 0; frame < maxFrames; frame++) {
    const grid = createMovementGrid(actors);
    for (const actor of actors) {
      const target = targets.get(actor.id);
      if (!target) continue;
      const dx = target.x - actor.x;
      const dy = target.y - actor.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 3) {
        const speed = Math.min(48, distance * 5);
        moveWithAvoidance(actor, (dx / distance) * speed, (dy / distance) * speed, dt, world, [], grid, distance);
      }
    }
    grid.finish();
  }
}

test('A* routes around blocked tiles without cutting blocked diagonal corners', () => {
  const blockedTiles = new Set(['5,4', '5,5', '5,6', '4,8', '5,7']);
  const world = makeWorld(blockedTiles);
  const path = findGridPath(world, [], 4 * TILE_SIZE + 16, 5 * TILE_SIZE + 16, 7 * TILE_SIZE + 16, 5 * TILE_SIZE + 16);

  assert.ok(path);
  for (const point of path) {
    assert.equal(blockedTiles.has(`${Math.floor(point.x / TILE_SIZE)},${Math.floor(point.y / TILE_SIZE)}`), false);
  }
  assert.ok(path.some((point) => Math.floor(point.y / TILE_SIZE) < 4 || Math.floor(point.y / TILE_SIZE) > 6));

  const cornerWorld = makeWorld(new Set(['3,2', '2,3']));
  const cornerPath = findGridPath(cornerWorld, [], 2 * TILE_SIZE + 16, 2 * TILE_SIZE + 16, 3 * TILE_SIZE + 16, 3 * TILE_SIZE + 16);
  assert.ok(cornerPath);
  assert.notDeepEqual(cornerPath[0], { x: 3 * TILE_SIZE + 16, y: 3 * TILE_SIZE + 16 });
});

test('opposing units pass each other without overlapping or getting stuck', () => {
  const actors = [
    { id: 'u_1', x: 200, y: 250, collisionRadius: 6 },
    { id: 'u_2', x: 300, y: 250, collisionRadius: 6 },
  ];
  moveActors(actors, new Map([
    ['u_1', { x: 300, y: 250 }],
    ['u_2', { x: 200, y: 250 }],
  ]), makeWorld());

  assert.ok(Math.hypot(actors[0].x - 300, actors[0].y - 250) < 4);
  assert.ok(Math.hypot(actors[1].x - 200, actors[1].y - 250) < 4);
  assert.ok(Math.hypot(actors[0].x - actors[1].x, actors[0].y - actors[1].y) >= 12);
});

test('path following combines obstacle routes with avoidance of a stationary unit', () => {
  const blockedTiles = new Set(['8,4', '8,5', '8,6', '8,7']);
  const world = makeWorld(blockedTiles);
  const start = { x: 6.5 * TILE_SIZE, y: 6.5 * TILE_SIZE };
  const goal = { x: 10.5 * TILE_SIZE, y: 6.5 * TILE_SIZE };
  const path = findGridPath(world, [], start.x, start.y, goal.x, goal.y);
  assert.ok(path);
  path[path.length - 1] = goal;

  const mover = { id: 'u_1', ...start, collisionRadius: 6, path };
  const waypoint = path[0];
  const blocker = { id: 'u_2', x: waypoint.x, y: waypoint.y, collisionRadius: 6 };
  const actors = [mover, blocker];
  const dt = 1 / 60;
  for (let frame = 0; frame < 900; frame++) {
    const grid = createMovementGrid(actors);
    while (mover.path.length > 1 && canTraverseSegment(world, [], mover.x, mover.y, mover.path[1].x, mover.path[1].y, mover.collisionRadius)) {
      mover.path.shift();
    }
    const next = mover.path[0];
    if (next) {
      const dx = next.x - mover.x;
      const dy = next.y - mover.y;
      const distance = Math.hypot(dx, dy);
      if (distance <= 5) mover.path.shift();
      else {
        const speed = Math.min(48, distance * 5);
        moveWithAvoidance(mover, (dx / distance) * speed, (dy / distance) * speed, dt, world, [], grid, distance);
      }
    }
    grid.finish();
    assert.equal(canOccupyPosition(world, [], mover.x, mover.y, mover.collisionRadius), true);
  }

  assert.ok(Math.hypot(mover.x - goal.x, mover.y - goal.y) < 6);
  assert.ok(Math.hypot(mover.x - blocker.x, mover.y - blocker.y) >= 12);
});

test('moving units steer around stationary units and share space at a crowd destination', () => {
  const mover = { id: 'u_1', x: 150, y: 250, collisionRadius: 6 };
  const blocker = { id: 'u_2', x: 220, y: 250, collisionRadius: 6 };
  moveActors([mover, blocker], new Map([['u_1', { x: 300, y: 250 }]]), makeWorld());
  assert.ok(Math.hypot(mover.x - 300, mover.y - 250) < 4);
  assert.ok(Math.hypot(mover.x - blocker.x, mover.y - blocker.y) >= 12);

  const crowd = Array.from({ length: 10 }, (_, i) => ({
    id: `u_${i + 1}`,
    x: 120 + (i % 5) * 34,
    y: 170 + Math.floor(i / 5) * 40,
    collisionRadius: 6,
  }));
  const targets = new Map(crowd.map((actor) => [actor.id, {
    x: 364 + ((parseInt(actor.id.slice(2), 10) - 1) % 5) * 18,
    y: 280 + (Math.floor((parseInt(actor.id.slice(2), 10) - 1) / 5) - 0.5) * 18,
  }]));
  moveActors(crowd, targets, makeWorld());
  for (let i = 0; i < crowd.length; i++) {
    const target = targets.get(crowd[i].id);
    assert.ok(Math.hypot(crowd[i].x - target.x, crowd[i].y - target.y) < 4);
    for (let j = i + 1; j < crowd.length; j++) {
      assert.ok(Math.hypot(crowd[i].x - crowd[j].x, crowd[i].y - crowd[j].y) >= 12);
    }
  }
});
