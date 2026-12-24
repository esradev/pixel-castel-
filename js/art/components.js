// Crownhold — Reusable Modular Architectural Component Library
// Every building and construction stage is composed from these shared medieval pieces.
// Pure Canvas API + zero external dependencies.

import {
  OUTLINE,
  SHADOW_CAST,
  drawCircle,
  drawEllipse,
  drawRivets,
  drawSpeckle,
  drawWoodGrain,
  getRamp,
  hash2,
  px,
  rectOutline,
  seededRng,
} from './materials.js';

// ========================
// STONE COMPONENTS
// ========================

export function stoneBlock(ctx, x, y, w, h, mat = 'limestone', seed = 1) {
  const r = getRamp(mat);
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const v = hash2(rx, ry, seed);
  const body = v < 0.25 ? r[2] : v > 0.78 ? r[4] : r[3];
  px(ctx, rx, ry, rw, rh, body);
  // Top-left bevel highlight
  px(ctx, rx, ry, rw - 1, 1, r[5]);
  px(ctx, rx, ry, 1, rh - 1, r[4]);
  // Bottom-right carved shadow
  px(ctx, rx, ry + rh - 1, rw, 1, r[1]);
  px(ctx, rx + rw - 1, ry + 1, 1, rh - 1, r[2]);
  if (rw > 6 && rh > 4 && v > 0.6) {
    px(ctx, rx + 2, ry + 2, 1, 1, r[6]);
  }
}

export function stoneFoundation(ctx, x, y, w, h, mat = 'roughStone', seed = 5, fillRatio = 1) {
  const r = getRamp(mat);
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const activeH = Math.max(2, Math.round(rh * Math.max(0.1, Math.min(1, fillRatio))));

  // Earth trench shadow under foundation
  px(ctx, rx - 2, ry + rh - 2, rw + 4, 4, SHADOW_CAST);
  // Excavated earth bed
  px(ctx, rx - 1, ry, rw + 2, rh, getRamp('dirt')[1]);
  px(ctx, rx, ry + 1, rw, rh - 2, getRamp('dirt')[2]);

  // Progressive stone footing courses
  const rowH = 5;
  for (let py = ry + rh - rowH; py >= ry + rh - activeH; py -= rowH) {
    const ch = Math.min(rowH, py + rowH - ry);
    const offset = ((Math.floor((ry + rh - py) / rowH)) % 2) * 5;
    for (let pxX = rx - offset; pxX < rx + rw; pxX += 10) {
      const bx = Math.max(rx, pxX);
      const bw = Math.min(rx + rw, pxX + 9) - bx;
      if (bw < 2) continue;
      if (fillRatio < 0.99 && hash2(bx, py, seed) > fillRatio + 0.15) continue;
      stoneBlock(ctx, bx, py, bw, ch, r, seed + py);
    }
  }
  if (fillRatio >= 0.95) {
    // Crisp dark perimeter line
    px(ctx, rx - 1, ry + rh, rw + 2, 1, OUTLINE);
    px(ctx, rx - 1, ry + rh - activeH, 1, activeH, OUTLINE);
    px(ctx, rx + rw, ry + rh - activeH, 1, activeH, OUTLINE);
  }
}

export function stoneWall(ctx, x, y, w, h, opts = {}) {
  const {
    mat = 'limestone',
    seed = 11,
    courseH = 7,
    blockW = 14,
    mossBase = true,
    topHighlight = true,
    border = true,
    fillRatio = 1.0, // for progressive construction
    sideShade = 'none', // 'left' | 'right' | 'none'
    damageTier = 0,
  } = opts;
  const r = getRamp(mat);
  const moss = getRamp('moss');
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const builtH = Math.max(0, Math.round(rh * Math.max(0, Math.min(1, fillRatio))));
  if (builtH <= 0) return;
  const startY = ry + rh - builtH;

  if (border) {
    px(ctx, rx - 1, startY - 1, rw + 2, builtH + 2, OUTLINE);
  }
  // Mortar bed
  px(ctx, rx, startY, rw, builtH, r[0]);

  const rows = Math.ceil(rh / courseH);
  for (let row = 0; row < rows; row++) {
    const by = ry + rh - (row + 1) * courseH;
    const clampedTop = Math.max(startY, by);
    const clampedBot = Math.min(ry + rh, by + courseH - 1);
    const ch = clampedBot - clampedTop;
    if (ch <= 0) continue;
    const shift = (row % 2) * Math.floor(blockW / 2);
    for (let cx = rx - shift; cx < rx + rw; cx += blockW) {
      const bx = Math.max(rx, cx);
      const bw = Math.min(rx + rw, cx + blockW - 1) - bx;
      if (bw < 2) continue;
      // Top unfinished course looks ragged
      if (clampedTop === startY && fillRatio < 0.99 && hash2(bx, row, seed + 17) > 0.72) continue;
      const tone = hash2(bx, by, seed);
      const color =
        sideShade === 'right'
          ? tone < 0.4 ? r[1] : r[2]
          : sideShade === 'left'
            ? tone < 0.3 ? r[3] : r[4]
            : tone < 0.2 ? r[2] : tone > 0.8 ? r[4] : r[3];
      px(ctx, bx, clampedTop, bw, ch, color);
      if (sideShade !== 'right') {
        px(ctx, bx, clampedTop, bw - 1, 1, r[5]);
      }
      px(ctx, bx, clampedTop + ch - 1, bw, 1, r[1]);
      if (bw > 5 && hash2(bx + 3, by + 2, seed) > 0.74) {
        px(ctx, bx + 2, clampedTop + 1, 2, 1, r[6]);
      }
      // Subtle weathering / missing brick at high damage
      if (damageTier >= 2 && hash2(bx, by, seed + 99) < 0.12 * damageTier) {
        px(ctx, bx + 1, clampedTop + 1, Math.max(1, bw - 2), Math.max(1, ch - 2), r[0]);
      }
    }
  }

  if (topHighlight && fillRatio >= 0.98) {
    px(ctx, rx, startY, rw, 2, r[5]);
    px(ctx, rx, startY + 2, rw, 1, r[4]);
  }
  if (mossBase && builtH > 10) {
    for (let mx = rx; mx < rx + rw; mx += 3) {
      const mh = Math.floor(hash2(mx, ry + rh, seed + 41) * 5);
      if (mh > 1) {
        px(ctx, mx, ry + rh - mh, 2, mh, moss[2]);
        px(ctx, mx, ry + rh - mh, 1, 1, moss[4]);
      }
    }
  }
  if (damageTier >= 1) {
    crackedOverlay(ctx, rx, startY, rw, builtH, damageTier, seed + 31);
  }
}

export function stonePillar(ctx, x, y, w, h, mat = 'limestone', seed = 9) {
  const r = getRamp(mat);
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  px(ctx, rx - 1, ry - 1, rw + 2, rh + 2, OUTLINE);
  px(ctx, rx, ry, rw, rh, r[3]);
  px(ctx, rx, ry, Math.max(1, Math.floor(rw * 0.4)), rh, r[4]);
  px(ctx, rx + rw - Math.max(1, Math.floor(rw * 0.3)), ry, Math.max(1, Math.floor(rw * 0.3)), rh, r[2]);
  // Horizontal ashlar joints
  for (let jy = ry + 6; jy < ry + rh - 2; jy += 7) {
    px(ctx, rx, jy, rw, 1, r[1]);
    px(ctx, rx, jy + 1, rw - 1, 1, r[5]);
  }
  // Capital & base plinth
  px(ctx, rx - 2, ry, rw + 4, 4, r[4]);
  px(ctx, rx - 2, ry, rw + 4, 1, r[6]);
  px(ctx, rx - 2, ry + 3, rw + 4, 1, r[1]);
  px(ctx, rx - 2, ry + rh - 4, rw + 4, 4, r[2]);
  px(ctx, rx - 2, ry + rh - 4, rw + 4, 1, r[4]);
  drawSpeckle(ctx, rx, ry + 4, rw, rh - 8, r, seed, 0.14);
}

export function stoneTrim(ctx, x, y, w, h = 4, mat = 'limestone') {
  const r = getRamp(mat);
  rectOutline(ctx, x, y, w, h, r[4]);
  px(ctx, x, y, w, 1, r[6]);
  px(ctx, x, y + h - 1, w, 1, r[1]);
  for (let tx = x + 6; tx < x + w - 2; tx += 8) {
    px(ctx, tx, y + 1, 1, h - 2, r[2]);
  }
}

export function battlements(ctx, x, y, w, opts = {}) {
  const { mat = 'limestone', merlonW = 9, gapW = 5, merlonH = 8, seed = 23, damageTier = 0 } = opts;
  const r = getRamp(mat);
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  // Machicolation stone lip / corbels
  px(ctx, rx - 1, ry + merlonH - 1, rw + 2, 6, OUTLINE);
  px(ctx, rx, ry + merlonH, rw, 4, r[3]);
  px(ctx, rx, ry + merlonH, rw, 1, r[5]);
  for (let cx = rx + 2; cx < rx + rw - 3; cx += 6) {
    px(ctx, cx, ry + merlonH + 4, 3, 2, r[1]);
    px(ctx, cx, ry + merlonH + 3, 2, 1, r[4]);
  }
  // Crenellated merlons
  const step = merlonW + gapW;
  let idx = 0;
  for (let mx = rx; mx < rx + rw - 3; mx += step) {
    const mw = Math.min(merlonW, rx + rw - mx);
    if (damageTier >= 2 && hash2(mx, ry, seed + idx) < 0.25 * damageTier) {
      // Broken chipped merlon stump
      px(ctx, mx - 1, ry + merlonH - 4, mw + 2, 5, OUTLINE);
      px(ctx, mx, ry + merlonH - 3, mw, 3, r[2]);
      px(ctx, mx, ry + merlonH - 3, mw - 2, 1, r[4]);
    } else {
      px(ctx, mx - 1, ry - 1, mw + 2, merlonH + 1, OUTLINE);
      px(ctx, mx, ry, mw, merlonH, r[3]);
      px(ctx, mx, ry, mw, 2, r[5]);
      px(ctx, mx, ry, Math.max(1, mw - 2), 1, r[6]);
      px(ctx, mx + mw - 1, ry, 1, merlonH, r[1]);
      px(ctx, mx, ry + merlonH - 2, mw, 2, r[2]);
    }
    idx++;
  }
}

export function stoneArch(ctx, x, y, w, h, mat = 'limestone', fillInterior = true) {
  const r = getRamp(mat);
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const cx = rx + rw / 2;
  const archR = rw / 2;

  // Stone surround blocks
  px(ctx, rx - 3, ry - 2, rw + 6, rh + 2, OUTLINE);
  px(ctx, rx - 2, ry - 1, rw + 4, rh + 1, r[3]);
  px(ctx, rx - 2, ry - 1, rw + 4, 2, r[5]);
  px(ctx, rx - 2, ry, 2, rh, r[4]);
  px(ctx, rx + rw, ry, 2, rh, r[1]);

  if (fillInterior) {
    px(ctx, rx, ry + Math.round(archR * 0.55), rw, rh - Math.round(archR * 0.55), '#120d0a');
    drawEllipse(ctx, cx, ry + archR * 0.65, archR, archR * 0.65, '#120d0a');
  }
  // Keystone at apex
  rectOutline(ctx, Math.round(cx - 2), ry - 3, 4, 5, r[5]);
}

export function stoneStairs(ctx, x, y, w, steps = 4, mat = 'limestone') {
  const r = getRamp(mat);
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  for (let i = 0; i < steps; i++) {
    const sy = ry + i * 4;
    const sw = rw + i * 2;
    const sx = rx - i;
    px(ctx, sx - 1, sy, sw + 2, 5, OUTLINE);
    px(ctx, sx, sy, sw, 2, r[5]);
    px(ctx, sx, sy + 2, sw, 2, r[2]);
    px(ctx, sx, sy, sw, 1, r[6]);
  }
}

export function stoneRubble(ctx, x, y, w, h, mat = 'roughStone', seed = 4) {
  const r = getRamp(mat);
  const rng = seededRng(seed);
  const count = Math.max(4, Math.floor((w * h) / 48));
  for (let i = 0; i < count; i++) {
    const bx = x + rng() * (w - 6);
    const by = y + rng() * (h - 4);
    const bw = 3 + Math.floor(rng() * 5);
    const bh = 2 + Math.floor(rng() * 4);
    px(ctx, bx - 1, by - 1, bw + 2, bh + 2, OUTLINE);
    px(ctx, bx, by, bw, bh, rng() > 0.45 ? r[3] : r[2]);
    px(ctx, bx, by, Math.max(1, bw - 1), 1, r[5]);
  }
}

export function crackedOverlay(ctx, x, y, w, h, tier = 1, seed = 21) {
  const rng = seededRng(seed);
  const numCracks = tier === 1 ? 2 : tier === 2 ? 4 : 7;
  for (let i = 0; i < numCracks; i++) {
    let cx = Math.round(x + 3 + rng() * Math.max(2, w - 6));
    let cy = Math.round(y + 3 + rng() * Math.max(2, h - 6));
    const segs = 3 + tier * 2;
    for (let s = 0; s < segs; s++) {
      const sw = tier >= 3 && s % 2 === 0 ? 2 : 1;
      px(ctx, cx, cy, sw, 2, '#140e0c');
      if (s === 1) px(ctx, cx + 1, cy + 1, 1, 1, '#362a24');
      cx += Math.floor((rng() - 0.5) * 4);
      cy += Math.floor(rng() * 3) + 1;
      if (cy >= y + h - 2 || cx <= x + 1 || cx >= x + w - 2) break;
    }
  }
  if (tier >= 3) {
    // Scorch / dark breach patches
    const bCount = Math.max(1, Math.floor((w * h) / 700));
    for (let b = 0; b < bCount; b++) {
      const bx = Math.round(x + 4 + rng() * Math.max(2, w - 12));
      const by = Math.round(y + 4 + rng() * Math.max(2, h - 12));
      drawEllipse(ctx, bx + 4, by + 3, 5, 4, 'rgba(18, 12, 10, 0.72)');
      px(ctx, bx + 2, by + 2, 4, 3, '#100a08');
    }
  }
}

// ========================
// WOODEN COMPONENTS
// ========================

export function timberPost(ctx, x, y, w, h, mat = 'oakTimber') {
  const r = getRamp(mat);
  rectOutline(ctx, x, y, w, h, r[3]);
  px(ctx, x, y, 1, h, r[5]);
  px(ctx, x + w - 1, y, 1, h, r[1]);
  drawWoodGrain(ctx, x, y, w, h, r, false, x * 7 + y);
}

export function timberBeam(ctx, x, y, w, h = 4, mat = 'oakTimber') {
  const r = getRamp(mat);
  rectOutline(ctx, x, y, w, h, r[3]);
  px(ctx, x, y, w, 1, r[5]);
  px(ctx, x, y + h - 1, w, 1, r[1]);
  drawWoodGrain(ctx, x, y, w, h, r, true, x + y * 5);
}

export function timberPlanks(ctx, x, y, w, h, opts = {}) {
  const { mat = 'wood', seed = 17, horizontal = true, plankSize = 5, border = true, fillRatio = 1, damageTier = 0 } = opts;
  const r = getRamp(mat);
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const builtH = Math.max(0, Math.round(rh * fillRatio));
  if (builtH <= 0) return;
  const startY = ry + rh - builtH;
  if (border) {
    px(ctx, rx - 1, startY - 1, rw + 2, builtH + 2, OUTLINE);
  }
  px(ctx, rx, startY, rw, builtH, r[0]);
  if (horizontal) {
    for (let py = ry + rh - plankSize; py >= startY - plankSize; py -= plankSize) {
      const top = Math.max(startY, py);
      const bot = Math.min(ry + rh, py + plankSize - 1);
      if (bot <= top) continue;
      if (damageTier >= 2 && hash2(rx, py, seed + 8) < 0.14 * damageTier) continue;
      const v = hash2(rx, py, seed);
      px(ctx, rx, top, rw, bot - top, v < 0.3 ? r[2] : v > 0.72 ? r[4] : r[3]);
      px(ctx, rx, top, rw, 1, r[5]);
      // Occasional plank seam
      const seam = rx + 6 + Math.floor(hash2(rx + 2, py, seed) * Math.max(1, rw - 12));
      if (rw > 12) px(ctx, seam, top, 1, bot - top, r[1]);
    }
  } else {
    for (let cx = rx; cx < rx + rw; cx += plankSize) {
      const pw = Math.min(plankSize - 1, rx + rw - cx);
      if (pw <= 0) continue;
      if (damageTier >= 2 && hash2(cx, ry, seed + 9) < 0.14 * damageTier) continue;
      const v = hash2(cx, ry, seed);
      px(ctx, cx, startY, pw, builtH, v < 0.3 ? r[2] : v > 0.72 ? r[4] : r[3]);
      px(ctx, cx, startY, 1, builtH, r[5]);
    }
  }
  if (damageTier >= 1) {
    crackedOverlay(ctx, rx, startY, rw, builtH, damageTier, seed + 19);
  }
}

export function woodFloor(ctx, x, y, w, h, mat = 'plankLight', seed = 3) {
  timberPlanks(ctx, x, y, w, h, { mat, seed, horizontal: true, plankSize: 5, border: true });
}

export function woodDoor(ctx, x, y, w, h, opts = {}) {
  const { mat = 'wood', arched = true, ironBands = true, handleSide = 'right' } = opts;
  const r = getRamp(mat);
  const iron = getRamp('iron');
  const gold = getRamp('gold');
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);

  px(ctx, rx - 2, ry - 2, rw + 4, rh + 3, OUTLINE);
  px(ctx, rx - 1, ry - 1, rw + 2, rh + 1, getRamp('oakTimber')[2]);
  px(ctx, rx, ry, rw, rh, r[2]);
  for (let cx = rx + 2; cx < rx + rw - 1; cx += 3) {
    px(ctx, cx, ry, 1, rh, r[1]);
    px(ctx, cx + 1, ry, 1, rh, r[4]);
  }
  if (arched && rw >= 10) {
    px(ctx, rx, ry, 2, 2, getRamp('oakTimber')[1]);
    px(ctx, rx + rw - 2, ry, 2, 2, getRamp('oakTimber')[1]);
  }
  if (ironBands) {
    px(ctx, rx, ry + Math.floor(rh * 0.28), rw, 2, iron[2]);
    px(ctx, rx, ry + Math.floor(rh * 0.72), rw, 2, iron[2]);
    drawRivets(ctx, [[rx + 1, ry + Math.floor(rh * 0.28)], [rx + rw - 3, ry + Math.floor(rh * 0.28)]]);
  }
  const hx = handleSide === 'right' ? rx + rw - 4 : rx + 2;
  px(ctx, hx, ry + Math.floor(rh * 0.5), 2, 2, gold[4]);
}

export function woodDoubleDoor(ctx, x, y, w, h, opts = {}) {
  const half = Math.floor(w / 2);
  woodDoor(ctx, x, y, half, h, { ...opts, handleSide: 'right' });
  woodDoor(ctx, x + half, y, w - half, h, { ...opts, handleSide: 'left' });
  px(ctx, x + half - 1, y, 2, h, OUTLINE);
}

export function windowFrame(ctx, x, y, w, h, opts = {}) {
  const { lit = true, shutters = false, shutterMat = 'fabricRed', broken = false, mullion = true } = opts;
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const glass = getRamp('glass');
  const wood = getRamp('oakTimber');

  if (shutters) {
    const sr = getRamp(shutterMat);
    rectOutline(ctx, rx - 4, ry, 3, rh, sr[3]);
    px(ctx, rx - 4, ry, 1, rh, sr[4]);
    rectOutline(ctx, rx + rw + 1, ry, 3, rh, sr[2]);
    px(ctx, rx + rw + 1, ry, 1, rh, sr[4]);
  }

  // Timber frame & sill
  px(ctx, rx - 1, ry - 1, rw + 2, rh + 3, OUTLINE);
  px(ctx, rx, ry, rw, rh, broken ? '#120c0a' : lit ? '#f2cc6e' : glass[2]);
  if (!broken) {
    if (lit) {
      px(ctx, rx + 1, ry + 1, Math.max(1, rw - 2), Math.max(1, rh - 3), '#ffe89c');
      px(ctx, rx, ry + rh - 2, rw, 2, '#cf8e2d');
    } else {
      px(ctx, rx, ry, Math.max(1, rw - 2), 2, glass[5]);
      px(ctx, rx + 1, ry + 1, 2, Math.max(1, rh - 3), glass[6]);
    }
    if (mullion && rw >= 6) {
      px(ctx, rx + Math.floor(rw / 2), ry, 1, rh, wood[1]);
      px(ctx, rx, ry + Math.floor(rh / 2), rw, 1, wood[1]);
    }
  } else {
    // Jagged broken glass shards
    px(ctx, rx, ry, 2, 3, glass[4]);
    px(ctx, rx + rw - 2, ry + rh - 3, 2, 3, glass[3]);
  }
  // Sunlit stone/wood sill
  px(ctx, rx - 2, ry + rh, rw + 4, 2, wood[4]);
  px(ctx, rx - 2, ry + rh + 1, rw + 4, 1, wood[1]);
}

export function woodBalcony(ctx, x, y, w, h = 10, mat = 'oakTimber') {
  const r = getRamp(mat);
  rectOutline(ctx, x, y + h - 3, w, 3, r[3]);
  px(ctx, x, y + h - 3, w, 1, r[5]);
  // Balusters
  for (let bx = x + 2; bx < x + w - 1; bx += 5) {
    px(ctx, bx, y, 2, h - 2, r[2]);
    px(ctx, bx, y, 1, h - 2, r[4]);
  }
  // Top handrail
  timberBeam(ctx, x - 1, y - 1, w + 2, 2, mat);
}

export function roofRafters(ctx, x, y, w, h, mat = 'oakTimber', fillRatio = 1) {
  const r = getRamp(mat);
  const cx = x + w / 2;
  const count = Math.max(4, Math.floor(w / 10));
  const active = Math.max(2, Math.round(count * fillRatio));
  for (let i = 0; i < count; i++) {
    if (i >= active) continue;
    const bx = x + Math.round((i / (count - 1)) * (w - 3));
    const t = Math.abs(bx + 1 - cx) / Math.max(1, w / 2);
    const topY = y + Math.round(t * (h * 0.85));
    // Left/right sloped rafter beam
    px(ctx, bx - 1, topY, 3, (y + h) - topY, OUTLINE);
    px(ctx, bx, topY, 2, (y + h) - topY, r[4]);
  }
  // Ridge beam across apex
  timberBeam(ctx, x + 2, y, w - 4, 3, mat);
  // Purlin cross beams
  timberBeam(ctx, x, y + Math.round(h * 0.45), w, 2, mat);
  timberBeam(ctx, x - 1, y + h - 2, w + 2, 3, mat);
}

export function woodFence(ctx, x, y, w, mat = 'wood') {
  const r = getRamp(mat);
  timberBeam(ctx, x, y + 3, w, 2, mat);
  timberBeam(ctx, x, y + 8, w, 2, mat);
  for (let pxX = x; pxX < x + w; pxX += 8) {
    timberPost(ctx, pxX, y, 3, 12, r);
  }
}

// ========================
// ROOF COMPONENTS
// ========================

export function pitchedRoof(ctx, x, y, w, h, opts = {}) {
  const {
    mat = 'clayTile',
    style = 'tile', // 'tile' | 'thatch' | 'slate'
    seed = 29,
    overhang = 4,
    fillRatio = 1.0,
    damageTier = 0,
    ridgeCap = true,
  } = opts;
  const r = getRamp(mat);
  const rx = Math.round(x - overhang);
  const ry = Math.round(y);
  const rw = Math.round(w + overhang * 2);
  const rh = Math.round(h);
  const builtRows = Math.max(1, Math.round(rh * Math.max(0, Math.min(1, fillRatio))));

  // Drop shadow cast under eaves onto wall
  if (fillRatio >= 0.95) {
    px(ctx, rx + 2, ry + rh, rw - 4, 4, SHADOW_CAST);
  }

  for (let row = 0; row < rh; row++) {
    // Progressive roof tiling bottom-to-top
    if (rh - row > builtRows) continue;
    const t = row / Math.max(1, rh - 1);
    const halfSpan = Math.round((rw * 0.5) * (0.28 + t * 0.72));
    const lx = Math.round(rx + rw / 2 - halfSpan);
    const lw = halfSpan * 2;
    const py = ry + row;

    // 1px dark silhouette edges
    px(ctx, lx - 1, py, 1, 1, OUTLINE);
    px(ctx, lx + lw, py, 1, 1, OUTLINE);

    if (style === 'thatch') {
      const band = Math.floor(row / 5);
      for (let bx = lx; bx < lx + lw; bx += 2) {
        const hv = hash2(bx, row, seed);
        const shade = bx < rx + rw * 0.45 ? 1 : bx > rx + rw * 0.7 ? -1 : 0;
        const idx = Math.max(1, Math.min(6, (row % 5 === 4 ? 1 : hv > 0.65 ? 4 : hv < 0.28 ? 2 : 3) + shade));
        px(ctx, bx, py, Math.min(2, lx + lw - bx), 1, r[idx]);
      }
      if (row % 5 === 4 && row < rh - 2) {
        px(ctx, lx + 1, py + 1, lw - 2, 1, r[0]);
      }
      if (band === 0 && row === 0) px(ctx, lx, py, lw, 1, r[5]);
    } else {
      const shingleH = style === 'slate' ? 5 : 4;
      const shingleW = style === 'slate' ? 7 : 6;
      const rowInShingle = row % shingleH;
      const stagger = (Math.floor(row / shingleH) % 2) * Math.floor(shingleW / 2);
      for (let bx = lx; bx < lx + lw; bx++) {
        const relX = (bx + stagger) % shingleW;
        const tileId = Math.floor((bx + stagger) / shingleW) + Math.floor(row / shingleH) * 19;
        // Missing tile damage hole
        if (damageTier >= 2 && hash2(tileId, Math.floor(row / shingleH), seed + 77) < 0.08 * damageTier) {
          px(ctx, bx, py, 1, 1, '#1c120d');
          continue;
        }
        const sideLight = bx < rx + rw * 0.45 ? 1 : bx > rx + rw * 0.72 ? -1 : 0;
        const v = hash2(tileId, row, seed);
        let idx = 3 + sideLight;
        if (rowInShingle === 0) idx += 1;
        else if (rowInShingle === shingleH - 1) idx -= 2;
        else if (relX === 0) idx -= 1;
        else if (v > 0.78) idx += 1;
        else if (v < 0.2) idx -= 1;
        idx = Math.max(0, Math.min(6, idx));
        px(ctx, bx, py, 1, 1, r[idx]);
      }
    }
  }

  // Ridge beam cap
  if (ridgeCap && fillRatio >= 0.92) {
    const ridgeW = Math.round(rw * 0.34);
    const rcx = Math.round(rx + rw / 2 - ridgeW / 2);
    rectOutline(ctx, rcx, ry - 2, ridgeW, 3, r[5]);
    px(ctx, rcx, ry - 2, ridgeW, 1, r[6]);
  }

  // Eave bottom trim
  if (fillRatio >= 0.15) {
    px(ctx, rx - 1, ry + rh - 1, rw + 2, 2, OUTLINE);
    px(ctx, rx, ry + rh - 2, rw, 1, r[1]);
  }
}

export function conicalSpire(ctx, cx, tipY, baseW, h, mat = 'slateTile', seed = 31) {
  const r = getRamp(mat);
  for (let row = 0; row < h; row++) {
    const t = row / Math.max(1, h - 1);
    const half = Math.max(1, Math.round((baseW / 2) * t));
    const py = tipY + row;
    const lx = Math.round(cx - half);
    px(ctx, lx - 1, py, 1, 1, OUTLINE);
    px(ctx, lx + half * 2, py, 1, 1, OUTLINE);
    for (let x = lx; x < lx + half * 2; x++) {
      const nx = (x - cx) / Math.max(1, half);
      let idx = nx < -0.35 ? 5 : nx < 0 ? 4 : nx < 0.4 ? 3 : nx < 0.75 ? 2 : 1;
      if (row % 4 === 3) idx = Math.max(0, idx - 1);
      if (hash2(x, py, seed) > 0.85) idx = Math.min(6, idx + 1);
      px(ctx, x, py, 1, 1, r[idx]);
    }
  }
  // Gold finial tip
  px(ctx, cx - 1, tipY - 4, 2, 5, getRamp('gold')[4]);
  px(ctx, cx - 1, tipY - 5, 2, 2, getRamp('gold')[6]);
}

export function chimney(ctx, x, y, w = 8, h = 16, mat = 'brick', damageTier = 0) {
  const r = getRamp(mat);
  const actualH = damageTier >= 3 ? Math.max(6, h - 6) : h;
  const startY = y + (h - actualH);
  px(ctx, x - 1, startY - 1, w + 2, actualH + 2, OUTLINE);
  px(ctx, x, startY, w, actualH, r[3]);
  px(ctx, x, startY, 2, actualH, r[5]);
  px(ctx, x + w - 2, startY, 2, actualH, r[1]);
  for (let by = startY + 3; by < y + h; by += 4) {
    px(ctx, x, by, w, 1, r[1]);
  }
  // Cap rim
  rectOutline(ctx, x - 1, startY - 2, w + 2, 3, r[4]);
  px(ctx, x + 1, startY - 2, w - 2, 1, '#1c120d');
}

// ========================
// ARCHITECTURAL DETAILS & PROPS
// ========================

export function banner(ctx, x, y, w = 8, h = 18, mat = 'fabricBlue', emblem = true) {
  const r = getRamp(mat);
  const g = getRamp('gold');
  // Crossbar pole
  px(ctx, x - 2, y - 1, w + 4, 2, getRamp('wood')[4]);
  px(ctx, x - 1, y, w + 2, h, OUTLINE);
  px(ctx, x, y + 1, w, h - 4, r[3]);
  px(ctx, x, y + 1, 2, h - 4, r[5]);
  px(ctx, x + w - 2, y + 1, 2, h - 4, r[1]);
  // Swallowtail notch bottom
  px(ctx, x, y + h - 3, Math.ceil(w / 2) - 1, 2, r[2]);
  px(ctx, x + Math.floor(w / 2) + 1, y + h - 3, Math.ceil(w / 2) - 1, 2, r[2]);
  if (emblem && w >= 6) {
    const cx = x + Math.floor(w / 2);
    px(ctx, cx - 1, y + 4, 2, 7, g[4]);
    px(ctx, cx - 2, y + 6, 4, 2, g[4]);
    px(ctx, cx - 1, y + 5, 1, 1, g[6]);
  }
}

export function torchSconce(ctx, x, y) {
  const iron = getRamp('iron');
  const wood = getRamp('wood');
  px(ctx, x - 1, y, 3, 7, OUTLINE);
  px(ctx, x, y + 1, 1, 5, wood[4]);
  px(ctx, x - 1, y, 3, 2, iron[3]);
  px(ctx, x - 1, y - 1, 3, 2, getRamp('ember')[4]);
  px(ctx, x, y - 1, 1, 1, getRamp('ember')[6]);
}

export function barrel(ctx, x, y, w = 8, h = 10) {
  const r = getRamp('wood');
  const iron = getRamp('iron');
  px(ctx, x - 1, y, w + 2, h + 1, OUTLINE);
  px(ctx, x, y + 1, w, h - 1, r[3]);
  px(ctx, x + 1, y + 1, 2, h - 1, r[5]);
  px(ctx, x + w - 2, y + 1, 2, h - 1, r[1]);
  px(ctx, x, y + 1, w, 2, r[2]);
  px(ctx, x, y + 3, w, 1, iron[3]);
  px(ctx, x, y + h - 3, w, 1, iron[3]);
}

export function crate(ctx, x, y, w = 10, h = 9) {
  const r = getRamp('plankLight');
  rectOutline(ctx, x, y, w, h, r[3]);
  px(ctx, x, y, w, 2, r[5]);
  px(ctx, x, y + h - 1, w, 1, r[1]);
  // Diagonal cross brace
  for (let i = 1; i < Math.min(w, h) - 1; i++) {
    px(ctx, x + i, y + i, 1, 1, r[2]);
  }
  px(ctx, x, y + Math.floor(h / 2), w, 1, r[1]);
}

export function woodPile(ctx, x, y, rows = 3, cols = 4) {
  const r = getRamp('wood');
  for (let row = 0; row < rows; row++) {
    const count = cols - (row % 2);
    const ox = row % 2 === 1 ? 3 : 0;
    for (let c = 0; c < count; c++) {
      const lx = x + ox + c * 6;
      const ly = y + (rows - 1 - row) * 4;
      rectOutline(ctx, lx, ly, 5, 4, r[2]);
      px(ctx, lx + 1, ly + 1, 3, 2, r[5]);
      px(ctx, lx + 2, ly + 1, 1, 1, r[3]);
    }
  }
}

export function stonePile(ctx, x, y, seed = 43) {
  const r = getRamp('limestone');
  const offsets = [[0, 6, 8, 5], [7, 5, 9, 6], [4, 2, 7, 5], [10, 7, 6, 4]];
  for (let i = 0; i < offsets.length; i++) {
    const [ox, oy, w, h] = offsets[i];
    stoneBlock(ctx, x + ox, y + oy, w, h, r, seed + i);
  }
}

export function orePile(ctx, x, y, mat = 'gold') {
  const slate = getRamp('darkStone');
  const ore = getRamp(mat);
  drawEllipse(ctx, x + 8, y + 7, 9, 5, OUTLINE);
  drawEllipse(ctx, x + 8, y + 6, 8, 4, slate[2]);
  drawEllipse(ctx, x + 6, y + 5, 5, 3, slate[3]);
  px(ctx, x + 4, y + 4, 3, 2, ore[4]);
  px(ctx, x + 9, y + 6, 3, 2, ore[5]);
  px(ctx, x + 6, y + 7, 2, 2, ore[4]);
  px(ctx, x + 5, y + 4, 1, 1, ore[6]);
}

export function grainSack(ctx, x, y, lean = 0) {
  const r = getRamp('fabricCream');
  drawEllipse(ctx, x + 4 + lean, y + 5, 4, 5, OUTLINE);
  drawEllipse(ctx, x + 4 + lean, y + 5, 3, 4, r[3]);
  px(ctx, x + 2 + lean, y + 3, 2, 4, r[5]);
  px(ctx, x + 3 + lean, y + 1, 3, 1, getRamp('wood')[3]); // rope tie
}

export function flowerBox(ctx, x, y, w = 12) {
  const wood = getRamp('oakTimber');
  rectOutline(ctx, x, y, w, 4, wood[3]);
  px(ctx, x, y, w, 1, wood[5]);
  const greens = getRamp('grass');
  const reds = getRamp('fabricRed');
  const golds = getRamp('gold');
  for (let fx = x + 1; fx < x + w - 1; fx += 2) {
    px(ctx, fx, y - 2, 2, 2, greens[3]);
    if (fx % 4 === 1) px(ctx, fx, y - 3, 1, 1, reds[4]);
    else px(ctx, fx + 1, y - 3, 1, 1, golds[5]);
  }
}

export function ropeCoil(ctx, x, y) {
  const r = getRamp('thatch');
  drawEllipse(ctx, x + 4, y + 3, 5, 3, OUTLINE);
  drawEllipse(ctx, x + 4, y + 3, 4, 2, r[4]);
  drawEllipse(ctx, x + 4, y + 3, 2, 1, r[2]);
}

export function signpost(ctx, x, y) {
  timberPost(ctx, x + 3, y, 2, 14, 'oakTimber');
  rectOutline(ctx, x - 2, y + 2, 12, 5, getRamp('plankLight')[3]);
  px(ctx, x - 2, y + 2, 12, 1, getRamp('plankLight')[5]);
  px(ctx, x, y + 4, 7, 1, getRamp('wood')[1]);
}

export function marketAwning(ctx, x, y, w, h = 14, stripeA = 'fabricRed', stripeB = 'fabricCream') {
  const a = getRamp(stripeA);
  const b = getRamp(stripeB);
  const stripeW = 6;
  px(ctx, x - 1, y - 1, w + 2, h + 3, OUTLINE);
  for (let sx = 0; sx < w; sx++) {
    const r = Math.floor(sx / stripeW) % 2 === 0 ? a : b;
    px(ctx, x + sx, y, 1, h, r[3]);
    px(ctx, x + sx, y, 1, 3, r[5]);
    px(ctx, x + sx, y + h - 2, 1, 2, r[1]);
    // Scalloped hanging fringe
    if (sx % 4 < 3) {
      px(ctx, x + sx, y + h, 1, 2, r[2]);
    }
  }
}

export function weaponRack(ctx, x, y, w = 18) {
  const wood = getRamp('oakTimber');
  const steel = getRamp('steel');
  timberPost(ctx, x, y, 2, 14, wood);
  timberPost(ctx, x + w - 2, y, 2, 14, wood);
  timberBeam(ctx, x, y + 4, w, 2, wood);
  timberBeam(ctx, x, y + 11, w, 2, wood);
  // Two vertical swords
  for (const sx of [x + 5, x + 10]) {
    px(ctx, sx, y - 2, 2, 12, steel[5]);
    px(ctx, sx - 1, y + 1, 4, 1, getRamp('gold')[4]);
  }
  // Spear
  px(ctx, x + w - 5, y - 5, 1, 17, wood[4]);
  px(ctx, x + w - 6, y - 7, 3, 3, steel[6]);
}

export function trainingDummy(ctx, x, y) {
  const wood = getRamp('oakTimber');
  const cloth = getRamp('fabricCream');
  px(ctx, x + 4, y + 14, 6, 3, wood[2]);
  timberPost(ctx, x + 6, y + 2, 2, 14, wood);
  timberBeam(ctx, x + 1, y + 6, 12, 2, wood);
  rectOutline(ctx, x + 4, y + 4, 6, 7, cloth[3]);
  px(ctx, x + 4, y + 4, 2, 6, cloth[5]);
  drawCircle(ctx, x + 7, y + 2, 3, OUTLINE);
  drawCircle(ctx, x + 7, y + 2, 2, cloth[4]);
}

export function bullseye(ctx, x, y) {
  drawCircle(ctx, x + 6, y + 6, 6, OUTLINE);
  drawCircle(ctx, x + 6, y + 6, 5, getRamp('fabricCream')[4]);
  drawCircle(ctx, x + 6, y + 6, 3, getRamp('fabricRed')[3]);
  drawCircle(ctx, x + 6, y + 6, 1, getRamp('gold')[5]);
}

export function mineCart(ctx, x, y, oreMat = 'gold') {
  const wood = getRamp('oakTimber');
  const iron = getRamp('iron');
  // Wheels
  drawCircle(ctx, x + 4, y + 12, 2, iron[2]);
  drawCircle(ctx, x + 14, y + 12, 2, iron[2]);
  // Cart body
  rectOutline(ctx, x, y + 3, 18, 8, wood[3]);
  px(ctx, x, y + 5, 18, 2, iron[2]);
  // Ore mound inside
  orePile(ctx, x + 1, y - 3, oreMat);
}

export function craneWinch(ctx, x, y, h = 26) {
  const wood = getRamp('oakTimber');
  const iron = getRamp('iron');
  timberPost(ctx, x, y, 3, h, wood);
  timberBeam(ctx, x, y, 16, 3, wood);
  // Diagonal brace
  for (let i = 0; i < 8; i++) {
    px(ctx, x + 2 + i, y + 8 - i, 2, 2, wood[4]);
  }
  // Hanging rope & hook
  px(ctx, x + 14, y + 3, 1, 14, getRamp('thatch')[4]);
  px(ctx, x + 13, y + 17, 3, 2, iron[4]);
}

// ========================
// CONSTRUCTION SCAFFOLDING & SITE PROPS
// ========================

export function stakesAndString(ctx, x, y, w, h) {
  const wood = getRamp('wood');
  const rope = getRamp('thatch')[5];
  const corners = [
    [x, y],
    [x + w - 2, y],
    [x, y + h - 4],
    [x + w - 2, y + h - 4],
  ];
  // String outline
  for (let sx = x; sx < x + w; sx += 3) {
    px(ctx, sx, y + 1, 2, 1, rope);
    px(ctx, sx, y + h - 2, 2, 1, rope);
  }
  for (let sy = y; sy < y + h; sy += 3) {
    px(ctx, x, sy, 1, 2, rope);
    px(ctx, x + w - 1, sy, 1, 2, rope);
  }
  // Corner wooden stakes
  for (const [cx, cy] of corners) {
    rectOutline(ctx, cx, cy - 3, 2, 7, wood[4]);
    px(ctx, cx, cy - 3, 2, 1, rope);
  }
}

export function scaffolding(ctx, x, y, w, h, levels = 2, mat = 'plankLight') {
  const r = getRamp(mat);
  const dark = getRamp('oakTimber');
  // Vertical poles
  const polePositions = w > 50 ? [x, x + Math.floor(w / 2), x + w - 2] : [x, x + w - 2];
  for (const pxX of polePositions) {
    timberPost(ctx, pxX, y, 2, h, dark);
  }
  // Horizontal deck planks
  for (let l = 1; l <= levels; l++) {
    const ly = y + Math.round((l / (levels + 0.4)) * h);
    timberBeam(ctx, x - 2, ly, w + 4, 3, r);
  }
  // Cross bracing X
  const steps = Math.max(6, Math.min(w, h) - 2);
  for (let i = 0; i < steps; i++) {
    const bx = x + 2 + Math.round((i / steps) * (w - 5));
    const by = y + 3 + Math.round((i / steps) * (h - 6));
    px(ctx, bx, by, 1, 1, r[3]);
    px(ctx, x + w - 3 - Math.round((i / steps) * (w - 5)), by, 1, 1, r[3]);
  }
}

export function ladder(ctx, x, y, h = 22, mat = 'plankLight') {
  const r = getRamp(mat);
  px(ctx, x, y, 1, h, OUTLINE);
  px(ctx, x + 1, y, 1, h, r[4]);
  px(ctx, x + 5, y, 1, h, OUTLINE);
  px(ctx, x + 6, y, 1, h, r[3]);
  for (let ry = y + 3; ry < y + h - 2; ry += 4) {
    px(ctx, x + 1, ry, 5, 1, r[5]);
    px(ctx, x + 1, ry + 1, 5, 1, r[1]);
  }
}

export function wheelbarrow(ctx, x, y, loadMat = 'limestone') {
  const wood = getRamp('wood');
  const iron = getRamp('iron');
  // Wheel
  drawCircle(ctx, x + 2, y + 7, 2, iron[2]);
  // Handles & legs
  px(ctx, x + 4, y + 4, 12, 2, wood[4]);
  px(ctx, x + 10, y + 6, 1, 3, wood[2]);
  // Tub
  rectOutline(ctx, x + 3, y + 1, 9, 5, wood[3]);
  if (loadMat) {
    const lr = getRamp(loadMat);
    px(ctx, x + 4, y - 1, 6, 3, lr[4]);
    px(ctx, x + 5, y - 1, 4, 1, lr[5]);
  }
}

export function sawhorse(ctx, x, y) {
  const wood = getRamp('plankLight');
  timberBeam(ctx, x, y, 12, 2, wood);
  px(ctx, x + 1, y + 2, 1, 5, wood[3]);
  px(ctx, x + 2, y + 2, 1, 5, wood[1]);
  px(ctx, x + 9, y + 2, 1, 5, wood[3]);
  px(ctx, x + 10, y + 2, 1, 5, wood[1]);
}

export function toolBox(ctx, x, y) {
  const wood = getRamp('wood');
  const iron = getRamp('iron');
  rectOutline(ctx, x, y, 8, 5, wood[3]);
  px(ctx, x + 2, y - 2, 4, 2, iron[4]);
  px(ctx, x + 1, y + 1, 2, 2, iron[5]);
}

export function timberStack(ctx, x, y, w = 16) {
  const r = getRamp('plankLight');
  for (let i = 0; i < 3; i++) {
    timberBeam(ctx, x + (i % 2), y + i * 3, w, 3, i === 1 ? 'wood' : r);
  }
}

export function masonryStack(ctx, x, y) {
  stoneBlock(ctx, x, y + 4, 7, 5, 'limestone', 1);
  stoneBlock(ctx, x + 8, y + 4, 7, 5, 'limestone', 2);
  stoneBlock(ctx, x + 3, y, 8, 5, 'limestone', 3);
}
