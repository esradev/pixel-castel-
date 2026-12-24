// Crownhold — Procedural Biome Sprite Sets & Animated Pixel-Art Landscape Previews
// Pure Canvas 2D pixel art. Zero external images, spritesheets, or libraries.

import {
  TILE_ART,
  applyAutoOutline,
  drawCircle,
  drawEllipse,
  drawFoliageClusters,
  makeCanvas,
  px,
  seeded,
} from './pixelArt.js';

// Controlled biome material palettes (kept local so RAMPS stays lean & bug-free)
const BIOME_PAL = {
  desert: {
    ground: ['#c49a58', '#d4ab66', '#e0ba77', '#ecc989', '#f5dba3'],
    groundCrack: '#9e743c',
    road: ['#8a6133', '#a67944', '#bf9258', '#d6ac71', '#e8c48d'],
    water: ['#165f6b', '#1f7c87', '#2b9ba3', '#49b9ba', '#7ad9d1', '#cff5ee'],
    rock: ['#4d3420', '#704d30', '#966b43', '#ba8c5c', '#d6ad7c', '#e8caa0'],
    palmLeaf: ['#1f3b1a', '#315928', '#467a36', '#619949', '#82b862'],
    trunk: ['#3d2515', '#5e3b22', '#825431', '#a67146'],
    shrub: ['#4a5226', '#677035', '#879147'],
    stump: ['#472d19', '#6e4729', '#a6794c'],
  },
  snow: {
    ground: ['#a8c2d8', '#bfd5e6', '#d4e5f2', '#e6f1fa', '#f5fbff'],
    groundShadow: '#93aec7',
    road: ['#6b7785', '#8391a0', '#9daab8', '#b8c3cf', '#d4dce6'],
    water: ['#1e4361', '#2c5c80', '#3f7aa3', '#619ec4', '#9bc8e3', '#e0f2fc'],
    iceCrack: '#cbe8f7',
    rock: ['#29333d', '#414f5e', '#5d6f82', '#7e93a8', '#a6b8c9', '#d2e0eb'],
    pine: ['#14241e', '#1e382e', '#2b4f41', '#3b6957', '#518771'],
    snowCap: ['#b8d0e3', '#d9e9f5', '#f2f9ff'],
    trunk: ['#261a14', '#3d2a20', '#593e30'],
    stump: ['#36241b', '#52382b', '#c4d8e8'],
  },
  mountain: {
    ground: ['#3c542b', '#4d6b36', '#608242', '#759952', '#8cb065'],
    groundScree: ['#595752', '#706d66', '#8a867e'],
    road: ['#4f473e', '#695f52', '#857867', '#a3947f', '#bfa98d'],
    water: ['#163649', '#214c63', '#2e6682', '#4284a3', '#72b1c9', '#cdecf5'],
    rock: ['#23262b', '#383d45', '#515761', '#6f7782', '#929ba6', '#b8c1cc'],
    pine: ['#132117', '#1e3623', '#2b4d30', '#3d6941', '#538756'],
    oak: ['#1a2914', '#2b451f', '#40632c', '#5b823b', '#7ba34e'],
    trunk: ['#291a10', '#452b1a', '#664128'],
    moss: ['#304a1e', '#486b2b', '#668f3d'],
    stump: ['#3b2515', '#5e3b22', '#996e47'],
  },
};

function makeGroundTile(mapId, variant) {
  const pal = BIOME_PAL[mapId] || BIOME_PAL.mountain;
  const { c, ctx } = makeCanvas(TILE_ART, TILE_ART);
  const rng = seeded(1000 + mapId.length * 371 + variant * 113);

  px(ctx, 0, 0, TILE_ART, TILE_ART, pal.ground[2]);

  // Organic layered patches (deliberate clusters, zero noisy confetti)
  const patchCount = 7 + (variant % 3) * 2;
  for (let i = 0; i < patchCount; i++) {
    const cx = 6 + Math.floor(rng() * (TILE_ART - 12));
    const cy = 6 + Math.floor(rng() * (TILE_ART - 12));
    const rx = 5 + Math.floor(rng() * 8);
    const ry = 3 + Math.floor(rng() * 5);
    const col = rng() < 0.45 ? pal.ground[1] : rng() < 0.8 ? pal.ground[3] : pal.ground[0];
    drawEllipse(ctx, cx, cy, rx, ry, col);
  }

  if (mapId === 'desert') {
    // Wind-swept dune ripples
    const waveY = 12 + (variant % 3) * 16;
    for (let x = 2; x < TILE_ART - 2; x++) {
      const y = waveY + Math.round(Math.sin((x + variant * 9) * 0.14) * 2.5);
      px(ctx, x, y, 2, 1, pal.ground[4]);
      px(ctx, x, y + 1, 2, 1, pal.ground[1]);
    }
    if (variant === 2 || variant === 5) {
      const waveY2 = (waveY + 26) % (TILE_ART - 8);
      for (let x = 8; x < TILE_ART - 8; x++) {
        const y = waveY2 + Math.round(Math.cos((x + variant * 5) * 0.16) * 2);
        px(ctx, x, y, 2, 1, pal.ground[4]);
        px(ctx, x, y + 1, 2, 1, pal.ground[0]);
      }
    }
    // Occasional dry sandstone pebbles or cracks
    if (variant === 1 || variant === 4) {
      px(ctx, 20, 26, 4, 2, pal.rock[2]);
      px(ctx, 20, 26, 2, 1, pal.rock[4]);
      px(ctx, 44, 42, 3, 2, pal.rock[2]);
    }
    if (variant === 3) {
      px(ctx, 18, 18, 5, 1, pal.groundCrack);
      px(ctx, 22, 19, 3, 1, pal.groundCrack);
      px(ctx, 20, 19, 1, 4, pal.groundCrack);
    }
  } else if (mapId === 'snow') {
    // Soft sunlit snow drifts
    for (let i = 0; i < 4; i++) {
      const dx = 8 + Math.floor(rng() * (TILE_ART - 16));
      const dy = 10 + Math.floor(rng() * (TILE_ART - 18));
      drawEllipse(ctx, dx, dy, 8, 3, pal.ground[4]);
      px(ctx, dx - 6, dy + 2, 12, 1, pal.groundShadow);
    }
    // Crisp frost sparkles
    if (variant === 0 || variant === 2 || variant === 4) {
      const spCount = 3 + (variant % 2);
      for (let i = 0; i < spCount; i++) {
        const sx = 6 + Math.floor(rng() * (TILE_ART - 12));
        const sy = 6 + Math.floor(rng() * (TILE_ART - 12));
        px(ctx, sx, sy, 2, 2, '#ffffff');
      }
    }
    // Subtle pebble poking through snow
    if (variant === 3) {
      px(ctx, 40, 42, 4, 3, pal.rock[2]);
      px(ctx, 40, 41, 4, 1, pal.ground[4]);
    }
  } else {
    // Highland alpine meadow tufts, moss stones, wildflowers
    for (let i = 0; i < 6; i++) {
      const gx = 6 + Math.floor(rng() * (TILE_ART - 12));
      const gy = 8 + Math.floor(rng() * (TILE_ART - 14));
      px(ctx, gx, gy, 1, 3, pal.ground[0]);
      px(ctx, gx + 1, gy + 1, 1, 2, pal.ground[4]);
      px(ctx, gx + 2, gy, 1, 3, pal.ground[1]);
    }
    if (variant === 2 || variant === 5) {
      px(ctx, 18, 20, 5, 3, pal.groundScree[1]);
      px(ctx, 18, 20, 3, 1, pal.groundScree[2]);
      px(ctx, 42, 44, 4, 2, pal.groundScree[0]);
    }
    if (variant === 1 || variant === 4) {
      px(ctx, 14 + variant * 2, 34, 2, 2, '#f0e7c2');
      px(ctx, 46, 18 + variant, 2, 2, '#dfb958');
    }
  }

  return c;
}

function makeRoadTile(mapId, mask) {
  const pal = BIOME_PAL[mapId] || BIOME_PAL.mountain;
  const { c, ctx } = makeCanvas(TILE_ART, TILE_ART);
  const rng = seeded(2200 + mapId.length * 91 + mask * 43);

  ctx.drawImage(makeGroundTile(mapId, mask % 6), 0, 0);

  const n = (mask & 1) !== 0;
  const e = (mask & 2) !== 0;
  const s = (mask & 4) !== 0;
  const w = (mask & 8) !== 0;

  const paintPath = (x, y, ww, hh) => {
    px(ctx, x - 2, y - 2, ww + 4, hh + 4, pal.road[0]);
    px(ctx, x, y, ww, hh, pal.road[2]);
    px(ctx, x + 2, y + 2, Math.max(2, ww - 4), Math.max(2, hh - 4), pal.road[3]);
  };

  paintPath(14, 14, 36, 36);
  if (n) paintPath(14, 0, 36, 20);
  if (s) paintPath(14, 44, 36, 20);
  if (w) paintPath(0, 14, 20, 36);
  if (e) paintPath(44, 14, 20, 36);

  // Inner cobbles / stones / trodden tracks
  for (let i = 0; i < 12; i++) {
    const pxX = 16 + Math.floor(rng() * 30);
    const pyY = 16 + Math.floor(rng() * 30);
    const col = rng() < 0.5 ? pal.road[4] : pal.road[1];
    px(ctx, pxX, pyY, 3 + Math.floor(rng() * 2), 2, col);
  }
  return c;
}

function makeWaterTile(mapId, frame) {
  const pal = BIOME_PAL[mapId] || BIOME_PAL.mountain;
  const { c, ctx } = makeCanvas(TILE_ART, TILE_ART);
  px(ctx, 0, 0, TILE_ART, TILE_ART, pal.water[1]);

  if (mapId === 'snow') {
    // Frozen glacial ice sheet with crisp diagonal sheen & cracks
    drawEllipse(ctx, 20, 20, 18, 12, pal.water[2]);
    drawEllipse(ctx, 46, 44, 16, 10, pal.water[2]);
    px(ctx, 6 + frame * 2, 10, 18, 2, pal.water[4]);
    px(ctx, 28 - frame * 2, 34, 22, 2, pal.water[4]);
    px(ctx, 12, 48, 16, 2, pal.water[3]);
    // Ice fracture lines
    for (let i = 0; i < 10; i++) {
      px(ctx, 14 + i * 2, 16 + (i % 3), 2, 1, pal.iceCrack);
      px(ctx, 34 + i, 26 + i * 2, 1, 2, pal.iceCrack);
    }
    px(ctx, 18 + frame * 4, 12, 3, 2, '#ffffff');
    px(ctx, 42 - frame * 3, 46, 2, 2, '#ffffff');
  } else {
    const shift = frame * 6;
    for (let row = 0; row < 4; row++) {
      const y = (row * 16 + 6) % TILE_ART;
      const x1 = (row * 14 + shift) % TILE_ART;
      px(ctx, x1, y, 12, 2, pal.water[3]);
      px(ctx, (x1 + 26) % TILE_ART, y + 6, 8, 2, pal.water[2]);
      px(ctx, (x1 + 4) % TILE_ART, y, 5, 1, pal.water[4]);
    }
    if (mapId === 'desert') {
      // Shimmering turquoise oasis glints
      px(ctx, (16 + frame * 9) % 52, 20, 4, 2, pal.water[5]);
      px(ctx, (40 + frame * 7) % 54, 42, 3, 2, pal.water[5]);
    } else {
      px(ctx, (12 + frame * 8) % 52, 14, 4, 1, pal.water[5]);
      px(ctx, (38 - frame * 6 + 64) % 52, 48, 5, 1, pal.water[5]);
    }
  }
  return c;
}

function makePalmTreeSprite(variant) {
  const pal = BIOME_PAL.desert;
  const { c, ctx } = makeCanvas(72, 84);
  const b = makeCanvas(72, 84);
  const bx = b.ctx;
  const lean = variant % 2 === 0 ? 1 : -1;

  // Ground shadow
  drawEllipse(ctx, 38 + lean * 3, 72, 18, 6, 'rgba(30, 18, 8, 0.28)');

  // Curved ringed palm trunk
  for (let i = 0; i < 42; i++) {
    const t = i / 42;
    const x = 35 + Math.round(Math.sin(t * 1.45) * 9 * lean);
    const y = 71 - i;
    const w = Math.max(4, Math.round(7 - t * 2.5));
    const col = i % 5 === 0 ? pal.trunk[0] : pal.trunk[2];
    px(bx, x - w / 2, y, w, 2, col);
    px(bx, x - w / 2, y, 2, 2, pal.trunk[3]);
    px(bx, x + w / 2 - 1, y, 1, 2, pal.trunk[1]);
  }

  const topX = 35 + Math.round(Math.sin(1.45) * 9 * lean);
  const topY = 29;

  // Coconuts cluster
  drawCircle(bx, topX - 2, topY + 4, 2.5, '#593418');
  drawCircle(bx, topX + 3, topY + 4, 2.5, '#472812');

  // Sweeping palm fronds (6 arching blades)
  const fronds = [
    [-1, -0.35, 22], [1, -0.35, 22],
    [-1, 0.08, 25], [1, 0.08, 25],
    [-0.7, 0.45, 20], [0.7, 0.45, 20],
  ];
  for (const [dx, dy, len] of fronds) {
    for (let s = 0; s < len; s++) {
      const f = s / len;
      const fx = topX + dx * s;
      const fy = topY + dy * s + f * f * 12;
      const thick = f < 0.25 ? 4 : f < 0.72 ? 5 : 2;
      px(bx, fx - 1, fy - 1, 3, thick, pal.palmLeaf[1]);
      px(bx, fx - 1, fy - 1, 2, Math.max(1, thick - 2), f < 0.5 ? pal.palmLeaf[3] : pal.palmLeaf[2]);
      if (f < 0.45) px(bx, fx, fy - 1, 1, 1, pal.palmLeaf[4]);
    }
  }
  px(bx, topX - 2, topY - 2, 4, 3, pal.palmLeaf[4]);
  ctx.drawImage(applyAutoOutline(b.c), 0, 0);
  return c;
}

function makeSnowPineSprite(variant) {
  const pal = BIOME_PAL.snow;
  const { c, ctx } = makeCanvas(72, 84);
  const b = makeCanvas(72, 84);
  const bx = b.ctx;
  const tall = variant % 2 === 0;

  drawEllipse(ctx, 37, 72, 16, 6, 'rgba(18, 30, 44, 0.30)');
  // Trunk
  px(bx, 33, 56, 7, 15, pal.trunk[1]);
  px(bx, 33, 56, 2, 15, pal.trunk[2]);

  // 4 layered frosted pine tiers
  const tiers = tall
    ? [[36, 56, 23, 13], [36, 44, 19, 12], [36, 32, 14, 11], [36, 20, 9, 10]]
    : [[36, 57, 24, 14], [36, 44, 18, 12], [36, 31, 12, 11]];

  for (const [cx, baseY, halfW, h] of tiers) {
    for (let row = 0; row < h; row++) {
      const f = row / h;
      const w = Math.max(2, Math.round((1 - f) * halfW * 2));
      const x = cx - Math.floor(w / 2);
      const y = baseY - row;
      px(bx, x, y, w, 1, row < 3 ? pal.pine[0] : pal.pine[2]);
      px(bx, x, y, Math.max(1, Math.floor(w * 0.45)), 1, pal.pine[3]);
    }
    // Crisp snow blanket clinging to upper left edges of each tier
    for (let row = Math.floor(h * 0.36); row < h; row++) {
      const f = row / h;
      const w = Math.max(2, Math.round((1 - f) * halfW * 2));
      const x = cx - Math.floor(w / 2);
      const y = baseY - row;
      px(bx, x, y, Math.max(2, Math.floor(w * 0.72)), 2, pal.snowCap[1]);
      px(bx, x, y, Math.max(1, Math.floor(w * 0.5)), 1, pal.snowCap[2]);
    }
  }
  ctx.drawImage(applyAutoOutline(b.c), 0, 0);
  return c;
}

function makeMountainTreeSprite(variant) {
  const pal = BIOME_PAL.mountain;
  const { c, ctx } = makeCanvas(72, 84);
  const b = makeCanvas(72, 84);
  const bx = b.ctx;
  drawEllipse(ctx, 37, 72, 17, 6, 'rgba(14, 18, 12, 0.34)');

  if (variant < 3) {
    // Rugged dark alpine pine
    px(bx, 33, 56, 7, 16, pal.trunk[1]);
    px(bx, 33, 56, 2, 16, pal.trunk[2]);
    const tiers = [[36, 56, 22, 14], [36, 42, 17, 13], [36, 28, 12, 12], [36, 17, 7, 9]];
    for (const [cx, baseY, halfW, h] of tiers) {
      for (let row = 0; row < h; row++) {
        const f = row / h;
        const w = Math.max(2, Math.round((1 - f) * halfW * 2));
        const x = cx - Math.floor(w / 2);
        const y = baseY - row;
        px(bx, x, y, w, 1, row < 3 ? pal.pine[0] : pal.pine[2]);
        px(bx, x, y, Math.max(1, Math.floor(w * 0.48)), 1, f > 0.55 ? pal.pine[4] : pal.pine[3]);
      }
    }
  } else {
    // Highland oak accent
    px(bx, 32, 48, 8, 22, pal.trunk[1]);
    px(bx, 32, 48, 3, 22, pal.trunk[2]);
    const oakBlobs = [
      [36, 22, 11],
      [25, 31, 10],
      [47, 32, 10],
      [22, 42, 9],
      [36, 40, 12],
      [49, 43, 9],
      [30, 27, 9],
      [42, 27, 8],
    ];
    drawFoliageClusters(bx, oakBlobs, pal.oak, 550 + variant * 19);
  }
  ctx.drawImage(applyAutoOutline(b.c), 0, 0);
  return c;
}

function makeStumpSprite(mapId) {
  const pal = BIOME_PAL[mapId] || BIOME_PAL.mountain;
  const { c, ctx } = makeCanvas(64, 64);
  const b = makeCanvas(64, 64);
  const bx = b.ctx;
  drawEllipse(ctx, 32, 44, 14, 6, 'rgba(18, 12, 8, 0.25)');
  px(bx, 24, 34, 16, 11, pal.trunk[1]);
  px(bx, 24, 34, 5, 11, pal.trunk[2]);
  drawEllipse(bx, 32, 34, 8, 4, pal.stump[2]);
  drawEllipse(bx, 32, 34, 5, 2, pal.stump[1]);
  ctx.drawImage(applyAutoOutline(b.c), 0, 0);
  return c;
}

function makeRockSprite(mapId, variant, depleted = false) {
  const pal = BIOME_PAL[mapId] || BIOME_PAL.mountain;
  const { c, ctx } = makeCanvas(64, 64);
  const b = makeCanvas(64, 64);
  const bx = b.ctx;
  drawEllipse(ctx, 32, 49, depleted ? 14 : 21, depleted ? 6 : 8, 'rgba(16, 12, 10, 0.30)');

  if (depleted) {
    drawEllipse(bx, 26, 44, 8, 5, pal.rock[2]);
    drawEllipse(bx, 38, 46, 6, 4, pal.rock[3]);
    px(bx, 23, 41, 5, 2, pal.rock[4]);
  } else {
    // Craggy multi-facet boulder / cliff outcrop
    drawEllipse(bx, 32, 39, 19, 12, pal.rock[1]);
    drawEllipse(bx, 29 - variant * 2, 31, 13, 12, pal.rock[2]);
    drawEllipse(bx, 38, 35, 11, 10, pal.rock[2]);
    // Crisp top-left lit planes
    drawEllipse(bx, 26, 26, 9, 6, pal.rock[4]);
    px(bx, 22, 22, 8, 3, pal.rock[5]);
    px(bx, 36, 30, 6, 3, pal.rock[3]);
    // Deep right-side fracture
    px(bx, 34, 28, 2, 16, pal.rock[0]);
    px(bx, 40, 38, 7, 2, pal.rock[0]);
    // Biome top details
    if (mapId === 'snow') {
      drawEllipse(bx, 27, 23, 10, 4, pal.snowCap[1]);
      px(bx, 20, 21, 11, 2, pal.snowCap[2]);
      drawEllipse(bx, 39, 30, 7, 3, pal.snowCap[1]);
    } else if (mapId === 'mountain') {
      px(bx, 18, 40, 6, 3, pal.moss[1]);
      px(bx, 20, 40, 4, 2, pal.moss[2]);
      px(bx, 41, 41, 5, 2, pal.moss[1]);
    } else {
      // Layered desert sandstone strata
      px(bx, 19, 33, 24, 2, pal.rock[3]);
      px(bx, 18, 38, 28, 2, pal.rock[1]);
    }
  }
  ctx.drawImage(applyAutoOutline(b.c), 0, 0);
  return c;
}

export function createBiomeSprites(mapId) {
  const id = BIOME_PAL[mapId] ? mapId : 'mountain';
  const ground = [0, 1, 2, 3, 4, 5].map((v) => makeGroundTile(id, v));
  const roads = [];
  for (let m = 0; m < 16; m++) roads.push(makeRoadTile(id, m));
  const water = [0, 1, 2].map((f) => makeWaterTile(id, f));
  const trees = [0, 1, 2, 3].map((v) => {
    if (id === 'desert') return makePalmTreeSprite(v);
    if (id === 'snow') return makeSnowPineSprite(v);
    return makeMountainTreeSprite(v);
  });
  const stump = makeStumpSprite(id);
  const rocks = [makeRockSprite(id, 0, false), makeRockSprite(id, 1, false)];
  const rockDepleted = makeRockSprite(id, 0, true);
  return { id, ground, roads, water, trees, stump, rocks, rockDepleted };
}

// =====================================================================
// Handcrafted Animated Pixel-Art Landscape Previews & Welcome Hero Art
// =====================================================================

function drawPixelCloud(ctx, x, y, w, h, topCol, bodyCol, shadowCol) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  ctx.fillStyle = shadowCol;
  ctx.fillRect(ix, iy + h - 2, w, 2);
  ctx.fillStyle = bodyCol;
  ctx.fillRect(ix + 2, iy + 2, w - 4, h - 3);
  ctx.fillRect(ix, iy + 4, w, Math.max(2, h - 6));
  ctx.fillRect(ix + Math.floor(w * 0.2), iy, Math.floor(w * 0.45), 3);
  ctx.fillStyle = topCol;
  ctx.fillRect(ix + Math.floor(w * 0.22), iy, Math.floor(w * 0.38), 1);
  ctx.fillRect(ix + 3, iy + 2, Math.floor(w * 0.65), 1);
}

function drawPreviewFlag(ctx, x, y, time, color, hi, accent) {
  const p = Math.floor(time * 5.5) % 4;
  const w1 = p === 0 || p === 1 ? 0 : 1;
  const w2 = p === 1 || p === 2 ? 1 : 0;
  ctx.fillStyle = '#18100d';
  ctx.fillRect(x, y - 1, 10, 6);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 4, 4);
  ctx.fillRect(x + 4, y + w1, 4, 3);
  ctx.fillRect(x + 8, y + w2, 2, 2);
  ctx.fillStyle = hi;
  ctx.fillRect(x, y, 3, 1);
  ctx.fillStyle = accent;
  ctx.fillRect(x, y + 2, 8, 1);
}

function drawSilhouetteCastle(ctx, cx, baseY, time, tint = 'mountain', scale = 1) {
  const s = scale;
  const R = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(cx + x * s), Math.round(baseY + y * s), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)));
  };

  const stDark = tint === 'desert' ? '#634832' : tint === 'snow' ? '#586a7d' : '#4a4340';
  const stMid = tint === 'desert' ? '#b08654' : tint === 'snow' ? '#95a8ba' : '#8c8175';
  const stHi = tint === 'desert' ? '#e6c38c' : tint === 'snow' ? '#dbe8f5' : '#cfc2aa';
  const roof = tint === 'desert' ? '#8c3b20' : tint === 'snow' ? '#2c4d6e' : '#963b22';
  const roofHi = tint === 'desert' ? '#d47037' : tint === 'snow' ? '#5a8ab8' : '#d66e38';
  const winGlow = Math.sin(time * 3.1) > 0.2 ? '#ffe082' : '#f2ad42';

  // Flanking outer walls
  R(-36, -12, 72, 14, stDark);
  R(-35, -11, 70, 12, stMid);
  R(-35, -11, 30, 3, stHi);
  for (let i = -34; i <= 30; i += 6) {
    R(i, -15, 3, 4, stMid);
    R(i, -15, 2, 1, stHi);
  }
  // Gatehouse arch
  R(-7, -9, 14, 11, stDark);
  R(-4, -6, 8, 8, '#1a110d');
  // Gatehouse torches
  R(-9, -6, 2, 2, winGlow);
  R(7, -6, 2, 2, winGlow);

  // Left & Right side towers
  for (const tx of [-28, 18]) {
    R(tx, -30, 11, 32, stDark);
    R(tx + 1, -29, 9, 30, stMid);
    R(tx + 1, -29, 4, 29, stHi);
    // Conical roof
    for (let i = 0; i < 8; i++) {
      R(tx - 1 + i * 0.65, -31 - i, 13 - i * 1.3, 1.5, i < 4 ? roof : roofHi);
    }
    R(tx + 5, -45, 1, 8, '#261a14');
    R(tx + 4, -22, 2, 4, '#241812');
    R(tx + 4, -21, 1, 2, winGlow);
  }

  // Central Great Keep
  R(-14, -42, 28, 44, stDark);
  R(-13, -41, 26, 42, stMid);
  R(-13, -41, 10, 41, stHi);
  // Battlements
  for (let i = -14; i <= 11; i += 5) {
    R(i, -46, 3, 5, stMid);
    R(i, -46, 2, 1, stHi);
  }
  // Upper keep turret
  R(-8, -58, 16, 15, stDark);
  R(-7, -57, 14, 14, stMid);
  R(-7, -57, 6, 13, stHi);
  for (let i = 0; i < 11; i++) {
    R(-10 + i * 0.85, -59 - i, 20 - i * 1.7, 1.5, i < 5 ? roof : roofHi);
  }
  // Royal spire pole & fluttering banner
  R(0, -82, 1.5, 14, '#241812');
  drawPreviewFlag(
    ctx,
    Math.round(cx + 1 * s),
    Math.round(baseY - 82 * s),
    time,
    tint === 'desert' ? '#b5342a' : '#2e61a3',
    tint === 'desert' ? '#e8685a' : '#78aee8',
    '#f5d46e'
  );
  // Keep warm glowing windows
  R(-6, -34, 3, 5, '#241812');
  R(-5, -33, 2, 3, winGlow);
  R(4, -34, 3, 5, '#241812');
  R(5, -33, 1, 3, winGlow);
  R(-2, -52, 4, 5, '#241812');
  R(-1, -51, 2, 3, winGlow);
}

export function renderWelcomeHeroCanvas(canvas, time) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  ctx.imageSmoothingEnabled = false;

  // Stepped golden-dusk medieval sky bands (true pixel-art style)
  const skyBands = ['#1a2540', '#243454', '#33486b', '#4d5d7a', '#7c6a72', '#b37a5b', '#d9985b', '#f0be73', '#fae09e'];
  const bandH = Math.ceil((H * 0.62) / skyBands.length);
  for (let i = 0; i < skyBands.length; i++) {
    ctx.fillStyle = skyBands[i];
    ctx.fillRect(0, i * bandH, W, bandH + 1);
  }

  // Sun disk rising behind distant ridge
  const sunX = Math.round(W * 0.72);
  const sunY = Math.round(H * 0.42);
  drawCircle(ctx, sunX, sunY, 24, 'rgba(255, 224, 140, 0.22)');
  drawCircle(ctx, sunX, sunY, 15, '#fff0b3');
  drawCircle(ctx, sunX, sunY, 11, '#fff9db');

  // Drifting pixel clouds
  drawPixelCloud(ctx, ((time * 5 + 30) % (W + 80)) - 40, H * 0.14, 48, 11, '#fae3b4', '#d9b591', '#9c7d6e');
  drawPixelCloud(ctx, ((time * 3.4 + 140) % (W + 90)) - 45, H * 0.24, 58, 12, '#f7dbb0', '#cfa888', '#8f7063');
  drawPixelCloud(ctx, ((time * 6.2 + 240) % (W + 70)) - 35, H * 0.18, 36, 9, '#fce8be', '#deb992', '#a1806f');

  // Tiny drifting pixel birds
  for (let b = 0; b < 4; b++) {
    const bx = Math.round(((time * (14 + b * 2) + b * 75) % (W + 20)) - 10);
    const by = Math.round(H * (0.20 + (b % 2) * 0.08) + Math.sin(time * 4 + b) * 3);
    const wing = Math.sin(time * 8 + b * 1.9) > 0 ? 1 : -1;
    ctx.fillStyle = '#1f1920';
    ctx.fillRect(bx, by, 1, 1);
    ctx.fillRect(bx - 2, by + wing, 2, 1);
    ctx.fillRect(bx + 1, by + wing, 2, 1);
  }

  // Far mountain peaks
  ctx.fillStyle = '#3b435c';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.62);
  ctx.lineTo(W * 0.12, H * 0.36);
  ctx.lineTo(W * 0.28, H * 0.50);
  ctx.lineTo(W * 0.44, H * 0.30);
  ctx.lineTo(W * 0.62, H * 0.48);
  ctx.lineTo(W * 0.78, H * 0.35);
  ctx.lineTo(W * 0.92, H * 0.46);
  ctx.lineTo(W, H * 0.38);
  ctx.lineTo(W, H * 0.7);
  ctx.lineTo(0, H * 0.7);
  ctx.closePath();
  ctx.fill();

  // Snow caps on far sunlit peaks
  ctx.fillStyle = '#d4c8bc';
  ctx.fillRect(Math.round(W * 0.44) - 6, Math.round(H * 0.30), 12, 8);
  ctx.fillRect(Math.round(W * 0.12) - 5, Math.round(H * 0.36), 10, 6);
  ctx.fillRect(Math.round(W * 0.78) - 5, Math.round(H * 0.35), 10, 6);

  // Mid rocky ridge & castle hill
  ctx.fillStyle = '#2d3b2b';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.66);
  ctx.lineTo(W * 0.22, H * 0.55);
  ctx.lineTo(W * 0.48, H * 0.48);
  ctx.lineTo(W * 0.68, H * 0.54);
  ctx.lineTo(W, H * 0.60);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  // Majestic central silhouette castle seated atop the ridge
  drawSilhouetteCastle(ctx, W * 0.5, H * 0.53, time, 'mountain', Math.max(0.85, W / 360));

  // Foreground rolling green hills
  ctx.fillStyle = '#385226';
  ctx.fillRect(0, Math.round(H * 0.64), W, Math.round(H * 0.38));
  ctx.fillStyle = '#4c6b2f';
  for (let x = 0; x < W; x += 4) {
    const hillY = Math.round(H * 0.66 + Math.sin(x * 0.025) * 9);
    ctx.fillRect(x, hillY, 4, H - hillY);
  }

  // Winding golden-dirt road climbing to castle gate
  ctx.fillStyle = '#a88959';
  for (let y = Math.round(H * 0.58); y < H; y++) {
    const t = (y - H * 0.58) / (H * 0.42);
    const rx = Math.round(W * 0.5 + Math.sin(t * 4.2) * 18 * t);
    const rw = Math.max(4, Math.round(4 + t * 24));
    ctx.fillRect(rx - Math.floor(rw / 2), y, rw, 1);
  }

  // Swaying pine forest clusters flanking left and right foreground
  const trees = [
    [0.06, 0.72, 12], [0.12, 0.69, 10], [0.18, 0.75, 13], [0.25, 0.71, 9],
    [0.74, 0.72, 10], [0.81, 0.69, 13], [0.88, 0.74, 12], [0.94, 0.71, 11],
    [0.09, 0.86, 15], [0.90, 0.85, 15],
  ];
  for (let i = 0; i < trees.length; i++) {
    const [txf, tyf, sz] = trees[i];
    const tx = Math.round(W * txf);
    const ty = Math.round(H * tyf);
    const sway = Math.round(Math.sin(time * 1.8 + i) * 0.8);
    ctx.fillStyle = '#2d1c12';
    ctx.fillRect(tx - 1, ty, 3, 5);
    for (let r = 0; r < sz; r++) {
      const w = Math.max(2, Math.round((sz - r) * 0.95));
      ctx.fillStyle = r > sz * 0.6 ? '#2e572f' : '#1b381d';
      ctx.fillRect(tx - Math.floor(w / 2) + (r > sz * 0.5 ? sway : 0), ty - r, w, 1);
    }
  }

  // Warm floating fireflies / dust motes
  for (let i = 0; i < 14; i++) {
    const fx = Math.round(((i * 37 + time * (6 + (i % 4))) % W));
    const fy = Math.round(H * 0.56 + ((i * 23) % Math.floor(H * 0.38)) + Math.sin(time * 2.5 + i) * 3);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 232, 148, 0.75)' : 'rgba(255, 200, 102, 0.45)';
    ctx.fillRect(fx, fy, 1, 1);
  }
}

export function renderBiomePreview(canvas, mapId, time) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  ctx.imageSmoothingEnabled = false;

  if (mapId === 'desert') {
    // Warm golden sunset sky
    const sky = ['#703d2a', '#a3562f', '#d4823d', '#edae5a', '#fae08f'];
    const bh = Math.ceil((H * 0.54) / sky.length);
    for (let i = 0; i < sky.length; i++) {
      ctx.fillStyle = sky[i];
      ctx.fillRect(0, i * bh, W, bh + 1);
    }
    // Blazing desert sun
    drawCircle(ctx, W * 0.74, H * 0.31, 14, 'rgba(255, 238, 160, 0.3)');
    drawCircle(ctx, W * 0.74, H * 0.31, 9, '#fff5cc');
    // Rolling golden sand dunes
    ctx.fillStyle = '#c48f48';
    for (let x = 0; x < W; x += 2) {
      const y = Math.round(H * 0.50 + Math.sin(x * 0.032 + 0.6) * 7);
      ctx.fillRect(x, y, 2, H - y);
    }
    ctx.fillStyle = '#deb062';
    for (let x = 0; x < W; x += 2) {
      const y = Math.round(H * 0.60 + Math.cos(x * 0.04) * 6);
      ctx.fillRect(x, y, 2, H - y);
    }
    // Desert sandstone outpost
    drawSilhouetteCastle(ctx, W * 0.36, H * 0.62, time, 'desert', 0.62);
    // Shimmering turquoise oasis pool
    drawEllipse(ctx, W * 0.70, H * 0.78, 28, 9, '#b58d52');
    drawEllipse(ctx, W * 0.70, H * 0.78, 24, 7, '#1f7c87');
    drawEllipse(ctx, W * 0.69, H * 0.77, 16, 4, '#49b9ba');
    ctx.fillStyle = '#d4faf5';
    ctx.fillRect(Math.round(W * 0.64 + Math.sin(time * 3) * 4), Math.round(H * 0.76), 7, 1);
    // Palm trees beside oasis
    for (const [pxf, pyf] of [[0.56, 0.76], [0.85, 0.78]]) {
      const tx = Math.round(W * pxf);
      const ty = Math.round(H * pyf);
      ctx.fillStyle = '#5e3b22';
      ctx.fillRect(tx, ty - 14, 2, 14);
      ctx.fillStyle = '#467a36';
      ctx.fillRect(tx - 6, ty - 16, 14, 2);
      ctx.fillRect(tx - 8, ty - 14, 4, 2);
      ctx.fillRect(tx + 6, ty - 14, 4, 2);
      ctx.fillStyle = '#82b862';
      ctx.fillRect(tx - 4, ty - 17, 10, 1);
    }
    // Drifting sand particles
    ctx.fillStyle = 'rgba(252, 224, 152, 0.78)';
    for (let i = 0; i < 16; i++) {
      const sx = Math.round(((i * 19 + time * (22 + (i % 5) * 4)) % W));
      const sy = Math.round((i * 13 + Math.sin(time * 2 + i) * 3) % H);
      ctx.fillRect(sx, sy, 2, 1);
    }
  } else if (mapId === 'snow') {
    // Crisp cold northern blue sky
    const sky = ['#1c2e45', '#2a4563', '#3e6285', '#5e88ad', '#90b8d4'];
    const bh = Math.ceil((H * 0.56) / sky.length);
    for (let i = 0; i < sky.length; i++) {
      ctx.fillStyle = sky[i];
      ctx.fillRect(0, i * bh, W, bh + 1);
    }
    // Cold pale sun / moon
    drawCircle(ctx, W * 0.24, H * 0.26, 8, '#e8f5ff');
    drawPixelCloud(ctx, ((time * 3 + 40) % (W + 60)) - 30, H * 0.16, 36, 8, '#f0f8ff', '#c2d8e8', '#7d9ab3');
    // Jagged snow mountains
    ctx.fillStyle = '#475e75';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.58);
    ctx.lineTo(W * 0.18, H * 0.30);
    ctx.lineTo(W * 0.38, H * 0.48);
    ctx.lineTo(W * 0.62, H * 0.25);
    ctx.lineTo(W * 0.85, H * 0.44);
    ctx.lineTo(W, H * 0.36);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    // Bright sunlit snow caps
    ctx.fillStyle = '#eef7ff';
    ctx.fillRect(Math.round(W * 0.62) - 8, Math.round(H * 0.25), 16, 9);
    ctx.fillRect(Math.round(W * 0.18) - 6, Math.round(H * 0.30), 12, 7);
    // Snow valley floor
    ctx.fillStyle = '#cfe1f0';
    ctx.fillRect(0, Math.round(H * 0.58), W, Math.round(H * 0.42));
    // Frozen blue river winding across foreground
    ctx.fillStyle = '#538db5';
    for (let y = Math.round(H * 0.64); y < H; y++) {
      const t = (y - H * 0.64) / (H * 0.36);
      const rx = Math.round(W * 0.54 + Math.sin(t * 3.8) * 20);
      const rw = Math.round(10 + t * 24);
      ctx.fillRect(rx - Math.floor(rw / 2), y, rw, 1);
      if (y % 4 === 0) {
        ctx.fillStyle = '#d7efff';
        ctx.fillRect(rx - Math.floor(rw * 0.25), y, Math.round(rw * 0.4), 1);
        ctx.fillStyle = '#538db5';
      }
    }
    // Snow-bound fortress
    drawSilhouetteCastle(ctx, W * 0.34, H * 0.63, time, 'snow', 0.6);
    // Frosted pines
    for (const [pxf, pyf] of [[0.10, 0.78], [0.16, 0.84], [0.80, 0.76], [0.88, 0.82]]) {
      const tx = Math.round(W * pxf);
      const ty = Math.round(H * pyf);
      for (let r = 0; r < 14; r++) {
        const w = Math.max(2, 14 - r);
        ctx.fillStyle = r > 8 ? '#eef7ff' : '#2b4f41';
        ctx.fillRect(tx - Math.floor(w / 2), ty - r, w, 1);
      }
    }
    // Gentle falling snowflakes
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 20; i++) {
      const sx = Math.round((i * 17 + Math.sin(time * 1.4 + i) * 6 + W) % W);
      const sy = Math.round((i * 11 + time * (12 + (i % 4) * 3)) % H);
      ctx.fillRect(sx, sy, 1, 1);
    }
  } else {
    // Highland Fortress — green alpine valley, rocky cliffs, stream, drifting clouds
    const sky = ['#2a425e', '#406282', '#5f87a6', '#88aec4', '#b8d3de'];
    const bh = Math.ceil((H * 0.56) / sky.length);
    for (let i = 0; i < sky.length; i++) {
      ctx.fillStyle = sky[i];
      ctx.fillRect(0, i * bh, W, bh + 1);
    }
    drawPixelCloud(ctx, ((time * 4.5 + 15) % (W + 70)) - 35, H * 0.14, 42, 9, '#ffffff', '#dce8ed', '#9eb5c2');
    drawPixelCloud(ctx, ((time * 3.1 + 110) % (W + 70)) - 35, H * 0.24, 34, 8, '#ffffff', '#d4e2e8', '#96aebd');
    // Steep rugged highland cliffs
    ctx.fillStyle = '#474f57';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.56);
    ctx.lineTo(W * 0.14, H * 0.34);
    ctx.lineTo(W * 0.30, H * 0.50);
    ctx.lineTo(W * 0.52, H * 0.28);
    ctx.lineTo(W * 0.72, H * 0.44);
    ctx.lineTo(W * 0.89, H * 0.32);
    ctx.lineTo(W, H * 0.46);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    // Lit granite facets
    ctx.fillStyle = '#75808a';
    ctx.fillRect(Math.round(W * 0.52) - 10, Math.round(H * 0.28), 10, 22);
    // Shimmering waterfall cascading down the cliff
    ctx.fillStyle = '#72b1c9';
    ctx.fillRect(Math.round(W * 0.73), Math.round(H * 0.43), 5, Math.round(H * 0.24));
    ctx.fillStyle = '#e0f6fc';
    const wy = Math.round((time * 18) % 12);
    ctx.fillRect(Math.round(W * 0.73) + 1, Math.round(H * 0.44 + wy), 2, 4);
    ctx.fillRect(Math.round(W * 0.73) + 2, Math.round(H * 0.54 + wy), 2, 4);
    // Lush highland valley meadow
    ctx.fillStyle = '#4a6e32';
    ctx.fillRect(0, Math.round(H * 0.60), W, Math.round(H * 0.40));
    ctx.fillStyle = '#608540';
    for (let x = 0; x < W; x += 4) {
      const y = Math.round(H * 0.64 + Math.sin(x * 0.03) * 4);
      ctx.fillRect(x, y, 4, H - y);
    }
    // Mountain stream pool
    drawEllipse(ctx, W * 0.75, H * 0.73, 18, 6, '#2e6682');
    drawEllipse(ctx, W * 0.75, H * 0.72, 11, 3, '#72b1c9');
    // Highland fortress
    drawSilhouetteCastle(ctx, W * 0.44, H * 0.62, time, 'mountain', 0.64);
    // Alpine pine grove
    for (const [pxf, pyf] of [[0.08, 0.78], [0.15, 0.84], [0.22, 0.79], [0.87, 0.80], [0.93, 0.85]]) {
      const tx = Math.round(W * pxf);
      const ty = Math.round(H * pyf);
      for (let r = 0; r < 15; r++) {
        const w = Math.max(2, 15 - r);
        ctx.fillStyle = r > 7 ? '#3d6941' : '#1e3623';
        ctx.fillRect(tx - Math.floor(w / 2), ty - r, w, 1);
      }
    }
  }
}
