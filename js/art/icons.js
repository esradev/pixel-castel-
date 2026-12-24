// Crownhold — Reusable Medieval Pixel-Art UI Icon System
// Pure Canvas 32x32 pixel-art icons with consistent outlines, top-left highlights,
// and unified material ramps. Zero emoji, zero Unicode symbols, zero external assets.

import { OUTLINE, applyAutoOutline, drawCircle, getRamp, makeArtCanvas, px } from './materials.js';

function makeIcon(drawFn) {
  const { c, ctx } = makeArtCanvas(32, 32);
  drawFn(ctx);
  return applyAutoOutline(c, OUTLINE).toDataURL();
}

export function createExtraUIIcons() {
  const gold = getRamp('gold');
  const wood = getRamp('wood');
  const stone = getRamp('limestone');
  const steel = getRamp('steel');
  const iron = getRamp('iron');
  const blue = getRamp('fabricBlue');
  const red = getRamp('fabricRed');
  const green = getRamp('fabricGreen');
  const cream = getRamp('fabricCream');

  return {
    // Magnification controls (replace text +/-)
    zoomIn: makeIcon((ctx) => {
      drawCircle(ctx, 13, 13, 8, steel[4]);
      drawCircle(ctx, 13, 13, 5, getRamp('glass')[5]);
      // Lens glare
      px(ctx, 10, 10, 2, 2, '#eef8ff');
      // Plus sign inside lens
      px(ctx, 12, 9, 2, 8, iron[1]);
      px(ctx, 9, 12, 8, 2, iron[1]);
      // Handle
      for (let i = 0; i < 7; i++) px(ctx, 19 + i, 19 + i, 4, 4, wood[3]);
      px(ctx, 20, 19, 2, 2, wood[5]);
    }),

    zoomOut: makeIcon((ctx) => {
      drawCircle(ctx, 13, 13, 8, steel[4]);
      drawCircle(ctx, 13, 13, 5, getRamp('glass')[4]);
      px(ctx, 10, 10, 2, 2, '#eef8ff');
      // Minus bar inside lens
      px(ctx, 9, 12, 8, 2, iron[1]);
      for (let i = 0; i < 7; i++) px(ctx, 19 + i, 19 + i, 4, 4, wood[3]);
      px(ctx, 20, 19, 2, 2, wood[5]);
    }),

    // Speed chevrons (1x, 1.5x, 2x — zero text dependency)
    speed1: makeIcon((ctx) => {
      for (let y = 0; y < 14; y++) {
        const w = Math.max(1, 7 - Math.abs(y - 7));
        px(ctx, 12, 9 + y, w * 2 - 2, 1, cream[4]);
      }
      px(ctx, 12, 9, 2, 6, cream[6]);
    }),

    speed2: makeIcon((ctx) => {
      for (const ox of [5, 15]) {
        for (let y = 0; y < 14; y++) {
          const w = Math.max(1, 7 - Math.abs(y - 7));
          px(ctx, ox, 9 + y, w * 2 - 3, 1, gold[4]);
        }
        px(ctx, ox, 9, 2, 5, gold[6]);
      }
    }),

    speed3: makeIcon((ctx) => {
      for (const ox of [3, 11, 19]) {
        for (let y = 0; y < 12; y++) {
          const w = Math.max(1, 6 - Math.abs(y - 6));
          px(ctx, ox, 10 + y, w + 1, 1, red[4]);
        }
        px(ctx, ox, 10, 2, 4, gold[5]);
      }
    }),

    // Rotate / cycle building variant icon
    rotate: makeIcon((ctx) => {
      drawCircle(ctx, 16, 16, 9, gold[4]);
      drawCircle(ctx, 16, 16, 5, '#00000000');
      ctx.clearRect(11, 11, 10, 10);
      ctx.clearRect(16, 6, 10, 8);
      // Arrowhead top-right
      px(ctx, 19, 6, 3, 9, gold[5]);
      px(ctx, 22, 8, 3, 5, gold[5]);
      px(ctx, 25, 10, 2, 2, gold[6]);
    }),

    // Clean medieval info emblem (replaces text "!")
    info: makeIcon((ctx) => {
      drawCircle(ctx, 16, 16, 10, gold[3]);
      drawCircle(ctx, 15, 15, 8, gold[5]);
      px(ctx, 14, 9, 4, 4, '#24160d');
      px(ctx, 14, 15, 4, 9, '#24160d');
      px(ctx, 12, 22, 8, 2, '#24160d');
    }),

    // Category icon: All (2x2 medieval tiles grid)
    allGrid: makeIcon((ctx) => {
      px(ctx, 6, 6, 9, 9, gold[4]);
      px(ctx, 17, 6, 9, 9, stone[4]);
      px(ctx, 6, 17, 9, 9, wood[4]);
      px(ctx, 17, 17, 9, 9, blue[4]);
      px(ctx, 7, 7, 7, 2, gold[6]);
      px(ctx, 18, 7, 7, 2, stone[6]);
    }),

    // Trade Buy (gold coin going out, emerald arrow in)
    buyIcon: makeIcon((ctx) => {
      px(ctx, 13, 6, 6, 11, green[4]);
      px(ctx, 8, 15, 16, 4, green[4]);
      px(ctx, 11, 19, 10, 4, green[3]);
      px(ctx, 14, 23, 4, 3, green[5]);
      drawCircle(ctx, 24, 10, 4, gold[4]);
      px(ctx, 23, 8, 2, 2, gold[6]);
    }),

    // Trade Sell (emerald arrow out upward, coin gained)
    sellIcon: makeIcon((ctx) => {
      px(ctx, 14, 6, 4, 3, gold[5]);
      px(ctx, 11, 9, 10, 4, gold[4]);
      px(ctx, 8, 13, 16, 4, gold[4]);
      px(ctx, 13, 17, 6, 9, gold[3]);
    }),

    // Select All soldiers (triple helmet / banners)
    selectAll: makeIcon((ctx) => {
      for (const [cx, cy] of [[10, 14], [22, 14], [16, 10]]) {
        px(ctx, cx - 3, cy, 6, 6, blue[4]);
        px(ctx, cx - 4, cy + 6, 8, 7, steel[4]);
        px(ctx, cx - 1, cy + 7, 2, 5, gold[4]);
      }
      px(ctx, 6, 25, 20, 2, gold[5]);
    }),

    // Select Visible soldiers (frame around unit)
    selectVisible: makeIcon((ctx) => {
      // Corner bracket frame
      px(ctx, 5, 5, 7, 3, gold[5]);
      px(ctx, 5, 5, 3, 7, gold[5]);
      px(ctx, 20, 5, 7, 3, gold[5]);
      px(ctx, 24, 5, 3, 7, gold[5]);
      px(ctx, 5, 24, 7, 3, gold[5]);
      px(ctx, 5, 20, 3, 7, gold[5]);
      px(ctx, 20, 24, 7, 3, gold[5]);
      px(ctx, 24, 20, 3, 7, gold[5]);
      // Center silhouette
      drawCircle(ctx, 16, 13, 3, steel[5]);
      px(ctx, 12, 17, 8, 5, blue[4]);
    }),

    // Call Raid Horn
    raidHorn: makeIcon((ctx) => {
      for (let i = 0; i < 14; i++) {
        const y = 21 - Math.floor(i * 0.7);
        const h = 3 + Math.floor(i * 0.45);
        px(ctx, 6 + i, y - Math.floor(h / 2), 3, h, i > 9 ? gold[5] : red[3]);
      }
      px(ctx, 20, 7, 5, 11, gold[4]);
      px(ctx, 22, 8, 2, 9, '#2b130f');
    }),

    // Gate directions for map quick jump
    westGate: makeIcon((ctx) => {
      px(ctx, 18, 8, 8, 16, stone[4]);
      px(ctx, 20, 13, 4, 11, wood[2]);
      px(ctx, 8, 14, 9, 4, gold[4]);
      px(ctx, 6, 12, 4, 8, gold[5]);
      px(ctx, 4, 15, 3, 2, gold[6]);
    }),

    eastGate: makeIcon((ctx) => {
      px(ctx, 6, 8, 8, 16, stone[4]);
      px(ctx, 8, 13, 4, 11, wood[2]);
      px(ctx, 15, 14, 9, 4, gold[4]);
      px(ctx, 22, 12, 4, 8, gold[5]);
      px(ctx, 25, 15, 3, 2, gold[6]);
    }),

    // Save Scroll / Seal
    save: makeIcon((ctx) => {
      px(ctx, 8, 6, 16, 20, cream[4]);
      px(ctx, 10, 9, 12, 2, wood[3]);
      px(ctx, 10, 13, 12, 2, wood[3]);
      px(ctx, 10, 17, 8, 2, wood[3]);
      drawCircle(ctx, 20, 21, 4, red[4]);
      px(ctx, 19, 20, 2, 2, gold[5]);
    }),

    // Restart / Reset Arrow
    restart: makeIcon((ctx) => {
      drawCircle(ctx, 16, 16, 9, cream[4]);
      ctx.clearRect(11, 11, 10, 10);
      ctx.clearRect(17, 6, 9, 7);
      px(ctx, 19, 6, 3, 9, cream[5]);
      px(ctx, 22, 8, 3, 5, cream[5]);
    }),

    // Menu / Exit Gate
    menuExit: makeIcon((ctx) => {
      px(ctx, 6, 6, 12, 20, wood[3]);
      px(ctx, 8, 8, 8, 16, wood[2]);
      px(ctx, 15, 15, 10, 3, gold[4]);
      px(ctx, 21, 12, 3, 9, gold[5]);
      px(ctx, 24, 15, 3, 3, gold[6]);
    }),

    // Plus / Minus mini icons (for assign/remove workers)
    plus: makeIcon((ctx) => {
      px(ctx, 13, 7, 6, 18, green[4]);
      px(ctx, 7, 13, 18, 6, green[4]);
      px(ctx, 14, 8, 4, 2, green[6]);
      px(ctx, 8, 14, 16, 2, green[5]);
    }),

    minus: makeIcon((ctx) => {
      px(ctx, 7, 13, 18, 6, red[4]);
      px(ctx, 8, 14, 16, 2, red[5]);
    }),

    // Upgrade chevron star
    upgrade: makeIcon((ctx) => {
      px(ctx, 13, 8, 6, 18, gold[4]);
      px(ctx, 7, 12, 18, 5, gold[5]);
      px(ctx, 10, 8, 12, 5, gold[5]);
      px(ctx, 13, 5, 6, 4, gold[6]);
    }),

    // Auto-Repair wrench + gear badge
    autoRepair: makeIcon((ctx) => {
      drawCircle(ctx, 16, 16, 9, steel[4]);
      drawCircle(ctx, 16, 16, 4, iron[1]);
      for (const [tx, ty] of [[14, 4], [14, 24], [4, 14], [24, 14]]) {
        px(ctx, tx, ty, 4, 4, steel[5]);
      }
      px(ctx, 19, 6, 5, 5, green[4]);
    }),

    // Follow / Protect shield + star
    protect: makeIcon((ctx) => {
      px(ctx, 7, 6, 18, 11, blue[3]);
      px(ctx, 9, 17, 14, 5, blue[2]);
      px(ctx, 12, 22, 8, 4, blue[1]);
      px(ctx, 14, 8, 4, 14, gold[5]);
      px(ctx, 10, 12, 12, 4, gold[5]);
    }),

    // Royal Chancellor / Kingdom Advisor portrait (velvet cap, gold trim, beard & scroll)
    advisor: makeIcon((ctx) => {
      const skin = getRamp('skin');
      // Robe shoulders
      px(ctx, 6, 20, 20, 9, blue[2]);
      px(ctx, 8, 19, 16, 4, blue[3]);
      px(ctx, 11, 20, 10, 9, blue[1]);
      // Gold mantle clasp & trim
      px(ctx, 10, 20, 3, 9, gold[4]);
      px(ctx, 19, 20, 3, 9, gold[4]);
      px(ctx, 13, 21, 6, 3, gold[5]);
      px(ctx, 15, 22, 2, 2, red[4]);
      // White wise beard
      px(ctx, 10, 15, 12, 5, cream[5]);
      px(ctx, 11, 20, 10, 3, cream[4]);
      px(ctx, 13, 23, 6, 2, cream[3]);
      // Face
      px(ctx, 10, 10, 12, 6, skin[4]);
      px(ctx, 11, 10, 10, 2, skin[5]);
      // Eyes & brows
      px(ctx, 12, 13, 2, 2, iron[0]);
      px(ctx, 18, 13, 2, 2, iron[0]);
      px(ctx, 11, 11, 4, 1, cream[4]);
      px(ctx, 17, 11, 4, 1, cream[4]);
      // Mustache
      px(ctx, 12, 15, 8, 2, cream[5]);
      // Royal velvet scholar cap with gold band
      px(ctx, 8, 6, 16, 4, blue[3]);
      px(ctx, 10, 4, 12, 3, blue[4]);
      px(ctx, 9, 9, 14, 2, gold[4]);
      px(ctx, 14, 8, 4, 3, gold[6]);
      // Tiny scroll held at side
      px(ctx, 21, 22, 6, 5, cream[5]);
      px(ctx, 22, 21, 4, 1, gold[4]);
      px(ctx, 22, 27, 4, 1, gold[4]);
    }),

    // Skip forward double chevron
    skip: makeIcon((ctx) => {
      for (let i = 0; i < 6; i++) {
        px(ctx, 7 + i, 10 + i, 3, 12 - i * 2, cream[4]);
        px(ctx, 15 + i, 10 + i, 3, 12 - i * 2, gold[4]);
      }
      px(ctx, 22, 9, 3, 14, gold[5]);
    }),

    // Target / Locate crosshair
    target: makeIcon((ctx) => {
      drawCircle(ctx, 16, 16, 9, gold[4]);
      drawCircle(ctx, 16, 16, 6, iron[0]);
      drawCircle(ctx, 16, 16, 2, gold[6]);
      px(ctx, 15, 4, 2, 5, gold[5]);
      px(ctx, 15, 23, 2, 5, gold[5]);
      px(ctx, 4, 15, 5, 2, gold[5]);
      px(ctx, 23, 15, 5, 2, gold[5]);
    }),

    // Next / Cycle suggestion chevron
    nextIcon: makeIcon((ctx) => {
      for (let i = 0; i < 7; i++) {
        px(ctx, 10 + i, 9 + i, 4, 14 - i * 2, gold[4]);
      }
      px(ctx, 11, 11, 2, 10, gold[6]);
    }),
  };
}
