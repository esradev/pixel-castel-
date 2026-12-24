// Crownhold — 2x HD Procedural Pixel-Art Sprite & Icon Library
// Every tile is 64x64 internal art resolution mapped crisply onto 32x32 world tiles.

import {
  RAMPS,
  TILE_ART,
  applyAutoOutline,
  drawArchedWindow,
  drawCircle,
  drawDetailedBattlements,
  drawEllipse,
  drawFoliageClusters,
  drawPitchedRoof,
  drawStoneWall,
  drawTimberPlanks,
  makeCanvas,
  px,
  seeded,
} from './pixelArt.js';
import { createCharacterSprites } from './characterSprites.js';
import { createWorkerSprites } from './workerSprites.js';
import { createConstructionStages } from './constructionSprites.js';
import { createBiomeSprites } from './biomeSprites.js';
import { createEconomySprites } from './economySprites.js';
import { createBuildingSpriteBundle } from './art/buildingAssembler.js';
import { createExtraUIIcons } from './art/icons.js';
import {
  createUIArtworkIcons,
  renderBuildingIcon,
  renderNodeIcon,
  renderResourceIcon,
  renderUnitIcon,
} from './art/uiArt.js';

const R = RAMPS;

// ============================================================
// TERRAIN TILES (64x64 crisp art resolution)
// ============================================================
function createGrassTile(variant) {
  const { c, ctx } = makeCanvas(TILE_ART, TILE_ART);
  const rng = seeded(1000 + variant * 131);
  px(ctx, 0, 0, TILE_ART, TILE_ART, R.grass[2]);

  // Deliberate soft meadow shade clusters (no harsh random noise!)
  for (let i = 0; i < 14; i++) {
    const cx = Math.floor(rng() * (TILE_ART - 8)) + 4;
    const cy = Math.floor(rng() * (TILE_ART - 8)) + 4;
    const w = 5 + Math.floor(rng() * 8);
    const h = 3 + Math.floor(rng() * 4);
    px(ctx, cx, cy, w, h, rng() < 0.45 ? R.grass[3] : R.grass[1]);
    if (rng() < 0.4) px(ctx, cx + 1, cy, Math.max(2, w - 3), 1, R.grass[4]);
  }

  // Occasional subtle dry dirt patch
  if (variant === 4) {
    drawEllipse(ctx, 30, 34, 8, 5, R.dirt[2]);
    drawEllipse(ctx, 29, 33, 5, 3, R.dirt[3]);
    px(ctx, 24, 38, 3, 2, R.grass[1]);
  }

  // Handcrafted grass blade tufts
  const tuftCount = 6 + (variant % 4);
  for (let i = 0; i < tuftCount; i++) {
    const x = 4 + Math.floor(rng() * (TILE_ART - 10));
    const y = 6 + Math.floor(rng() * (TILE_ART - 10));
    px(ctx, x, y + 2, 1, 3, R.grass[0]);
    px(ctx, x + 1, y, 1, 5, R.grass[1]);
    px(ctx, x + 2, y + 1, 1, 4, R.grass[3]);
    px(ctx, x + 3, y + 2, 1, 3, R.grass[4]);
    px(ctx, x + 4, y + 3, 1, 2, R.grass[1]);
  }

  // Pastoral wildflower & clover clusters
  if (variant === 2 || variant === 3 || variant === 5) {
    const count = variant === 5 ? 4 : 2;
    for (let i = 0; i < count; i++) {
      const fx = 8 + Math.floor(rng() * (TILE_ART - 16));
      const fy = 10 + Math.floor(rng() * (TILE_ART - 16));
      const col = R.flower[(variant + i) % (variant === 5 ? 3 : 2)];
      px(ctx, fx, fy + 2, 2, 2, R.grass[0]);
      px(ctx, fx - 1, fy, 4, 2, col);
      px(ctx, fx, fy - 1, 2, 4, col);
      px(ctx, fx, fy, 1, 1, '#fff8de');
    }
  }
  return c;
}

function createRoadTile(mask) {
  // mask bits: N=1, E=2, S=4, W=8 (64x64)
  const { c, ctx } = makeCanvas(TILE_ART, TILE_ART);
  const rng = seeded(2100 + mask * 19);

  // Start with rich meadow grass base
  ctx.drawImage(createGrassTile(mask % 4), 0, 0);

  const pad = 11;
  const x0 = mask & 8 ? 0 : pad;
  const x1 = mask & 2 ? TILE_ART : TILE_ART - pad;
  const y0 = mask & 1 ? 0 : pad;
  const y1 = mask & 4 ? TILE_ART : TILE_ART - pad;

  // Uneven organic dirt edge rim
  px(ctx, x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4, R.dirt[0]);
  px(ctx, x0, y0, x1 - x0, y1 - y0, R.dirt[2]);

  // Inner sunlit worn track
  px(ctx, x0 + 2, y0 + 2, Math.max(4, x1 - x0 - 4), Math.max(4, y1 - y0 - 4), R.dirt[3]);

  // Soft uneven grass clumps creeping over road borders
  for (let i = 0; i < 16; i++) {
    if (!(mask & 1) && i < 4) {
      const gx = x0 + Math.floor(rng() * (x1 - x0 - 4));
      px(ctx, gx, y0 - 2, 5, 3, R.grass[1]);
      px(ctx, gx + 1, y0 - 3, 2, 2, R.grass[3]);
    }
    if (!(mask & 4) && i >= 4 && i < 8) {
      const gx = x0 + Math.floor(rng() * (x1 - x0 - 4));
      px(ctx, gx, y1 - 1, 5, 3, R.grass[1]);
    }
    if (!(mask & 8) && i >= 8 && i < 12) {
      const gy = y0 + Math.floor(rng() * (y1 - y0 - 4));
      px(ctx, x0 - 2, gy, 3, 5, R.grass[1]);
    }
    if (!(mask & 2) && i >= 12) {
      const gy = y0 + Math.floor(rng() * (y1 - y0 - 4));
      px(ctx, x1 - 1, gy, 3, 5, R.grass[1]);
    }
  }

  // Scattered flat cobblestones & wheel ruts
  for (let i = 0; i < 10; i++) {
    const sx = x0 + 4 + Math.floor(rng() * Math.max(4, x1 - x0 - 10));
    const sy = y0 + 4 + Math.floor(rng() * Math.max(4, y1 - y0 - 10));
    const sw = 3 + Math.floor(rng() * 4);
    const sh = 2 + Math.floor(rng() * 2);
    px(ctx, sx, sy, sw, sh, R.cobble[1]);
    px(ctx, sx, sy, sw - 1, 1, R.cobble[3]);
    px(ctx, sx + 1, sy + sh - 1, sw - 1, 1, R.cobble[0]);
  }

  // Subtle wagon wheel ruts on straight roads
  if ((mask & 10) === 10) {
    px(ctx, 0, 21, TILE_ART, 3, R.dirt[1]);
    px(ctx, 0, 41, TILE_ART, 3, R.dirt[1]);
  }
  if ((mask & 5) === 5) {
    px(ctx, 21, 0, 3, TILE_ART, R.dirt[1]);
    px(ctx, 41, 0, 3, TILE_ART, R.dirt[1]);
  }

  // Small pebbled highlights
  for (let i = 0; i < 18; i++) {
    const rx = x0 + 2 + Math.floor(rng() * Math.max(4, x1 - x0 - 4));
    const ry = y0 + 2 + Math.floor(rng() * Math.max(4, y1 - y0 - 4));
    px(ctx, rx, ry, 2, 1, rng() < 0.5 ? R.dirt[4] : R.dirt[1]);
  }
  return c;
}

function createWaterTile(frame) {
  const { c, ctx } = makeCanvas(TILE_ART, TILE_ART);
  px(ctx, 0, 0, TILE_ART, TILE_ART, R.water[2]);

  for (let y = 0; y < TILE_ART; y += 12) {
    const shift = ((y / 12) % 2) * 16 + frame * 8;
    // Deep water trough
    px(ctx, shift % TILE_ART, y + 3, 22, 3, R.water[1]);
    px(ctx, (shift + 30) % TILE_ART, y + 8, 16, 2, R.water[0]);
    // Sky reflection specular shimmer
    px(ctx, (shift + 8) % (TILE_ART - 10), y + 1, 10, 2, R.water[3]);
    px(ctx, (shift + 10) % (TILE_ART - 6), y + 1, 5, 1, R.water[4]);
    // Crisp white foam crest pixel
    if ((y + frame * 12) % 24 === 0) {
      px(ctx, (shift + 18) % (TILE_ART - 6), y + 5, 4, 1, R.water[5]);
    }
  }
  return c;
}

// ============================================================
// ENVIRONMENT: TREES (4 DISTINCT SPECIES), STUMP, ROCKS, PROPS
// ============================================================
function createTreeSprite(variant) {
  // 72x84 internal art -> drawn into ~36x42 world area
  const { c, ctx } = makeCanvas(72, 84);

  // Crisp stepped cast ground shadow
  drawEllipse(ctx, 40, 72, 22, 8, R.shadowCast);
  drawEllipse(ctx, 36, 72, 11, 4, R.shadowContact);

  if (variant === 0 || variant === 2) {
    // Lush Oak / Golden Autumn Oak
    const ramp = variant === 2 ? R.autumn : R.oak;
    // Gnarled root flares & ribbed bark trunk
    px(ctx, 30, 50, 12, 23, R.outline);
    px(ctx, 27, 68, 18, 5, R.outline);
    px(ctx, 31, 50, 10, 21, R.wood[2]);
    px(ctx, 31, 50, 4, 21, R.wood[3]);
    px(ctx, 32, 52, 2, 18, R.wood[4]); // sunlit bark strip
    px(ctx, 38, 50, 3, 21, R.wood[1]);
    // Bark ridge notches
    px(ctx, 34, 56, 2, 3, R.wood[0]);
    px(ctx, 36, 62, 2, 4, R.wood[0]);
    // Root toes
    px(ctx, 28, 69, 6, 3, R.wood[3]);
    px(ctx, 39, 69, 5, 3, R.wood[1]);

    const blobs =
      variant === 0
        ? [
            [36, 34, 18],
            [21, 38, 13],
            [51, 39, 13],
            [27, 23, 13],
            [45, 24, 13],
            [36, 17, 11],
          ]
        : [
            [36, 35, 16],
            [23, 39, 11],
            [49, 38, 12],
            [28, 25, 12],
            [44, 25, 11],
            [36, 19, 10],
          ];
    drawFoliageClusters(ctx, blobs, ramp, 50 + variant * 19);
  } else if (variant === 1) {
    // Tall Layered Mountain Pine
    px(ctx, 32, 58, 8, 15, R.outline);
    px(ctx, 33, 58, 3, 14, R.wood[3]);
    px(ctx, 36, 58, 3, 14, R.wood[1]);
    px(ctx, 31, 70, 10, 3, R.wood[2]);

    const tiers = [
      { y: 40, w: 44, h: 20 },
      { y: 26, w: 36, h: 19 },
      { y: 14, w: 28, h: 17 },
      { y: 4, w: 18, h: 15 },
    ];
    for (const t of tiers) {
      for (let r = 0; r < t.h; r++) {
        const p = (r + 1) / t.h;
        const jagged = r % 3 === 0 ? 2 : 0;
        const rw = Math.max(4, Math.round(t.w * p) + jagged);
        const lx = 36 - Math.floor(rw / 2);
        px(ctx, lx - 1, t.y + r, 1, 1, R.outline);
        px(ctx, lx + rw, t.y + r, 1, 1, R.outline);
        for (let x = 0; x < rw; x++) {
          const tx = x / Math.max(1, rw - 1);
          let col = R.pine[2];
          if (r >= t.h - 2) col = R.pine[0];
          else if (tx < 0.25) col = R.pine[4];
          else if (tx < 0.45) col = R.pine[3];
          else if (tx < 0.72) col = R.pine[2];
          else col = R.pine[1];
          // Individual bough shadow notch
          if (r > 3 && r < t.h - 2 && (x + r * 3) % 9 === 0) col = R.pine[0];
          px(ctx, lx + x, t.y + r, 1, 1, col);
        }
      }
      px(ctx, 35, t.y - 1, 2, 1, R.outline);
    }
  } else {
    // Tall Gnarled Woodland Oak / Mossy Tree
    px(ctx, 31, 48, 10, 25, R.outline);
    px(ctx, 32, 48, 4, 24, R.wood[3]);
    px(ctx, 36, 48, 4, 24, R.wood[1]);
    // Moss creeping up trunk
    px(ctx, 32, 62, 3, 8, R.moss[2]);
    px(ctx, 35, 65, 2, 6, R.moss[1]);
    const blobs = [
      [35, 31, 16],
      [22, 36, 11],
      [48, 35, 11],
      [26, 20, 11],
      [44, 21, 10],
      [35, 14, 10],
    ];
    drawFoliageClusters(ctx, blobs, R.oak, 88);
  }

  return c;
}

function createStumpSprite() {
  const { c, ctx } = makeCanvas(64, 64);
  drawEllipse(ctx, 34, 48, 14, 6, R.shadowCast);
  px(ctx, 21, 32, 22, 16, R.outline);
  px(ctx, 23, 38, 18, 9, R.wood[2]);
  px(ctx, 23, 38, 6, 9, R.wood[3]);
  px(ctx, 35, 38, 6, 9, R.wood[1]);
  // Cut top showing growth rings
  drawEllipse(ctx, 32, 35, 10, 5, R.wood[5]);
  drawEllipse(ctx, 32, 35, 7, 3.5, R.wood[4]);
  drawEllipse(ctx, 32, 35, 4, 2, R.wood[3]);
  // Tiny sprout regrowing
  px(ctx, 43, 40, 2, 5, R.moss[1]);
  px(ctx, 45, 38, 4, 3, R.oak[4]);
  // Chopped wood chips around stump
  px(ctx, 18, 46, 3, 2, R.wood[4]);
  px(ctx, 44, 47, 4, 2, R.wood[5]);
  return c;
}

function createRockSprite(variant = 0, depleted = false) {
  const { c, ctx } = makeCanvas(64, 64);
  if (depleted) {
    drawEllipse(ctx, 32, 44, 18, 7, R.shadowCast);
    const stones = [
      [16, 36, 14, 9],
      [33, 38, 15, 9],
      [25, 31, 11, 8],
    ];
    for (const [sx, sy, sw, sh] of stones) {
      px(ctx, sx, sy, sw, sh, R.outline);
      px(ctx, sx + 1, sy + 1, sw - 2, sh - 2, R.stone[3]);
      px(ctx, sx + 1, sy + 1, sw - 3, 2, R.stone[5]);
      px(ctx, sx + sw - 3, sy + 2, 2, sh - 3, R.stone[1]);
    }
    return c;
  }

  drawEllipse(ctx, 34, 48, 24, 9, R.shadowCast);
  // Multi-faceted irregular limestone outcrop
  const body = makeCanvas(64, 64);
  const b = body.ctx;
  if (variant === 0) {
    drawEllipse(b, 32, 36, 20, 14, R.stone[2]);
    drawEllipse(b, 28, 32, 16, 11, R.stone[3]);
    drawEllipse(b, 26, 27, 11, 7, R.stone[4]);
    drawEllipse(b, 24, 24, 7, 4, R.stone[5]);
    px(b, 20, 22, 5, 2, R.stone[6]);
    // Deep angular facet shadows & cracks
    px(b, 34, 24, 12, 18, R.stone[1]);
    px(b, 37, 29, 9, 14, R.stone[2]);
    px(b, 30, 24, 2, 15, R.outlineWarm);
    px(b, 20, 34, 11, 2, R.outlineWarm);
    px(b, 41, 31, 2, 12, R.outlineWarm);
    // Clinging moss & lichen
    px(b, 14, 40, 10, 5, R.moss[1]);
    px(b, 15, 39, 7, 3, R.moss[2]);
    px(b, 16, 39, 3, 1, R.moss[3]);
    px(b, 41, 41, 7, 4, R.moss[0]);
  } else {
    drawEllipse(b, 24, 39, 13, 10, R.stone[2]);
    drawEllipse(b, 22, 35, 10, 7, R.stone[4]);
    drawEllipse(b, 39, 34, 14, 13, R.stone[2]);
    drawEllipse(b, 36, 29, 10, 8, R.stone[4]);
    drawEllipse(b, 34, 25, 6, 4, R.stone[6]);
    px(b, 44, 28, 7, 14, R.stone[1]);
    px(b, 34, 30, 2, 14, R.outlineWarm);
    px(b, 28, 41, 10, 4, R.moss[1]);
    px(b, 29, 40, 6, 2, R.moss[2]);
  }
  ctx.drawImage(applyAutoOutline(body.c), 0, 0);
  return c;
}

// Atmospheric non-blocking environmental decorations
function createDecorations() {
  const signpost = (() => {
    const { c, ctx } = makeCanvas(32, 38);
    drawEllipse(ctx, 16, 32, 8, 3, R.shadowCast);
    px(ctx, 14, 8, 4, 25, R.outline);
    px(ctx, 15, 9, 2, 23, R.wood[3]);
    px(ctx, 6, 11, 20, 7, R.outline);
    px(ctx, 7, 12, 18, 5, R.wood[4]);
    px(ctx, 7, 12, 17, 1, R.wood[5]);
    px(ctx, 25, 12, 2, 5, R.outline);
    px(ctx, 26, 13, 2, 3, R.wood[4]);
    return c;
  })();

  const haystack = (() => {
    const { c, ctx } = makeCanvas(44, 38);
    drawEllipse(ctx, 23, 30, 17, 7, R.shadowCast);
    const body = makeCanvas(44, 38);
    const b = body.ctx;
    drawEllipse(b, 22, 22, 14, 10, R.thatch[1]);
    drawEllipse(b, 21, 19, 12, 8, R.thatch[2]);
    drawEllipse(b, 20, 16, 8, 6, R.thatch[3]);
    px(b, 16, 11, 6, 3, R.thatch[4]);
    // Straw strand strokes
    for (let x = 10; x < 34; x += 4) {
      px(b, x, 22 + (x % 3), 2, 6, R.thatch[0]);
      px(b, x + 1, 18 + (x % 2), 1, 5, R.thatch[4]);
    }
    ctx.drawImage(applyAutoOutline(body.c), 0, 0);
    return c;
  })();

  const barrels = (() => {
    const { c, ctx } = makeCanvas(40, 32);
    drawEllipse(ctx, 21, 26, 15, 5, R.shadowCast);
    // Wooden crate
    px(ctx, 18, 12, 15, 14, R.outline);
    drawTimberPlanks(ctx, 19, 13, 13, 12, false, 14);
    px(ctx, 19, 13, 13, 2, R.wood[4]);
    // Diagonal crate brace
    for (let i = 0; i < 10; i++) px(ctx, 20 + i, 14 + i, 2, 1, R.wood[1]);
    // Staved barrel in front-left
    px(ctx, 8, 13, 12, 14, R.outline);
    drawTimberPlanks(ctx, 9, 14, 10, 12, true, 12);
    px(ctx, 9, 16, 10, 2, R.iron[1]);
    px(ctx, 9, 22, 10, 2, R.iron[1]);
    drawEllipse(ctx, 14, 14, 5, 2, R.wood[4]);
    return c;
  })();

  const bush = (() => {
    const { c, ctx } = makeCanvas(40, 32);
    drawEllipse(ctx, 21, 25, 14, 5, R.shadowCast);
    drawFoliageClusters(
      ctx,
      [
        [20, 18, 8],
        [13, 20, 6],
        [27, 20, 6],
      ],
      R.oak,
      303
    );
    // Tiny red/gold woodland berries
    px(ctx, 15, 16, 2, 2, R.red[3]);
    px(ctx, 23, 18, 2, 2, R.red[3]);
    px(ctx, 19, 13, 2, 2, R.flower[1]);
    return c;
  })();

  const campfireLogs = (() => {
    const { c, ctx } = makeCanvas(36, 30);
    // Ring of hearth stones
    const stones = [
      [8, 17], [13, 21], [20, 21], [25, 17], [22, 12], [11, 12],
    ];
    for (const [sx, sy] of stones) {
      px(ctx, sx, sy, 5, 4, R.outline);
      px(ctx, sx + 1, sy + 1, 3, 2, R.stone[3]);
      px(ctx, sx + 1, sy + 1, 2, 1, R.stone[5]);
    }
    // Crossed firewood logs & ash center
    drawEllipse(ctx, 18, 17, 6, 3, '#2d221c');
    px(ctx, 11, 14, 14, 3, R.wood[1]);
    px(ctx, 12, 15, 12, 2, R.wood[3]);
    px(ctx, 14, 12, 8, 4, R.wood[2]);
    return c;
  })();

  return { signpost, haystack, barrels, bush, campfireLogs };
}

// ============================================================
// BUILDINGS (2x HD HANDCRAFTED ARCHITECTURE)
// ============================================================
function createKeepSprite() {
  // 3x3 world tiles = 96x96 -> 192x236 internal art
  const w = 192;
  const h = 236;
  const { c, ctx } = makeCanvas(w, h);
  const cx = 96;

  // Massive directional cast shadow bottom-right
  ctx.fillStyle = R.shadowCast;
  ctx.fillRect(24, 196, 158, 34);
  ctx.fillRect(36, 224, 134, 10);

  // Outer foundation plinth & moss
  drawStoneWall(ctx, 14, 184, 164, 36, 101, { rowH: 7, mossBottom: 14 });
  px(ctx, 13, 183, 166, 2, R.outline);
  px(ctx, 13, 220, 166, 2, R.outline);

  // Curtain stone walls connecting outer corner bastions
  drawStoneWall(ctx, 36, 144, 120, 48, 102, { rowH: 6, mossBottom: 6 });
  drawDetailedBattlements(ctx, 36, 132, 120, 10, 1);

  // Grand central cylindrical stone donjon tower
  drawStoneWall(ctx, cx - 38, 86, 76, 98, 103, { rowH: 6, cylindrical: true });
  // Decorative stone & terracotta belt course
  px(ctx, cx - 40, 114, 80, 5, R.outline);
  px(ctx, cx - 39, 115, 78, 3, R.roof[2]);
  px(ctx, cx - 39, 115, 36, 1, R.roof[4]);

  // Projecting upper parapet gallery with machicolations
  px(ctx, cx - 44, 80, 88, 7, R.outline);
  drawStoneWall(ctx, cx - 43, 81, 86, 5, 104, { rowH: 5, cylindrical: true });
  drawDetailedBattlements(ctx, cx - 42, 70, 84, 10, 3);

  // Soaring copper-terracotta conical spire roof
  drawPitchedRoof(ctx, cx, 26, 6, 82, 48, R.roof, 105);

  // Four grand foreground/flanking corner turrets
  for (const tx of [28, 164]) {
    drawStoneWall(ctx, tx - 17, 110, 34, 96, 110 + tx, { rowH: 6, cylindrical: true, mossBottom: 14 });
    px(ctx, tx - 19, 106, 38, 6, R.outline);
    drawDetailedBattlements(ctx, tx - 18, 96, 36, 10, tx);
    drawArchedWindow(ctx, tx - 4, 128, 8, 12, false);
    drawArchedWindow(ctx, tx - 4, 158, 8, 11, false);
  }

  // Front twin gatehouse bastions flanking the portcullis
  for (const gx of [cx - 28, cx + 28]) {
    drawStoneWall(ctx, gx - 11, 146, 22, 70, 130 + gx, { rowH: 6, cylindrical: true, mossBottom: 10 });
    drawDetailedBattlements(ctx, gx - 12, 136, 24, 9, gx);
  }

  // Monumental arched oak portcullis gate
  px(ctx, cx - 18, 174, 36, 44, R.outline);
  px(ctx, cx - 14, 168, 28, 8, R.outline);
  drawStoneWall(ctx, cx - 16, 175, 32, 41, 140, { rowH: 6 });
  // Dark arched opening
  px(ctx, cx - 12, 179, 24, 37, R.outline);
  px(ctx, cx - 10, 175, 20, 6, R.outline);
  // Heavy iron-studded oak double doors
  drawTimberPlanks(ctx, cx - 10, 182, 20, 34, true, 141);
  px(ctx, cx - 1, 182, 2, 34, R.outline);
  // Iron strap hinges & rings
  for (const hy of [190, 204]) {
    px(ctx, cx - 10, hy, 20, 2, R.iron[1]);
    px(ctx, cx - 10, hy, 18, 1, R.iron[3]);
  }
  // Raised iron portcullis teeth peeking across upper arch
  for (let px0 = cx - 9; px0 <= cx + 8; px0 += 4) {
    px(ctx, px0, 176, 2, 14, R.iron[2]);
    px(ctx, px0, 176, 1, 14, R.iron[3]);
  }
  px(ctx, cx - 10, 181, 20, 2, R.iron[1]);

  // Keep casement windows (warm glowing royal hall)
  drawArchedWindow(ctx, cx - 6, 92, 12, 16, true);
  drawArchedWindow(ctx, cx - 24, 96, 8, 11, false);
  drawArchedWindow(ctx, cx + 16, 96, 8, 11, false);
  drawArchedWindow(ctx, cx - 6, 128, 12, 16, true);

  // Hanging royal kingdom tapestries flanking gate
  for (const bx of [cx - 36, cx + 26]) {
    px(ctx, bx, 152, 11, 24, R.outline);
    px(ctx, bx + 1, 153, 9, 20, R.blue[2]);
    px(ctx, bx + 1, 153, 4, 20, R.blue[3]);
    px(ctx, bx + 4, 155, 3, 15, R.gold[3]);
    px(ctx, bx + 2, 160, 7, 3, R.gold[3]);
    px(ctx, bx + 1, 173, 9, 2, R.gold[2]);
  }

  // Entrance courtyard barrel & crate props
  px(ctx, cx - 26, 202, 10, 13, R.outline);
  drawTimberPlanks(ctx, cx - 25, 203, 8, 11, true, 151);
  px(ctx, cx - 25, 206, 8, 1, R.iron[1]);
  px(ctx, cx - 25, 211, 8, 1, R.iron[1]);

  px(ctx, cx + 18, 204, 11, 11, R.outline);
  drawTimberPlanks(ctx, cx + 19, 205, 9, 9, false, 152);

  // Wall-mounted iron torch sconces (flames animated in renderer!)
  for (const sx of [cx - 16, cx + 14]) {
    px(ctx, sx, 186, 3, 8, R.iron[1]);
    px(ctx, sx - 1, 185, 5, 2, R.iron[3]);
  }

  // Royal flagpole spire mast
  px(ctx, cx - 2, 4, 4, 24, R.outline);
  px(ctx, cx - 1, 5, 2, 22, R.steel[4]);
  px(ctx, cx - 2, 2, 4, 3, R.gold[4]);

  return c;
}

function createWatchtowerSprite() {
  // 1x1 world tile -> 72x128 internal art
  const w = 72;
  const h = 128;
  const { c, ctx } = makeCanvas(w, h);
  const cx = 36;

  ctx.fillStyle = R.shadowCast;
  ctx.fillRect(14, 100, 52, 22);

  // Mossy plinth
  drawStoneWall(ctx, 16, 98, 40, 20, 201, { rowH: 6, cylindrical: true, mossBottom: 10 });
  px(ctx, 15, 97, 42, 2, R.outline);
  px(ctx, 15, 118, 42, 2, R.outline);

  // Lower stone shaft
  drawStoneWall(ctx, cx - 18, 62, 36, 36, 202, { rowH: 6, cylindrical: true });

  // Timber hoarding platform with angled support beams
  px(ctx, cx - 24, 58, 48, 7, R.outline);
  drawTimberPlanks(ctx, cx - 23, 59, 46, 5, false, 203);
  for (const sx of [cx - 19, cx - 7, cx + 5, cx + 17]) {
    px(ctx, sx, 64, 3, 7, R.outline);
    px(ctx, sx + 1, 64, 1, 6, R.wood[3]);
  }

  // Upper watch gallery
  drawStoneWall(ctx, cx - 22, 42, 44, 17, 204, { rowH: 6, cylindrical: true });
  drawDetailedBattlements(ctx, cx - 23, 33, 46, 9, 5);

  // Gleaming copper conical roof
  drawPitchedRoof(ctx, cx, 12, 4, 48, 25, R.roof, 205);

  // Arched wooden door with iron strap hinges & ladder hint
  px(ctx, cx - 6, 98, 12, 20, R.outline);
  drawTimberPlanks(ctx, cx - 5, 99, 10, 18, true, 206);
  px(ctx, cx - 5, 103, 10, 1, R.iron[1]);
  px(ctx, cx - 5, 112, 10, 1, R.iron[1]);
  px(ctx, cx + 2, 108, 2, 2, R.gold[3]);

  // Windows (amber lantern-lit watch post)
  drawArchedWindow(ctx, cx - 4, 72, 8, 12, false);
  drawArchedWindow(ctx, cx - 14, 46, 6, 8, true);
  drawArchedWindow(ctx, cx + 8, 46, 6, 8, false);

  // Tiny lookout archer silhouette peeking over parapet
  px(ctx, cx + 2, 34, 6, 5, R.green[2]);
  px(ctx, cx + 3, 32, 4, 3, R.skin[2]);
  px(ctx, cx + 2, 30, 6, 3, R.green[1]);

  // Flagpole mast
  px(ctx, cx - 1, 0, 3, 14, R.outline);
  px(ctx, cx, 1, 1, 12, R.steel[4]);
  px(ctx, cx - 1, 0, 3, 2, R.gold[4]);

  return c;
}

function createBarracksSprite() {
  // 2x2 world tiles -> 136x156 internal art
  const w = 136;
  const h = 156;
  const { c, ctx } = makeCanvas(w, h);

  // Dirt courtyard floor inside lower yard
  px(ctx, 8, 88, 120, 58, R.dirt[1]);
  px(ctx, 10, 90, 116, 54, R.dirt[2]);
  px(ctx, 14, 94, 108, 46, R.dirt[3]);

  // Cast shadow
  ctx.fillStyle = R.shadowCast;
  ctx.fillRect(10, 88, 118, 26);

  // Stone foundation plinth
  drawStoneWall(ctx, 12, 86, 108, 14, 301, { rowH: 7, mossBottom: 4 });

  // Half-timbered wooden/plaster main hall
  px(ctx, 12, 52, 108, 36, R.outline);
  drawTimberPlanks(ctx, 13, 53, 106, 34, false, 302);
  // Dark structural timber posts & cross-beams
  for (const bx of [13, 41, 69, 97, 114]) {
    px(ctx, bx, 53, 5, 34, R.wood[0]);
    px(ctx, bx + 1, 53, 2, 34, R.wood[2]);
  }
  px(ctx, 13, 68, 106, 4, R.wood[0]);
  px(ctx, 13, 69, 106, 2, R.wood[2]);

  // Wide arched double oak doors
  px(ctx, 50, 62, 34, 36, R.outline);
  drawTimberPlanks(ctx, 52, 64, 30, 34, true, 303);
  px(ctx, 66, 64, 2, 34, R.outline);
  for (const hy of [72, 86]) {
    px(ctx, 52, hy, 30, 2, R.iron[1]);
    px(ctx, 52, hy, 28, 1, R.iron[3]);
  }
  px(ctx, 63, 79, 2, 3, R.gold[3]);
  px(ctx, 69, 79, 2, 3, R.gold[3]);

  // Leaded windows with wooden shutters
  drawArchedWindow(ctx, 24, 62, 12, 14, true);
  drawArchedWindow(ctx, 98, 62, 12, 14, true);

  // Overlapping pitched terracotta roof + dormer peak
  drawPitchedRoof(ctx, 66, 16, 94, 120, 38, R.roof, 304);
  px(ctx, 18, 14, 96, 5, R.outline);
  px(ctx, 19, 15, 94, 3, R.wood[2]);
  px(ctx, 19, 15, 94, 1, R.wood[4]);

  // Royal shield crest emblem mounted above door
  px(ctx, 60, 48, 14, 14, R.outline);
  px(ctx, 62, 50, 10, 10, R.blue[2]);
  px(ctx, 66, 50, 2, 10, R.gold[3]);
  px(ctx, 62, 54, 10, 2, R.gold[3]);

  // Exterior Training Yard Props:
  // 1. Weapon rack (left side) with upright spears & swords
  px(ctx, 16, 102, 26, 4, R.outline);
  px(ctx, 17, 103, 24, 2, R.wood[3]);
  px(ctx, 18, 106, 3, 14, R.wood[2]);
  px(ctx, 37, 106, 3, 14, R.wood[2]);
  for (const wx of [22, 28, 34]) {
    px(ctx, wx, 92, 2, 26, R.wood[4]);
    px(ctx, wx - 1, 88, 4, 5, R.steel[4]);
  }
  // 2. Wooden training dummy (right side)
  px(ctx, 98, 100, 6, 22, R.outline);
  px(ctx, 99, 101, 4, 20, R.wood[3]);
  px(ctx, 90, 104, 22, 4, R.outline);
  px(ctx, 91, 105, 20, 2, R.wood[4]);
  px(ctx, 97, 92, 8, 8, R.outline);
  px(ctx, 98, 93, 6, 6, R.thatch[3]);
  // 3. Archery bullseye target
  drawCircle(ctx, 114, 112, 9, R.outline);
  drawCircle(ctx, 114, 112, 7.5, R.plaster[4]);
  drawCircle(ctx, 114, 112, 5, R.red[3]);
  drawCircle(ctx, 114, 112, 2.5, R.gold[4]);
  // 4. Barrels & crate cluster
  px(ctx, 18, 122, 12, 14, R.outline);
  drawTimberPlanks(ctx, 19, 123, 10, 12, true, 310);
  px(ctx, 19, 126, 10, 1, R.iron[1]);
  px(ctx, 19, 131, 10, 1, R.iron[1]);

  // Split courtyard fence rail along front edge
  for (const [fx0, fx1] of [[10, 48], [84, 124]]) {
    px(ctx, fx0, 136, fx1 - fx0, 5, R.outline);
    px(ctx, fx0 + 1, 137, fx1 - fx0 - 2, 3, R.wood[3]);
    for (let px0 = fx0; px0 <= fx1 - 4; px0 += 18) {
      px(ctx, px0, 126, 5, 18, R.outline);
      px(ctx, px0 + 1, 127, 3, 16, R.wood[3]);
    }
  }

  return c;
}

function createHouseSprite() {
  // 1x1 world tile -> 72x92 internal art
  const w = 72;
  const h = 92;
  const { c, ctx } = makeCanvas(w, h);

  ctx.fillStyle = R.shadowCast;
  ctx.fillRect(10, 68, 56, 20);

  // Stone foundation plinth
  drawStoneWall(ctx, 10, 68, 48, 12, 401, { rowH: 6, mossBottom: 3 });

  // Wattle-and-daub cream plaster walls
  px(ctx, 10, 40, 48, 30, R.outline);
  px(ctx, 12, 42, 28, 26, R.plaster[3]);
  px(ctx, 40, 42, 16, 26, R.plaster[1]);
  // Dark oak timber framing & diagonal brace
  px(ctx, 12, 42, 4, 26, R.wood[1]);
  px(ctx, 52, 42, 4, 26, R.wood[1]);
  px(ctx, 12, 54, 44, 3, R.wood[1]);
  for (let i = 0; i < 10; i++) {
    px(ctx, 42 + i, 44 + i, 2, 2, R.wood[1]);
  }

  // Planked oak door with iron hinges
  px(ctx, 18, 56, 13, 22, R.outline);
  drawTimberPlanks(ctx, 19, 57, 11, 20, true, 402);
  px(ctx, 19, 62, 11, 1, R.iron[1]);
  px(ctx, 19, 71, 11, 1, R.iron[1]);
  px(ctx, 27, 67, 2, 2, R.gold[3]);

  // Glowing casement window + wooden shutters + flower box
  drawArchedWindow(ctx, 36, 56, 12, 11, true);
  px(ctx, 34, 67, 16, 4, R.outline);
  px(ctx, 35, 68, 14, 2, R.wood[2]);
  px(ctx, 36, 65, 3, 3, R.oak[4]);
  px(ctx, 41, 65, 3, 3, R.red[3]);
  px(ctx, 46, 65, 3, 3, R.flower[1]);

  // Stacked firewood pile by left wall
  px(ctx, 4, 70, 9, 9, R.outline);
  px(ctx, 5, 71, 7, 7, R.wood[4]);
  px(ctx, 5, 74, 7, 1, R.wood[1]);
  px(ctx, 8, 71, 1, 7, R.wood[1]);

  // Tall stone-and-brick chimney (smoke emitter anchored here!)
  drawStoneWall(ctx, 44, 10, 12, 26, 403, { rowH: 5 });
  px(ctx, 42, 8, 16, 4, R.outline);
  px(ctx, 43, 9, 14, 2, R.stone[5]);

  // Steep pitched terracotta tiled roof
  drawPitchedRoof(ctx, 34, 14, 30, 58, 30, R.roof, 404);
  px(ctx, 18, 12, 32, 4, R.outline);
  px(ctx, 19, 13, 30, 2, R.wood[3]);

  // Small moss tuft on weathered roof edge
  px(ctx, 12, 40, 6, 3, R.moss[2]);
  px(ctx, 14, 39, 4, 2, R.moss[3]);

  return c;
}

function createFarmSprite(ripe = true) {
  // 2x2 world tiles -> 128x128 internal art
  const w = 128;
  const h = 128;
  const { c, ctx } = makeCanvas(w, h);
  const rng = seeded(ripe ? 505 : 504);

  // Soft grass margin
  px(ctx, 2, 2, 124, 124, R.grass[1]);
  // Dark rich tilled earth bed
  px(ctx, 10, 10, 108, 108, R.dirt[0]);
  px(ctx, 12, 12, 104, 104, '#593d23');

  // Four lush crop rows
  const ramp = ripe ? R.wheat : R.sprout;
  for (let row = 0; row < 4; row++) {
    const ry = 18 + row * 24;
    px(ctx, 16, ry + 4, 96, 14, '#452f1a');
    for (let x = 18; x < 110; x += 4) {
      const sway = Math.floor(rng() * 3);
      if (ripe) {
        px(ctx, x, ry + 3 + sway, 3, 10, ramp[1]);
        px(ctx, x, ry + sway, 3, 8, ramp[2]);
        px(ctx, x, ry - 2 + sway, 2, 6, ramp[3]);
        if (rng() < 0.6) px(ctx, x + 1, ry - 3 + sway, 1, 3, ramp[4]);
      } else {
        px(ctx, x, ry + 6 + sway, 3, 7, ramp[1]);
        px(ctx, x, ry + 3 + sway, 2, 5, ramp[2]);
        px(ctx, x + 1, ry + 2 + sway, 1, 3, ramp[3]);
      }
    }
  }

  // Split-rail wooden fence with iron corners
  px(ctx, 6, 8, 116, 4, R.wood[4]);
  px(ctx, 6, 116, 116, 4, R.wood[2]);
  px(ctx, 6, 8, 4, 112, R.wood[3]);
  px(ctx, 118, 8, 4, 112, R.wood[2]);
  for (const fx of [6, 36, 66, 96, 116]) {
    px(ctx, fx - 2, 4, 8, 12, R.outline);
    px(ctx, fx - 1, 5, 6, 10, R.wood[3]);
    px(ctx, fx - 1, 5, 3, 10, R.wood[4]);
    px(ctx, fx - 2, 112, 8, 12, R.outline);
    px(ctx, fx - 1, 113, 6, 10, R.wood[2]);
  }
  for (const fy of [36, 66, 92]) {
    px(ctx, 4, fy, 8, 8, R.outline);
    px(ctx, 5, fy + 1, 6, 6, R.wood[3]);
    px(ctx, 116, fy, 8, 8, R.outline);
    px(ctx, 117, fy + 1, 6, 6, R.wood[2]);
  }

  // Handcrafted Scarecrow standing in upper-right plot
  px(ctx, 94, 24, 4, 24, R.outline);
  px(ctx, 95, 25, 2, 22, R.wood[2]);
  px(ctx, 86, 30, 20, 4, R.outline);
  px(ctx, 87, 31, 18, 2, R.wood[3]);
  px(ctx, 90, 30, 12, 10, R.blue[2]);
  px(ctx, 92, 18, 8, 8, R.outline);
  px(ctx, 93, 19, 6, 6, R.thatch[3]);
  px(ctx, 89, 15, 14, 4, R.outline);
  px(ctx, 90, 16, 12, 2, R.thatch[2]);

  // Grain sacks & hay bale in lower-left corner
  px(ctx, 16, 92, 18, 16, R.outline);
  px(ctx, 17, 93, 16, 14, R.thatch[2]);
  px(ctx, 17, 93, 16, 6, R.thatch[3]);
  px(ctx, 21, 93, 2, 14, R.wood[1]);
  px(ctx, 28, 93, 2, 14, R.wood[1]);
  // Burlap grain sack
  px(ctx, 37, 96, 10, 12, R.outline);
  px(ctx, 38, 97, 8, 10, R.plaster[2]);
  px(ctx, 38, 97, 4, 9, R.plaster[3]);
  px(ctx, 39, 95, 6, 3, R.wood[1]);

  return c;
}

function createWallSprite(mask, damaged = false) {
  // mask bits: N=1, E=2, S=4, W=8 (64x80 internal art)
  const w = 64;
  const h = 80;
  const { c, ctx } = makeCanvas(w, h);

  ctx.fillStyle = R.shadowCast;
  ctx.fillRect(10, 58, 46, 18);

  const hasN = Boolean(mask & 1);
  const hasE = Boolean(mask & 2);
  const hasS = Boolean(mask & 4);
  const hasW = Boolean(mask & 8);

  const x0 = hasW ? 0 : 12;
  const x1 = hasE ? 64 : 52;
  const bodyTop = 26;
  const bodyBot = 72;

  px(ctx, x0, bodyTop, x1 - x0, bodyBot - bodyTop, R.outline);
  drawStoneWall(
    ctx,
    x0 + (hasW ? 0 : 2),
    bodyTop + 2,
    x1 - x0 - (hasW ? 0 : 2) - (hasE ? 0 : 2),
    bodyBot - bodyTop - 4,
    600 + mask * 13,
    { rowH: 6, mossBottom: 8, cracked: damaged }
  );

  // Top parapet walkway deck
  px(ctx, x0, 18, x1 - x0, 10, R.outline);
  px(ctx, x0 + (hasW ? 0 : 2), 20, x1 - x0 - (hasW ? 0 : 2) - (hasE ? 0 : 2), 6, R.stone[4]);
  px(ctx, x0 + (hasW ? 0 : 2), 20, x1 - x0 - (hasW ? 0 : 2) - (hasE ? 0 : 2), 2, R.stone[6]);

  // Vertical north-south wall join
  if (hasN || hasS) {
    const vy0 = hasN ? 0 : 18;
    const vy1 = hasS ? 80 : 64;
    px(ctx, 18, vy0, 28, vy1 - vy0, R.outline);
    drawStoneWall(ctx, 20, vy0, 24, vy1 - vy0, 650 + mask * 7, { rowH: 6 });
    px(ctx, 22, vy0, 16, vy1 - vy0, R.stone[4]);
    px(ctx, 24, vy0, 6, vy1 - vy0, R.stone[5]);
  }

  // Crisp battlement merlons along parapet
  for (let mx = x0 + 2; mx < x1 - 4; mx += 12) {
    if (damaged && mx % 24 === 2) continue; // broken merlon notch on damaged walls
    px(ctx, mx, 10, 8, 10, R.outline);
    px(ctx, mx + 1, 11, 6, 8, R.stone[4]);
    px(ctx, mx + 1, 11, 6, 2, R.stone[6]);
    px(ctx, mx + 6, 13, 1, 6, R.stone[2]);
  }
  return c;
}

function createConstructionSprite(tilesW, tilesH) {
  const w = tilesW * TILE_ART;
  const h = tilesH * TILE_ART + 16;
  const { c, ctx } = makeCanvas(w, h);

  // Excavated earth site
  px(ctx, 4, 20, w - 8, h - 24, R.dirt[1]);
  px(ctx, 8, 24, w - 16, h - 32, R.dirt[2]);

  // Corner dressed foundation stones
  for (const cx of [8, w - 24]) {
    for (const cy of [24, h - 24]) {
      drawStoneWall(ctx, cx, cy, 16, 16, 701 + cx, { rowH: 8 });
      px(ctx, cx - 1, cy - 1, 18, 1, R.outline);
      px(ctx, cx - 1, cy + 16, 18, 1, R.outline);
    }
  }
  // Wooden scaffold frame & ladder
  px(ctx, 12, 12, 8, h - 24, R.outline);
  px(ctx, 14, 14, 4, h - 28, R.wood[3]);
  px(ctx, w - 20, 12, 8, h - 24, R.outline);
  px(ctx, w - 18, 14, 4, h - 28, R.wood[2]);
  px(ctx, 12, Math.floor(h * 0.45), w - 24, 8, R.outline);
  px(ctx, 14, Math.floor(h * 0.45) + 2, w - 28, 4, R.wood[4]);

  // Stacked building timber planks
  const px0 = Math.floor(w * 0.35);
  px(ctx, px0, h - 28, 36, 12, R.outline);
  drawTimberPlanks(ctx, px0 + 2, h - 26, 32, 8, false, 705);
  return c;
}

// ============================================================
// CRISP 32x32 HANDCRAFTED PIXEL-ART UI ICONS
// ============================================================
function createIcon(drawFn, size = 32) {
  const { c, ctx } = makeCanvas(size, size);
  drawFn(ctx, size);
  return c.toDataURL();
}

function buildIcons(sprites) {
  return {
    wood: createIcon((ctx) => {
      px(ctx, 4, 12, 24, 12, R.outline);
      px(ctx, 6, 14, 20, 8, R.wood[2]);
      px(ctx, 6, 14, 20, 2, R.wood[4]);
      px(ctx, 6, 20, 20, 2, R.wood[1]);
      // Cut end ring
      drawEllipse(ctx, 6, 18, 4, 6, R.outline);
      drawEllipse(ctx, 6, 18, 2.5, 4.5, R.wood[5]);
      drawEllipse(ctx, 6, 18, 1, 2, R.wood[3]);
      // Little green twig
      px(ctx, 21, 7, 3, 6, R.wood[1]);
      px(ctx, 23, 5, 5, 4, R.oak[4]);
    }),
    stone: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      drawEllipse(b.ctx, 16, 18, 11, 9, R.stone[2]);
      drawEllipse(b.ctx, 14, 15, 8, 6, R.stone[4]);
      drawEllipse(b.ctx, 12, 12, 5, 3, R.stone[6]);
      px(b.ctx, 18, 13, 6, 10, R.stone[1]);
      px(b.ctx, 9, 22, 6, 3, R.moss[2]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    food: createIcon((ctx) => {
      // Golden wheat sheaf tied with crimson ribbon
      const b = makeCanvas(32, 32);
      const bc = b.ctx;
      for (const sx of [10, 14, 18]) {
        px(bc, sx, 8, 3, 18, R.wheat[2]);
        px(bc, sx, 5, 3, 9, R.wheat[3]);
        px(bc, sx + 1, 4, 1, 6, R.wheat[4]);
      }
      px(bc, 7, 11, 3, 12, R.wheat[1]);
      px(bc, 21, 11, 3, 12, R.wheat[1]);
      px(bc, 11, 19, 10, 4, R.red[3]);
      px(bc, 11, 19, 10, 1, R.red[4]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    gold: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      drawCircle(b.ctx, 16, 16, 10, R.gold[1]);
      drawCircle(b.ctx, 15, 15, 9, R.gold[3]);
      drawCircle(b.ctx, 14, 14, 6.5, R.gold[4]);
      px(b.ctx, 13, 10, 5, 12, R.gold[2]);
      px(b.ctx, 11, 10, 3, 8, R.gold[5]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    build: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      px(b.ctx, 14, 12, 5, 16, R.wood[2]);
      px(b.ctx, 15, 13, 2, 14, R.wood[4]);
      px(b.ctx, 6, 5, 20, 9, R.steel[2]);
      px(b.ctx, 7, 6, 18, 4, R.steel[4]);
      px(b.ctx, 7, 6, 14, 2, R.steel[5]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    army: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      for (let i = 0; i < 18; i++) {
        px(b.ctx, 6 + i, 5 + i, 3, 3, i < 12 ? R.steel[4] : R.steel[2]);
        px(b.ctx, 23 - i, 5 + i, 3, 3, i < 12 ? R.steel[3] : R.steel[2]);
      }
      px(b.ctx, 5, 20, 7, 3, R.gold[3]);
      px(b.ctx, 20, 20, 7, 3, R.gold[3]);
      px(b.ctx, 5, 23, 3, 4, R.wood[2]);
      px(b.ctx, 24, 23, 3, 4, R.wood[2]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    kingdom: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      px(b.ctx, 5, 12, 22, 13, R.gold[3]);
      px(b.ctx, 5, 7, 5, 7, R.gold[4]);
      px(b.ctx, 13, 4, 6, 10, R.gold[4]);
      px(b.ctx, 22, 7, 5, 7, R.gold[4]);
      px(b.ctx, 6, 21, 20, 3, R.gold[1]);
      px(b.ctx, 14, 15, 4, 4, R.blue[3]);
      px(b.ctx, 7, 15, 3, 3, R.red[3]);
      px(b.ctx, 22, 15, 3, 3, R.red[3]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    home: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      px(b.ctx, 8, 15, 16, 12, R.stone[4]);
      px(b.ctx, 13, 19, 6, 8, R.wood[2]);
      for (let r = 0; r < 10; r++) {
        px(b.ctx, 15 - r, 5 + r, 2 + r * 2, 1, r < 4 ? R.roof[4] : R.roof[3]);
      }
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    pause: createIcon((ctx) => {
      px(ctx, 7, 6, 7, 20, R.outline);
      px(ctx, 18, 6, 7, 20, R.outline);
      px(ctx, 9, 8, 3, 16, R.plaster[3]);
      px(ctx, 20, 8, 3, 16, R.plaster[3]);
    }),
    play: createIcon((ctx) => {
      for (let i = 0; i < 11; i++) {
        px(ctx, 9 + i, 5 + i, 2, 22 - i * 2, R.gold[4]);
      }
    }),
    soundOn: createIcon((ctx) => {
      px(ctx, 5, 12, 6, 8, R.plaster[3]);
      px(ctx, 11, 8, 4, 16, R.plaster[3]);
      px(ctx, 19, 10, 2, 12, R.gold[4]);
      px(ctx, 23, 6, 2, 20, R.gold[4]);
    }),
    soundOff: createIcon((ctx) => {
      px(ctx, 5, 12, 6, 8, R.stone[3]);
      px(ctx, 11, 8, 4, 16, R.stone[3]);
      for (let i = 0; i < 9; i++) {
        px(ctx, 19 + i, 11 + i, 2, 2, R.red[4]);
        px(ctx, 27 - i, 11 + i, 2, 2, R.red[4]);
      }
    }),
    crest: createIcon((ctx) => {
      const b = makeCanvas(40, 40);
      px(b.ctx, 8, 5, 24, 21, R.blue[2]);
      px(b.ctx, 11, 26, 18, 6, R.blue[2]);
      px(b.ctx, 15, 32, 10, 4, R.blue[1]);
      px(b.ctx, 18, 5, 4, 30, R.gold[3]);
      px(b.ctx, 8, 16, 24, 4, R.gold[3]);
      // Crown jewel cap
      px(b.ctx, 13, 8, 14, 5, R.gold[4]);
      px(b.ctx, 13, 5, 3, 4, R.gold[5]);
      px(b.ctx, 18, 4, 4, 5, R.gold[5]);
      px(b.ctx, 24, 5, 3, 4, R.gold[5]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }, 40),
    keep: sprites.buildings.keep.toDataURL(),
    watchtower: sprites.buildings.watchtower.toDataURL(),
    barracks: sprites.buildings.barracks.toDataURL(),
    house: sprites.buildings.house.toDataURL(),
    farm: sprites.buildings.farmRipe.toDataURL(),
    wall: sprites.walls[10].toDataURL(),
    swordsman: sprites.units.swordsman[0].idle0.toDataURL(),
    elite_swordsman: sprites.units.elite_swordsman[0].idle0.toDataURL(),
    royal_guard: sprites.units.royal_guard[0].idle0.toDataURL(),
    king: sprites.units.king[0].idle0.toDataURL(),
    archer: sprites.units.archer[0].idle0.toDataURL(),
    raider: sprites.units.raider[0].idle0.toDataURL(),
    worker: sprites.workers[0].idle0.toDataURL(),
    hammer: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      px(b.ctx, 14, 12, 4, 16, R.wood[3]);
      px(b.ctx, 6, 6, 20, 8, R.steel[2]);
      px(b.ctx, 7, 7, 18, 3, R.steel[4]);
      px(b.ctx, 7, 7, 10, 2, R.steel[5]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    repair: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      // Crossed hammer & wrench-style medieval tongs
      for (let i = 0; i < 16; i++) {
        px(b.ctx, 7 + i, 21 - i, 3, 3, R.wood[3]);
        px(b.ctx, 8 + i, 8 + i, 3, 3, R.steel[3]);
      }
      px(b.ctx, 18, 5, 8, 6, R.steel[4]);
      px(b.ctx, 5, 5, 7, 6, R.gold[3]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    map: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      px(b.ctx, 4, 7, 8, 18, R.plaster[3]);
      px(b.ctx, 12, 9, 8, 18, R.plaster[2]);
      px(b.ctx, 20, 7, 8, 18, R.plaster[3]);
      px(b.ctx, 6, 11, 5, 6, R.green[3]);
      px(b.ctx, 14, 15, 4, 7, R.water[3]);
      px(b.ctx, 22, 11, 4, 5, R.roof[3]);
      px(b.ctx, 15, 11, 2, 2, R.gold[3]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    settings: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      px(b.ctx, 13, 4, 6, 24, R.steel[3]);
      px(b.ctx, 4, 13, 24, 6, R.steel[3]);
      px(b.ctx, 7, 7, 18, 18, R.steel[2]);
      px(b.ctx, 9, 9, 14, 14, R.steel[4]);
      px(b.ctx, 12, 12, 8, 8, R.outline);
      px(b.ctx, 13, 13, 6, 6, R.gold[3]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    pop: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      // Two medieval villager silhouettes
      px(b.ctx, 7, 8, 6, 6, R.skin[3]);
      px(b.ctx, 6, 6, 8, 3, R.wood[3]);
      px(b.ctx, 5, 15, 10, 10, R.blue[3]);
      px(b.ctx, 17, 10, 6, 6, R.skin[2]);
      px(b.ctx, 16, 8, 8, 3, R.wood[1]);
      px(b.ctx, 15, 17, 10, 9, R.gold[2]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    move: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      // Compass arrow
      px(b.ctx, 14, 6, 4, 20, R.green[3]);
      px(b.ctx, 6, 14, 20, 4, R.green[3]);
      px(b.ctx, 12, 5, 8, 3, R.green[4]);
      px(b.ctx, 12, 24, 8, 3, R.green[2]);
      px(b.ctx, 5, 12, 3, 8, R.green[4]);
      px(b.ctx, 24, 12, 3, 8, R.green[2]);
      px(b.ctx, 14, 14, 4, 4, R.gold[4]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    attack: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      for (let i = 0; i < 18; i++) {
        px(b.ctx, 6 + i, 22 - i, 4, 4, i > 10 ? R.red[3] : R.steel[4]);
      }
      px(b.ctx, 5, 17, 9, 3, R.gold[3]);
      px(b.ctx, 5, 22, 4, 5, R.wood[2]);
      px(b.ctx, 20, 6, 5, 5, R.red[4]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    stop: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      px(b.ctx, 7, 7, 18, 18, R.red[3]);
      px(b.ctx, 9, 9, 14, 4, R.red[4]);
      px(b.ctx, 11, 11, 10, 10, R.plaster[3]);
      px(b.ctx, 13, 13, 6, 6, R.red[2]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    shield: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      px(b.ctx, 7, 6, 18, 14, R.blue[3]);
      px(b.ctx, 9, 20, 14, 4, R.blue[2]);
      px(b.ctx, 12, 24, 8, 3, R.blue[1]);
      px(b.ctx, 14, 6, 4, 20, R.gold[4]);
      px(b.ctx, 7, 13, 18, 3, R.gold[3]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    speed: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      for (let i = 0; i < 8; i++) {
        px(b.ctx, 5 + i, 8 + i, 2, 16 - i * 2, R.gold[4]);
        px(b.ctx, 16 + i, 8 + i, 2, 16 - i * 2, R.gold[5]);
      }
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    help: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      px(b.ctx, 6, 6, 20, 20, R.plaster[3]);
      px(b.ctx, 12, 9, 8, 3, R.outline);
      px(b.ctx, 17, 12, 3, 4, R.outline);
      px(b.ctx, 14, 15, 4, 3, R.outline);
      px(b.ctx, 14, 20, 4, 3, R.outline);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    crown: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      px(b.ctx, 5, 19, 22, 6, R.gold[2]);
      px(b.ctx, 6, 20, 20, 3, R.gold[4]);
      // Three royal peaks
      px(b.ctx, 5, 10, 5, 10, R.gold[3]);
      px(b.ctx, 6, 8, 3, 3, R.gold[5]);
      px(b.ctx, 13, 7, 6, 13, R.gold[4]);
      px(b.ctx, 14, 5, 4, 3, R.gold[5]);
      px(b.ctx, 22, 10, 5, 10, R.gold[3]);
      px(b.ctx, 23, 8, 3, 3, R.gold[5]);
      // Fill valley base
      px(b.ctx, 9, 15, 14, 5, R.gold[3]);
      // Crimson & sapphire jewels
      px(b.ctx, 15, 21, 2, 2, R.red[3]);
      px(b.ctx, 8, 21, 2, 2, R.blue[3]);
      px(b.ctx, 22, 21, 2, 2, R.blue[3]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    axe: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      // Diagonal wooden handle
      for (let i = 0; i < 16; i++) {
        px(b.ctx, 8 + i, 24 - i, 3, 3, i % 3 === 0 ? R.wood[3] : R.wood[2]);
      }
      // Broad steel blade
      px(b.ctx, 16, 5, 8, 9, R.steel[3]);
      px(b.ctx, 18, 6, 6, 7, R.steel[5]);
      px(b.ctx, 22, 5, 3, 10, R.steel[6] || '#e6eef2');
      px(b.ctx, 15, 9, 4, 4, R.iron[2]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    pickaxe: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      // Wooden shaft
      for (let i = 0; i < 16; i++) {
        px(b.ctx, 8 + i, 24 - i, 3, 3, R.wood[2]);
      }
      // Curved steel pick head
      px(b.ctx, 10, 6, 12, 4, R.steel[4]);
      px(b.ctx, 7, 8, 5, 4, R.steel[3]);
      px(b.ctx, 20, 8, 5, 4, R.steel[5]);
      px(b.ctx, 23, 10, 3, 5, R.steel[4]);
      px(b.ctx, 6, 10, 3, 4, R.steel[2]);
      px(b.ctx, 15, 7, 4, 4, R.iron[2]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    box: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      px(b.ctx, 6, 8, 20, 18, R.wood[1]);
      px(b.ctx, 8, 10, 16, 14, R.wood[3]);
      px(b.ctx, 8, 10, 16, 3, R.wood[4]);
      // Cross braces
      px(b.ctx, 8, 16, 16, 2, R.wood[1]);
      px(b.ctx, 15, 10, 2, 14, R.wood[1]);
      px(b.ctx, 6, 8, 20, 2, R.iron[2]);
      px(b.ctx, 6, 24, 20, 2, R.iron[2]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    wheat: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      for (let i = 0; i < 14; i++) {
        px(b.ctx, 15, 25 - i, 2, 2, R.wheat[2]);
      }
      for (let r = 0; r < 4; r++) {
        px(b.ctx, 11, 7 + r * 4, 4, 3, R.wheat[4]);
        px(b.ctx, 17, 7 + r * 4, 4, 3, R.wheat[3]);
      }
      px(b.ctx, 14, 5, 4, 3, R.gold[5]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    patrol: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      // Two opposing marching arrows in loop
      px(b.ctx, 7, 9, 14, 3, R.gold[4]);
      px(b.ctx, 18, 6, 3, 9, R.gold[4]);
      px(b.ctx, 21, 8, 3, 5, R.gold[5]);
      px(b.ctx, 24, 10, 2, 2, R.gold[5]);

      px(b.ctx, 11, 20, 14, 3, R.blue[3]);
      px(b.ctx, 11, 17, 3, 9, R.blue[3]);
      px(b.ctx, 8, 19, 3, 5, R.blue[4]);
      px(b.ctx, 6, 21, 2, 2, R.blue[4]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    hold: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      // Iron anchor / shield-stop post
      px(b.ctx, 14, 5, 4, 18, R.steel[4]);
      px(b.ctx, 9, 8, 14, 3, R.gold[4]);
      px(b.ctx, 7, 17, 5, 7, R.steel[3]);
      px(b.ctx, 20, 17, 5, 7, R.steel[3]);
      px(b.ctx, 9, 22, 14, 4, R.steel[4]);
      px(b.ctx, 13, 4, 6, 3, R.gold[5]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    demolish: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      // Bold red X
      for (let i = 0; i < 16; i++) {
        px(b.ctx, 7 + i, 7 + i, 4, 4, R.red[3]);
        px(b.ctx, 21 - i, 7 + i, 4, 4, R.red[3]);
        if (i < 14) {
          px(b.ctx, 8 + i, 7 + i, 2, 2, R.red[4]);
        }
      }
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    close: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      for (let i = 0; i < 14; i++) {
        px(b.ctx, 8 + i, 8 + i, 3, 3, R.parchment || R.plaster[3]);
        px(b.ctx, 21 - i, 8 + i, 3, 3, R.parchment || R.plaster[3]);
      }
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    check: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      for (let i = 0; i < 7; i++) {
        px(b.ctx, 6 + i, 15 + i, 4, 4, R.green[3]);
      }
      for (let i = 0; i < 13; i++) {
        px(b.ctx, 12 + i, 21 - i, 4, 4, R.green[4]);
      }
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    blocked: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      drawCircle(b.ctx, 16, 16, 11, R.red[2]);
      drawCircle(b.ctx, 16, 16, 8, R.iron[0]);
      for (let i = 0; i < 13; i++) {
        px(b.ctx, 9 + i, 9 + i, 3, 3, R.red[4]);
      }
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    warn: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      for (let y = 0; y < 18; y++) {
        const half = Math.max(2, Math.floor((y + 2) * 0.68));
        px(b.ctx, 16 - half, 6 + y, half * 2, 2, R.gold[4]);
      }
      px(b.ctx, 14, 11, 4, 7, R.outline);
      px(b.ctx, 14, 20, 4, 3, R.outline);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    chest: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      px(b.ctx, 5, 11, 22, 15, R.wood[1]);
      px(b.ctx, 7, 13, 18, 11, R.wood[3]);
      px(b.ctx, 5, 9, 22, 5, R.wood[2]);
      px(b.ctx, 5, 15, 22, 2, R.gold[3]);
      px(b.ctx, 13, 13, 6, 7, R.gold[4]);
      px(b.ctx, 15, 15, 2, 3, R.outline);
      px(b.ctx, 7, 11, 3, 15, R.iron[2]);
      px(b.ctx, 22, 11, 3, 15, R.iron[2]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    tree: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      px(b.ctx, 13, 19, 6, 9, R.wood[2]);
      px(b.ctx, 14, 19, 2, 8, R.wood[3]);
      drawCircle(b.ctx, 16, 13, 9, R.green[1]);
      drawCircle(b.ctx, 13, 11, 7, R.green[2]);
      drawCircle(b.ctx, 18, 10, 6, R.green[3]);
      drawCircle(b.ctx, 15, 8, 4, R.green[4]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    depositStone: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      drawEllipse(b.ctx, 16, 19, 11, 7, R.stone[2]);
      drawEllipse(b.ctx, 13, 15, 7, 6, R.stone[4]);
      drawEllipse(b.ctx, 20, 17, 6, 5, R.stone[3]);
      px(b.ctx, 10, 11, 6, 3, R.stone[6]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    depositGold: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      drawEllipse(b.ctx, 16, 19, 11, 7, R.slate[1]);
      drawEllipse(b.ctx, 13, 15, 7, 6, R.slate[2]);
      px(b.ctx, 10, 13, 5, 4, R.gold[4]);
      px(b.ctx, 17, 16, 5, 4, R.gold[5]);
      px(b.ctx, 13, 20, 4, 3, R.gold[4]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    flag: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      px(b.ctx, 7, 5, 3, 22, R.wood[3]);
      px(b.ctx, 10, 6, 15, 11, R.blue[2]);
      px(b.ctx, 10, 6, 13, 4, R.blue[4]);
      px(b.ctx, 14, 9, 5, 4, R.gold[4]);
      px(b.ctx, 6, 25, 6, 3, R.stone[4]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    returnHome: createIcon((ctx) => {
      const b = makeCanvas(32, 32);
      px(b.ctx, 10, 15, 12, 11, R.stone[4]);
      px(b.ctx, 8, 12, 16, 4, R.stone[5]);
      px(b.ctx, 8, 9, 3, 3, R.stone[5]);
      px(b.ctx, 14, 9, 4, 3, R.stone[5]);
      px(b.ctx, 21, 9, 3, 3, R.stone[5]);
      px(b.ctx, 14, 20, 4, 6, R.wood[1]);
      // Little return arrow
      px(b.ctx, 20, 18, 6, 3, R.gold[4]);
      px(b.ctx, 18, 16, 3, 7, R.gold[5]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
  };
}

export function createSpriteLibrary() {
  const grass = [0, 1, 2, 3, 4, 5].map((v) => createGrassTile(v));
  const roads = [];
  for (let m = 0; m < 16; m++) roads.push(createRoadTile(m));
  const water = [createWaterTile(0), createWaterTile(1), createWaterTile(2)];
  const trees = [0, 1, 2, 3].map((v) => createTreeSprite(v));
  const stump = createStumpSprite();
  const rocks = [createRockSprite(0, false), createRockSprite(1, false)];
  const rockDepleted = createRockSprite(0, true);
  const decorations = createDecorations();

  const walls = [];
  const wallsDamaged = [];
  for (let m = 0; m < 16; m++) {
    walls.push(createWallSprite(m, false));
    wallsDamaged.push(createWallSprite(m, true));
  }

  const buildings = {
    keep: createKeepSprite(),
    watchtower: createWatchtowerSprite(),
    barracks: createBarracksSprite(),
    house: createHouseSprite(),
    farmGrowing: createFarmSprite(false),
    farmRipe: createFarmSprite(true),
  };

  const construction = {
    '1x1': createConstructionSprite(1, 1),
    '2x2': createConstructionSprite(2, 2),
    '3x3': createConstructionSprite(3, 3),
  };

  const units = createCharacterSprites();
  const workers = createWorkerSprites();
  const constructionStages = createConstructionStages();

  const biomes = {
    desert: createBiomeSprites('desert'),
    snow: createBiomeSprites('snow'),
    mountain: createBiomeSprites('mountain'),
  };
  const econ = createEconomySprites();
  const modular = createBuildingSpriteBundle();

  const sprites = {
    grass,
    roads,
    water,
    trees,
    stump,
    rocks,
    rockDepleted,
    goldDeposit: econ.goldDeposit,
    goldDepositDepleted: econ.goldDepositDepleted,
    decorations,
    walls: modular.walls,
    wallsDamaged: modular.wallsDamaged,
    buildings: { ...buildings, ...econ.buildings, ...modular.buildings },
    buildingVariants: modular.buildingVariants,
    buildingAssembler: modular.assembler,
    construction,
    constructionStages: { ...constructionStages, ...modular.constructionStages },
    units,
    workers,
    biomes,
    icons: {},
  };

  const uiArtwork = createUIArtworkIcons(sprites);
  sprites.uiArt = {
    renderBuildingIcon: (ctx, type, x, y, size, opts) => renderBuildingIcon(ctx, sprites, type, x, y, size, opts),
    renderUnitIcon: (ctx, type, x, y, size, opts) => renderUnitIcon(ctx, sprites, type, x, y, size, opts),
    renderNodeIcon: (ctx, nodeType, x, y, size, opts) => renderNodeIcon(ctx, sprites, nodeType, x, y, size, opts),
    renderResourceIcon: (ctx, resType, x, y, size) => renderResourceIcon(ctx, sprites, resType, x, y, size),
  };
  // Actual in-game artwork overrides crude 28x28 economy icons and mini building/unit icons
  sprites.icons = {
    ...buildIcons(sprites),
    ...econ.icons,
    ...createExtraUIIcons(),
    ...uiArtwork,
  };
  return sprites;
}
