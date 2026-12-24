// Crownhold — Building-Specific 4-Stage Construction Art & Material Damage Overlays
// Stage 0: Foundation (0-25%) | Stage 1: Framework (25-50%)
// Stage 2: Main Structure (50-78%) | Stage 3: Finishing (78-99%)

import {
  RAMPS,
  TILE_ART,
  drawPitchedRoof,
  drawStoneWall,
  drawTimberPlanks,
  makeCanvas,
  px,
} from './pixelArt.js';

const R = RAMPS;

function drawStakesAndString(ctx, x0, y0, x1, y1) {
  // Corner wooden stakes with hemp string guide lines
  for (const [sx, sy] of [
    [x0, y0],
    [x1 - 4, y0],
    [x0, y1 - 8],
    [x1 - 4, y1 - 8],
  ]) {
    px(ctx, sx, sy, 4, 10, R.outline);
    px(ctx, sx + 1, sy + 1, 2, 8, R.wood[3]);
  }
  px(ctx, x0 + 2, y0 + 2, x1 - x0 - 4, 1, R.plaster[3]);
  px(ctx, x0 + 2, y1 - 6, x1 - x0 - 4, 1, R.plaster[3]);
  px(ctx, x0 + 2, y0 + 2, 1, y1 - y0 - 8, R.plaster[2]);
  px(ctx, x1 - 3, y0 + 2, 1, y1 - y0 - 8, R.plaster[2]);
}

function drawScatteredMaterials(ctx, x, y, isStone = false) {
  if (isStone) {
    px(ctx, x, y, 12, 8, R.outline);
    px(ctx, x + 1, y + 1, 10, 6, R.stone[3]);
    px(ctx, x + 1, y + 1, 8, 2, R.stone[5]);
    px(ctx, x + 14, y + 2, 9, 6, R.outline);
    px(ctx, x + 15, y + 3, 7, 4, R.stone[2]);
  } else {
    px(ctx, x, y + 2, 22, 6, R.outline);
    px(ctx, x + 1, y + 3, 20, 4, R.wood[3]);
    px(ctx, x + 1, y + 3, 20, 1, R.wood[4]);
    px(ctx, x + 4, y, 18, 4, R.outline);
    px(ctx, x + 5, y + 1, 16, 2, R.wood[4]);
  }
}

function buildHouseStage(stage) {
  const { c, ctx } = makeCanvas(72, 92);
  // Dirt footprint
  px(ctx, 8, 62, 54, 22, R.dirt[1]);
  px(ctx, 10, 64, 50, 18, R.dirt[2]);

  if (stage === 0) {
    drawStakesAndString(ctx, 10, 58, 60, 82);
    drawStoneWall(ctx, 12, 70, 44, 8, 811, { rowH: 6 });
    drawScatteredMaterials(ctx, 14, 56, false);
  } else if (stage === 1) {
    drawStoneWall(ctx, 10, 68, 48, 12, 812, { rowH: 6 });
    // Timber frame corner posts & diagonal braces
    for (const bx of [12, 34, 52]) {
      px(ctx, bx, 38, 5, 32, R.outline);
      px(ctx, bx + 1, 39, 3, 30, R.wood[3]);
    }
    px(ctx, 12, 40, 45, 5, R.outline);
    px(ctx, 13, 41, 43, 3, R.wood[4]);
    drawScatteredMaterials(ctx, 14, 58, false);
  } else if (stage === 2) {
    drawStoneWall(ctx, 10, 68, 48, 12, 813, { rowH: 6 });
    px(ctx, 10, 40, 48, 30, R.outline);
    px(ctx, 12, 42, 44, 26, R.plaster[2]);
    px(ctx, 12, 42, 4, 26, R.wood[1]);
    px(ctx, 52, 42, 4, 26, R.wood[1]);
    // Door opening cutout
    px(ctx, 18, 56, 13, 22, R.outlineWarm);
    // Partial roof rafters
    for (let r = 0; r < 14; r++) {
      px(ctx, 14 + r, 38 - r, 4, 3, R.wood[3]);
      px(ctx, 52 - r, 38 - r, 4, 3, R.wood[2]);
    }
    px(ctx, 18, 22, 32, 4, R.wood[2]);
    drawStoneWall(ctx, 44, 22, 12, 18, 814, { rowH: 5 });
  } else {
    // Stage 3: Finishing — nearly complete house with tiny scaffold
    drawStoneWall(ctx, 10, 68, 48, 12, 815, { rowH: 6 });
    px(ctx, 10, 40, 48, 30, R.outline);
    px(ctx, 12, 42, 28, 26, R.plaster[3]);
    px(ctx, 40, 42, 16, 26, R.plaster[1]);
    px(ctx, 12, 42, 4, 26, R.wood[1]);
    px(ctx, 52, 42, 4, 26, R.wood[1]);
    px(ctx, 18, 56, 13, 22, R.outline);
    drawTimberPlanks(ctx, 19, 57, 11, 20, true, 816);
    drawStoneWall(ctx, 44, 10, 12, 26, 817, { rowH: 5 });
    drawPitchedRoof(ctx, 34, 14, 30, 58, 30, R.roof, 818);
    // Light scaffold pole on right
    px(ctx, 59, 32, 3, 46, R.outline);
    px(ctx, 60, 33, 1, 44, R.wood[4]);
    drawScatteredMaterials(ctx, 8, 72, false);
  }
  return c;
}

function buildWatchtowerStage(stage) {
  const { c, ctx } = makeCanvas(72, 128);
  const cx = 36;
  px(ctx, 12, 96, 48, 24, R.dirt[1]);
  px(ctx, 14, 98, 44, 20, R.dirt[2]);

  if (stage === 0) {
    drawStakesAndString(ctx, 12, 94, 58, 120);
    drawStoneWall(ctx, 16, 104, 40, 14, 821, { rowH: 6, cylindrical: true });
    drawScatteredMaterials(ctx, 18, 92, true);
  } else if (stage === 1) {
    drawStoneWall(ctx, 16, 88, 40, 30, 822, { rowH: 6, cylindrical: true });
    px(ctx, 12, 68, 4, 52, R.outline);
    px(ctx, 13, 69, 2, 50, R.wood[3]);
    px(ctx, 56, 68, 4, 52, R.outline);
    px(ctx, 57, 69, 2, 50, R.wood[2]);
    px(ctx, 14, 78, 44, 4, R.wood[4]);
    drawScatteredMaterials(ctx, 18, 106, true);
  } else if (stage === 2) {
    drawStoneWall(ctx, 16, 98, 40, 20, 823, { rowH: 6, cylindrical: true });
    drawStoneWall(ctx, cx - 18, 56, 36, 42, 824, { rowH: 6, cylindrical: true });
    px(ctx, cx - 23, 52, 46, 7, R.outline);
    drawTimberPlanks(ctx, cx - 22, 53, 44, 5, false, 825);
    // Exposed roof frame beams
    for (let i = 0; i < 16; i++) {
      px(ctx, cx - 2 - i, 26 + i * 1.6, 3, 3, R.wood[3]);
      px(ctx, cx + i, 26 + i * 1.6, 3, 3, R.wood[2]);
    }
  } else {
    drawStoneWall(ctx, 16, 98, 40, 20, 826, { rowH: 6, cylindrical: true });
    drawStoneWall(ctx, cx - 18, 62, 36, 36, 827, { rowH: 6, cylindrical: true });
    drawStoneWall(ctx, cx - 22, 42, 44, 17, 828, { rowH: 6, cylindrical: true });
    drawPitchedRoof(ctx, cx, 14, 8, 46, 22, R.roof, 829);
    px(ctx, 58, 36, 3, 82, R.outline);
    px(ctx, 59, 37, 1, 80, R.wood[4]);
    drawScatteredMaterials(ctx, 10, 108, true);
  }
  return c;
}

function buildBarracksStage(stage) {
  const { c, ctx } = makeCanvas(136, 156);
  px(ctx, 8, 86, 120, 58, R.dirt[1]);
  px(ctx, 12, 90, 112, 50, R.dirt[2]);

  if (stage === 0) {
    drawStakesAndString(ctx, 10, 74, 124, 140);
    drawStoneWall(ctx, 12, 86, 108, 12, 831, { rowH: 6 });
    drawScatteredMaterials(ctx, 20, 106, false);
    drawScatteredMaterials(ctx, 78, 110, true);
  } else if (stage === 1) {
    drawStoneWall(ctx, 12, 86, 108, 14, 832, { rowH: 7 });
    for (const bx of [14, 42, 68, 94, 114]) {
      px(ctx, bx, 46, 6, 44, R.outline);
      px(ctx, bx + 1, 47, 4, 42, R.wood[3]);
    }
    px(ctx, 14, 48, 106, 6, R.outline);
    px(ctx, 15, 49, 104, 4, R.wood[4]);
    drawScatteredMaterials(ctx, 24, 114, false);
  } else if (stage === 2) {
    drawStoneWall(ctx, 12, 86, 108, 14, 833, { rowH: 7 });
    px(ctx, 12, 52, 108, 36, R.outline);
    drawTimberPlanks(ctx, 13, 53, 106, 34, false, 834);
    px(ctx, 50, 62, 34, 36, R.outlineWarm); // door opening
    // Half-built roof trusses
    drawPitchedRoof(ctx, 66, 26, 94, 112, 24, R.wood, 835);
    drawScatteredMaterials(ctx, 78, 114, false);
  } else {
    drawStoneWall(ctx, 12, 86, 108, 14, 836, { rowH: 7 });
    px(ctx, 12, 52, 108, 36, R.outline);
    drawTimberPlanks(ctx, 13, 53, 106, 34, false, 837);
    drawPitchedRoof(ctx, 66, 16, 94, 120, 38, R.roof, 838);
    px(ctx, 50, 62, 34, 36, R.outline);
    drawTimberPlanks(ctx, 52, 64, 30, 34, true, 839);
    // Scaffold beam along front
    px(ctx, 18, 70, 96, 4, R.outline);
    px(ctx, 19, 71, 94, 2, R.wood[4]);
  }
  return c;
}

function buildFarmStage(stage) {
  const { c, ctx } = makeCanvas(128, 128);
  px(ctx, 8, 8, 112, 112, R.dirt[1]);
  px(ctx, 12, 12, 104, 104, '#5e4226');

  if (stage === 0) {
    drawStakesAndString(ctx, 8, 8, 120, 120);
    drawScatteredMaterials(ctx, 20, 56, false);
  } else if (stage === 1) {
    for (let row = 0; row < 4; row++) {
      px(ctx, 16, 20 + row * 24, 96, 12, '#47301b');
    }
    px(ctx, 6, 8, 116, 4, R.wood[3]);
    px(ctx, 6, 8, 4, 112, R.wood[3]);
    drawScatteredMaterials(ctx, 22, 92, false);
  } else if (stage === 2) {
    for (let row = 0; row < 4; row++) {
      const ry = 20 + row * 24;
      px(ctx, 16, ry, 96, 12, '#47301b');
      for (let x = 20; x < 108; x += 8) px(ctx, x, ry + 2, 3, 6, R.sprout[2]);
    }
    px(ctx, 6, 8, 116, 4, R.wood[4]);
    px(ctx, 6, 116, 116, 4, R.wood[2]);
    px(ctx, 6, 8, 4, 112, R.wood[3]);
    px(ctx, 118, 8, 4, 112, R.wood[2]);
  } else {
    for (let row = 0; row < 4; row++) {
      const ry = 18 + row * 24;
      px(ctx, 16, ry + 4, 96, 14, '#452f1a');
      for (let x = 18; x < 110; x += 5) {
        px(ctx, x, ry + 2, 3, 9, R.sprout[2]);
        px(ctx, x, ry, 2, 5, R.sprout[3]);
      }
    }
    px(ctx, 6, 8, 116, 4, R.wood[4]);
    px(ctx, 6, 116, 116, 4, R.wood[2]);
    px(ctx, 6, 8, 4, 112, R.wood[3]);
    px(ctx, 118, 8, 4, 112, R.wood[2]);
    px(ctx, 94, 24, 4, 22, R.wood[2]); // scarecrow post
  }
  return c;
}

function buildWallStage(stage) {
  const { c, ctx } = makeCanvas(64, 80);
  px(ctx, 8, 52, 48, 22, R.dirt[2]);

  if (stage === 0) {
    drawStakesAndString(ctx, 8, 50, 56, 74);
    drawScatteredMaterials(ctx, 14, 56, true);
  } else if (stage === 1) {
    drawStoneWall(ctx, 10, 54, 44, 18, 851, { rowH: 6 });
    px(ctx, 9, 53, 46, 2, R.outline);
    drawScatteredMaterials(ctx, 18, 42, true);
  } else if (stage === 2) {
    drawStoneWall(ctx, 10, 36, 44, 36, 852, { rowH: 6 });
    px(ctx, 9, 35, 46, 2, R.outline);
    px(ctx, 12, 22, 4, 50, R.wood[3]);
  } else {
    drawStoneWall(ctx, 10, 26, 44, 46, 853, { rowH: 6 });
    px(ctx, 10, 18, 44, 10, R.outline);
    px(ctx, 12, 20, 40, 6, R.stone[4]);
    px(ctx, 16, 11, 8, 9, R.outline);
    px(ctx, 17, 12, 6, 7, R.stone[5]);
  }
  return c;
}

export function createConstructionStages() {
  return {
    house: [0, 1, 2, 3].map((s) => buildHouseStage(s)),
    watchtower: [0, 1, 2, 3].map((s) => buildWatchtowerStage(s)),
    barracks: [0, 1, 2, 3].map((s) => buildBarracksStage(s)),
    farm: [0, 1, 2, 3].map((s) => buildFarmStage(s)),
    wall: [0, 1, 2, 3].map((s) => buildWallStage(s)),
  };
}
