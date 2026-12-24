// Crownhold — Handcrafted 2x HD Pixel-Art Economy Building, Deposit & Icon Sprites
// Pure Canvas 2D pixel art. Zero external images or spritesheets.

import {
  RAMPS,
  applyAutoOutline,
  drawArchedWindow,
  drawCircle,
  drawEllipse,
  drawPitchedRoof,
  drawStoneWall,
  drawTimberPlanks,
  makeCanvas,
  px,
} from './pixelArt.js';

const R = RAMPS;

// 1. Woodcutter's Hut (2x2 = 128x128 art + roof overhang -> 136x156 drawn at -2,-14)
function createWoodcutterSprite() {
  const { c, ctx } = makeCanvas(136, 156);
  const b = makeCanvas(136, 156);
  const bx = b.ctx;

  // Ground shadow & dirt yard
  drawEllipse(ctx, 70, 134, 58, 16, 'rgba(18, 12, 8, 0.34)');
  drawEllipse(bx, 68, 118, 52, 22, R.dirt[2]);
  drawEllipse(bx, 66, 116, 44, 16, R.dirt[3]);

  // Split timber cabin (left side)
  drawTimberPlanks(bx, 20, 72, 54, 42, false, 11);
  px(bx, 18, 70, 58, 4, R.wood[0]);
  // Corner framing posts
  px(bx, 18, 70, 5, 46, R.wood[1]);
  px(bx, 71, 70, 5, 46, R.wood[1]);
  // Cozy cottage doorway & window
  px(bx, 34, 90, 16, 24, R.outline);
  px(bx, 36, 92, 12, 22, R.wood[2]);
  px(bx, 45, 102, 2, 2, R.gold[3]);
  drawArchedWindow(bx, 56, 86, 10, 11, true);
  // Pitched shingle roof
  drawPitchedRoof(bx, 14, 34, 66, 40, R.roof, 7);

  // Stacked firewood pile (right yard)
  for (let row = 0; row < 4; row++) {
    const count = 4 - Math.floor(row / 2);
    for (let i = 0; i < count; i++) {
      const lx = 84 + i * 9 + row * 2;
      const ly = 112 - row * 6;
      px(bx, lx, ly, 12, 7, R.wood[1]);
      px(bx, lx, ly, 10, 2, R.wood[3]);
      drawCircle(bx, lx + 2, ly + 3.5, 2.8, R.wood[4]);
      drawCircle(bx, lx + 2, ly + 3.5, 1.4, R.wood[2]);
    }
  }

  // Chopping stump + gleaming axe stuck in it
  px(bx, 90, 124, 14, 10, R.wood[1]);
  drawEllipse(bx, 97, 124, 7, 3.5, R.wood[5]);
  // Axe handle & steel blade
  px(bx, 98, 109, 2, 15, R.wood[3]);
  px(bx, 94, 110, 6, 5, R.steel[4]);
  px(bx, 94, 110, 2, 5, R.steel[5]);

  // Low timber fence along back edge
  px(bx, 76, 82, 42, 3, R.wood[2]);
  px(bx, 76, 90, 42, 3, R.wood[2]);
  px(bx, 80, 78, 4, 22, R.wood[1]);
  px(bx, 100, 78, 4, 22, R.wood[1]);
  px(bx, 115, 78, 4, 22, R.wood[1]);

  ctx.drawImage(applyAutoOutline(b.c), 0, 0);
  return c;
}

// 2. Stone Quarry (2x2 excavation pit, beams, stone piles, winch)
function createQuarrySprite() {
  const { c, ctx } = makeCanvas(136, 156);
  const b = makeCanvas(136, 156);
  const bx = b.ctx;

  drawEllipse(ctx, 68, 134, 60, 16, 'rgba(18, 12, 8, 0.32)');
  // Recessed stone excavation rim
  drawEllipse(bx, 68, 108, 56, 32, R.stone[2]);
  drawEllipse(bx, 68, 111, 46, 24, R.stone[1]);
  drawEllipse(bx, 68, 115, 34, 16, R.stone[0]);
  // Stepped terraced quarry walls
  px(bx, 24, 88, 38, 12, R.stone[4]);
  px(bx, 26, 86, 34, 4, R.stone[5]);
  px(bx, 68, 84, 44, 14, R.stone[3]);
  px(bx, 70, 82, 40, 4, R.stone[5]);

  // Timber scaffolding & lifting crane arm
  px(bx, 34, 52, 6, 48, R.wood[1]);
  px(bx, 36, 52, 2, 48, R.wood[3]);
  px(bx, 34, 50, 44, 6, R.wood[2]);
  px(bx, 34, 50, 44, 2, R.wood[4]);
  // Diagonal brace
  for (let i = 0; i < 20; i++) px(bx, 40 + i, 74 - i, 4, 3, R.wood[2]);
  // Hanging rope & dressed block
  px(bx, 74, 56, 2, 26, R.thatch[2]);
  px(bx, 67, 81, 16, 11, R.stone[4]);
  px(bx, 67, 81, 16, 3, R.stone[6]);
  px(bx, 67, 89, 16, 3, R.stone[2]);

  // Cut stone block pile (right foreground)
  const blocks = [[86, 112], [100, 112], [93, 102], [22, 116], [36, 118]];
  for (const [sx, sy] of blocks) {
    px(bx, sx, sy, 14, 11, R.stone[3]);
    px(bx, sx, sy, 14, 3, R.stone[5]);
    px(bx, sx + 11, sy + 2, 3, 9, R.stone[1]);
  }

  // Pickaxe leaning beside stone pile
  px(bx, 56, 106, 2, 16, R.wood[3]);
  px(bx, 51, 105, 12, 3, R.steel[4]);
  px(bx, 50, 107, 2, 3, R.steel[3]);
  px(bx, 62, 107, 2, 3, R.steel[3]);

  ctx.drawImage(applyAutoOutline(b.c), 0, 0);
  return c;
}

// 3. Gold Mine (2x2 rock cliff facade, dark tunnel, timber beams, ore cart, gold veins)
function createGoldMineSprite() {
  const { c, ctx } = makeCanvas(136, 156);
  const b = makeCanvas(136, 156);
  const bx = b.ctx;

  drawEllipse(ctx, 68, 134, 58, 16, 'rgba(18, 12, 8, 0.36)');
  // Rugged rock mound housing the mine
  drawEllipse(bx, 68, 86, 52, 36, R.stone[2]);
  drawEllipse(bx, 60, 74, 38, 28, R.stone[3]);
  drawEllipse(bx, 82, 82, 30, 24, R.stone[2]);
  drawEllipse(bx, 54, 60, 22, 14, R.stone[4]);

  // Gleaming gold veins embedded in the cliff face
  const veins = [[32, 74], [36, 78], [92, 68], [98, 74], [88, 78], [46, 56]];
  for (const [gx, gy] of veins) {
    px(bx, gx, gy, 7, 4, R.gold[3]);
    px(bx, gx + 1, gy, 4, 2, R.gold[5]);
  }

  // Dark arched mine portal
  px(bx, 48, 80, 40, 38, R.outline);
  px(bx, 52, 84, 32, 34, '#0f0b09');
  // Heavy timber portal frame
  px(bx, 44, 78, 8, 42, R.wood[1]);
  px(bx, 46, 78, 3, 42, R.wood[3]);
  px(bx, 84, 78, 8, 42, R.wood[1]);
  px(bx, 86, 78, 3, 42, R.wood[3]);
  px(bx, 40, 72, 56, 8, R.wood[2]);
  px(bx, 40, 72, 56, 2, R.wood[4]);

  // Hanging lantern glowing warmly
  px(bx, 67, 80, 2, 6, R.iron[2]);
  px(bx, 64, 86, 8, 8, R.gold[4]);
  px(bx, 66, 88, 4, 4, '#fff8cf');

  // Mine rails leading out from portal
  for (let i = 0; i < 6; i++) {
    px(bx, 52, 114 + i * 5, 32, 2, R.wood[2]);
  }
  px(bx, 56, 108, 3, 32, R.steel[3]);
  px(bx, 77, 108, 3, 32, R.steel[3]);

  // Wooden ore cart heaped with glittering gold ore
  px(bx, 52, 108, 32, 18, R.wood[1]);
  px(bx, 54, 110, 28, 12, R.wood[2]);
  px(bx, 54, 110, 28, 3, R.iron[2]);
  drawEllipse(bx, 68, 108, 12, 5, R.gold[2]);
  px(bx, 60, 104, 6, 4, R.gold[4]);
  px(bx, 68, 103, 5, 4, R.gold[5]);
  drawCircle(bx, 58, 126, 4, R.iron[1]);
  drawCircle(bx, 78, 126, 4, R.iron[1]);

  // Small gold ore pile to the side
  drawEllipse(bx, 104, 120, 12, 7, R.stone[2]);
  px(bx, 98, 115, 5, 4, R.gold[4]);
  px(bx, 105, 117, 5, 3, R.gold[5]);

  ctx.drawImage(applyAutoOutline(b.c), 0, 0);
  return c;
}

// 4. Stockpile (2x2 open wooden storage yard with stacked logs, stone pallets, crates)
function createStockpileSprite() {
  const { c, ctx } = makeCanvas(128, 128);
  const b = makeCanvas(128, 128);
  const bx = b.ctx;

  drawEllipse(ctx, 64, 114, 58, 12, 'rgba(18, 12, 8, 0.28)');
  // Raised timber deck platform
  px(bx, 6, 18, 116, 98, R.wood[0]);
  drawTimberPlanks(bx, 10, 22, 108, 90, false, 19);

  // Back fence posts
  px(bx, 8, 16, 112, 4, R.wood[3]);
  px(bx, 10, 12, 6, 12, R.wood[1]);
  px(bx, 61, 12, 6, 12, R.wood[1]);
  px(bx, 112, 12, 6, 12, R.wood[1]);

  // Stack of cut logs (top-left)
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 4; i++) {
      const lx = 18 + i * 10;
      const ly = 58 - row * 7;
      px(bx, lx, ly, 9, 7, R.wood[2]);
      px(bx, lx, ly, 9, 2, R.wood[4]);
      drawCircle(bx, lx + 4.5, ly + 4, 3, R.wood[5]);
      drawCircle(bx, lx + 4.5, ly + 4, 1.3, R.wood[2]);
    }
  }

  // Dressed stone masonry blocks (top-right)
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 3; i++) {
      const sx = 68 + i * 15;
      const sy = 56 - row * 10;
      px(bx, sx, sy, 14, 10, R.stone[3]);
      px(bx, sx, sy, 14, 3, R.stone[6]);
      px(bx, sx + 11, sy + 2, 3, 8, R.stone[2]);
    }
  }

  // Wooden cargo crates & banded barrels (foreground)
  const drawCrate = (x, y) => {
    px(bx, x, y, 22, 20, R.wood[1]);
    px(bx, x + 2, y + 2, 18, 16, R.wood[3]);
    px(bx, x + 2, y + 2, 18, 2, R.wood[5]);
    px(bx, x + 2, y + 9, 18, 2, R.wood[1]);
    px(bx, x + 9, y + 2, 2, 16, R.wood[1]);
  };
  drawCrate(20, 82);
  drawCrate(45, 84);

  const drawBarrel = (x, y) => {
    drawEllipse(bx, x + 8, y + 12, 8, 10, R.wood[2]);
    px(bx, x + 1, y + 6, 14, 2, R.iron[2]);
    px(bx, x + 1, y + 16, 14, 2, R.iron[2]);
    drawEllipse(bx, x + 8, y + 3, 7, 3, R.wood[4]);
  };
  drawBarrel(80, 84);
  drawBarrel(99, 86);

  ctx.drawImage(applyAutoOutline(b.c), 0, 0);
  return c;
}

// 5. Granary (2x2 medieval food storehouse with grain sacks, barrels, baskets)
function createGranarySprite() {
  const { c, ctx } = makeCanvas(136, 156);
  const b = makeCanvas(136, 156);
  const bx = b.ctx;

  drawEllipse(ctx, 68, 134, 58, 16, 'rgba(18, 12, 8, 0.34)');
  // Stone foundation plinth
  drawStoneWall(bx, 18, 108, 100, 18, 41);
  // Plaster & heavy oak framing upper body
  px(bx, 22, 62, 92, 48, R.plaster[2]);
  px(bx, 22, 62, 46, 48, R.plaster[3]);
  // Timber beams
  px(bx, 20, 60, 6, 52, R.wood[1]);
  px(bx, 64, 60, 6, 52, R.wood[1]);
  px(bx, 110, 60, 6, 52, R.wood[1]);
  px(bx, 20, 82, 96, 5, R.wood[1]);

  // Open arched doorway displaying shelves & grain sacks
  px(bx, 48, 86, 36, 36, R.outline);
  px(bx, 52, 90, 28, 32, '#24170f');
  // Shelves
  px(bx, 52, 102, 28, 2, R.wood[3]);
  px(bx, 52, 114, 28, 2, R.wood[3]);
  // Plump burlap wheat sacks on doorway threshold
  drawEllipse(bx, 58, 118, 8, 6, R.thatch[3]);
  drawEllipse(bx, 72, 119, 8, 6, R.thatch[2]);
  px(bx, 55, 112, 6, 3, R.thatch[4]);

  // Outside food baskets & barrels
  drawEllipse(bx, 32, 118, 9, 7, R.thatch[2]);
  px(bx, 25, 114, 14, 3, R.wheat[4]);
  drawEllipse(bx, 100, 118, 9, 9, R.wood[2]);
  px(bx, 91, 116, 18, 2, R.iron[2]);
  px(bx, 91, 122, 18, 2, R.iron[2]);

  // Steep golden-thatch roof
  drawPitchedRoof(bx, 12, 24, 112, 42, R.thatch, 14);
  // Roof wheat emblem banner
  px(bx, 62, 66, 12, 12, R.gold[3]);
  px(bx, 66, 68, 4, 8, R.wheat[4]);

  ctx.drawImage(applyAutoOutline(b.c), 0, 0);
  return c;
}

// 6. Market (2x2 trading post, striped fabric awning, merchant counter, brass scales, coins)
function createMarketSprite() {
  const { c, ctx } = makeCanvas(136, 156);
  const b = makeCanvas(136, 156);
  const bx = b.ctx;

  drawEllipse(ctx, 68, 134, 60, 16, 'rgba(18, 12, 8, 0.34)');
  // Cobblestone plaza base
  drawEllipse(bx, 68, 116, 56, 26, R.cobble[1]);
  drawEllipse(bx, 68, 114, 50, 22, R.cobble[2]);

  // Wooden stall posts
  px(bx, 20, 56, 6, 62, R.wood[1]);
  px(bx, 110, 56, 6, 62, R.wood[1]);
  px(bx, 64, 56, 5, 42, R.wood[1]);

  // Wooden merchant counter across front
  px(bx, 22, 92, 92, 26, R.wood[1]);
  px(bx, 24, 94, 88, 20, R.wood[2]);
  px(bx, 20, 88, 96, 6, R.wood[4]);
  // Hanging royal gold cloth trim
  px(bx, 28, 96, 80, 3, R.gold[3]);

  // Displayed wares on counter: spice bowls, bread, scales, coin pouch
  px(bx, 30, 82, 10, 6, R.wheat[3]);
  px(bx, 46, 83, 8, 5, R.red[3]);
  px(bx, 58, 82, 8, 6, R.green[3]);
  // Brass scales
  px(bx, 90, 74, 2, 14, R.gold[4]);
  px(bx, 84, 75, 14, 2, R.gold[4]);
  px(bx, 83, 77, 4, 4, R.gold[5]);
  px(bx, 95, 77, 4, 4, R.gold[5]);

  // Side crates & gold chest
  px(bx, 20, 114, 18, 14, R.wood[2]);
  px(bx, 22, 116, 14, 2, R.gold[3]);
  px(bx, 96, 114, 20, 14, R.wood[1]);
  px(bx, 98, 116, 16, 10, R.gold[2]);
  px(bx, 103, 119, 6, 4, R.gold[5]);

  // Striped crimson & cream market awning
  const awX = 14;
  const awY = 38;
  const awW = 108;
  const awH = 26;
  for (let i = 0; i < 9; i++) {
    const sx = awX + i * 12;
    const isRed = i % 2 === 0;
    px(bx, sx, awY, 12, awH, isRed ? R.red[2] : R.plaster[3]);
    px(bx, sx, awY, 12, 8, isRed ? R.red[3] : R.plaster[4]);
    // Scalloped hanging fringe
    px(bx, sx + 1, awY + awH, 10, 4, isRed ? R.red[1] : R.plaster[2]);
    px(bx, sx + 2, awY + awH + 3, 8, 2, R.gold[3]);
  }
  px(bx, awX - 2, awY - 3, awW + 4, 4, R.wood[1]);

  ctx.drawImage(applyAutoOutline(b.c), 0, 0);
  return c;
}

// 7. Gold Deposit world node (rare shimmering gold-veined dark granite outcrop)
function createGoldDepositSprite(depleted = false) {
  const { c, ctx } = makeCanvas(64, 64);
  const b = makeCanvas(64, 64);
  const bx = b.ctx;
  drawEllipse(ctx, 32, 49, depleted ? 14 : 21, depleted ? 6 : 8, 'rgba(16, 12, 10, 0.34)');

  if (depleted) {
    drawEllipse(bx, 26, 44, 8, 5, R.slate[2]);
    drawEllipse(bx, 38, 46, 6, 4, R.slate[1]);
    px(bx, 24, 42, 3, 2, R.gold[1]);
  } else {
    drawEllipse(bx, 32, 38, 20, 13, R.slate[1]);
    drawEllipse(bx, 28, 29, 13, 12, R.slate[2]);
    drawEllipse(bx, 39, 34, 11, 10, R.slate[2]);
    drawEllipse(bx, 26, 24, 8, 5, R.slate[4]);
    // Rich gleaming gold veins
    const veins = [[22, 26, 6, 4], [32, 32, 7, 4], [40, 38, 6, 4], [24, 38, 5, 3], [36, 24, 4, 3]];
    for (const [gx, gy, gw, gh] of veins) {
      px(bx, gx, gy, gw, gh, R.gold[3]);
      px(bx, gx + 1, gy, Math.max(2, gw - 2), 2, R.gold[5]);
    }
  }
  ctx.drawImage(applyAutoOutline(b.c), 0, 0);
  return c;
}

// Helper to draw a compact 28x28 crisp pixel-art icon for the new buildings/UI
function makeIcon(fn) {
  const { c, ctx } = makeCanvas(28, 28);
  fn(ctx);
  return c.toDataURL('image/png');
}

export function createEconomyIcons() {
  return {
    woodcutter: makeIcon((ctx) => {
      const b = makeCanvas(28, 28);
      px(b.ctx, 4, 13, 14, 11, R.wood[2]);
      px(b.ctx, 2, 11, 18, 4, R.roof[3]);
      px(b.ctx, 5, 7, 12, 4, R.roof[4]);
      px(b.ctx, 8, 17, 5, 7, R.wood[0]);
      // Logs stack
      drawCircle(b.ctx, 21, 21, 3, R.wood[4]);
      drawCircle(b.ctx, 21, 15, 2.5, R.wood[3]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    quarry: makeIcon((ctx) => {
      const b = makeCanvas(28, 28);
      drawEllipse(b.ctx, 14, 18, 10, 6, R.stone[2]);
      px(b.ctx, 7, 12, 8, 7, R.stone[4]);
      px(b.ctx, 14, 14, 8, 6, R.stone[5]);
      // Pickaxe
      px(b.ctx, 13, 5, 2, 12, R.wood[3]);
      px(b.ctx, 8, 5, 12, 3, R.steel[4]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    gold_mine: makeIcon((ctx) => {
      const b = makeCanvas(28, 28);
      drawEllipse(b.ctx, 14, 16, 11, 8, R.slate[2]);
      px(b.ctx, 9, 13, 10, 10, R.outline);
      px(b.ctx, 7, 11, 14, 3, R.wood[3]);
      px(b.ctx, 5, 12, 3, 4, R.gold[4]);
      px(b.ctx, 20, 13, 3, 4, R.gold[5]);
      px(b.ctx, 11, 18, 6, 4, R.gold[4]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    stockpile: makeIcon((ctx) => {
      const b = makeCanvas(28, 28);
      px(b.ctx, 3, 16, 22, 8, R.wood[2]);
      px(b.ctx, 5, 10, 8, 7, R.wood[4]);
      px(b.ctx, 14, 9, 9, 8, R.stone[5]);
      px(b.ctx, 14, 9, 9, 2, R.stone[6]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    granary: makeIcon((ctx) => {
      const b = makeCanvas(28, 28);
      px(b.ctx, 5, 12, 18, 12, R.plaster[3]);
      px(b.ctx, 3, 9, 22, 4, R.thatch[3]);
      px(b.ctx, 7, 5, 14, 4, R.thatch[4]);
      px(b.ctx, 10, 16, 8, 8, R.wood[1]);
      px(b.ctx, 11, 19, 6, 4, R.wheat[4]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    market: makeIcon((ctx) => {
      const b = makeCanvas(28, 28);
      px(b.ctx, 4, 15, 20, 9, R.wood[2]);
      px(b.ctx, 3, 13, 22, 3, R.wood[4]);
      for (let i = 0; i < 4; i++) {
        px(b.ctx, 3 + i * 5.5, 6, 5.5, 6, i % 2 === 0 ? R.red[3] : R.plaster[4]);
      }
      px(b.ctx, 12, 17, 4, 4, R.gold[4]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    economy: makeIcon((ctx) => {
      const b = makeCanvas(28, 28);
      drawCircle(b.ctx, 14, 14, 9, R.gold[3]);
      drawCircle(b.ctx, 14, 14, 6, R.gold[5]);
      px(b.ctx, 13, 9, 2, 10, R.gold[2]);
      px(b.ctx, 10, 12, 8, 2, R.gold[2]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    trade: makeIcon((ctx) => {
      const b = makeCanvas(28, 28);
      px(b.ctx, 13, 5, 2, 17, R.gold[4]);
      px(b.ctx, 6, 7, 16, 2, R.gold[4]);
      px(b.ctx, 5, 11, 6, 4, R.gold[5]);
      px(b.ctx, 17, 11, 6, 4, R.gold[5]);
      px(b.ctx, 9, 21, 10, 3, R.gold[3]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
    iron: makeIcon((ctx) => {
      const b = makeCanvas(28, 28);
      px(b.ctx, 6, 12, 16, 10, R.iron[2]);
      px(b.ctx, 8, 9, 12, 4, R.steel[4]);
      ctx.drawImage(applyAutoOutline(b.c), 0, 0);
    }),
  };
}

export function createEconomySprites() {
  return {
    buildings: {
      woodcutter: createWoodcutterSprite(),
      quarry: createQuarrySprite(),
      gold_mine: createGoldMineSprite(),
      stockpile: createStockpileSprite(),
      granary: createGranarySprite(),
      market: createMarketSprite(),
    },
    goldDeposit: createGoldDepositSprite(false),
    goldDepositDepleted: createGoldDepositSprite(true),
    icons: createEconomyIcons(),
  };
}
