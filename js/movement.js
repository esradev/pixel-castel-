// Crownhold — Movement & Avoidance Facade (delegates to unified /js/sim/core.js)
// Ensures a single avoidance and steering system across the entire app.

import { AvoidanceSystem } from './sim/core.js';

export function createMovementGrid(actors) {
  return AvoidanceSystem.createSpatialGrid(actors);
}

export function moveWithAvoidance(actor, desiredVx, desiredVy, dt, world, buildings, grid, lookAheadDistance = Infinity) {
  return AvoidanceSystem.steerAndMove(actor, desiredVx, desiredVy, dt, world, buildings, grid, lookAheadDistance);
}
