// Crownhold — Buildings System (Construction, Production, Defense, Training)

import { BUILDING_DEFS, CONSTRUCTION_STAGES, TILE_SIZE, UNIT_DEFS, WORKER_CONFIG, getWorkerEfficiency } from './config.js';
import { spawnArrow, spawnParticles, spawnPopup, spawnSmoke } from './entities.js';
import { countWorkersOnBuilding, createWorker, releaseWorkerTask } from './workers.js';
import { WorkplaceManager } from './economy.js';
import { CollisionSystem, NavigationSystem } from './sim/core.js';
import { ReservationSystem } from './sim/interactions.js';
import { sound } from './audio.js';

let nextBuildingId = 1;

export function resetBuildingIds() {
  nextBuildingId = 1;
}

export function createBuilding(type, tx, ty, built = true) {
  const def = BUILDING_DEFS[type];
  return {
    id: `b_${nextBuildingId++}`,
    type,
    name: def.name,
    tx,
    ty,
    width: def.width,
    height: def.height,
    hp: built ? def.maxHp : Math.max(25, Math.round(def.maxHp * 0.2)),
    maxHp: def.maxHp,
    built,
    buildProgress: built ? def.buildTime : 0,
    buildTime: def.buildTime,
    incomeTimer: Math.random() * 1.5,
    resourceTimer: Math.random() * 2.0,
    attackTimer: 0,
    smokeTimer: 0.4 + Math.random() * 0.8,
    trainQueue: [],
    trainProgress: 0,
    hitFlash: 0,
    level: 1,
    farmRipe: false,
    repairRequested: false,
    repairSmokeTimer: 0.6 + Math.random() * 0.6,
    prodBuffer: 0,
    readyOutput: 0,
    econWarning: null,
    resourceLevel: 'Good',
    productionRatePerMin: 0,
  };
}

export function getConstructionStage(b) {
  const ratio = Math.max(0, Math.min(1, b.buildProgress / Math.max(0.01, b.buildTime)));
  for (let i = 0; i < CONSTRUCTION_STAGES.length; i++) {
    if (ratio <= CONSTRUCTION_STAGES[i].max) {
      return { index: i, label: CONSTRUCTION_STAGES[i].label, pct: Math.round(ratio * 100) };
    }
  }
  return { index: Math.max(0, CONSTRUCTION_STAGES.length - 1), label: 'Finishing', pct: 100 };
}

export function computeRepairCost(b) {
  const def = BUILDING_DEFS[b.type];
  const dmgRatio = Math.max(0.05, 1 - b.hp / b.maxHp);
  const mat = def.material || 'mixed';
  const baseW = def.cost.wood || 40;
  const baseS = def.cost.stone || 40;
  if (mat === 'wood') {
    return { wood: Math.max(6, Math.round(dmgRatio * baseW * 0.65)), stone: 0, food: 0, gold: 0 };
  }
  if (mat === 'stone') {
    return { wood: 0, stone: Math.max(8, Math.round(dmgRatio * baseS * 0.6)), food: 0, gold: 0 };
  }
  return {
    wood: Math.max(5, Math.round(dmgRatio * baseW * 0.45)),
    stone: Math.max(5, Math.round(dmgRatio * baseS * 0.45)),
    food: 0,
    gold: 0,
  };
}

export function getBuildingCenter(b) {
  return {
    x: (b.tx + b.width / 2) * TILE_SIZE,
    y: (b.ty + b.height / 2) * TILE_SIZE,
  };
}

export function getWallMask(b, buildings) {
  const hasConnector = (tx, ty) => {
    for (let i = 0; i < buildings.length; i++) {
      const o = buildings[i];
      if (o.hp <= 0) continue;
      if (o.type !== 'wall' && o.type !== 'watchtower' && o.type !== 'keep') continue;
      if (tx >= o.tx && tx < o.tx + o.width && ty >= o.ty && ty < o.ty + o.height) {
        return true;
      }
    }
    return false;
  };
  let m = 0;
  if (hasConnector(b.tx, b.ty - 1)) m |= 1;
  if (hasConnector(b.tx + 1, b.ty)) m |= 2;
  if (hasConnector(b.tx, b.ty + 1)) m |= 4;
  if (hasConnector(b.tx - 1, b.ty)) m |= 8;
  return m;
}

export function getBuildingAtWorld(buildings, wx, wy) {
  // Check front-most (higher ty+height) first for natural overlap clicking
  const sorted = [...buildings].sort((a, b) => b.ty + b.height - (a.ty + a.height));
  for (let i = 0; i < sorted.length; i++) {
    const b = sorted[i];
    if (b.hp <= 0) continue;
    const x0 = b.tx * TILE_SIZE;
    const x1 = (b.tx + b.width) * TILE_SIZE;
    const y0 = b.ty * TILE_SIZE - (b.type === 'keep' ? 16 : b.type === 'watchtower' ? 18 : 6);
    const y1 = (b.ty + b.height) * TILE_SIZE;
    if (wx >= x0 && wx <= x1 && wy >= y0 && wy <= y1) {
      return b;
    }
  }
  return null;
}

export function computePopulationCap(buildings) {
  let cap = 0;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (!b.built || b.hp <= 0) continue;
    cap += BUILDING_DEFS[b.type].popBonus || 0;
  }
  return cap;
}

export function updateBuildings(game, dt) {
  const { buildings, units, projectiles, particles, popups, resources } = game;

  for (let i = buildings.length - 1; i >= 0; i--) {
    const b = buildings[i];
    if (b.hp <= 0) {
      const c = getBuildingCenter(b);
      spawnParticles(particles, c.x, c.y, 18, '#a19380', 48, 0.7, 3);
      spawnParticles(particles, c.x, c.y, 12, '#765031', 40, 0.65, 2);
      spawnSmoke(particles, c.x - 8, c.y - 4);
      spawnSmoke(particles, c.x + 8, c.y - 6);
      if (game.collapses) {
        const pieces = [];
        const pieceCount = b.width >= 3 ? 22 : b.width >= 2 ? 15 : 10;
        for (let p = 0; p < pieceCount; p++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 12 + Math.random() * 34;
          const kind = p % 3 === 0 ? 'stone' : p % 3 === 1 ? 'wood' : 'roof';
          pieces.push({
            x: c.x + (Math.random() - 0.5) * b.width * TILE_SIZE * 0.7,
            y: c.y + (Math.random() - 0.5) * b.height * TILE_SIZE * 0.55 - 8,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed * 0.5 - (18 + Math.random() * 28),
            z: 4 + Math.random() * 14,
            vz: 24 + Math.random() * 34,
            w: kind === 'wood' ? 5 + Math.floor(Math.random() * 4) : 3 + Math.floor(Math.random() * 4),
            h: kind === 'wood' ? 2 : 3 + Math.floor(Math.random() * 2),
            kind,
            rot: (Math.random() - 0.5) * 0.4,
            vrot: (Math.random() - 0.5) * 3.5,
          });
        }
        game.collapses.push({
          type: b.type,
          x: c.x,
          y: c.y,
          w: b.width * TILE_SIZE,
          h: b.height * TILE_SIZE,
          life: 2.6,
          maxLife: 2.6,
          pieces,
        });
      }
      if (game.workers) {
        for (let w = 0; w < game.workers.length; w++) {
          if (game.workers[w].taskBuildingId === b.id) releaseWorkerTask(game.workers[w], game.world);
        }
        WorkplaceManager.clearBuildingWorkers(game, b.id);
      }
      ReservationSystem.releaseBuilding(game.world, b.id);
      if (game.selectedBuildingId === b.id) game.selectedBuildingId = null;
      buildings.splice(i, 1);
      NavigationSystem.invalidate(game.world);
      continue;
    }

    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);

    const def = BUILDING_DEFS[b.type];
    const center = getBuildingCenter(b);

    // Worker-driven staged construction progress
    if (!b.built) {
      const activeW = game.workers ? countWorkersOnBuilding(game.workers, b.id, true) : 1;
      const mult = getWorkerEfficiency(activeW);
      const prevStage = getConstructionStage(b).index;

      if (mult > 0) {
        b.buildProgress += dt * mult;
        const targetHp = Math.round(def.maxHp * (0.2 + 0.8 * Math.min(1, b.buildProgress / b.buildTime)));
        if (targetHp > b.hp) b.hp = targetHp;

        const nextStage = getConstructionStage(b).index;
        if (nextStage > prevStage && b.buildProgress < b.buildTime) {
          spawnParticles(particles, center.x, center.y, 10, '#e5d2ab', 30, 0.5, 2);
          spawnPopup(popups, center.x, center.y - 16, CONSTRUCTION_STAGES[nextStage].label, '#f2d98a', 0.9);
          sound.playBuild();
          game.uiDirty = true;
        }
      }

      if (b.buildProgress >= b.buildTime) {
        b.built = true;
        b.hp = def.maxHp;
        ReservationSystem.releaseBuilding(game.world, b.id);
        NavigationSystem.invalidate(game.world);
        spawnParticles(particles, center.x, center.y, 14, '#ecd082', 38, 0.55, 2);
        spawnPopup(popups, center.x, center.y - 18, `${b.name} complete!`, '#f5dc8c', 1.15);
        sound.playBuildComplete();
        game.stats.buildingsConstructed++;

        // Automatically assign 1 available worker to every newly finished workplace
        if (WorkplaceManager.isProductionBuilding(b) && game.workers) {
          const freeRes = WorkplaceManager.assignWorker(game, b);
          if (freeRes.ok && freeRes.worker) {
            if (game.notify) {
              game.notify(`${b.name} complete! ${freeRes.worker.name} assigned.`, 'good', 2600);
            }
          } else if (game.notify) {
            game.notify(`${b.name} complete — no free worker available!`, 'warn', 2800);
          }
        } else if (game.notify) {
          game.notify(`${b.name} construction complete!`, 'good', 2200);
        }
        game.uiDirty = true;
      }
      continue;
    }

    // Worker-driven building repair progress
    if (b.hp < b.maxHp) {
      const activeRepairW = game.workers ? countWorkersOnBuilding(game.workers, b.id, true) : 0;
      const repMult = getWorkerEfficiency(activeRepairW);
      if (repMult > 0) {
        const healRate = (b.maxHp * 0.14) * repMult;
        b.hp = Math.min(b.maxHp, b.hp + healRate * dt);
        if (b.hp >= b.maxHp) {
          b.hp = b.maxHp;
          b.repairRequested = false;
          spawnParticles(particles, center.x, center.y, 10, '#a6e88e', 30, 0.45, 2);
          spawnPopup(popups, center.x, center.y - 16, 'Repaired!', '#a6e88e', 1.0);
          sound.playBuildComplete();
          if (game.notify) game.notify(`${b.name} repaired!`, 'good', 1800);
          game.uiDirty = true;
        }
      }

      // Heavily damaged buildings (<40% HP) emit dark smoke/dust wisps
      if (b.hp < b.maxHp * 0.4) {
        b.repairSmokeTimer -= dt;
        if (b.repairSmokeTimer <= 0) {
          b.repairSmokeTimer = 0.65 + Math.random() * 0.5;
          spawnSmoke(particles, center.x + (Math.random() - 0.5) * 14, center.y - 8);
        }
      }
    }

    // Chimney smoke for cozy medieval House
    if (b.type === 'house') {
      b.smokeTimer -= dt;
      if (b.smokeTimer <= 0) {
        b.smokeTimer = 0.75 + Math.random() * 0.45;
        spawnSmoke(particles, b.tx * TILE_SIZE + 23, b.ty * TILE_SIZE - 8);
      }
    }

    // Free passive resource generation has been replaced by the worker-driven
    // EconomyManager (Woodcutter's Hut, Stone Quarry, Gold Mine, and Farm).

    // Watchtower automated defense arrows
    if (b.type === 'watchtower' && !game.isTitleMode) {
      b.attackTimer -= dt;
      if (b.attackTimer <= 0) {
        let nearest = null;
        let bestDist = def.attackRange;
        for (let u = 0; u < units.length; u++) {
          const unit = units[u];
          if (unit.team !== 'enemy' || unit.hp <= 0) continue;
          const d = Math.hypot(unit.x - center.x, unit.y - center.y);
          if (d <= bestDist) {
            bestDist = d;
            nearest = unit;
          }
        }
        if (nearest) {
          b.attackTimer = def.attackCooldown;
          spawnArrow(projectiles, center.x, center.y - 26, nearest, def.attackDamage, 'player', 235);
          sound.playBow();
        }
      }
    }

    // Keep worker recruitment queue
    if (b.type === 'keep' && b.trainQueue.length > 0 && !game.isTitleMode) {
      b.trainProgress += dt;
      if (b.trainProgress >= WORKER_CONFIG.trainTime) {
        b.trainProgress = 0;
        b.trainQueue.shift();
        const rawX = center.x + (Math.random() - 0.5) * 20;
        const rawY = (b.ty + b.height) * TILE_SIZE + 12;
        const safePt = CollisionSystem.findNearestFreePoint(game.world, buildings, rawX, rawY, 5, 72) || { x: rawX, y: rawY };
        game.workers.push(createWorker(safePt.x, safePt.y));
        spawnPopup(popups, safePt.x, safePt.y - 18, 'Worker ready!', '#f2d98a', 1.0);
        sound.playTrain();
        if (game.notify) game.notify('New worker recruited at Keep!', 'good', 1900);
        game.uiDirty = true;
      }
    }

    // Barracks training queue
    if (b.type === 'barracks' && b.trainQueue.length > 0 && !game.isTitleMode) {
      const nextType = b.trainQueue[0];
      const uDef = UNIT_DEFS[nextType];
      b.trainProgress += dt;
      if (b.trainProgress >= uDef.trainTime) {
        b.trainProgress = 0;
        b.trainQueue.shift();
        const rawX = center.x + (Math.random() - 0.5) * 18;
        const rawY = (b.ty + b.height) * TILE_SIZE + 12;
        const safePt = CollisionSystem.findNearestFreePoint(game.world, buildings, rawX, rawY, 5, 72) || { x: rawX, y: rawY };
        game.spawnPlayerUnit(nextType, safePt.x, safePt.y);
        spawnPopup(popups, safePt.x, safePt.y - 18, `${uDef.name} ready!`, '#a8d5ff', 1.0);
        sound.playTrain();
        if (game.notify) game.notify(`${uDef.name} recruited!`, 'good', 1800);
        game.uiDirty = true;
      }
    }
  }
}
