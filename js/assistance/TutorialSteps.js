// Crownhold — Reusable Tutorial Step Definitions & World Target Finders
// Only teaches mechanics that are actually implemented in Crownhold.

import { BUILDING_DEFS, TERRAIN, TILE_SIZE } from '../config.js';

/**
 * Find the closest valid tile where `buildingType` can legally be placed near the Keep.
 * Returns { tx, ty, w, h, x, y } in tile & world coordinates, or null.
 */
export function findBestPlacementTile(game, buildingType) {
  const def = BUILDING_DEFS[buildingType];
  if (!def || !game || !game.world) return null;
  const world = game.world;
  const keepCenter = world.getKeepWorldCenter(game.buildings || []);
  const ktx = Math.floor(keepCenter.x / TILE_SIZE);
  const kty = Math.floor(keepCenter.y / TILE_SIZE);

  let best = null;
  let bestScore = Infinity;

  for (let ty = 0; ty <= world.rows - def.height; ty++) {
    for (let tx = 0; tx <= world.cols - def.width; tx++) {
      // Check placement legality without blocking on affordability here
      const check = world.canPlaceBuilding(def, tx, ty, game.buildings || [], null);
      if (!check.ok) continue;
      const cx = tx + def.width * 0.5;
      const cy = ty + def.height * 0.5;
      const dist = Math.hypot(cx - ktx, cy - kty);
      // Prefer tiles with higher resource deposit count when applicable
      const depositBonus = (check.count || 0) * 0.35;
      const score = dist - depositBonus;
      if (score < bestScore) {
        bestScore = score;
        best = {
          tx,
          ty,
          w: def.width,
          h: def.height,
          x: cx * TILE_SIZE,
          y: cy * TILE_SIZE,
        };
      }
    }
  }
  return best;
}

/**
 * Find the closest natural resource deposit tile of `terrainType` near the Keep.
 */
export function findNearestDepositTile(game, terrainType) {
  if (!game || !game.world) return null;
  const world = game.world;
  const keepCenter = world.getKeepWorldCenter(game.buildings || []);
  const ktx = Math.floor(keepCenter.x / TILE_SIZE);
  const kty = Math.floor(keepCenter.y / TILE_SIZE);

  let best = null;
  let bestDist = Infinity;
  for (let ty = 0; ty < world.rows; ty++) {
    for (let tx = 0; tx < world.cols; tx++) {
      if (world.getTile(tx, ty) !== terrainType) continue;
      if (typeof world.getDepositReserve === 'function' && world.getDepositReserve(tx, ty) <= 0) continue;
      const d = Math.hypot(tx + 0.5 - ktx, ty + 0.5 - kty);
      if (d < bestDist) {
        bestDist = d;
        best = {
          tx,
          ty,
          w: 1,
          h: 1,
          x: (tx + 0.5) * TILE_SIZE,
          y: (ty + 0.5) * TILE_SIZE,
        };
      }
    }
  }
  return best;
}

export function getKeepTarget(game) {
  const keep = (game.buildings || []).find((b) => b.type === 'keep' && b.hp > 0);
  if (!keep) return null;
  return {
    tx: keep.tx,
    ty: keep.ty,
    w: keep.width,
    h: keep.height,
    x: (keep.tx + keep.width * 0.5) * TILE_SIZE,
    y: (keep.ty + keep.height * 0.5) * TILE_SIZE,
  };
}

export function getKingOrSoldierTarget(game) {
  const units = game.units || [];
  const king = units.find((u) => u.type === 'king' && u.hp > 0);
  const u = king || units.find((o) => o.team === 'player' && o.hp > 0);
  if (!u) return null;
  return {
    tx: Math.floor(u.x / TILE_SIZE),
    ty: Math.floor(u.y / TILE_SIZE),
    w: 1,
    h: 1,
    x: u.x,
    y: u.y,
    entity: 'unit',
    entityId: u.id,
  };
}

export function getWorkerTarget(game) {
  const workers = game.workers || [];
  if (workers.length === 0) return null;
  const w = workers.find((o) => o.state === 'IDLE') || workers[0];
  return {
    tx: Math.floor(w.x / TILE_SIZE),
    ty: Math.floor(w.y / TILE_SIZE),
    w: 1,
    h: 1,
    x: w.x,
    y: w.y,
    entity: 'worker',
    entityId: w.id,
  };
}

/**
 * Tutorial Step class / factory for clean separation from rendering.
 * `mode`: 'continue' (informational step with Continue/Finish)
 *       | 'action'   (advances automatically on real gameplay event or prior completion)
 */
export function createTutorialSteps() {
  return [
    {
      id: 'welcome',
      mode: 'continue',
      icon: 'crown',
      titleKey: 'tut_step_welcome_title',
      descKey: 'tut_step_welcome_desc',
      uiSelector: null,
      pointerDir: 'none',
      placement: 'bottom',
      getWorldTarget: (game) => getKeepTarget(game),
      isSatisfied: () => false,
    },
    {
      id: 'resources',
      mode: 'action',
      icon: 'wood',
      titleKey: 'tut_step_resources_title',
      descKey: 'tut_step_resources_desc',
      uiSelector: '#hud-top .resource-strip',
      pointerDir: 'up',
      placement: 'top',
      getWorldTarget: (game) => findNearestDepositTile(game, TERRAIN.TREE),
      isSatisfied: (_game, h) => Boolean(h.inspectedResource || h.selectedDeposit),
    },
    {
      id: 'build_woodcutter',
      mode: 'action',
      icon: 'woodcutter',
      titleKey: 'tut_step_woodcutter_title',
      descKey: 'tut_step_woodcutter_desc',
      uiSelector: '[data-tab="build"]',
      pointerDir: 'down',
      placement: 'bottom',
      getWorldTarget: (game) => findBestPlacementTile(game, 'woodcutter'),
      isSatisfied: (game, h) =>
        Boolean(h.builtWoodcutter || (game.buildings || []).some((b) => b.type === 'woodcutter' && b.hp > 0)),
    },
    {
      id: 'manage_workers',
      mode: 'action',
      icon: 'worker',
      titleKey: 'tut_step_workers_title',
      descKey: 'tut_step_workers_desc',
      uiSelector: '[data-tab="workers"]',
      pointerDir: 'down',
      placement: 'bottom',
      getWorldTarget: (game) => getWorkerTarget(game),
      isSatisfied: (_game, h) => Boolean(h.selectedWorker || h.assignedWorker || h.openedWorkers),
    },
    {
      id: 'gather_store',
      mode: 'action',
      icon: 'stockpile',
      titleKey: 'tut_step_gather_title',
      descKey: 'tut_step_gather_desc',
      uiSelector: '[data-res="wood"]',
      pointerDir: 'up',
      placement: 'top',
      getWorldTarget: (game) => {
        const carrying = (game.workers || []).find((w) => w.carryingAmount > 0);
        if (carrying) {
          return {
            tx: Math.floor(carrying.x / TILE_SIZE),
            ty: Math.floor(carrying.y / TILE_SIZE),
            w: 1,
            h: 1,
            x: carrying.x,
            y: carrying.y,
          };
        }
        const hut = (game.buildings || []).find((b) => b.type === 'woodcutter' && b.hp > 0);
        if (hut) {
          return {
            tx: hut.tx,
            ty: hut.ty,
            w: hut.width,
            h: hut.height,
            x: (hut.tx + hut.width * 0.5) * TILE_SIZE,
            y: (hut.ty + hut.height * 0.5) * TILE_SIZE,
          };
        }
        return getKeepTarget(game);
      },
      isSatisfied: (game, h) =>
        Boolean(h.deliveredResource || (game.economy && Array.isArray(game.economy.deliveries) && game.economy.deliveries.length > 0)),
    },
    {
      id: 'expand_economy',
      mode: 'action',
      icon: 'quarry',
      titleKey: 'tut_step_expand_title',
      descKey: 'tut_step_expand_desc',
      uiSelector: '[data-tab="build"]',
      pointerDir: 'down',
      placement: 'bottom',
      getWorldTarget: (game) =>
        findNearestDepositTile(game, TERRAIN.ROCK) || findNearestDepositTile(game, TERRAIN.GOLD),
      isSatisfied: (game, h) =>
        Boolean(
          h.exploredEconomy ||
            h.builtQuarryOrMine ||
            (game.buildings || []).some((b) => (b.type === 'quarry' || b.type === 'gold_mine') && b.hp > 0)
        ),
    },
    {
      id: 'manage_kingdom',
      mode: 'action',
      icon: 'market',
      titleKey: 'tut_step_kingdom_title',
      descKey: 'tut_step_kingdom_desc',
      uiSelector: '[data-tab="kingdom"]',
      pointerDir: 'down',
      placement: 'bottom',
      getWorldTarget: (game) => {
        const market = (game.buildings || []).find((b) => b.type === 'market' && b.hp > 0);
        if (market) {
          return {
            tx: market.tx,
            ty: market.ty,
            w: market.width,
            h: market.height,
            x: (market.tx + market.width * 0.5) * TILE_SIZE,
            y: (market.ty + market.height * 0.5) * TILE_SIZE,
          };
        }
        const house = (game.buildings || []).find((b) => b.type === 'house' && b.hp > 0);
        if (house) {
          return {
            tx: house.tx,
            ty: house.ty,
            w: house.width,
            h: house.height,
            x: (house.tx + house.width * 0.5) * TILE_SIZE,
            y: (house.ty + house.height * 0.5) * TILE_SIZE,
          };
        }
        return getKeepTarget(game);
      },
      isSatisfied: (game, h) =>
        Boolean(
          h.exploredKingdom ||
            h.builtHouse ||
            h.tradedResource ||
            (game.buildings || []).filter((b) => b.type === 'house' && b.hp > 0).length >= 2 ||
            (game.buildings || []).some((b) => b.type === 'market' && b.hp > 0)
        ),
    },
    {
      id: 'protect_kingdom',
      mode: 'action',
      icon: 'attack',
      titleKey: 'tut_step_protect_title',
      descKey: 'tut_step_protect_desc',
      uiSelector: '[data-tab="army"]',
      pointerDir: 'down',
      placement: 'bottom',
      getWorldTarget: (game) => getKingOrSoldierTarget(game),
      isSatisfied: (_game, h) => Boolean(h.commandedSoldier),
    },
    {
      id: 'ready',
      mode: 'continue',
      icon: 'advisor',
      titleKey: 'tut_step_ready_title',
      descKey: 'tut_step_ready_desc',
      uiSelector: '#advisor-panel',
      pointerDir: 'up',
      placement: 'top',
      getWorldTarget: () => null,
      isSatisfied: () => false,
    },
  ];
}
