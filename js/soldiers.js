// Crownhold — Soldiers, Combat AI & Wave Spawner

import { TILE_SIZE, UNIT_DEFS, WORLD_HEIGHT, WORLD_WIDTH, computeMitigatedDamage } from './config.js';
import { getBuildingCenter } from './buildings.js';
import { spawnArrow, spawnCorpse, spawnDust, spawnParticles, spawnPopup } from './entities.js';
import { sound } from './audio.js';
import { canOccupyPosition, canTraverseSegment, findGridPath } from './pathfinding.js';
import { createMovementGrid, moveWithAvoidance } from './movement.js';

let nextUnitId = 1;

export function resetUnitIds() {
  nextUnitId = 1;
}

export function createUnit(type, x, y, diffDef = null) {
  const def = UNIT_DEFS[type];
  const isArcher = type === 'archer' || type === 'bandit_archer';
  const isEnemy = def.team === 'enemy' && diffDef;
  const maxHp = isEnemy ? Math.max(20, Math.round(def.maxHp * (diffDef.enemyHpMult || 1))) : def.maxHp;
  const damage = isEnemy ? Math.max(3, Math.round(def.damage * (diffDef.enemyDmgMult || 1))) : def.damage;
  const speed = isEnemy ? Math.round(def.speed * (diffDef.enemySpeedMult || 1)) : def.speed;
  const aggroRange = isEnemy ? Math.round(def.aggroRange * (diffDef.enemyAggroMult || 1)) : def.aggroRange;
  const idNum = nextUnitId++;
  return {
    id: `u_${idNum}`,
    type,
    name: def.name,
    team: def.team,
    variant: idNum % (isArcher ? 2 : 3),
    x,
    y,
    collisionRadius: type === 'king' || type === 'royal_guard' ? 7 : 6,
    path: [],
    pathGoalX: null,
    pathGoalY: null,
    pathRequestedX: null,
    pathRequestedY: null,
    pathRepathTimer: 0,
    pathFailed: false,
    pathFailureNotified: false,
    hp: maxHp,
    maxHp,
    damage,
    defense: def.defense || 0,
    speed,
    attackRange: def.attackRange,
    aggroRange,
    attackCooldown: def.attackCooldown,
    attackTimer: Math.random() * 0.25,
    attackAnimTimer: 0,
    attackDuration: 0.34,
    hurtAnimTimer: 0,
    blockAnimTimer: 0,
    blinkTimer: 2.0 + Math.random() * 3.5,
    isBlinking: false,
    dustTimer: 0.2,
    idlePhase: Math.random() * Math.PI * 2,
    targetX: null,
    targetY: null,
    targetUnitId: null,
    targetBuildingId: null,
    stuckTimer: 0,
    stuckRetryTimer: 0,
    facing: def.team === 'enemy' ? -1 : 1,
    animTimer: Math.random() * 1.2,
    patrolTimer: 2 + Math.random() * 4,
    homeX: x,
    homeY: y,
    hitFlash: 0,
    selected: false,
  };
}

function routeUnitTo(unit, x, y, world, buildings) {
  const path = findGridPath(world, buildings, unit.x, unit.y, x, y);
  if (!path) {
    unit.path = [];
    unit.pathFailed = true;
    unit.pathRepathTimer = 0.8;
    unit.pathGoalX = x;
    unit.pathGoalY = y;
    unit.pathRequestedX = x;
    unit.pathRequestedY = y;
    return false;
  }
  unit.path = path;
  const exactGoalIsClear = canOccupyPosition(world, buildings, x, y, unit.collisionRadius);
  if (path.length && exactGoalIsClear) {
    path[path.length - 1] = { x, y };
  }
  const routeEnd = path.length ? path[path.length - 1] : { x: unit.x, y: unit.y };
  unit.pathGoalX = exactGoalIsClear ? x : routeEnd.x;
  unit.pathGoalY = exactGoalIsClear ? y : routeEnd.y;
  unit.pathRequestedX = x;
  unit.pathRequestedY = y;
  unit.pathRepathTimer = 0.65;
  unit.pathFailed = false;
  unit.pathFailureNotified = false;
  return true;
}

function steerAlongRoute(unit, goalX, goalY, world, buildings, speed, dt, dynamicGoal = false) {
  const goalTileX = Math.floor(goalX / TILE_SIZE);
  const goalTileY = Math.floor(goalY / TILE_SIZE);
  const routeChanged =
    unit.pathRequestedX === null ||
    Math.floor(unit.pathRequestedX / TILE_SIZE) !== goalTileX ||
    Math.floor(unit.pathRequestedY / TILE_SIZE) !== goalTileY;
  unit.pathRepathTimer = Math.max(0, unit.pathRepathTimer - dt);
  const next = unit.path && unit.path[0];
  const blockedNext = next && !canOccupyPosition(world, buildings, next.x, next.y, unit.collisionRadius);
  if (routeChanged || (dynamicGoal && unit.pathRepathTimer === 0) || (unit.pathFailed && unit.pathRepathTimer === 0) || blockedNext) {
    routeUnitTo(unit, goalX, goalY, world, buildings);
  }
  if (unit.pathFailed) return { x: 0, y: 0 };

  while (
    unit.path.length > 1 &&
    canTraverseSegment(world, buildings, unit.x, unit.y, unit.path[1].x, unit.path[1].y, unit.collisionRadius)
  ) {
    unit.path.shift();
  }
  while (unit.path.length && Math.hypot(unit.path[0].x - unit.x, unit.path[0].y - unit.y) <= 5) {
    unit.path.shift();
  }
  const waypoint = unit.path[0];
  if (!waypoint) {
    const goalIsClear = canOccupyPosition(world, buildings, goalX, goalY, unit.collisionRadius);
    const resolvedX = goalIsClear ? goalX : unit.pathGoalX;
    const resolvedY = goalIsClear ? goalY : unit.pathGoalY;
    if (resolvedX === null || resolvedY === null) return { x: 0, y: 0 };
    const dx = resolvedX - unit.x;
    const dy = resolvedY - unit.y;
    const distance = Math.hypot(dx, dy) || 1;
    const movementSpeed = Math.min(speed, distance * 5);
    return { x: (dx / distance) * movementSpeed, y: (dy / distance) * movementSpeed, lookAheadDistance: distance };
  }
  const dx = waypoint.x - unit.x;
  const dy = waypoint.y - unit.y;
  const distance = Math.hypot(dx, dy) || 1;
  const movementSpeed = Math.min(speed, distance * 5);
  return { x: (dx / distance) * movementSpeed, y: (dy / distance) * movementSpeed, lookAheadDistance: distance };
}

export function assignFormationMove(units, destX, destY, world = null, buildings = []) {
  const count = units.length;
  if (count === 0) return;
  const cols = Math.ceil(Math.sqrt(count));
  const spacing = 18;
  for (let i = 0; i < count; i++) {
    const u = units[i];
    const row = Math.floor(i / cols);
    const col = i % cols;
    const ox = (col - (cols - 1) / 2) * spacing;
    const oy = (row - (Math.ceil(count / cols) - 1) / 2) * spacing;
    u.targetX = Math.max(16, Math.min(WORLD_WIDTH - 16, destX + ox));
    u.targetY = Math.max(16, Math.min(WORLD_HEIGHT - 16, destY + oy));
    u.path = [];
    u.pathGoalX = null;
    u.pathGoalY = null;
    u.pathRequestedX = null;
    u.pathRequestedY = null;
    u.pathFailed = false;
    u.pathFailureNotified = false;
    if (world) {
      routeUnitTo(u, u.targetX, u.targetY, world, buildings);
      if (!canOccupyPosition(world, buildings, u.targetX, u.targetY, u.collisionRadius)) {
        u.targetX = u.pathGoalX;
        u.targetY = u.pathGoalY;
      }
    }
    u.homeX = u.targetX;
    u.homeY = u.targetY;
    u.targetUnitId = null;
    u.targetBuildingId = null;
  }
}

export function findUnitAtWorld(units, wx, wy, team = 'player', radius = 15) {
  let best = null;
  let bestDist = radius;
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (u.hp <= 0) continue;
    if (team && u.team !== team) continue;
    const d = Math.hypot(u.x - wx, u.y - 8 - wy);
    if (d <= bestDist) {
      bestDist = d;
      best = u;
    }
  }
  return best;
}

export function stopUnits(units) {
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    u.targetX = null;
    u.targetY = null;
    u.targetUnitId = null;
    u.targetBuildingId = null;
    u.homeX = u.x;
    u.homeY = u.y;
  }
}

export function getSoldierStatus(u) {
  if (u.attackAnimTimer > 0 || u.targetUnitId) return 'Fighting';
  if (u.targetX !== null && u.targetY !== null) return 'Moving';
  return 'Holding';
}

export function updateUnits(game, dt, movementGrid = null) {
  const { units, buildings, projectiles, particles, popups, world, resources } = game;
  const ownsMovementGrid = !movementGrid;
  movementGrid = movementGrid || createMovementGrid((game.workers || []).concat(units));

  // First remove fallen units and award gold for defeated enemies
  for (let i = units.length - 1; i >= 0; i--) {
    const u = units[i];
    if (u.hp <= 0) {
      spawnCorpse(game.corpses, u);
      spawnParticles(particles, u.x, u.y - 6, 8, u.team === 'enemy' ? '#b5342a' : u.type === 'king' ? '#f5d46e' : '#2f6cb0', 38, 0.45, 2);
      if (u.team === 'enemy') {
        const bounty = UNIT_DEFS[u.type].bountyGold || 10;
        resources.gold += bounty;
        game.stats.enemiesDefeated++;
        spawnPopup(popups, u.x, u.y - 16, `+${bounty}g`, '#f0ce63', 0.85);
        game.markResourceFlash('gold', 'gain');
      } else {
        game.stats.soldiersLost++;
        if (u.type === 'king') {
          game.kingFallen = true;
          game.defeatReason = 'KING_FALLEN';
          spawnPopup(popups, u.x, u.y - 24, 'THE KING HAS FALLEN!', '#ff7b6b', 1.5);
        }
      }
      units.splice(i, 1);
    }
  }

  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt);
    if (u.attackTimer > 0) u.attackTimer -= dt;
    if (u.attackAnimTimer > 0) u.attackAnimTimer -= dt;
    if (u.hurtAnimTimer > 0) u.hurtAnimTimer -= dt;
    if (u.blockAnimTimer > 0) u.blockAnimTimer -= dt;
    u.blinkTimer -= dt;
    if (u.blinkTimer <= 0) {
      if (u.isBlinking) {
        u.isBlinking = false;
        u.blinkTimer = 2.6 + Math.random() * 3.8;
      } else {
        u.isBlinking = true;
        u.blinkTimer = 0.14;
      }
    }

    let moveX = 0;
    let moveY = 0;
    let moving = false;
    let movementGoalX = null;
    let movementGoalY = null;
    let dynamicMovementGoal = false;
    let lookAheadDistance = Infinity;

    // Gentle living patrol on Title screen
    if (game.isTitleMode) {
      u.patrolTimer -= dt;
      if (u.patrolTimer <= 0) {
        u.patrolTimer = 2.5 + Math.random() * 4;
        const angle = Math.random() * Math.PI * 2;
        const r = 10 + Math.random() * 20;
        u.targetX = Math.max(120, Math.min(WORLD_WIDTH - 120, u.homeX + Math.cos(angle) * r));
        u.targetY = Math.max(120, Math.min(WORLD_HEIGHT - 120, u.homeY + Math.sin(angle) * r));
      }
      if (u.targetX !== null && u.targetY !== null) {
        const dx = u.targetX - u.x;
        const dy = u.targetY - u.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 3) {
          moveX = (dx / dist) * (u.speed * 0.45);
          moveY = (dy / dist) * (u.speed * 0.45);
          movementGoalX = u.targetX;
          movementGoalY = u.targetY;
          moving = true;
        } else {
          u.targetX = null;
          u.targetY = null;
        }
      }
    } else {
      // Find combat target (clear stale target id when target dies so guards resume escort!)
      let targetUnit = u.targetUnitId ? units.find((o) => o.id === u.targetUnitId && o.hp > 0) : null;
      if (u.targetUnitId && !targetUnit) u.targetUnitId = null;
      let targetBuilding = u.targetBuildingId ? buildings.find((b) => b.id === u.targetBuildingId && b.hp > 0) : null;
      if (u.targetBuildingId && !targetBuilding) u.targetBuildingId = null;

      // Locate alive King and compute protective formation slots for Royal Guards
      const kingUnit = units.find((o) => o.type === 'king' && o.hp > 0) || null;
      let isEscortingKing = false;

      // Royal Guard Protection AI: always protect & escort the King!
      if (u.type === 'royal_guard' && kingUnit && !u.targetUnitId && u.targetX === null) {
        // Priority 1: Intercept any enemy threatening or attacking the King!
        let threat = null;
        let threatScore = Infinity;
        for (let j = 0; j < units.length; j++) {
          const e = units[j];
          if (e.team !== 'enemy' || e.hp <= 0) continue;
          const distToKing = Math.hypot(e.x - kingUnit.x, e.y - kingUnit.y);
          const targetingKing = e.targetUnitId === kingUnit.id;
          if (targetingKing || distToKing <= 125) {
            const score = targetingKing ? distToKing * 0.5 : distToKing;
            if (score < threatScore) {
              threatScore = score;
              threat = e;
            }
          }
        }
        if (threat) {
          targetUnit = threat;
          u.targetUnitId = threat.id;
        } else {
          // Priority 2: Follow King in a protective 5-point ring/arc formation!
          const royalGuards = units.filter((o) => o.type === 'royal_guard' && o.hp > 0);
          const slotIdx = Math.max(0, royalGuards.findIndex((o) => o.id === u.id));
          const guardSlots = [
            [0, 26],      // front center
            [-24, 14],    // front left
            [24, 14],     // front right
            [-22, -16],   // rear left
            [22, -16],    // rear right
          ];
          const off = guardSlots[slotIdx % guardSlots.length];
          const formX = Math.max(16, Math.min(WORLD_WIDTH - 16, kingUnit.x + off[0]));
          const formY = Math.max(16, Math.min(WORLD_HEIGHT - 16, kingUnit.y + off[1]));
          const distToSlot = Math.hypot(formX - u.x, formY - u.y);
          if (distToSlot > 12) {
            isEscortingKing = true;
            moveX = ((formX - u.x) / distToSlot) * Math.min(u.speed, kingUnit.speed * 1.15);
            moveY = ((formY - u.y) / distToSlot) * Math.min(u.speed, kingUnit.speed * 1.15);
            movementGoalX = formX;
            movementGoalY = formY;
            dynamicMovementGoal = true;
            moving = true;
          }
        }
      }

      // Auto-acquire nearby opposing unit if no explicit move order blocking player
      if (!targetUnit && !isEscortingKing && !(u.team === 'player' && u.targetX !== null)) {
        let bestDist = u.aggroRange;
        for (let j = 0; j < units.length; j++) {
          const o = units[j];
          if (o.team === u.team || o.hp <= 0) continue;
          const d = Math.hypot(o.x - u.x, o.y - u.y);
          if (d < bestDist) {
            bestDist = d;
            targetUnit = o;
          }
        }
      }

      // Enemies march toward Keep or nearest blocking building if no unit in range
      if (u.team === 'enemy' && !targetUnit && !targetBuilding) {
        let bestB = null;
        let bestDist = Infinity;
        for (let b = 0; b < buildings.length; b++) {
          const bd = buildings[b];
          if (bd.hp <= 0) continue;
          const c = getBuildingCenter(bd);
          const d = Math.hypot(c.x - u.x, c.y - u.y);
          // Favor Keep slightly, but attack walls/towers in front
          const score = bd.type === 'keep' ? d * 0.85 : d;
          if (score < bestDist) {
            bestDist = score;
            bestB = bd;
          }
        }
        targetBuilding = bestB;
      }

      const isRanged = u.type === 'archer' || u.type === 'bandit_archer';

      if (targetUnit) {
        const dx = targetUnit.x - u.x;
        const dy = targetUnit.y - u.y;
        const dist = Math.hypot(dx, dy);
        u.facing = dx >= 0 ? 1 : -1;

        if (dist <= u.attackRange) {
          // Attack!
          if (u.attackTimer <= 0) {
            u.attackTimer = u.attackCooldown;
            u.attackAnimTimer = 0.34;
            if (isRanged) {
              spawnArrow(projectiles, u.x, u.y - 11, targetUnit, u.damage, u.team, 200);
              sound.playBow();
            } else {
              const dealt = computeMitigatedDamage(u.damage, targetUnit.defense || 0);
              targetUnit.hp -= dealt;
              targetUnit.hitFlash = 0.14;
              const isHeavilyArmored = targetUnit.type === 'royal_guard' || targetUnit.type === 'king';
              if (isHeavilyArmored && Math.random() < 0.55) targetUnit.blockAnimTimer = 0.2;
              else targetUnit.hurtAnimTimer = 0.18;
              spawnParticles(particles, targetUnit.x, targetUnit.y - 8, 5, '#f5d27a', 36, 0.28, 2);
              spawnPopup(popups, targetUnit.x, targetUnit.y - 20, `-${dealt}`, targetUnit.type === 'king' ? '#ff9b85' : '#ffd9a8', 0.65);
              sound.playSword();
            }
          }
        } else {
          const approach = Math.min(u.attackRange * 0.68, Math.max(12, dist - (targetUnit.collisionRadius || 6) - 2));
          movementGoalX = targetUnit.x - (dx / dist) * approach;
          movementGoalY = targetUnit.y - (dy / dist) * approach;
          dynamicMovementGoal = true;
          moveX = (dx / dist) * u.speed;
          moveY = (dy / dist) * u.speed;
          moving = true;
        }
      } else if (u.team === 'enemy' && targetBuilding) {
        const bc = getBuildingCenter(targetBuilding);
        const halfW = (targetBuilding.width * TILE_SIZE) * 0.5;
        const halfH = (targetBuilding.height * TILE_SIZE) * 0.5;
        const dx = bc.x - u.x;
        const dy = bc.y - u.y;
        const distToEdge = Math.max(0, Math.hypot(dx, dy) - Math.max(halfW, halfH) * 0.85);
        u.facing = dx >= 0 ? 1 : -1;

        if (distToEdge <= u.attackRange) {
          if (u.attackTimer <= 0) {
            u.attackTimer = u.attackCooldown;
            u.attackAnimTimer = 0.25;
            targetBuilding.hp -= u.damage;
            targetBuilding.hitFlash = 0.14;
            spawnParticles(particles, u.x + Math.sign(dx) * 8, u.y - 6, 4, '#d1c2a5', 30, 0.3, 2);
            spawnPopup(popups, bc.x + (Math.random() - 0.5) * 14, bc.y - 14, `-${u.damage}`, '#ff9b85', 0.65);
            sound.playHit();
            if (targetBuilding.type === 'keep') {
              game.shakeTimer = 0.12;
            }
          }
        } else {
          const d = Math.hypot(dx, dy) || 1;
          const edgeOffset = Math.max(halfW, halfH) * 0.85 + Math.max(8, u.attackRange * 0.7);
          movementGoalX = bc.x - (dx / d) * edgeOffset;
          movementGoalY = bc.y - (dy / d) * edgeOffset;
          moveX = (dx / d) * u.speed;
          moveY = (dy / d) * u.speed;
          moving = true;
        }
      } else if (u.targetX !== null && u.targetY !== null) {
        const dx = u.targetX - u.x;
        const dy = u.targetY - u.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
          moveX = (dx / dist) * u.speed;
          moveY = (dy / dist) * u.speed;
          movementGoalX = u.targetX;
          movementGoalY = u.targetY;
          moving = true;
        } else {
          u.targetX = null;
          u.targetY = null;
        }
      }
    }

    if (moving && movementGoalX !== null && movementGoalY !== null) {
      const speed = Math.hypot(moveX, moveY);
      const direction = steerAlongRoute(
        u,
        movementGoalX,
        movementGoalY,
        world,
        buildings,
        speed,
        dt,
        dynamicMovementGoal
      );
      moveX = direction.x;
      moveY = direction.y;
      lookAheadDistance = direction.lookAheadDistance;
      if (u.pathFailed) {
        if (!u.pathFailureNotified) {
          const now = game.time || 0;
          if (!game.movementWarningUntil || now >= game.movementWarningUntil) {
            game.notify('No reachable route to that destination.', 'warn', 2400);
            game.movementWarningUntil = now + 3;
          }
          u.pathFailureNotified = true;
        }
        u.targetX = null;
        u.targetY = null;
        u.targetUnitId = null;
        u.targetBuildingId = null;
        moving = false;
      }
    }

    const oldX = u.x;
    const oldY = u.y;
    if (moving) {
      moveWithAvoidance(u, moveX, moveY, dt, world, buildings, movementGrid, lookAheadDistance);
      if (Math.hypot(u.x - oldX, u.y - oldY) < 0.08) {
        u.stuckTimer += dt;
        u.stuckRetryTimer = Math.max(0, u.stuckRetryTimer - dt);
        if (u.stuckTimer >= 1.6 && u.stuckRetryTimer === 0 && movementGoalX !== null && movementGoalY !== null) {
          routeUnitTo(u, movementGoalX, movementGoalY, world, buildings);
          u.stuckTimer = 0;
          u.stuckRetryTimer = 0.45;
        }
      } else {
        u.stuckTimer = 0;
      }
    } else {
      u.moveVx = 0;
      u.moveVy = 0;
      u.stuckTimer = 0;
    }

    // Clamp to map bounds
    u.x = Math.max(10, Math.min(WORLD_WIDTH - 10, u.x));
    u.y = Math.max(14, Math.min(WORLD_HEIGHT - 10, u.y));

    const actuallyMoving = Math.hypot(u.x - oldX, u.y - oldY) > 0.05;
    if (Math.abs(u.moveVx || 0) > 2) u.facing = u.moveVx >= 0 ? 1 : -1;
    if (actuallyMoving) {
      u.animTimer += dt * 8.5;
      u.dustTimer -= dt;
      if (u.dustTimer <= 0) {
        u.dustTimer = 0.28 + Math.random() * 0.14;
        spawnDust(particles, u.x, u.y + 1);
      }
    } else {
      u.animTimer = 0;
    }
  }

  // Update arrows
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.progress += dt / p.duration;
    const target = units.find((u) => u.id === p.targetId && u.hp > 0);
    if (target) {
      p.targetX = target.x;
      p.targetY = target.y - 8;
    }
    p.x = p.startX + (p.targetX - p.startX) * p.progress;
    p.y = p.startY + (p.targetY - p.startY) * p.progress;

    if (p.progress >= 1) {
      if (target) {
        const isShielded =
          target.type === 'swordsman' ||
          target.type === 'elite_swordsman' ||
          target.type === 'royal_guard' ||
          target.type === 'raider';
        const dealt = computeMitigatedDamage(p.damage, target.defense || 0);
        target.hp -= dealt;
        target.hitFlash = 0.14;
        if (isShielded && Math.random() < 0.5) target.blockAnimTimer = 0.22;
        else target.hurtAnimTimer = 0.16;
        spawnParticles(particles, target.x, target.y - 8, 4, '#fff0c4', 28, 0.25, 1.5);
        spawnPopup(popups, target.x, target.y - 20, `-${dealt}`, p.team === 'player' ? '#f5dc8c' : '#ff9b85', 0.6);
        sound.playHit();
      }
      projectiles.splice(i, 1);
    }
  }
  if (ownsMovementGrid) movementGrid.finish();
}
