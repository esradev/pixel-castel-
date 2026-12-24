// Crownhold — Pathfinding Facade (delegates to unified /js/sim/core.js)
// Ensures a single navigation and collision system across the entire app.

import { CollisionSystem, NavigationSystem } from './sim/core.js';

export function findGridPath(world, buildings, startX, startY, goalX, goalY, maxSnapTiles = 5) {
  return NavigationSystem.findGridPath(world, buildings, startX, startY, goalX, goalY, maxSnapTiles);
}

export function canOccupyPosition(world, buildings, x, y, radius = 6) {
  return CollisionSystem.canOccupy(world, buildings, x, y, radius);
}

export function canTraverseSegment(world, buildings, startX, startY, endX, endY, radius = 6) {
  return CollisionSystem.canTraverseSegment(world, buildings, startX, startY, endX, endY, radius);
}

export function hasLineOfSight(world, buildings, x0, y0, x1, y1, options = null) {
  return CollisionSystem.hasLineOfSight(world, buildings, x0, y0, x1, y1, options);
}

export function invalidateNavigation(world) {
  return NavigationSystem.invalidate(world);
}
