// Crownhold — Unified Pixel-Art Material Palettes & Style Guide
// Single source of truth for lighting, outlines, material ramps, and micro-textures.
// Pure ES6+ module. Zero external dependencies. Safe to import in Node tests.

export const ART_SCALE = 2;
export const TILE_ART = 64;

// Global top-left warm sunlight vector (every sprite obeys this shading direction)
export const LIGHT_DIR = Object.freeze({ x: -0.707, y: -0.707 });

export const OUTLINE = '#1b1310';
export const OUTLINE_SOFT = '#2c201a';
export const SHADOW_CONTACT = 'rgba(18, 12, 10, 0.44)';
export const SHADOW_CAST = 'rgba(18, 13, 10, 0.24)';

// Unified 7-stop ramps: [0:deep, 1:shadow, 2:dark, 3:mid, 4:light, 5:highlight, 6:specular]
export const MATERIALS = Object.freeze({
  outline: OUTLINE,
  outlineSoft: OUTLINE_SOFT,
  shadowContact: SHADOW_CONTACT,
  shadowCast: SHADOW_CAST,

  // Masonry & Stone
  limestone: ['#2d2420', '#483b35', '#6e5e54', '#9e8f7e', '#c9baa2', '#e6dac1', '#f7f0de'],
  darkStone: ['#1b1b1e', '#2d2d33', '#45454e', '#636570', '#878b96', '#adb2bd', '#cfd4de'],
  roughStone: ['#262320', '#3f3b36', '#5c5852', '#7b7871', '#9d9a91', '#bfbcb2', '#dedbd2'],
  brick: ['#2c130d', '#4c2015', '#73311f', '#9c462c', '#c2603d', '#de815b', '#f2aa85'],
  slate: ['#1c2128', '#2a323d', '#3e4a59', '#566578', '#75879c', '#9cb0c4', '#c5d6e6'],
  plaster: ['#5e503d', '#84725a', '#ab977a', '#cfbe9f', '#e8dcc0', '#f4ebd4', '#fff9e8'],

  // Timber & Wood
  wood: ['#21130b', '#382012', '#56331d', '#794d2c', '#9e6a3e', '#c28a56', '#ddb07b'],
  oakTimber: ['#1b1008', '#2e1c0e', '#462b16', '#613c20', '#7e522d', '#9e6e42', '#bd9060'],
  plankLight: ['#2d1c0f', '#4a311a', '#6e4926', '#966636', '#ba864b', '#d9ab6e', '#edd09c'],

  // Roofing
  thatch: ['#2f210b', '#4d3712', '#70521b', '#967028', '#bd9439', '#dbb658', '#f0d682'],
  clayTile: ['#2b1009', '#4a1c10', '#702c18', '#9e4122', '#c85e32', '#e6844b', '#f7b272'],
  slateTile: ['#161b22', '#232c38', '#334152', '#47596e', '#61778f', '#829ab3', '#adc2d6'],
  copper: ['#1e1a18', '#332924', '#503d32', '#735847', '#9c7860', '#c49d7d', '#e5c6a3'],

  // Metals
  iron: ['#14161a', '#23272e', '#383f4a', '#525c6b', '#727f91', '#97a6ba', '#c2d0e0'],
  steel: ['#222830', '#38424d', '#546170', '#788694', '#a1aeb8', '#cdd7de', '#edf2f5'],
  gold: ['#422607', '#6b400b', '#9c6212', '#cf8e1d', '#f0bc37', '#fae073', '#fff8c4'],

  // Fabrics & Banners
  fabricBlue: ['#101f36', '#1b355c', '#29528a', '#3a72bd', '#5a94e0', '#8bbaf0', '#c2ddfc'],
  fabricRed: ['#2e0d0c', '#521714', '#7d241f', '#ad362e', '#d95448', '#f08275', '#fcbab1'],
  fabricGreen: ['#122614', '#1f4222', '#2f6132', '#448543', '#63a858', '#8bcc76', '#bee6ab'],
  fabricGold: ['#3d2708', '#66430d', '#946514', '#c78c20', '#e8b63a', '#f7d872', '#fff1b5'],
  fabricPurple: ['#22112e', '#3b1c50', '#5b2b7a', '#7e3ea6', '#a35fd1', '#c78df0', '#e6c5fc'],
  fabricCream: ['#4c4438', '#6e6250', '#96876f', '#bfb095', '#ded3bc', '#f0e8d5', '#fbf7ec'],

  // Natural Elements
  leather: ['#1f1108', '#382010', '#57331a', '#784926', '#9c6336', '#bd8450', '#d9a975'],
  grass: ['#1c2e11', '#2b4519', '#3f6123', '#567f30', '#709c41', '#8fba56', '#b3d977'],
  moss: ['#19280e', '#283f15', '#3c5b1e', '#537a2b', '#6e993b', '#8cb552', '#add171'],
  dirt: ['#2a1d11', '#46311d', '#684a2d', '#8c6740', '#b08959', '#cfa976', '#e8cb9f'],
  wheat: ['#422f0c', '#694d14', '#947020', '#bf962e', '#e0bc4a', '#f2da78', '#fff2b3'],
  glass: ['#17242e', '#263c4d', '#3a5c73', '#54829e', '#76acc9', '#a6d2e8', '#dcf2fc'],
  ember: ['#3b0d06', '#6e1b0a', '#a83110', '#d9571a', '#f58c28', '#ffca4f', '#fff6b8'],

  // Characters
  skin: ['#5e311d', '#854b30', '#b06c48', '#d4946c', '#e9b892', '#f7d3b2', '#ffe9d2'],
  skinDark: ['#3b1d10', '#5c311c', '#82492c', '#a86742', '#c7875d', '#e0a97e', '#f0caa6'],
  hairBrown: ['#1a0f07', '#2e1b0c', '#4a2d15', '#6b4322', '#8f5f34', '#b3804e', '#d1a473'],
  hairDark: ['#0d0d12', '#171720', '#252533', '#38384a', '#4f4f66', '#6b6b85', '#8c8ca6'],
  hairBlonde: ['#4a320b', '#735012', '#a1731d', '#cc982d', '#e8be4a', '#f7dc7a', '#fff1b3'],
  hairGray: ['#2c2e33', '#464a52', '#646a75', '#868d99', '#adb4bf', '#d1d7e0', '#eef2f5'],
  hairRed: ['#361108', '#5c1f0e', '#8a3217', '#b84822', '#db6635', '#f08e59', '#faba8a'],
});

export const MATERIAL_ALIASES = Object.freeze({
  stone: 'limestone',
  roof: 'clayTile',
  blue: 'fabricBlue',
  red: 'fabricRed',
  green: 'fabricGreen',
  purple: 'fabricPurple',
});

export function getRamp(name) {
  if (Array.isArray(name)) return name;
  const resolved = MATERIAL_ALIASES[name] || name;
  return MATERIALS[resolved] || MATERIALS.limestone;
}

export function hash2(x, y, seed = 1337) {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function seededRng(seed = 1) {
  let s = (seed | 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeArtCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

export function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.max(0, Math.round(w)), Math.max(0, Math.round(h)));
}

export function rectOutline(ctx, x, y, w, h, fill, outline = OUTLINE) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  if (rw <= 0 || rh <= 0) return;
  ctx.fillStyle = outline;
  ctx.fillRect(rx - 1, ry - 1, rw + 2, rh + 2);
  ctx.fillStyle = fill;
  ctx.fillRect(rx, ry, rw, rh);
}

export function bevelRect(ctx, x, y, w, h, ramp, outlined = true) {
  const r = getRamp(ramp);
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  if (rw <= 0 || rh <= 0) return;
  if (outlined) {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(rx - 1, ry - 1, rw + 2, rh + 2);
  }
  ctx.fillStyle = r[3];
  ctx.fillRect(rx, ry, rw, rh);
  // Top-left sunlit bevel
  ctx.fillStyle = r[5];
  ctx.fillRect(rx, ry, rw, 1);
  ctx.fillRect(rx, ry, 1, rh);
  // Bottom-right shadow bevel
  ctx.fillStyle = r[1];
  ctx.fillRect(rx, ry + rh - 1, rw, 1);
  ctx.fillRect(rx + rw - 1, ry, 1, rh);
}

export function drawCircle(ctx, cx, cy, rad, color) {
  const r2 = rad * rad;
  const x0 = Math.floor(cx - rad);
  const x1 = Math.ceil(cx + rad);
  const y0 = Math.floor(cy - rad);
  const y1 = Math.ceil(cy + rad);
  ctx.fillStyle = color;
  for (let y = y0; y <= y1; y++) {
    const dy = y - cy;
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      if (dx * dx + dy * dy <= r2) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

export function drawEllipse(ctx, cx, cy, rx, ry, color) {
  const x0 = Math.floor(cx - rx);
  const x1 = Math.ceil(cx + rx);
  const y0 = Math.floor(cy - ry);
  const y1 = Math.ceil(cy + ry);
  ctx.fillStyle = color;
  for (let y = y0; y <= y1; y++) {
    const ny = (y - cy) / Math.max(0.1, ry);
    for (let x = x0; x <= x1; x++) {
      const nx = (x - cx) / Math.max(0.1, rx);
      if (nx * nx + ny * ny <= 1.0) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

// 1px dark cluster outline around any transparent sprite buffer
export function applyAutoOutline(srcCanvas, outlineColor = OUTLINE, padding = 0) {
  const w = srcCanvas.width + padding * 2;
  const h = srcCanvas.height + padding * 2;
  const { c, ctx } = makeArtCanvas(w, h);
  const srcCtx = srcCanvas.getContext('2d');
  const data = srcCtx.getImageData(0, 0, srcCanvas.width, srcCanvas.height).data;
  const sw = srcCanvas.width;
  const sh = srcCanvas.height;

  ctx.fillStyle = outlineColor;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const a = data[(y * sw + x) * 4 + 3];
      if (a > 24) continue;
      const n =
        (y > 0 && data[((y - 1) * sw + x) * 4 + 3] > 24) ||
        (y < sh - 1 && data[((y + 1) * sw + x) * 4 + 3] > 24) ||
        (x > 0 && data[(y * sw + x - 1) * 4 + 3] > 24) ||
        (x < sw - 1 && data[(y * sw + x + 1) * 4 + 3] > 24);
      if (n) ctx.fillRect(x + padding, y + padding, 1, 1);
    }
  }
  ctx.drawImage(srcCanvas, padding, padding);
  return c;
}

// Reusable procedural pixel micro-texture helpers
export function drawSpeckle(ctx, x, y, w, h, ramp, seed = 7, density = 0.22) {
  const r = getRamp(ramp);
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  for (let j = 0; j < rh; j++) {
    for (let i = 0; i < rw; i++) {
      const v = hash2(rx + i, ry + j, seed);
      if (v < density * 0.45) {
        ctx.fillStyle = r[1];
        ctx.fillRect(rx + i, ry + j, 1, 1);
      } else if (v > 1 - density * 0.42) {
        ctx.fillStyle = r[5];
        ctx.fillRect(rx + i, ry + j, 1, 1);
      }
    }
  }
}

export function drawWoodGrain(ctx, x, y, w, h, ramp, horizontal = true, seed = 13) {
  const r = getRamp(ramp);
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  if (horizontal) {
    for (let row = 0; row < rh; row += 3) {
      ctx.fillStyle = row % 6 === 0 ? r[2] : r[4];
      const len = Math.max(2, Math.floor(rw * (0.45 + hash2(rx, ry + row, seed) * 0.5)));
      const ox = Math.floor(hash2(rx + 5, ry + row, seed + 3) * Math.max(1, rw - len));
      ctx.fillRect(rx + ox, ry + row, len, 1);
    }
  } else {
    for (let col = 0; col < rw; col += 3) {
      ctx.fillStyle = col % 6 === 0 ? r[2] : r[4];
      const len = Math.max(2, Math.floor(rh * (0.45 + hash2(rx + col, ry, seed) * 0.5)));
      const oy = Math.floor(hash2(rx + col, ry + 5, seed + 3) * Math.max(1, rh - len));
      ctx.fillRect(rx + col, ry + oy, 1, len);
    }
  }
}

export function drawRivets(ctx, coords, metalRamp = 'iron') {
  const r = getRamp(metalRamp);
  for (let i = 0; i < coords.length; i++) {
    const [rx, ry] = coords[i];
    px(ctx, rx, ry, 2, 2, r[1]);
    px(ctx, rx, ry, 1, 1, r[6]);
  }
}
