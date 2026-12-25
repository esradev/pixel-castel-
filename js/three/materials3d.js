// Crownhold 3D — High-Fidelity Procedural PBR Material & Paired Bump/Roughness Library
// Zero external files or 404s. Paired albedo (sRGB) + bump/normal + roughness detail maps,
// anisotropic brushed metals, velvet sheen capes, shimmering water ripples, and radial contact shadows.

import * as THREE from 'three';

function hash2d(x, y, seed = 1) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function fbm2d(x, y, seed = 1, octaves = 3) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    const ix = Math.floor(x * freq);
    const iy = Math.floor(y * freq);
    const fx = x * freq - ix;
    const fy = y * freq - iy;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const a = hash2d(ix, iy, seed + o * 17);
    const b = hash2d(ix + 1, iy, seed + o * 17);
    const c = hash2d(ix, iy + 1, seed + o * 17);
    const d = hash2d(ix + 1, iy + 1, seed + o * 17);
    const mix = (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
    val += mix * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return val / norm;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTex(canvas, maxAniso, { repeatX = 1, repeatY = 1, srgb = true, clamp = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAniso || 1);
  tex.needsUpdate = true;
  return tex;
}

// Paired stone masonry albedo + bump map (dressed ashlar blocks, mortar joints, weathering & moss)
function createStoneMaps(maxAniso, tint = '#cfc1a8', mortar = '#5e5348', seed = 11, moss = true) {
  const size = 256;
  const c = makeCanvas(size, size);
  const b = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const btx = b.getContext('2d');

  ctx.fillStyle = mortar;
  ctx.fillRect(0, 0, size, size);
  btx.fillStyle = '#262626';
  btx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  const base = new THREE.Color(tint);
  for (let r = 0; r < rows; r++) {
    const cols = r % 2 === 0 ? 4 : 5;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.42);
    for (let col = -1; col <= cols; col++) {
      const h = hash2d(col + 10, r, seed);
      const shade = 0.8 + h * 0.3;
      const warm = (hash2d(col + 3, r + 9, seed) - 0.5) * 0.08;
      const cc = base.clone().multiplyScalar(shade);
      cc.r = THREE.MathUtils.clamp(cc.r + warm, 0, 1);
      cc.b = THREE.MathUtils.clamp(cc.b - warm * 0.6, 0, 1);

      const bx = col * colW + offset + 2.5;
      const by = r * rowH + 2.5;
      const bw = colW - 5;
      const bh = rowH - 5;

      // Albedo stone face
      ctx.fillStyle = `#${cc.getHexString()}`;
      ctx.fillRect(bx, by, bw, bh);

      // Subtle internal stone speckle & pitting
      for (let i = 0; i < 18; i++) {
        const sx = bx + hash2d(i + col * 5, r * 3, seed + 1) * bw;
        const sy = by + hash2d(i, col + r * 7, seed + 2) * bh;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,232,0.12)' : 'rgba(28,22,16,0.14)';
        ctx.fillRect(sx, sy, 4 + (i % 4), 2 + (i % 3));
      }

      // Chiseled edge highlight & bottom undercut shadow
      ctx.fillStyle = 'rgba(255, 250, 236, 0.22)';
      ctx.fillRect(bx, by, bw, 3);
      ctx.fillRect(bx, by, 2, bh);
      ctx.fillStyle = 'rgba(28, 22, 16, 0.26)';
      ctx.fillRect(bx, by + bh - 3, bw, 3);
      ctx.fillRect(bx + bw - 2, by, 2, bh);

      // Occasional damp moss streaks on lower mortar edges
      if (moss && r >= 5 && hash2d(col + 21, r, seed + 9) > 0.52) {
        ctx.fillStyle = 'rgba(72, 102, 42, 0.28)';
        ctx.fillRect(bx, by + bh - 5, bw * (0.4 + h * 0.5), 6);
      }

      // Bump map: raised stone with soft bevel lip
      const bVal = Math.round(168 + h * 58);
      btx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      btx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
      btx.fillStyle = 'rgb(115,115,115)';
      btx.strokeStyle = 'rgb(95,95,95)';
      btx.lineWidth = 2;
      btx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    }
  }
  return {
    map: toTex(c, maxAniso, { srgb: true }),
    bumpMap: toTex(b, maxAniso, { srgb: false }),
  };
}

// Paired roof tile / slate / thatch maps with rounded overlap & relief
function createRoofMaps(maxAniso, baseHex = '#a84723', darkHex = '#59200e', seed = 23, style = 'clay') {
  const size = 256;
  const c = makeCanvas(size, size);
  const b = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const btx = b.getContext('2d');

  ctx.fillStyle = darkHex;
  ctx.fillRect(0, 0, size, size);
  btx.fillStyle = '#303030';
  btx.fillRect(0, 0, size, size);

  const base = new THREE.Color(baseHex);
  if (style === 'thatch') {
    // Layered golden straw reed bundles with dense vertical fiber striations
    for (let y = 0; y < size; y += 2) {
      const band = Math.floor(y / 32);
      const bandEdge = (y % 32) < 4;
      for (let x = 0; x < size; x += 3) {
        const n = hash2d(x, y + band * 13, seed);
        const shade = bandEdge ? 0.58 + n * 0.16 : 0.78 + n * 0.42;
        const cc = base.clone().multiplyScalar(shade);
        ctx.fillStyle = `#${cc.getHexString()}`;
        ctx.fillRect(x, y, 3, 2);
        const bv = Math.round(bandEdge ? 60 : 120 + n * 110);
        btx.fillStyle = `rgb(${bv},${bv},${bv})`;
        btx.fillRect(x, y, 3, 2);
      }
    }
  } else {
    const rows = style === 'slate' ? 12 : 10;
    const cols = style === 'slate' ? 9 : 8;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const h = hash2d(col + 7, r, seed);
        const shade = 0.76 + h * 0.38;
        const cc = base.clone().multiplyScalar(shade);
        const tx = col * cw + off + 1;
        const ty = r * rh + 1;
        const tw = cw - 2;
        const th = rh - 1.5;

        ctx.fillStyle = `#${cc.getHexString()}`;
        if (style === 'clay') {
          // Curved barrel/terracotta tile silhouette
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx + tw, ty);
          ctx.lineTo(tx + tw, ty + th * 0.72);
          ctx.quadraticCurveTo(tx + tw * 0.5, ty + th + 3, tx, ty + th * 0.72);
          ctx.closePath();
          ctx.fill();
          // Vertical ridge sheen on rounded clay tile
          ctx.fillStyle = 'rgba(255, 228, 178, 0.22)';
          ctx.fillRect(tx + tw * 0.22, ty + 1, tw * 0.24, th * 0.8);
          ctx.fillStyle = 'rgba(30, 12, 6, 0.25)';
          ctx.fillRect(tx + tw * 0.74, ty + 1, tw * 0.2, th * 0.8);
        } else {
          // Crisp rectangular dressed slate shingle with subtle chip highlight
          ctx.fillRect(tx, ty, tw, th);
          ctx.fillStyle = 'rgba(220, 235, 250, 0.14)';
          ctx.fillRect(tx, ty, tw, 2);
          ctx.fillStyle = 'rgba(10, 14, 20, 0.3)';
          ctx.fillRect(tx, ty + th - 3, tw, 3);
        }
        // Bump relief gradient per overlapping shingle
        const bv = Math.round(135 + h * 80);
        btx.fillStyle = `rgb(${bv},${bv},${bv})`;
        btx.fillRect(tx + 1, ty + 1, tw - 2, th - 3);
        btx.fillStyle = 'rgb(245,245,245)';
        btx.fillRect(tx + 1, ty + th - 5, tw - 2, 3);
      }
    }
  }
  return {
    map: toTex(c, maxAniso, { srgb: true }),
    bumpMap: toTex(b, maxAniso, { srgb: false }),
  };
}

// Paired wood plank albedo + grain bump map
function createWoodMaps(maxAniso, baseHex = '#7c5332', seed = 37, planks = 6) {
  const size = 256;
  const c = makeCanvas(size, size);
  const b = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const btx = b.getContext('2d');
  const base = new THREE.Color(baseHex);
  const pw = size / planks;

  btx.fillStyle = '#909090';
  btx.fillRect(0, 0, size, size);

  for (let i = 0; i < planks; i++) {
    const ph = hash2d(i, 3, seed);
    const shade = 0.78 + ph * 0.36;
    const cc = base.clone().multiplyScalar(shade);
    ctx.fillStyle = `#${cc.getHexString()}`;
    ctx.fillRect(i * pw, 0, pw - 2, size);

    // Rich wood grain striations
    for (let x = 2; x < pw - 3; x += 2) {
      const gn = fbm2d(x * 0.14 + i * 7, 0.3, seed + i, 2);
      ctx.fillStyle = gn > 0.55 ? 'rgba(255,228,186,0.12)' : 'rgba(26,14,6,0.18)';
      ctx.fillRect(i * pw + x, 0, 2, size);
      const bv = Math.round(115 + gn * 95);
      btx.fillStyle = `rgb(${bv},${bv},${bv})`;
      btx.fillRect(i * pw + x, 0, 2, size);
    }

    // Occasional dark wood knot
    if (ph > 0.45) {
      const kx = i * pw + pw * (0.28 + ph * 0.4);
      const ky = hash2d(i, 9, seed) * size * 0.8 + 20;
      ctx.fillStyle = 'rgba(28, 16, 8, 0.42)';
      ctx.beginPath();
      ctx.ellipse(kx, ky, 4, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Deep plank seam shadow
    ctx.fillStyle = 'rgba(20, 11, 5, 0.58)';
    ctx.fillRect(i * pw + pw - 2, 0, 2, size);
    btx.fillStyle = '#181818';
    btx.fillRect(i * pw + pw - 2, 0, 2, size);
  }
  return {
    map: toTex(c, maxAniso, { srgb: true }),
    bumpMap: toTex(b, maxAniso, { srgb: false }),
  };
}

// Furrowed tree bark albedo + deep vertical ridge bump map
function createBarkMaps(maxAniso, baseHex = '#5b3c25', seed = 71) {
  const size = 128;
  const c = makeCanvas(size, size);
  const b = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const btx = b.getContext('2d');
  const base = new THREE.Color(baseHex);

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = fbm2d(x * 0.16, y * 0.04, seed, 3);
      const shade = 0.52 + n * 0.72;
      const cc = base.clone().multiplyScalar(shade);
      ctx.fillStyle = `#${cc.getHexString()}`;
      ctx.fillRect(x, y, 2, 2);
      const bv = Math.round(n * 245);
      btx.fillStyle = `rgb(${bv},${bv},${bv})`;
      btx.fillRect(x, y, 2, 2);
    }
  }
  return {
    map: toTex(c, maxAniso, { srgb: true }),
    bumpMap: toTex(b, maxAniso, { srgb: false }),
  };
}

// Layered organic foliage mottled texture (gives tree canopies crisp natural leaf breakup!)
function createFoliageTexture(maxAniso, baseHex, darkHex, lightHex, seed = 83) {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const x = hash2d(i, 1, seed) * size;
    const y = hash2d(i, 2, seed) * size;
    const r = 3 + hash2d(i, 3, seed) * 7;
    const pick = hash2d(i, 4, seed);
    ctx.fillStyle = pick < 0.34 ? darkHex : pick < 0.72 ? baseHex : lightHex;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.72, pick * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return toTex(c, maxAniso, { srgb: true });
}

// Organic rock fracture texture + bump map
function createRockMaps(maxAniso, baseHex, darkHex, lightHex, seed = 97) {
  const size = 256;
  const c = makeCanvas(size, size);
  const b = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const btx = b.getContext('2d');
  const base = new THREE.Color(baseHex);
  const dark = new THREE.Color(darkHex);
  const light = new THREE.Color(lightHex);

  const cell = 4;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const n = fbm2d(x * 0.035, y * 0.035, seed, 3);
      const strata = Math.sin((y * 0.11 + n * 4.2)) * 0.15;
      const v = THREE.MathUtils.clamp(n + strata, 0, 1);
      const col = v < 0.42
        ? dark.clone().lerp(base, v / 0.42)
        : base.clone().lerp(light, (v - 0.42) / 0.58);
      ctx.fillStyle = `#${col.getHexString()}`;
      ctx.fillRect(x, y, cell, cell);
      const bv = Math.round(v * 255);
      btx.fillStyle = `rgb(${bv},${bv},${bv})`;
      btx.fillRect(x, y, cell, cell);
    }
  }
  // Subtle mineral fracture cracks
  ctx.strokeStyle = 'rgba(22, 18, 16, 0.35)';
  btx.strokeStyle = '#141414';
  ctx.lineWidth = 1.6;
  btx.lineWidth = 2.0;
  for (let i = 0; i < 9; i++) {
    const sx = hash2d(i, 5, seed) * size;
    const sy = hash2d(i, 6, seed) * size;
    ctx.beginPath();
    btx.beginPath();
    ctx.moveTo(sx, sy);
    btx.moveTo(sx, sy);
    for (let s = 1; s <= 4; s++) {
      const nx = sx + (hash2d(i, s * 3, seed) - 0.5) * 65;
      const ny = sy + s * (12 + hash2d(i, s * 7, seed) * 18);
      ctx.lineTo(nx, ny);
      btx.lineTo(nx, ny);
    }
    ctx.stroke();
    btx.stroke();
  }
  return {
    map: toTex(c, maxAniso, { srgb: true }),
    bumpMap: toTex(b, maxAniso, { srgb: false }),
  };
}

// Half-timbered wattle-and-daub plaster with crisp medieval diagonal bracing & bump
function createPlasterMaps(maxAniso, baseHex = '#e8dcc1', beamHex = '#4f311b', seed = 55) {
  const size = 256;
  const c = makeCanvas(size, size);
  const b = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const btx = b.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  btx.fillStyle = '#909090';
  btx.fillRect(0, 0, size, size);

  // Subtle trowel plaster mottling
  for (let i = 0; i < 160; i++) {
    const px = hash2d(i, 1, seed) * size;
    const py = hash2d(i, 2, seed) * size;
    const pr = 10 + hash2d(i, 3, seed) * 20;
    ctx.fillStyle = hash2d(i, 9, seed) > 0.5 ? 'rgba(255,250,235,0.16)' : 'rgba(110,88,60,0.11)';
    ctx.fillRect(px, py, pr, pr * 0.7);
  }
  // Oak framing borders, center post, horizontal mid-rail, and diagonal braces
  const drawBeam = (x, y, w, h) => {
    ctx.fillStyle = beamHex;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,220,180,0.12)';
    ctx.fillRect(x, y, w, 2);
    btx.fillStyle = '#e5e5e5';
    btx.fillRect(x, y, w, h);
  };
  drawBeam(0, 0, size, 14);
  drawBeam(0, size - 14, size, 14);
  drawBeam(0, 0, 14, size);
  drawBeam(size - 14, 0, 14, size);
  drawBeam(size / 2 - 7, 0, 14, size);
  drawBeam(0, size / 2 - 6, size, 12);

  // Diagonal timber braces
  ctx.strokeStyle = beamHex;
  ctx.lineWidth = 10;
  btx.strokeStyle = '#e0e0e0';
  btx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(10, size - 10);
  ctx.lineTo(size / 2, size / 2);
  ctx.moveTo(size - 10, size - 10);
  ctx.lineTo(size / 2, size / 2);
  ctx.stroke();
  btx.beginPath();
  btx.moveTo(10, size - 10);
  btx.lineTo(size / 2, size / 2);
  btx.moveTo(size - 10, size - 10);
  btx.lineTo(size / 2, size / 2);
  btx.stroke();

  return {
    map: toTex(c, maxAniso, { srgb: true }),
    bumpMap: toTex(b, maxAniso, { srgb: false }),
  };
}

// Organic tiled ground map (highland grass meadow, desert sand ripples, snowdrifts) + subtle bump
function createGroundMaps(maxAniso, baseHex, lightHex, darkHex, seed = 41, repeat = 1) {
  const size = 256;
  const c = makeCanvas(size, size);
  const b = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const btx = b.getContext('2d');
  const base = new THREE.Color(baseHex);
  const light = new THREE.Color(lightHex);
  const dark = new THREE.Color(darkHex);

  const cell = 4;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const n = fbm2d(x * 0.04, y * 0.04, seed, 3);
      const col = n < 0.45
        ? dark.clone().lerp(base, n / 0.45)
        : base.clone().lerp(light, (n - 0.45) / 0.55);
      ctx.fillStyle = `#${col.getHexString()}`;
      ctx.fillRect(x, y, cell, cell);
      const bv = Math.round(90 + n * 130);
      btx.fillStyle = `rgb(${bv},${bv},${bv})`;
      btx.fillRect(x, y, cell, cell);
    }
  }
  return {
    map: toTex(c, maxAniso, { repeatX: repeat, repeatY: repeat, srgb: true }),
    bumpMap: toTex(b, maxAniso, { repeatX: repeat, repeatY: repeat, srgb: false }),
  };
}

// Subtle woven chainmail bump map for armor chests & sleeves
function createChainmailBump(maxAniso) {
  const size = 64;
  const b = makeCanvas(size, size);
  const btx = b.getContext('2d');
  btx.fillStyle = '#383838';
  btx.fillRect(0, 0, size, size);
  btx.strokeStyle = '#dcdcdc';
  btx.lineWidth = 2;
  for (let y = 0; y <= size; y += 8) {
    const off = ((y / 8) % 2) * 4;
    for (let x = -4; x <= size + 4; x += 8) {
      btx.beginPath();
      btx.arc(x + off, y, 3.2, 0, Math.PI * 2);
      btx.stroke();
    }
  }
  return toTex(b, maxAniso, { repeatX: 2, repeatY: 2, srgb: false });
}

// Repeating water ripple bump map (scrolled in renderer loop for live shimmering water)
function createWaterRippleBump(maxAniso) {
  const size = 256;
  const b = makeCanvas(size, size);
  const btx = b.getContext('2d');
  const cell = 4;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const wave =
        Math.sin((x / size) * Math.PI * 6 + Math.cos((y / size) * Math.PI * 4) * 1.4) * 0.3 +
        Math.sin((y / size) * Math.PI * 8 - Math.sin((x / size) * Math.PI * 4) * 1.2) * 0.3 +
        fbm2d(x * 0.04, y * 0.04, 131, 2) * 0.4;
      const bv = Math.round(THREE.MathUtils.clamp((wave * 0.5 + 0.5) * 255, 0, 255));
      btx.fillStyle = `rgb(${bv},${bv},${bv})`;
      btx.fillRect(x, y, cell, cell);
    }
  }
  return toTex(b, maxAniso, { repeatX: 2, repeatY: 2, srgb: false });
}

// Soft feathered radial contact shadow texture (zero harsh circular disk edge!)
function createSoftShadowTexture(maxAniso) {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(14, 10, 6, 0.55)');
  grad.addColorStop(0.45, 'rgba(14, 10, 6, 0.32)');
  grad.addColorStop(0.75, 'rgba(14, 10, 6, 0.11)');
  grad.addColorStop(1.0, 'rgba(14, 10, 6, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return toTex(c, maxAniso, { srgb: true, clamp: true });
}

function createStripeTexture(maxAniso, c1 = '#2f6cb0', c2 = '#f0e5cc') {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const stripeW = 16;
  for (let x = 0; x < size; x += stripeW) {
    ctx.fillStyle = Math.floor(x / stripeW) % 2 === 0 ? c1 : c2;
    ctx.fillRect(x, 0, stripeW, size);
    // Subtle woven cloth shading
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, 0, 2, size);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillRect(x + stripeW - 2, 0, 2, size);
  }
  return toTex(c, maxAniso, { srgb: true });
}

function createArcheryTargetTexture(maxAniso) {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rings = [
    [62, '#e6d3a0'],
    [50, '#2a5691'],
    [38, '#efe8d5'],
    [26, '#c23428'],
    [13, '#f0c43e'],
  ];
  ctx.fillStyle = '#d1b571';
  ctx.fillRect(0, 0, size, size);
  for (const [r, col] of rings) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(64, 64, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTex(c, maxAniso, { srgb: true, clamp: true });
}

function createPuffTexture(maxAniso) {
  const size = 64;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.5, 'rgba(240,240,240,0.45)');
  g.addColorStop(1, 'rgba(220,220,220,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return toTex(c, maxAniso, { srgb: true, clamp: true });
}

export function getBiomeColors(mapId) {
  if (mapId === 'desert') {
    return {
      sky: 0xe6c894,
      fog: 0xdfb97f,
      groundBase: '#cfa96c',
      groundLight: '#e2c289',
      groundDark: '#ab844b',
      roadBase: '#b8945e',
      roadLight: '#d1af78',
      roadDark: '#8f6f42',
      outerBase: 0xb78f54,
      hillFar: 0x997340,
      hillNear: 0xaf874f,
      water: 0x22849c,
      waterShallow: 0x45b0b8,
      rock: 0xc29c6a,
      rockDark: 0x87673f,
      rockLight: 0xdec093,
      foliageDark: 0x355422,
      foliageMid: 0x4f7a30,
      foliageLight: 0x739c44,
      shore: 0xdfbe84,
      hemiSky: 0xfff0cc,
      hemiGround: 0x8f683b,
      sun: 0xffe4b0,
      sunIntensity: 2.35,
      weatherColor: 0xe6c993,
    };
  }
  if (mapId === 'snow') {
    return {
      sky: 0xc8dfef,
      fog: 0xc2d8e8,
      groundBase: '#d6e5f0',
      groundLight: '#eef6fb',
      groundDark: '#aec4d6',
      roadBase: '#9ab0c4',
      roadLight: '#b8cce0',
      roadDark: '#758fa6',
      outerBase: 0xaec5d9,
      hillFar: 0x7490a8,
      hillNear: 0x95b0c7,
      water: 0x2d6488,
      waterShallow: 0x74aac9,
      rock: 0x778999,
      rockDark: 0x465867,
      rockLight: 0xa4b4c2,
      foliageDark: 0x1b362f,
      foliageMid: 0x2c5447,
      foliageLight: 0x4a7567,
      shore: 0x9cb8cf,
      hemiSky: 0xe6f2ff,
      hemiGround: 0x627c94,
      sun: 0xf4f8ff,
      sunIntensity: 2.15,
      weatherColor: 0xf4f9ff,
    };
  }
  // Highland Valley (mountain)
  return {
    sky: 0x9fc2d9,
    fog: 0xb4cab8,
    groundBase: '#698a42',
    groundLight: '#82a354',
    groundDark: '#4d6b2f',
    roadBase: '#b5996e',
    roadLight: '#cdb388',
    roadDark: '#8c724c',
    outerBase: 0x526e34,
    hillFar: 0x465b41,
    hillNear: 0x3e5830,
    water: 0x215773,
    waterShallow: 0x3f84a1,
    rock: 0x7f8285,
    rockDark: 0x4d5154,
    rockLight: 0xa8abae,
    foliageDark: 0x203b1a,
    foliageMid: 0x345e26,
    foliageLight: 0x598739,
    shore: 0xb8a37f,
    hemiSky: 0xc2e2fa,
    hemiGround: 0x4e592f,
    sun: 0xfff0d4,
    sunIntensity: 2.3,
    weatherColor: 0xf2e4a8,
  };
}

export function createMaterialLibrary(renderer, mapId = 'mountain') {
  const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 1;
  const biome = getBiomeColors(mapId);

  const textures = [];
  const materials = [];
  const regTex = (t) => {
    textures.push(t);
    return t;
  };
  const regMat = (m) => {
    materials.push(m);
    return m;
  };

  const stoneM = createStoneMaps(maxAniso, '#d4c6ae', '#61554a', 11, mapId !== 'desert');
  const darkStoneM = createStoneMaps(maxAniso, '#8d8379', '#403832', 17, mapId !== 'desert');
  regTex(stoneM.map); regTex(stoneM.bumpMap);
  regTex(darkStoneM.map); regTex(darkStoneM.bumpMap);

  const woodM = createWoodMaps(maxAniso, '#805633', 37, 6);
  const oakM = createWoodMaps(maxAniso, '#54351e', 43, 5);
  const plankM = createWoodMaps(maxAniso, '#9e744a', 49, 7);
  regTex(woodM.map); regTex(woodM.bumpMap);
  regTex(oakM.map); regTex(oakM.bumpMap);
  regTex(plankM.map); regTex(plankM.bumpMap);

  const roofClayM = createRoofMaps(maxAniso, '#b34922', '#5b1f0d', 23, 'clay');
  const roofSlateM = createRoofMaps(maxAniso, '#4b5b6b', '#252f38', 29, 'slate');
  const roofThatchM = createRoofMaps(maxAniso, '#cfa74c', '#7c5c1d', 31, 'thatch');
  regTex(roofClayM.map); regTex(roofClayM.bumpMap);
  regTex(roofSlateM.map); regTex(roofSlateM.bumpMap);
  regTex(roofThatchM.map); regTex(roofThatchM.bumpMap);

  const plasterCreamM = createPlasterMaps(maxAniso, '#ece0c7', '#4e3019', 55);
  const plasterOchreM = createPlasterMaps(maxAniso, '#e0c999', '#492d18', 59);
  const plasterStoneM = createPlasterMaps(maxAniso, '#d2cdc1', '#42352a', 61);
  regTex(plasterCreamM.map); regTex(plasterCreamM.bumpMap);
  regTex(plasterOchreM.map); regTex(plasterOchreM.bumpMap);
  regTex(plasterStoneM.map); regTex(plasterStoneM.bumpMap);

  const groundM = createGroundMaps(maxAniso, biome.groundBase, biome.groundLight, biome.groundDark, 41, 6);
  const roadM = createGroundMaps(maxAniso, biome.roadBase, biome.roadLight, biome.roadDark, 59, 1);
  regTex(groundM.map); regTex(groundM.bumpMap);
  regTex(roadM.map); regTex(roadM.bumpMap);

  const barkM = createBarkMaps(maxAniso, mapId === 'desert' ? '#7a593a' : '#573a24', 71);
  regTex(barkM.map); regTex(barkM.bumpMap);

  const rockM = createRockMaps(maxAniso,
    `#${biome.rock.toString(16).padStart(6, '0')}`,
    `#${biome.rockDark.toString(16).padStart(6, '0')}`,
    `#${biome.rockLight.toString(16).padStart(6, '0')}`,
    97
  );
  regTex(rockM.map); regTex(rockM.bumpMap);

  const folDarkTex = regTex(createFoliageTexture(maxAniso,
    `#${biome.foliageDark.toString(16).padStart(6, '0')}`,
    '#142611',
    `#${biome.foliageMid.toString(16).padStart(6, '0')}`,
    81));
  const folMidTex = regTex(createFoliageTexture(maxAniso,
    `#${biome.foliageMid.toString(16).padStart(6, '0')}`,
    `#${biome.foliageDark.toString(16).padStart(6, '0')}`,
    `#${biome.foliageLight.toString(16).padStart(6, '0')}`,
    83));
  const folLightTex = regTex(createFoliageTexture(maxAniso,
    `#${biome.foliageLight.toString(16).padStart(6, '0')}`,
    `#${biome.foliageMid.toString(16).padStart(6, '0')}`,
    mapId === 'snow' ? '#85a69c' : '#80a848',
    89));

  const chainBump = regTex(createChainmailBump(maxAniso));
  const waterBump = regTex(createWaterRippleBump(maxAniso));
  const shadowTex = regTex(createSoftShadowTexture(maxAniso));
  const stripeBlueTex = regTex(createStripeTexture(maxAniso, '#2f6cb0', '#f0e4ca'));
  const stripeRedTex = regTex(createStripeTexture(maxAniso, '#b5382e', '#f0e4ca'));
  const stripeGoldTex = regTex(createStripeTexture(maxAniso, '#d4a337', '#f0e4ca'));
  const targetTex = regTex(createArcheryTargetTexture(maxAniso));
  const puffTex = regTex(createPuffTexture(maxAniso));

  const lib = {
    biome,
    waterBump,
    puffTex,
    shadowTex,
    // Architecture (paired bump relief + realistic roughness contrast)
    stone: regMat(new THREE.MeshStandardMaterial({ map: stoneM.map, bumpMap: stoneM.bumpMap, bumpScale: 0.045, roughness: 0.88, metalness: 0.04 })),
    stoneLight: regMat(new THREE.MeshStandardMaterial({ color: 0xebe0c9, bumpMap: stoneM.bumpMap, bumpScale: 0.025, roughness: 0.82, metalness: 0.04 })),
    stoneDark: regMat(new THREE.MeshStandardMaterial({ map: darkStoneM.map, bumpMap: darkStoneM.bumpMap, bumpScale: 0.05, roughness: 0.92, metalness: 0.05 })),
    wood: regMat(new THREE.MeshStandardMaterial({ map: woodM.map, bumpMap: woodM.bumpMap, bumpScale: 0.035, roughness: 0.82, metalness: 0.02 })),
    oak: regMat(new THREE.MeshStandardMaterial({ map: oakM.map, bumpMap: oakM.bumpMap, bumpScale: 0.04, roughness: 0.86, metalness: 0.02 })),
    plank: regMat(new THREE.MeshStandardMaterial({ map: plankM.map, bumpMap: plankM.bumpMap, bumpScale: 0.028, roughness: 0.78, metalness: 0.02 })),
    roofClay: regMat(new THREE.MeshStandardMaterial({ map: roofClayM.map, bumpMap: roofClayM.bumpMap, bumpScale: 0.055, roughness: 0.64, metalness: 0.08 })),
    roofSlate: regMat(new THREE.MeshStandardMaterial({ map: roofSlateM.map, bumpMap: roofSlateM.bumpMap, bumpScale: 0.045, roughness: 0.5, metalness: 0.16 })),
    roofThatch: regMat(new THREE.MeshStandardMaterial({ map: roofThatchM.map, bumpMap: roofThatchM.bumpMap, bumpScale: 0.06, roughness: 0.94, metalness: 0.0 })),
    plasterCream: regMat(new THREE.MeshStandardMaterial({ map: plasterCreamM.map, bumpMap: plasterCreamM.bumpMap, bumpScale: 0.035, roughness: 0.86, metalness: 0.0 })),
    plasterOchre: regMat(new THREE.MeshStandardMaterial({ map: plasterOchreM.map, bumpMap: plasterOchreM.bumpMap, bumpScale: 0.035, roughness: 0.86, metalness: 0.0 })),
    plasterStone: regMat(new THREE.MeshStandardMaterial({ map: plasterStoneM.map, bumpMap: plasterStoneM.bumpMap, bumpScale: 0.035, roughness: 0.88, metalness: 0.02 })),
    windowWarm: regMat(new THREE.MeshStandardMaterial({
      color: 0xffd578,
      emissive: 0xff9e2c,
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.15,
    })),
    windowDark: regMat(new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.36, metalness: 0.28 })),
    brick: regMat(new THREE.MeshStandardMaterial({ color: 0x994934, bumpMap: stoneM.bumpMap, bumpScale: 0.03, roughness: 0.88, metalness: 0.02 })),
    archeryTarget: regMat(new THREE.MeshStandardMaterial({ map: targetTex, roughness: 0.88, metalness: 0.0 })),
    // Metals & Armor (high specular/reflection contrast against cloth & stone)
    steel: regMat(new THREE.MeshPhysicalMaterial({ color: 0xcfd7de, roughness: 0.22, metalness: 0.92, clearcoat: 0.25 })),
    steelDark: regMat(new THREE.MeshStandardMaterial({ color: 0x55606b, roughness: 0.36, metalness: 0.85 })),
    chainmail: regMat(new THREE.MeshStandardMaterial({ color: 0x969fa8, bumpMap: chainBump, bumpScale: 0.04, roughness: 0.44, metalness: 0.82 })),
    iron: regMat(new THREE.MeshStandardMaterial({ color: 0x35373d, roughness: 0.48, metalness: 0.8 })),
    gold: regMat(new THREE.MeshPhysicalMaterial({ color: 0xebc04d, roughness: 0.18, metalness: 0.96, clearcoat: 0.35 })),
    goldOre: regMat(new THREE.MeshPhysicalMaterial({
      color: 0xf7cc45,
      emissive: 0x6e4800,
      emissiveIntensity: 0.32,
      roughness: 0.16,
      metalness: 0.96,
      clearcoat: 0.5,
    })),
    copper: regMat(new THREE.MeshStandardMaterial({ color: 0xc97b42, roughness: 0.28, metalness: 0.88 })),
    // Cloth, Velvet Capes, Leather & Organic Human Materials
    blue: regMat(new THREE.MeshPhysicalMaterial({ color: 0x2f6cb0, roughness: 0.78, metalness: 0.02, sheen: 0.45, sheenColor: new THREE.Color(0x7db3f0), side: THREE.DoubleSide })),
    blueDark: regMat(new THREE.MeshPhysicalMaterial({ color: 0x1b406b, roughness: 0.8, metalness: 0.02, sheen: 0.4, sheenColor: new THREE.Color(0x4c7eb8), side: THREE.DoubleSide })),
    red: regMat(new THREE.MeshPhysicalMaterial({ color: 0xb5342a, roughness: 0.76, metalness: 0.02, sheen: 0.55, sheenColor: new THREE.Color(0xe66d63), side: THREE.DoubleSide })),
    redDark: regMat(new THREE.MeshPhysicalMaterial({ color: 0x701a14, roughness: 0.82, metalness: 0.02, sheen: 0.35, side: THREE.DoubleSide })),
    green: regMat(new THREE.MeshPhysicalMaterial({ color: 0x3b6e33, roughness: 0.82, metalness: 0.0, sheen: 0.3, side: THREE.DoubleSide })),
    leather: regMat(new THREE.MeshStandardMaterial({ color: 0x633d21, roughness: 0.68, metalness: 0.05 })),
    leatherLight: regMat(new THREE.MeshStandardMaterial({ color: 0x99653b, roughness: 0.72, metalness: 0.02 })),
    linen: regMat(new THREE.MeshStandardMaterial({ color: 0xdccdb0, roughness: 0.9, metalness: 0.0 })),
    burlap: regMat(new THREE.MeshStandardMaterial({ color: 0xb89c6c, bumpMap: roofThatchM.bumpMap, bumpScale: 0.02, roughness: 0.95, metalness: 0.0 })),
    greyCloth: regMat(new THREE.MeshStandardMaterial({ color: 0x6c7178, roughness: 0.86, metalness: 0.02 })),
    skin: regMat(new THREE.MeshStandardMaterial({ color: 0xe2b48d, roughness: 0.62, metalness: 0.0 })),
    skinWarm: regMat(new THREE.MeshStandardMaterial({ color: 0xc9966f, roughness: 0.64, metalness: 0.0 })),
    hairBrown: regMat(new THREE.MeshStandardMaterial({ color: 0x452b18, roughness: 0.88, metalness: 0.0 })),
    hairGrey: regMat(new THREE.MeshStandardMaterial({ color: 0xc9c6c0, roughness: 0.82, metalness: 0.0 })),
    wheat: regMat(new THREE.MeshStandardMaterial({ color: 0xdcb548, bumpMap: roofThatchM.bumpMap, bumpScale: 0.03, roughness: 0.9, metalness: 0.0 })),
    soil: regMat(new THREE.MeshStandardMaterial({ color: 0x634328, bumpMap: groundM.bumpMap, bumpScale: 0.04, roughness: 0.96, metalness: 0.0 })),
    moss: regMat(new THREE.MeshStandardMaterial({ color: 0x4d7330, roughness: 0.94, metalness: 0.0 })),
    berryRed: regMat(new THREE.MeshStandardMaterial({ color: 0xc42d2d, roughness: 0.45, metalness: 0.0 })),
    dateAmber: regMat(new THREE.MeshStandardMaterial({ color: 0xc27a27, roughness: 0.55, metalness: 0.02 })),
    stripeBlue: regMat(new THREE.MeshStandardMaterial({ map: stripeBlueTex, roughness: 0.82, side: THREE.DoubleSide })),
    stripeRed: regMat(new THREE.MeshStandardMaterial({ map: stripeRedTex, roughness: 0.82, side: THREE.DoubleSide })),
    stripeGold: regMat(new THREE.MeshStandardMaterial({ map: stripeGoldTex, roughness: 0.82, side: THREE.DoubleSide })),
    // Flame & Glow
    flameOuter: regMat(new THREE.MeshBasicMaterial({ color: 0xf27d24 })),
    flameCore: regMat(new THREE.MeshBasicMaterial({ color: 0xffed96 })),
    slashArc: regMat(new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })),
    smokePuff: regMat(new THREE.MeshBasicMaterial({ map: puffTex, color: 0xd9d6d0, transparent: true, opacity: 0.5, depthWrite: false })),
    // Terrain & Biome Nature
    grass: regMat(new THREE.MeshStandardMaterial({ map: groundM.map, bumpMap: groundM.bumpMap, bumpScale: 0.03, roughness: 0.95, metalness: 0.0 })),
    road: regMat(new THREE.MeshStandardMaterial({
      map: roadM.map,
      bumpMap: roadM.bumpMap,
      bumpScale: 0.025,
      roughness: 0.94,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })),
    shore: regMat(new THREE.MeshStandardMaterial({ color: biome.shore, bumpMap: groundM.bumpMap, bumpScale: 0.02, roughness: 0.92, metalness: 0.0 })),
    outerTerrain: regMat(new THREE.MeshStandardMaterial({ color: biome.outerBase, bumpMap: groundM.bumpMap, bumpScale: 0.02, roughness: 0.96, metalness: 0.0 })),
    hillNear: regMat(new THREE.MeshStandardMaterial({ color: biome.hillNear, bumpMap: rockM.bumpMap, bumpScale: 0.05, roughness: 0.94, metalness: 0.0 })),
    hillFar: regMat(new THREE.MeshStandardMaterial({ color: biome.hillFar, bumpMap: rockM.bumpMap, bumpScale: 0.04, roughness: 0.96, metalness: 0.0 })),
    water: regMat(new THREE.MeshPhysicalMaterial({
      color: biome.water,
      bumpMap: waterBump,
      bumpScale: 0.05,
      roughness: 0.12,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.88,
    })),
    rock: regMat(new THREE.MeshStandardMaterial({ map: rockM.map, bumpMap: rockM.bumpMap, bumpScale: 0.08, roughness: 0.9, metalness: 0.04 })),
    rockDark: regMat(new THREE.MeshStandardMaterial({ map: rockM.map, bumpMap: rockM.bumpMap, bumpScale: 0.09, color: 0x807c76, roughness: 0.92, metalness: 0.06 })),
    rockLight: regMat(new THREE.MeshStandardMaterial({ map: rockM.map, bumpMap: rockM.bumpMap, bumpScale: 0.06, color: 0xe6dfd3, roughness: 0.86, metalness: 0.03 })),
    trunk: regMat(new THREE.MeshStandardMaterial({ map: barkM.map, bumpMap: barkM.bumpMap, bumpScale: 0.075, roughness: 0.95, metalness: 0.0 })),
    heartwood: regMat(new THREE.MeshStandardMaterial({ color: 0xc9a36f, roughness: 0.86, metalness: 0.0 })),
    foliageDark: regMat(new THREE.MeshStandardMaterial({ map: folDarkTex, roughness: 0.88, metalness: 0.0, side: THREE.DoubleSide })),
    foliageMid: regMat(new THREE.MeshStandardMaterial({ map: folMidTex, roughness: 0.86, metalness: 0.0, side: THREE.DoubleSide })),
    foliageLight: regMat(new THREE.MeshStandardMaterial({ map: folLightTex, roughness: 0.82, metalness: 0.0, side: THREE.DoubleSide })),
    snowCap: regMat(new THREE.MeshStandardMaterial({ color: 0xeef6fc, bumpMap: groundM.bumpMap, bumpScale: 0.025, roughness: 0.72, metalness: 0.02 })),
    // Feathered soft contact shadow decal
    shadowDisc: regMat(new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })),
    // Placement ghosts
    ghostValid: regMat(new THREE.MeshStandardMaterial({
      color: 0x5be078,
      emissive: 0x22803a,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    })),
    ghostInvalid: regMat(new THREE.MeshStandardMaterial({
      color: 0xf25244,
      emissive: 0x8a1e16,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    })),
    // Selection rings
    ringGold: regMat(new THREE.MeshBasicMaterial({ color: 0xf8d466, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })),
    ringRed: regMat(new THREE.MeshBasicMaterial({ color: 0xe84a3d, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false })),
    ringBlue: regMat(new THREE.MeshBasicMaterial({ color: 0x62b2ff, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false })),
    dispose() {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };

  return lib;
}
