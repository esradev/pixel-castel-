import { canOccupyPosition } from './pathfinding.js';

const GRID_CELL_SIZE = 32;
const STEERING_ANGLES = [0, 0.55, -0.55, 1.05, -1.05, 1.65, -1.65, 2.25, -2.25];

export function createMovementGrid(actors) {
  const cells = new Map();
  const locations = new Map();
  const moved = new Set();
  const grid = {
    cells,
    nearby: [],
    moved,
    actors,
    cellKey(x, y) {
      return `${Math.floor(x / GRID_CELL_SIZE)},${Math.floor(y / GRID_CELL_SIZE)}`;
    },
    add(actor) {
      if (actor.hp !== undefined && actor.hp <= 0) return;
      const key = this.cellKey(actor.x, actor.y);
      let cell = cells.get(key);
      if (!cell) cells.set(key, (cell = []));
      cell.push(actor);
      locations.set(actor, key);
    },
    move(actor, x, y) {
      const key = this.cellKey(x, y);
      const oldKey = locations.get(actor);
      if (key !== oldKey) {
        const oldCell = cells.get(oldKey);
        if (oldCell) {
          const index = oldCell.indexOf(actor);
          if (index !== -1) oldCell.splice(index, 1);
          if (oldCell.length === 0) cells.delete(oldKey);
        }
        let newCell = cells.get(key);
        if (!newCell) cells.set(key, (newCell = []));
        newCell.push(actor);
        locations.set(actor, key);
      }
      actor.x = x;
      actor.y = y;
      moved.add(actor);
    },
    finish() {
      for (let i = 0; i < actors.length; i++) {
        if (!moved.has(actors[i])) {
          actors[i].moveVx = 0;
          actors[i].moveVy = 0;
        }
      }
      moved.clear();
    },
    getNearby(actor, radius) {
      const result = this.nearby;
      result.length = 0;
      const minX = Math.floor((actor.x - radius) / GRID_CELL_SIZE);
      const maxX = Math.floor((actor.x + radius) / GRID_CELL_SIZE);
      const minY = Math.floor((actor.y - radius) / GRID_CELL_SIZE);
      const maxY = Math.floor((actor.y + radius) / GRID_CELL_SIZE);
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const cell = cells.get(`${x},${y}`);
          if (cell) {
            for (let i = 0; i < cell.length; i++) {
              const other = cell[i];
              if (other !== actor && (other.hp === undefined || other.hp > 0)) result.push(other);
            }
          }
        }
      }
      return result;
    },
  };
  for (let i = 0; i < actors.length; i++) grid.add(actors[i]);
  return grid;
}

export function moveWithAvoidance(actor, desiredX, desiredY, dt, world, buildings, grid, lookAheadDistance = Infinity) {
  const speed = Math.hypot(desiredX, desiredY);
  if (speed < 0.01) return false;

  const directionX = desiredX / speed;
  const directionY = desiredY / speed;
  const neighbors = grid.getNearby(actor, 36);
  const side = actor.id && String(actor.id).charCodeAt(String(actor.id).length - 1) % 2 ? 1 : -1;
  const horizon = Math.min(0.45, Math.max(0.16, dt * 5), Math.max(dt, lookAheadDistance / speed * 0.5));
  const safeDistanceBase = actor.collisionRadius || 6;
  let bestX = 0;
  let bestY = 0;
  let bestScore = Infinity;

  for (let i = 0; i < STEERING_ANGLES.length; i++) {
    const angle = STEERING_ANGLES[i] * side;
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    const velocityX = (directionX * cosine - directionY * sine) * speed;
    const velocityY = (directionX * sine + directionY * cosine) * speed;
    const nextX = actor.x + velocityX * dt;
    const nextY = actor.y + velocityY * dt;
    if (!canOccupyPosition(world, buildings, nextX, nextY, safeDistanceBase)) continue;

    let score = (1 - (velocityX * directionX + velocityY * directionY) / (speed * speed)) * 6;
    for (let j = 0; j < neighbors.length; j++) {
      const other = neighbors[j];
      const offsetX = actor.x - other.x;
      const offsetY = actor.y - other.y;
      const relativeVelocityX = velocityX - (other.moveVx || 0);
      const relativeVelocityY = velocityY - (other.moveVy || 0);
      const relativeSpeedSquared = relativeVelocityX * relativeVelocityX + relativeVelocityY * relativeVelocityY;
      const closestTime = relativeSpeedSquared > 0
        ? Math.max(0, Math.min(horizon, -(offsetX * relativeVelocityX + offsetY * relativeVelocityY) / relativeSpeedSquared))
        : 0;
      const closestX = offsetX + relativeVelocityX * closestTime;
      const closestY = offsetY + relativeVelocityY * closestTime;
      const closestDistance = Math.hypot(closestX, closestY);
      const safeDistance = safeDistanceBase + (other.collisionRadius || 6) + 1;
      if (closestDistance < safeDistance) {
        const overlap = safeDistance - closestDistance;
        score += overlap * overlap * 2.5;
      } else if (closestDistance < safeDistance + 5) {
        score += (safeDistance + 5 - closestDistance) * 0.35;
      }
    }

    if (score < bestScore) {
      bestScore = score;
      bestX = velocityX;
      bestY = velocityY;
    }
  }

  const acceleration = Math.min(1, dt * 12);
  const velocityX = (actor.moveVx || 0) + (bestX - (actor.moveVx || 0)) * acceleration;
  const velocityY = (actor.moveVy || 0) + (bestY - (actor.moveVy || 0)) * acceleration;
  let nextX = actor.x + velocityX * dt;
  let nextY = actor.y + velocityY * dt;
  if (!canOccupyPosition(world, buildings, nextX, nextY, safeDistanceBase)) {
    nextX = actor.x;
    nextY = actor.y;
  }

  for (let i = 0; i < neighbors.length; i++) {
    const other = neighbors[i];
    const safeDistance = safeDistanceBase + (other.collisionRadius || 6);
    if (Math.hypot(nextX - other.x, nextY - other.y) < safeDistance) {
      nextX = actor.x;
      nextY = actor.y;
      break;
    }
  }

  const moved = nextX !== actor.x || nextY !== actor.y;
  actor.moveVx = moved ? (nextX - actor.x) / dt : 0;
  actor.moveVy = moved ? (nextY - actor.y) / dt : 0;
  if (moved) grid.move(actor, nextX, nextY);
  return moved;
}
