// Crownhold — Shared In-Game Artwork Reuse & Framing Helpers for UI Controllers
// Reuses the EXACT procedural Canvas sprites rendered in the game world for
// buildings, characters, worker professions, trees, deposits, and resources.
// Tightly auto-crops empty margins and translucent cast shadows so UI artwork
// stays large, recognizable, camera-independent, and crisp pixel-art.
// Pure Canvas API + vanilla JS. Safe to import in headless Node tests.

import { OUTLINE, applyAutoOutline, getRamp, makeArtCanvas, px } from './materials.js';

const DEFAULT_TRIM_ALPHA = 128; // ignores faint cast shadows (alpha ~60-112)

/**
 * Compute tight opaque bounding box of a Canvas sprite.
 * Ignores low-alpha cast shadows so icons frame the solid building/character silhouette.
 */
export function findContentBounds(source, trimAlpha = DEFAULT_TRIM_ALPHA) {
  if (!source || !source.width || !source.height) {
    return { sx: 0, sy: 0, sw: 1, sh: 1 };
  }
  const w = source.width;
  const h = source.height;
  let data = null;
  try {
    const ctx = source.getContext('2d');
    if (ctx && typeof ctx.getImageData === 'function') {
      data = ctx.getImageData(0, 0, w, h).data;
    }
  } catch {
    return { sx: 0, sy: 0, sw: w, sh: h };
  }
  if (!data) return { sx: 0, sy: 0, sw: w, sh: h };

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    const rowOff = y * w * 4;
    for (let x = 0; x < w; x++) {
      if (data[rowOff + x * 4 + 3] >= trimAlpha) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Fallback to any visible pixel if sprite is intentionally translucent
  if (maxX < minX || maxY < minY) {
    if (trimAlpha > 10) return findContentBounds(source, 10);
    return { sx: 0, sy: 0, sw: w, sh: h };
  }

  return {
    sx: minX,
    sy: minY,
    sw: Math.max(1, maxX - minX + 1),
    sh: Math.max(1, maxY - minY + 1),
  };
}

/**
 * Draw a sub-region of an actual game sprite cleanly into a target Canvas context,
 * preserving pixel-art crispness and exact aspect ratio without distortion.
 */
export function drawFramedSprite(ctx, source, x, y, size, opts = {}) {
  if (!ctx || !source) return false;
  const bounds = opts.bounds || findContentBounds(source, opts.trimAlpha ?? DEFAULT_TRIM_ALPHA);
  const pad = opts.padding ?? Math.max(1, Math.round(size * 0.04));
  const inner = Math.max(4, size - pad * 2);

  // Optional zoom/focus framing (e.g. zoom slightly onto tall buildings or character torso/head)
  let { sx, sy, sw, sh } = bounds;
  if (opts.focus === 'upper') {
    const newH = Math.max(1, Math.round(sh * 0.72));
    sh = newH;
  } else if (opts.focus === 'front') {
    const newH = Math.max(1, Math.round(sh * 0.85));
    sy = bounds.sy + (bounds.sh - newH);
    sh = newH;
  } else if (opts.crop && typeof opts.crop === 'object') {
    sx = Math.round(source.width * (opts.crop.x ?? 0));
    sy = Math.round(source.height * (opts.crop.y ?? 0));
    sw = Math.max(1, Math.round(source.width * (opts.crop.w ?? 1)));
    sh = Math.max(1, Math.round(source.height * (opts.crop.h ?? 1)));
  }

  const scale = Math.min(inner / sw, inner / sh) * (opts.scaleBoost ?? 1);
  const drawW = Math.round(sw * scale);
  const drawH = Math.round(sh * scale);
  const dx = Math.round(x + (size - drawW) * 0.5);
  const dy =
    opts.alignY === 'bottom'
      ? Math.round(y + size - pad - drawH)
      : Math.round(y + (size - drawH) * 0.5);

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, sx, sy, sw, sh, dx, dy, drawW, drawH);
  ctx.imageSmoothingEnabled = prevSmooth;
  return true;
}

/**
 * Create a cached square offscreen canvas containing a framed copy of an in-game sprite.
 */
export function frameSpriteToCanvas(source, outSize = 96, opts = {}) {
  const { c, ctx } = makeArtCanvas(outSize, outSize);
  drawFramedSprite(ctx, source, 0, 0, outSize, opts);
  return c;
}

/**
 * Resolve the actual in-game building canvas sprite for a given building type.
 */
export function getBuildingSourceSprite(sprites, type, variant = 0) {
  if (!sprites) return null;
  if (type === 'wall') {
    return (sprites.walls && sprites.walls[10]) || (sprites.walls && sprites.walls[0]) || null;
  }
  if (type === 'farm') {
    return (sprites.buildings && (sprites.buildings.farmRipe || sprites.buildings.farmGrowing)) || null;
  }
  if (
    variant > 0 &&
    sprites.buildingVariants &&
    sprites.buildingVariants[type] &&
    sprites.buildingVariants[type][variant]
  ) {
    return sprites.buildingVariants[type][variant];
  }
  return (sprites.buildings && sprites.buildings[type]) || null;
}

/**
 * Resolve the actual in-game unit or worker profession sprite canvas.
 */
export function getUnitSourceSprite(sprites, type, pose = 'idle0') {
  if (!sprites) return null;
  // Worker professions (actual in-game sprites!)
  const profMap = {
    woodcutter_unit: 'woodcutter',
    miner_unit: 'quarry',
    gold_miner_unit: 'gold_mine',
    builder_unit: 'builder',
    farmer_unit: 'farm',
  };
  if (profMap[type] && sprites.workers && sprites.workers.professions) {
    const set = sprites.workers.professions[profMap[type]];
    if (set && set[0]) return set[0][pose] || set[0].idle0 || null;
  }
  if (type === 'worker') {
    return (sprites.workers && sprites.workers[0] && (sprites.workers[0][pose] || sprites.workers[0].idle0)) || null;
  }
  if (sprites.units && sprites.units[type] && sprites.units[type][0]) {
    return sprites.units[type][0][pose] || sprites.units[type][0].idle0 || null;
  }
  return null;
}

/**
 * Resolve the actual in-game world resource deposit sprite canvas.
 */
export function getNodeSourceSprite(sprites, nodeType) {
  if (!sprites) return null;
  if (nodeType === 'tree' || nodeType === 'wood') {
    return (sprites.trees && sprites.trees[0]) || null;
  }
  if (nodeType === 'rock' || nodeType === 'stone' || nodeType === 'depositStone') {
    return (sprites.rocks && sprites.rocks[0]) || null;
  }
  if (nodeType === 'gold' || nodeType === 'goldDeposit' || nodeType === 'depositGold') {
    return sprites.goldDeposit || null;
  }
  return null;
}

/**
 * Draw crisp resource icon matching the EXACT in-game carried bundle & world material ramps
 * (log stack for wood, real stone outcrop for stone, golden wheat sheaf for food, gold ore/coin for gold).
 */
export function renderResourceCanvas(sprites, resourceType, outSize = 64) {
  if (resourceType === 'stone') {
    const rock = getNodeSourceSprite(sprites, 'rock');
    if (rock) return frameSpriteToCanvas(rock, outSize, { padding: 3 });
  }

  const { c, ctx } = makeArtCanvas(32, 32);
  const wood = getRamp('wood');
  const plank = getRamp('plankLight');
  const gold = getRamp('gold');
  const wheat = getRamp('wheat');
  const red = getRamp('fabricRed');
  const dark = getRamp('darkStone');

  if (resourceType === 'wood') {
    // Stacked timber logs matching in-game woodcutter yard & worker carry bundle
    // Bottom-left log
    px(ctx, 4, 15, 22, 9, wood[2]);
    px(ctx, 4, 15, 22, 3, wood[4]);
    px(ctx, 4, 21, 22, 3, wood[1]);
    px(ctx, 22, 16, 5, 7, plank[5]);
    px(ctx, 23, 18, 3, 3, wood[3]);
    // Bottom-right / top stacked log
    px(ctx, 7, 8, 21, 9, wood[3]);
    px(ctx, 7, 8, 21, 3, wood[5]);
    px(ctx, 7, 14, 21, 3, wood[1]);
    px(ctx, 24, 9, 5, 7, plank[5]);
    px(ctx, 25, 11, 3, 3, wood[3]);
    // Cut bark notches
    px(ctx, 11, 10, 4, 1, wood[1]);
    px(ctx, 14, 18, 5, 1, wood[1]);
    // Bind strap
    px(ctx, 12, 8, 2, 16, getRamp('leather')[2]);
    const outlined = applyAutoOutline(c, OUTLINE);
    return frameSpriteToCanvas(outlined, outSize, { padding: 2, trimAlpha: 20 });
  }

  if (resourceType === 'gold') {
    // Gleaming gold ore nuggets & coin stack matching in-game gold mine & carry bundle
    px(ctx, 5, 16, 12, 9, gold[2]);
    px(ctx, 6, 14, 10, 5, gold[4]);
    px(ctx, 7, 13, 6, 3, gold[5]);
    px(ctx, 14, 17, 12, 8, gold[2]);
    px(ctx, 15, 15, 10, 5, gold[4]);
    px(ctx, 16, 14, 5, 3, gold[6]);
    // Top crown nugget
    px(ctx, 10, 8, 12, 9, gold[3]);
    px(ctx, 11, 7, 9, 5, gold[5]);
    px(ctx, 12, 8, 4, 3, gold[6]);
    // Dark granite host specks (matches gold mine veins!)
    px(ctx, 6, 22, 4, 3, dark[2]);
    px(ctx, 21, 22, 4, 3, dark[2]);
    const outlined = applyAutoOutline(c, OUTLINE);
    return frameSpriteToCanvas(outlined, outSize, { padding: 2, trimAlpha: 20 });
  }

  if (resourceType === 'food') {
    // Golden wheat sheaf tied with crimson ribbon matching in-game ripe farm crop rows
    for (const sx of [9, 13, 17, 21]) {
      px(ctx, sx, 9, 3, 16, wheat[2]);
      px(ctx, sx, 6, 3, 10, wheat[4]);
      px(ctx, sx + 1, 4, 2, 7, wheat[5]);
    }
    px(ctx, 6, 12, 3, 12, wheat[1]);
    px(ctx, 23, 12, 3, 12, wheat[2]);
    // Crimson tie band
    px(ctx, 9, 18, 14, 4, red[3]);
    px(ctx, 9, 18, 14, 1, red[5]);
    // Specular kernel highlights
    px(ctx, 10, 6, 1, 3, wheat[6]);
    px(ctx, 18, 5, 1, 3, wheat[6]);
    const outlined = applyAutoOutline(c, OUTLINE);
    return frameSpriteToCanvas(outlined, outSize, { padding: 2, trimAlpha: 20 });
  }

  return c;
}

// ============================================================
// PUBLIC REUSABLE RENDERING API (usable directly on any Canvas)
// ============================================================

export function renderBuildingIcon(ctx, sprites, type, x, y, size, opts = {}) {
  const src = getBuildingSourceSprite(sprites, type, opts.variant || 0);
  if (!src) return false;
  return drawFramedSprite(ctx, src, x, y, size, { padding: Math.round(size * 0.04), alignY: 'bottom', ...opts });
}

export function renderUnitIcon(ctx, sprites, type, x, y, size, opts = {}) {
  const src = getUnitSourceSprite(sprites, type, opts.pose || 'idle0');
  if (!src) return false;
  return drawFramedSprite(ctx, src, x, y, size, { padding: Math.round(size * 0.04), alignY: 'bottom', ...opts });
}

export function renderNodeIcon(ctx, sprites, nodeType, x, y, size, opts = {}) {
  const src = getNodeSourceSprite(sprites, nodeType);
  if (!src) return false;
  return drawFramedSprite(ctx, src, x, y, size, { padding: Math.round(size * 0.04), alignY: 'bottom', ...opts });
}

export function renderResourceIcon(ctx, sprites, resourceType, x, y, size) {
  const src = renderResourceCanvas(sprites, resourceType, Math.max(32, Math.round(size)));
  if (!src) return false;
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, x, y, size, size);
  ctx.imageSmoothingEnabled = prevSmooth;
  return true;
}

// ============================================================
// GENERATE CRISP CACHED DATA-URL ARTWORK FOR DOM UI CONTROLLERS
// ============================================================

const BUILDING_ICON_TYPES = [
  'keep',
  'house',
  'woodcutter',
  'quarry',
  'gold_mine',
  'stockpile',
  'granary',
  'market',
  'farm',
  'barracks',
  'watchtower',
  'wall',
];

const UNIT_ICON_TYPES = [
  'king',
  'royal_guard',
  'swordsman',
  'elite_swordsman',
  'archer',
  'raider',
  'bandit_archer',
  'worker',
  'woodcutter_unit',
  'miner_unit',
  'gold_miner_unit',
  'builder_unit',
  'farmer_unit',
];

export function createUIArtworkIcons(sprites) {
  const out = {};

  // 1. ALL 12 actual in-game building sprites, tightly cropped & crisp
  for (const type of BUILDING_ICON_TYPES) {
    const src = getBuildingSourceSprite(sprites, type, 0);
    if (!src) continue;
    const opts = {
      padding: 4,
      alignY: type === 'farm' || type === 'stockpile' ? 'center' : 'bottom',
      trimAlpha: type === 'wall' ? 80 : DEFAULT_TRIM_ALPHA,
    };
    out[type] = frameSpriteToCanvas(src, 96, opts).toDataURL();
  }

  // 2. ALL actual in-game characters & worker professions
  for (const type of UNIT_ICON_TYPES) {
    const src = getUnitSourceSprite(sprites, type, 'idle0');
    if (!src) continue;
    out[type] = frameSpriteToCanvas(src, 80, {
      padding: 3,
      alignY: 'bottom',
      trimAlpha: DEFAULT_TRIM_ALPHA,
    }).toDataURL();
  }

  // 3. Actual world resource deposits (trees, stone outcrops, gold deposits)
  const treeSrc = getNodeSourceSprite(sprites, 'tree');
  if (treeSrc) out.tree = frameSpriteToCanvas(treeSrc, 80, { padding: 3, alignY: 'bottom' }).toDataURL();
  const rockSrc = getNodeSourceSprite(sprites, 'rock');
  if (rockSrc) out.depositStone = frameSpriteToCanvas(rockSrc, 80, { padding: 3, alignY: 'center' }).toDataURL();
  const goldDepSrc = getNodeSourceSprite(sprites, 'gold');
  if (goldDepSrc) out.depositGold = frameSpriteToCanvas(goldDepSrc, 80, { padding: 3, alignY: 'center' }).toDataURL();

  // 4. Unified in-game resource artwork (logs, real stone, wheat sheaf, gold ore)
  for (const res of ['wood', 'stone', 'food', 'gold']) {
    out[res] = renderResourceCanvas(sprites, res, 64).toDataURL();
  }

  // 5. Reuse actual in-game sprites for navigation & Keep shortcut
  if (out.keep) {
    out.home = out.keep;
    out.kingdom = out.keep;
  }

  return out;
}

/**
 * Helper to fetch a live variant-matched building icon data-URL (for placement rotate button etc.).
 */
export function getBuildingVariantIconUrl(sprites, type, variant = 0) {
  const src = getBuildingSourceSprite(sprites, type, variant);
  if (!src) return (sprites && sprites.icons && sprites.icons[type]) || '';
  return frameSpriteToCanvas(src, 96, { padding: 4, alignY: type === 'farm' || type === 'stockpile' ? 'center' : 'bottom' }).toDataURL();
}
