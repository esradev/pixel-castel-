import { MAP_COLS, MAP_ROWS, NODE_TYPES, TERRAIN, TILE_SIZE } from './config.js';

const DIRECTIONS = [
  [1, 0, 10],
  [-1, 0, 10],
  [0, 1, 10],
  [0, -1, 10],
  [1, 1, 14],
  [1, -1, 14],
  [-1, 1, 14],
  [-1, -1, 14],
];

export function findGridPath(world, buildings, startX, startY, goalX, goalY) {
  const sx = Math.max(0, Math.min(MAP_COLS - 1, Math.floor(startX / TILE_SIZE)));
  const sy = Math.max(0, Math.min(MAP_ROWS - 1, Math.floor(startY / TILE_SIZE)));
  const requestedX = Math.max(0, Math.min(MAP_COLS - 1, Math.floor(goalX / TILE_SIZE)));
  const requestedY = Math.max(0, Math.min(MAP_ROWS - 1, Math.floor(goalY / TILE_SIZE)));
  const start = sy * MAP_COLS + sx;
  const blocked = (x, y) => world.isTileBlockedForWalk(x, y, buildings);
  const goals = [];

  for (let radius = 0; radius <= 3 && goals.length === 0; radius++) {
    for (let y = Math.max(0, requestedY - radius); y <= Math.min(MAP_ROWS - 1, requestedY + radius); y++) {
      for (let x = Math.max(0, requestedX - radius); x <= Math.min(MAP_COLS - 1, requestedX + radius); x++) {
        if (Math.max(Math.abs(x - requestedX), Math.abs(y - requestedY)) !== radius || blocked(x, y)) continue;
        goals.push(y * MAP_COLS + x);
      }
    }
  }
  if (goals.length === 0 || (blocked(sx, sy) && start !== goals[0])) return null;

  const goalSet = new Set(goals);
  const costs = new Float64Array(MAP_COLS * MAP_ROWS).fill(Infinity);
  const parents = new Int32Array(MAP_COLS * MAP_ROWS).fill(-1);
  const open = [start];
  costs[start] = 0;

  const heuristic = (idx) => {
    const x = idx % MAP_COLS;
    const y = Math.floor(idx / MAP_COLS);
    let best = Infinity;
    for (const goal of goals) {
      const gx = goal % MAP_COLS;
      const gy = Math.floor(goal / MAP_COLS);
      const dx = Math.abs(x - gx);
      const dy = Math.abs(y - gy);
      best = Math.min(best, 10 * (dx + dy) - 6 * Math.min(dx, dy));
    }
    return best;
  };
  const scores = new Float64Array(MAP_COLS * MAP_ROWS).fill(Infinity);
  scores[start] = heuristic(start);

  while (open.length) {
    let bestAt = 0;
    for (let i = 1; i < open.length; i++) {
      if (scores[open[i]] < scores[open[bestAt]]) bestAt = i;
    }
    const current = open.splice(bestAt, 1)[0];
    if (goalSet.has(current)) {
      const path = [];
      let idx = current;
      while (idx !== start) {
        path.push({
          x: ((idx % MAP_COLS) + 0.5) * TILE_SIZE,
          y: (Math.floor(idx / MAP_COLS) + 0.5) * TILE_SIZE,
        });
        idx = parents[idx];
      }
      path.reverse();
      return path;
    }

    const x = current % MAP_COLS;
    const y = Math.floor(current / MAP_COLS);
    for (const [dx, dy, stepCost] of DIRECTIONS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_COLS || ny >= MAP_ROWS || blocked(nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && (blocked(x + dx, y) || blocked(x, y + dy))) continue;
      const next = ny * MAP_COLS + nx;
      const tentative = costs[current] + stepCost;
      if (tentative >= costs[next]) continue;
      costs[next] = tentative;
      parents[next] = current;
      scores[next] = tentative + heuristic(next);
      if (!open.includes(next)) open.push(next);
    }
  }
  return null;
}

export function canOccupyPosition(world, buildings, x, y, radius = 6) {
  if (x < radius || y < radius || x >= MAP_COLS * TILE_SIZE - radius || y >= MAP_ROWS * TILE_SIZE - radius) {
    return false;
  }
  const minX = Math.floor((x - radius) / TILE_SIZE);
  const maxX = Math.floor((x + radius) / TILE_SIZE);
  const minY = Math.floor((y - radius) / TILE_SIZE);
  const maxY = Math.floor((y + radius) / TILE_SIZE);
  for (let ty = minY; ty <= maxY; ty++) {
    for (let tx = minX; tx <= maxX; tx++) {
      if (!world.isTileBlockedForWalk(tx, ty, buildings)) continue;
      const terrain = world.getTile(tx, ty);
      if (terrain === TERRAIN.TREE || terrain === TERRAIN.ROCK || terrain === TERRAIN.GOLD) {
        const node = world.getNodeInfo ? world.getNodeInfo(tx, ty) : null;
        const scale = (node && node.def && node.def.scale) || 1;
        const obstacleRadius = (terrain === TERRAIN.ROCK ? 10 : 11) * scale;
        if (Math.hypot(x - (tx + 0.5) * TILE_SIZE, y - (ty + 0.5) * TILE_SIZE) < radius + obstacleRadius) {
          return false;
        }
      } else if (terrain === TERRAIN.WATER || !buildings.some((building) =>
        building.hp > 0 && tx >= building.tx && tx < building.tx + building.width && ty >= building.ty && ty < building.ty + building.height
      )) {
        const left = tx * TILE_SIZE;
        const right = left + TILE_SIZE;
        const top = ty * TILE_SIZE;
        const bottom = top + TILE_SIZE;
        const nearestX = Math.max(left, Math.min(x, right));
        const nearestY = Math.max(top, Math.min(y, bottom));
        if (Math.hypot(x - nearestX, y - nearestY) < radius) return false;
      }
    }
  }
  for (const building of buildings) {
    if (building.hp <= 0 || (building.type === 'gate' && building.gateOpen)) continue;
    const left = building.tx * TILE_SIZE;
    const right = (building.tx + building.width) * TILE_SIZE;
    const top = building.ty * TILE_SIZE;
    const bottom = (building.ty + building.height) * TILE_SIZE;
    const nearestX = Math.max(left, Math.min(x, right));
    const nearestY = Math.max(top, Math.min(y, bottom));
    if (Math.hypot(x - nearestX, y - nearestY) < radius) return false;
  }
  return true;
}

export function canTraverseSegment(world, buildings, startX, startY, endX, endY, radius = 6) {
  const distance = Math.hypot(endX - startX, endY - startY);
  const steps = Math.max(1, Math.ceil(distance / (TILE_SIZE / 4)));
  for (let i = 1; i <= steps; i++) {
    const progress = i / steps;
    const x = startX + (endX - startX) * progress;
    const y = startY + (endY - startY) * progress;
    if (!canOccupyPosition(world, buildings, x, y, radius)) return false;
  }
  return true;
}
