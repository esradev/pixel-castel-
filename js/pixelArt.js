// Crownhold — Reusable Pixel-Art Toolkit & Unified Material Palette Ramps
// Consistent top-left lighting vector, controlled 3-5 shade ramps, 1px cluster outlines.

export const ART_SCALE = 2; // 2x crisp internal pixel density per 1 world pixel
export const TILE_ART = 32 * ART_SCALE; // 64x64 internal tile art resolution

export const RAMPS = {
  outline: '#18100d',
  outlineWarm: '#2a1c16',
  shadowCast: 'rgba(18, 12, 10, 0.36)',
  shadowContact: 'rgba(14, 9, 7, 0.52)',

  // Grass (muted olive-meadow, harmonious with Stronghold / pastoral valley)
  grass: ['#405727', '#536e33', '#668440', '#79994d', '#8fb060'],
  flower: ['#ece4c2', '#e0bc55', '#d47c64', '#9ab8d4'],

  // Dirt & Roads
  dirt: ['#5e4a31', '#7d6442', '#9c7f57', '#b89a6e', '#d0b589'],
  cobble: ['#524a42', '#70665b', '#8f8375', '#b0a392'],

  // Water
  water: ['#163649', '#1f4961', '#295e7a', '#3b7b99', '#67a6be', '#b8dce6'],
  sand: ['#8c724d', '#ad9166', '#c9ae80', '#dfc79b'],

  // Stone (warm cream-grey sunlit medieval limestone)
  stone: ['#322826', '#4f433e', '#75675d', '#9e9081', '#c7b8a0', '#e8dcc3', '#f7eed9'],
  slate: ['#282c33', '#3e444d', '#5c6470', '#808a96', '#a8b2bd'],
  moss: ['#2c421a', '#446127', '#618238', '#83a34d'],

  // Wood (warm oak, chestnut, dark beams)
  wood: ['#28170e', '#452a19', '#664026', '#8a5a36', '#ad784c', '#c99768'],

  // Terracotta & copper-shingle roofs
  roof: ['#36140c', '#5e2313', '#8c371c', '#b85027', '#db7236', '#f2a957'],
  thatch: ['#59431d', '#7d602a', '#a38039', '#c7a454', '#e0c272'],

  // Plaster (wattle-and-daub cottage walls)
  plaster: ['#8a795f', '#ad9a7a', '#cfc0a1', '#e6dac0', '#f4ecd8'],

  // Steel & Iron
  steel: ['#252a30', '#454e57', '#6e7a85', '#9ba7b3', '#cad4de', '#eef4fa'],
  iron: ['#1b1c20', '#2f3238', '#484d57', '#686f7c'],

  // Gold & Bronze
  gold: ['#5c3e14', '#8c6020', '#bd8a2d', '#e3b549', '#f7d979', '#fff2be'],
  bronze: ['#4a3118', '#704b24', '#9a6b35', '#c2904c'],

  // Leather & Skin
  leather: ['#2e1c11', '#4f311d', '#734a2d', '#966540'],
  skin: ['#85543b', '#b07656', '#d69c78', '#ebb998'],
  skinDark: ['#5c3624', '#7d4d35', '#9e6749', '#bc8361'],
  hairBrown: ['#24160e', '#3f281a', '#63412b', '#875c3d'],
  hairBlond: ['#5c421c', '#8c692e', '#ba9246', '#dbb968'],
  hairGray: ['#404245', '#676b70', '#969ba1', '#c7ccd1'],

  // Faction Cloths
  blue: ['#122645', '#1d4070', '#2e61a3', '#4982cc', '#78aee8'],
  red: ['#3d110e', '#6b1c17', '#9c2d24', '#c94538', '#e67263'],
  green: ['#182d16', '#2a4d24', '#3f6e34', '#5c9149', '#82b565'],
  brownCloth: ['#2e2218', '#4a3726', '#694f37', '#8c6c4d'],

  // Foliage
  oak: ['#1a2b13', '#2b471e', '#3f662b', '#5a8739', '#7ba84d', '#a1c967'],
  pine: ['#142416', '#1f3b21', '#2e572f', '#427541', '#5f9656'],
  autumn: ['#3d1c10', '#6e3117', '#9e4c1e', '#c97629', '#e6a847'],

  // Crops
  wheat: ['#5e4516', '#8a6822', '#b88f32', '#deb84d', '#f5d873'],
  sprout: ['#2d471d', '#446b28', '#629139', '#85b852'],
};

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

export function rectOutline(ctx, x, y, w, h, fill, outline = RAMPS.outline) {
  px(ctx, x, y, w, h, outline);
  if (w > 2 && h > 2) px(ctx, x + 1, y + 1, w - 2, h - 2, fill);
}

export function bevelRect(ctx, x, y, w, h, hi, mid, dark, outline = RAMPS.outline) {
  px(ctx, x, y, w, h, outline);
  px(ctx, x + 1, y + 1, w - 2, h - 2, mid);
  px(ctx, x + 1, y + 1, w - 2, 1, hi);
  px(ctx, x + 1, y + 1, 1, h - 2, hi);
  px(ctx, x + 1, y + h - 2, w - 2, 1, dark);
  px(ctx, x + w - 2, y + 1, 1, h - 2, dark);
}

export function drawCircle(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  const rr = r * r + 0.4;
  for (let y = -Math.ceil(r); y <= Math.ceil(r); y++) {
    for (let x = -Math.ceil(r); x <= Math.ceil(r); x++) {
      if (x * x + y * y <= rr) {
        ctx.fillRect(Math.floor(cx + x), Math.floor(cy + y), 1, 1);
      }
    }
  }
}

export function drawEllipse(ctx, cx, cy, rx, ry, color) {
  ctx.fillStyle = color;
  for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) {
    for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
      const nx = x / Math.max(0.5, rx);
      const ny = y / Math.max(0.5, ry);
      if (nx * nx + ny * ny <= 1.0) {
        ctx.fillRect(Math.floor(cx + x), Math.floor(cy + y), 1, 1);
      }
    }
  }
}

// Draws crisp 1px dark outline around non-transparent pixels of a sprite canvas
export function applyAutoOutline(canvas, outlineHex = RAMPS.outline) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  const src = ctx.getImageData(0, 0, w, h);
  const d = src.data;
  const out = makeCanvas(w, h);
  const octx = out.ctx;

  const r = parseInt(outlineHex.slice(1, 3), 16);
  const g = parseInt(outlineHex.slice(3, 5), 16);
  const b = parseInt(outlineHex.slice(5, 7), 16);

  const dst = octx.createImageData(w, h);
  const dd = dst.data;

  const isSolid = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return d[(y * w + x) * 4 + 3] > 20;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (d[idx + 3] > 20) {
        dd[idx] = d[idx];
        dd[idx + 1] = d[idx + 1];
        dd[idx + 2] = d[idx + 2];
        dd[idx + 3] = d[idx + 3];
      } else if (isSolid(x - 1, y) || isSolid(x + 1, y) || isSolid(x, y - 1) || isSolid(x, y + 1)) {
        dd[idx] = r;
        dd[idx + 1] = g;
        dd[idx + 2] = b;
        dd[idx + 3] = 255;
      }
    }
  }
  octx.putImageData(dst, 0, 0);
  return out.c;
}

// Weathered individual medieval ashlar stone wall face
export function drawStoneWall(ctx, x, y, w, h, seed = 1, opts = {}) {
  const rng = seeded(seed);
  const ramp = opts.ramp || RAMPS.stone;
  const rowH = opts.rowH || 6;
  const mortar = opts.mortar || ramp[1];
  const mossBottom = opts.mossBottom || 0;
  const cylindrical = Boolean(opts.cylindrical);
  const cracked = Boolean(opts.cracked);

  px(ctx, x, y, w, h, mortar);

  for (let rowY = 0; rowY < h; rowY += rowH) {
    const bh = Math.min(rowH - 1, h - rowY);
    if (bh <= 0) break;
    const isAlt = (Math.floor(rowY / rowH) % 2) === 1;
    let bx = x + (isAlt ? -3 : 0);
    while (bx < x + w) {
      const bw = 7 + Math.floor(rng() * 5);
      const sx = Math.max(x, bx);
      const ex = Math.min(x + w, bx + bw - 1);
      const sw = ex - sx;
      if (sw > 0) {
        const cx = (sx + ex) * 0.5;
        const t = (cx - x) / Math.max(1, w);
        let idx = 3;
        if (cylindrical) {
          if (t < 0.14) idx = 3;
          else if (t < 0.34) idx = 5;
          else if (t < 0.52) idx = 4;
          else if (t < 0.68) idx = 3;
          else if (t < 0.86) idx = 2;
          else idx = 1;
        } else {
          idx = rng() < 0.25 ? 4 : rng() < 0.72 ? 3 : 2;
          if (t > 0.78) idx = Math.max(1, idx - 1);
        }
        // Subtle weathering jitter
        if (rng() < 0.18 && idx < ramp.length - 1) idx++;
        if (rng() < 0.14 && idx > 1) idx--;

        const base = ramp[Math.min(ramp.length - 1, idx)];
        const hi = ramp[Math.min(ramp.length - 1, idx + 1)];
        const lo = ramp[Math.max(0, idx - 1)];

        px(ctx, sx, y + rowY, sw, bh, base);
        // Top-left sunlit chamfer edge
        if (bh >= 2) px(ctx, sx, y + rowY, sw, 1, hi);
        if (sw >= 3 && bh >= 3) px(ctx, sx, y + rowY + 1, 1, bh - 2, hi);
        // Bottom-right stone shadow
        if (bh >= 3) px(ctx, sx, y + rowY + bh - 1, sw, 1, lo);
        if (sw >= 3 && bh >= 3) px(ctx, ex - 1, y + rowY + 1, 1, bh - 1, lo);
      }
      bx += bw;
    }
  }

  // Mossy clinging clusters at wall base
  if (mossBottom > 0) {
    for (let mx = x; mx < x + w; mx += 2) {
      const mH = Math.floor(rng() * (mossBottom + 1));
      if (mH > 0) {
        const my = y + h - mH;
        px(ctx, mx, my, 2, mH, rng() < 0.4 ? RAMPS.moss[0] : RAMPS.moss[1]);
        if (rng() < 0.55) px(ctx, mx, my, 2, Math.min(2, mH), RAMPS.moss[2]);
        if (rng() < 0.25) px(ctx, mx, my, 1, 1, RAMPS.moss[3]);
      }
    }
  }

  // Cracked battle-damage fissure
  if (cracked) {
    let cx = x + Math.floor(w * 0.42);
    let cy = y + 3;
    for (let i = 0; i < Math.floor(h * 0.72); i += 2) {
      px(ctx, cx, cy, 2, 2, RAMPS.outline);
      px(ctx, cx + 2, cy, 1, 1, ramp[5]);
      cy += 2;
      cx += rng() < 0.5 ? -1 : 1;
      cx = Math.max(x + 2, Math.min(x + w - 4, cx));
    }
  }
}

// Scalloped overlapping terracotta/slate roof tiles
export function drawPitchedRoof(ctx, cx, topY, topW, botW, height, ramp = RAMPS.roof, seed = 42) {
  const rng = seeded(seed);
  for (let row = 0; row < height; row++) {
    const t = row / Math.max(1, height - 1);
    const rw = Math.round(topW + (botW - topW) * t);
    const lx = cx - Math.floor(rw / 2);
    const yy = topY + row;

    // 1px dark outer slope edge
    px(ctx, lx - 1, yy, 1, 1, RAMPS.outline);
    px(ctx, lx + rw, yy, 1, 1, RAMPS.outline);

    const tileRow = row % 5;
    const alt = (Math.floor(row / 5) % 2) * 3;
    for (let i = 0; i < rw; i++) {
      const tx = i / Math.max(1, rw - 1);
      let idx = 3;
      if (tx < 0.14) idx = 2;
      else if (tx < 0.34) idx = 4;
      else if (tx < 0.44) idx = 5; // crisp specular gleam band
      else if (tx < 0.62) idx = 4;
      else if (tx < 0.80) idx = 3;
      else if (tx < 0.92) idx = 2;
      else idx = 1;

      if (tileRow === 4) {
        idx = Math.max(0, idx - 2);
      } else if ((i + alt) % 6 === 0) {
        idx = Math.max(0, idx - 1);
      } else if (tileRow === 0 && tx < 0.6) {
        idx = Math.min(ramp.length - 1, idx + 1);
      }
      if (rng() < 0.05 && idx > 1) idx--;
      px(ctx, lx + i, yy, 1, 1, ramp[idx]);
    }
  }
  // Eave bottom shadow bar
  const bl = cx - Math.floor(botW / 2);
  px(ctx, bl - 1, topY + height, botW + 2, 2, RAMPS.outline);
  px(ctx, bl, topY + height - 1, botW, 1, ramp[0]);
}

// Timber planks with subtle grain & iron nail heads
export function drawTimberPlanks(ctx, x, y, w, h, vertical = true, seed = 7) {
  const rng = seeded(seed);
  const ramp = RAMPS.wood;
  if (vertical) {
    const pw = 4;
    for (let px0 = x; px0 < x + w; px0 += pw) {
      const cw = Math.min(pw, x + w - px0);
      const tone = 2 + (Math.floor(rng() * 2));
      px(ctx, px0, y, cw, h, ramp[tone]);
      px(ctx, px0, y, 1, h, ramp[tone + 1]);
      if (cw >= 3) px(ctx, px0 + cw - 1, y, 1, h, ramp[1]);
      // Subtle grain flecks
      for (let gy = y + 2; gy < y + h - 2; gy += 5) {
        if (rng() < 0.6) px(ctx, px0 + 1, gy, 1, 2, ramp[tone - 1]);
      }
      // Iron rivets near top & bottom
      px(ctx, px0 + 1, y + 2, 1, 1, RAMPS.iron[0]);
      px(ctx, px0 + 1, y + h - 3, 1, 1, RAMPS.iron[0]);
    }
  } else {
    const ph = 4;
    for (let py0 = y; py0 < y + h; py0 += ph) {
      const ch = Math.min(ph, y + h - py0);
      const tone = 2 + (Math.floor(rng() * 2));
      px(ctx, x, py0, w, ch, ramp[tone]);
      px(ctx, x, py0, w, 1, ramp[tone + 1]);
      if (ch >= 3) px(ctx, x, py0 + ch - 1, w, 1, ramp[1]);
      for (let gx = x + 3; gx < x + w - 3; gx += 7) {
        if (rng() < 0.55) px(ctx, gx, py0 + 1, 2, 1, ramp[tone - 1]);
      }
    }
  }
}

// Painterly multi-cluster leaf canopy (never flat circles!)
export function drawFoliageClusters(ctx, blobs, ramp, seed = 10) {
  const rng = seeded(seed);
  // 1. Unified dark outer silhouette
  for (const [bx, by, br] of blobs) {
    drawCircle(ctx, bx, by, br + 1.4, RAMPS.outline);
  }
  // 2. Deepest underside shadow mass
  for (const [bx, by, br] of blobs) {
    drawCircle(ctx, bx, by, br, ramp[0]);
  }
  // 3. Dark-mid canopy layer shifted slightly up-left
  for (const [bx, by, br] of blobs) {
    drawCircle(ctx, bx - 1, by - 1, Math.max(2, br - 1.2), ramp[1]);
  }
  // 4. Mid leaf body clusters
  for (const [bx, by, br] of blobs) {
    drawCircle(ctx, bx - 2, by - 2, Math.max(2, br - 2.6), ramp[2]);
  }
  // 5. Intentional sunlit leaf tufts top-left
  for (const [bx, by, br] of blobs) {
    if (by < 34 && bx < 46) {
      drawCircle(ctx, bx - 2, by - 3, Math.max(1.5, br * 0.45), ramp[3]);
      if (rng() < 0.78) {
        drawCircle(ctx, bx - 3, by - 4, Math.max(1, br * 0.25), ramp[4]);
      }
    }
  }
  // 6. Crisp individual leaf highlight dabs
  for (const [bx, by, br] of blobs) {
    if (br >= 7 && bx < 40 && by < 28) {
      px(ctx, bx - 4, by - 5, 2, 1, ramp[ramp.length - 1]);
      px(ctx, bx - 2, by - 6, 2, 1, ramp[ramp.length - 1]);
    }
  }
}

// Detailed battlement merlons along a castle wall top
export function drawDetailedBattlements(ctx, x, y, w, h = 9, seed = 33) {
  const ramp = RAMPS.stone;
  // Continuous machicolation shadow ledge beneath battlements
  px(ctx, x - 1, y + h, w + 2, 2, RAMPS.outline);
  px(ctx, x, y + h + 1, w, 2, RAMPS.outlineWarm);
  // Dark corbel tooth brackets underneath
  for (let i = 1; i < w - 2; i += 6) {
    px(ctx, x + i, y + h + 1, 2, 3, ramp[2]);
    px(ctx, x + i, y + h + 1, 1, 2, ramp[3]);
  }

  for (let i = 0; i < w; i += 8) {
    const mw = Math.min(5, w - i);
    const t = i / Math.max(1, w - 1);
    const face = t < 0.35 ? ramp[5] : t < 0.68 ? ramp[4] : ramp[3];
    const side = t < 0.68 ? ramp[3] : ramp[2];

    px(ctx, x + i - 1, y - 1, mw + 2, h + 1, RAMPS.outline);
    px(ctx, x + i, y, mw, h, face);
    // Bevel cap top
    px(ctx, x + i, y, mw, 2, ramp[6]);
    px(ctx, x + i + mw - 1, y + 1, 1, h - 1, side);
    // Arrow slit slot on wide merlons
    if (mw >= 5 && ((i / 8) + seed) % 2 === 0) {
      px(ctx, x + i + 2, y + 4, 1, 3, RAMPS.outline);
    }
    // Embrasure gap between merlons
    if (i + 5 < w) {
      px(ctx, x + i + 5, y + 4, Math.min(3, w - i - 5), h - 4, ramp[2]);
      px(ctx, x + i + 5, y + 4, Math.min(3, w - i - 5), 1, RAMPS.outline);
    }
  }
}

export function drawArchedWindow(ctx, x, y, w, h, lit = false) {
  px(ctx, x, y + 2, w, h - 2, RAMPS.outline);
  px(ctx, x + 1, y, w - 2, h, RAMPS.outline);
  if (w >= 6 && h >= 8) {
    px(ctx, x + 2, y + 2, w - 4, h - 4, lit ? '#eab84f' : '#1f1615');
    if (lit) {
      px(ctx, x + 2, y + 2, Math.floor((w - 4) / 2), h - 5, '#f8e094');
      // Crisp leaded iron mullion cross
      px(ctx, x + Math.floor(w / 2), y + 1, 1, h - 2, RAMPS.outline);
      px(ctx, x + 1, y + Math.floor(h / 2), w - 2, 1, RAMPS.outline);
    } else {
      // Subtle iron bars inside slit window
      px(ctx, x + Math.floor(w / 2), y + 1, 1, h - 2, RAMPS.iron[1]);
    }
  } else {
    px(ctx, x + 1, y + 2, Math.max(1, w - 2), Math.max(1, h - 3), lit ? '#e8b854' : '#1f1514');
  }
  // Projecting stone sill with highlight
  px(ctx, x - 2, y + h, w + 4, 2, RAMPS.outline);
  px(ctx, x - 1, y + h, w + 2, 1, RAMPS.stone[5]);
}
