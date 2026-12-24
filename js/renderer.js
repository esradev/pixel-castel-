// Crownhold — 2x HD Crisp Pixel-Art Canvas Renderer
// Consistent pixel density (64x64 art tiles drawn onto 32x32 world grid),
// animated torches/campfires, lapping shoreline foam, 12-frame soldier animations,
// fading corpses, damaged wall cracks, and crisp contact shadows.

import {
  BUILDING_DEFS,
  CAMERA_CONFIG,
  COMMAND_MODES,
  MAP_COLS,
  MAP_DEFS,
  MAP_ROWS,
  TERRAIN,
  TILE_SIZE,
  WORKER_CONFIG,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';
import { getBuildingCenter, getConstructionStage, getWallMask } from './buildings.js';
import { WORKER_STATE } from './sim/simulation.js';
import { renderDebugOverlay } from './sim/debug.js';
import { PRODUCTION_TABLES } from './economy.js';
import { isRTL, t, translateDynamicText } from './i18n.js';
import { RAMPS } from './pixelArt.js';
import { getBuildingVariant, getDamageTier } from './art/buildingDefs.js';

export class Renderer {
  constructor(canvas, sprites) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.sprites = sprites;
    this.dpr = 1;
    this.viewW = 320;
    this.viewH = 240;
    this.renderItems = [];
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.viewW = Math.max(1, Math.floor(rect.width));
    this.viewH = Math.max(1, Math.floor(rect.height));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.floor(this.viewW * this.dpr);
    this.canvas.height = Math.floor(this.viewH * this.dpr);
    this.ctx.imageSmoothingEnabled = false;
  }

  screenToWorld(sx, sy, camera) {
    return {
      x: (sx - this.viewW / 2) / camera.zoom + camera.x,
      y: (sy - this.viewH / 2) / camera.zoom + camera.y,
    };
  }

  worldToScreen(wx, wy, camera) {
    return {
      x: (wx - camera.x) * camera.zoom + this.viewW / 2,
      y: (wy - camera.y) * camera.zoom + this.viewH / 2,
    };
  }

  drawWavingFlag(ctx, x, y, time, isKeep = false) {
    const w = isKeep ? 16 : 11;
    const h = isKeep ? 9 : 6;
    const phase = Math.floor(time * 5.2) % 4;
    const w1 = phase === 0 || phase === 1 ? 0 : 1;
    const w2 = phase === 1 || phase === 2 ? 1 : 0;

    // 1px dark outline frame
    ctx.fillStyle = RAMPS.outline;
    ctx.fillRect(x, y - 1, w + 1, h + 2);
    // Royal blue waving segments
    ctx.fillStyle = RAMPS.blue[2];
    ctx.fillRect(x, y, 5, h);
    ctx.fillRect(x + 5, y + w1, 5, h - (isKeep ? 0 : 1));
    ctx.fillRect(x + 10, y + w2, Math.max(2, w - 10), h - (isKeep ? 1 : 2));
    // Highlight top crest
    ctx.fillStyle = RAMPS.blue[4];
    ctx.fillRect(x, y, 4, 1);
    ctx.fillRect(x + 5, y + w1, 4, 1);
    // Gold heraldic cross stripe
    ctx.fillStyle = RAMPS.gold[3];
    ctx.fillRect(x, y + Math.floor(h / 2), 5, 1);
    ctx.fillRect(x + 5, y + Math.floor(h / 2) + w1, Math.max(2, w - 6), 1);
    ctx.fillStyle = RAMPS.gold[4];
    ctx.fillRect(x + 2, y + 1, 1, h - 2);
  }

  drawTorchFlame(ctx, x, y, time, seed = 0, scale = 1) {
    const phase = Math.floor(time * 9 + seed) % 4;
    const lift = phase === 1 || phase === 3 ? -1 : 0;
    const sway = phase === 0 ? 0 : phase === 2 ? 1 : 0;

    // Crisp stepped pixel light halo (no blurry gradients!)
    ctx.fillStyle = 'rgba(247, 198, 92, 0.14)';
    const r = Math.round((phase % 2 === 0 ? 8 : 9) * scale);
    ctx.fillRect(Math.round(x - r), Math.round(y - r + 1), r * 2, r * 2);
    ctx.fillStyle = 'rgba(255, 224, 130, 0.18)';
    const r2 = Math.round(5 * scale);
    ctx.fillRect(Math.round(x - r2), Math.round(y - r2 + 1), r2 * 2, r2 * 2);

    // Flame body
    ctx.fillStyle = '#c4421d';
    ctx.fillRect(Math.round(x - 2 * scale), Math.round(y - 1 * scale), Math.round(4 * scale), Math.round(4 * scale));
    ctx.fillStyle = '#f28b2e';
    ctx.fillRect(Math.round(x - 1.5 * scale + sway * 0.5), Math.round(y - 3 * scale + lift), Math.round(3 * scale), Math.round(4 * scale));
    ctx.fillStyle = '#ffe582';
    ctx.fillRect(Math.round(x - 1 * scale), Math.round(y - 2 * scale + lift), Math.round(2 * scale), Math.round(2 * scale));
    // Rising ember spark
    if (phase === 1 || phase === 2) {
      ctx.fillStyle = '#fff0b3';
      ctx.fillRect(Math.round(x + sway), Math.round(y - 5 * scale - phase), 1, 1);
    }
  }

  drawSelectionBrackets(ctx, x, y, w, h, color = '#f5d46e') {
    const len = 6;
    ctx.fillStyle = RAMPS.outline;
    ctx.fillRect(x - 1, y - 1, len + 2, 3);
    ctx.fillRect(x - 1, y - 1, 3, len + 2);
    ctx.fillRect(x + w - len - 1, y - 1, len + 2, 3);
    ctx.fillRect(x + w - 2, y - 1, 3, len + 2);
    ctx.fillRect(x - 1, y + h - 2, len + 2, 3);
    ctx.fillRect(x - 1, y + h - len - 1, 3, len + 2);
    ctx.fillRect(x + w - len - 1, y + h - 2, len + 2, 3);
    ctx.fillRect(x + w - 2, y + h - len - 1, 3, len + 2);

    ctx.fillStyle = color;
    ctx.fillRect(x, y, len, 1);
    ctx.fillRect(x, y, 1, len);
    ctx.fillRect(x + w - len, y, len, 1);
    ctx.fillRect(x + w - 1, y, 1, len);
    ctx.fillRect(x, y + h - 1, len, 1);
    ctx.fillRect(x, y + h - len, 1, len);
    ctx.fillRect(x + w - len, y + h - 1, len, 1);
    ctx.fillRect(x + w - 1, y + h - len, 1, len);
  }

  drawHealthBar(ctx, x, y, w, ratio, isBuild = false) {
    const clamped = Math.max(0, Math.min(1, ratio));
    ctx.fillStyle = '#180f0b';
    ctx.fillRect(x - 1, y - 1, w + 2, 5);
    ctx.fillStyle = '#3d261a';
    ctx.fillRect(x, y, w, 3);
    if (isBuild) ctx.fillStyle = '#4c94db';
    else if (clamped > 0.55) ctx.fillStyle = '#65b34b';
    else if (clamped > 0.28) ctx.fillStyle = '#e3b33d';
    else ctx.fillStyle = '#d14334';
    const fw = Math.max(1, Math.round(w * clamped));
    ctx.fillRect(x, y, fw, 3);
    // Crisp top bevel specular line
    ctx.fillStyle = 'rgba(255, 250, 230, 0.35)';
    ctx.fillRect(x, y, fw, 1);
  }

  drawRangeCircle(ctx, cx, cy, radius, strokeColor = 'rgba(245, 212, 110, 0.78)') {
    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = strokeColor.replace(/[\d.]+\)$/, '0.09)');
    ctx.fill();
    ctx.restore();
  }

  selectUnitPose(u, time) {
    if (u.attackAnimTimer > 0) {
      const progress = 1 - u.attackAnimTimer / (u.attackDuration || 0.34);
      return progress < 0.42 ? 'attack0' : 'attack1';
    }
    if (u.hurtAnimTimer > 0) return 'hurt';
    if (u.blockAnimTimer > 0 || u.stance === 'hold') return 'block';
    if (u.animTimer > 0) {
      const f = Math.floor(u.animTimer) % 4;
      return `walk${f}`;
    }
    if (u.isBlinking) return 'blink';
    if (u.type === 'king' && Math.sin(time * 0.9 + (u.idlePhase || 0)) > 0.72) return 'command';
    // Gentle breathing idle cycle
    return Math.sin(time * 2.6 + (u.idlePhase || 0)) > 0.25 ? 'idle1' : 'idle0';
  }

  selectWorkerPose(w, time) {
    if (w.state === WORKER_STATE.TRANSPORTING) {
      const f = Math.floor(w.animTimer) % 2;
      if (w.carrying === 'gold') return f === 0 ? 'carryGold0' : 'carryGold1';
      if (w.carrying === 'stone') return f === 0 ? 'carryStone0' : 'carryStone1';
      if (w.carrying === 'food') return f === 0 ? 'carryFood0' : 'carryFood1';
      if (w.carrying === 'wood') return f === 0 ? 'carryWood0' : 'carryWood1';
      return `walk${Math.floor(w.animTimer) % 4}`;
    }
    if (w.state === WORKER_STATE.MOVING || w.state === WORKER_STATE.RETURNING) {
      return `walk${Math.floor(w.animTimer) % 4}`;
    }
    if (w.state === WORKER_STATE.GATHERING) {
      const f = Math.floor(w.actionTimer) % 2;
      if (w.workplaceType === 'woodcutter' || w.workMode === 'chop') return f === 0 ? 'chop0' : 'chop1';
      if (w.workplaceType === 'quarry' || w.workplaceType === 'gold_mine' || w.workMode === 'mine') {
        return f === 0 ? 'mine0' : 'mine1';
      }
      if (w.workMode === 'saw') return f === 0 ? 'saw0' : 'saw1';
      if (w.workplaceType === 'farm' || w.workMode === 'place') return f === 0 ? 'place0' : 'place1';
      return f === 0 ? 'hammer0' : 'hammer1';
    }
    if (w.state === WORKER_STATE.REPAIRING) {
      return Math.floor(w.actionTimer) % 2 === 0 ? 'repair0' : 'repair1';
    }
    if (w.state === WORKER_STATE.CONSTRUCTING) {
      const f = Math.floor(w.actionTimer) % 2;
      if (w.workMode === 'saw') return f === 0 ? 'saw0' : 'saw1';
      if (w.workMode === 'place') return f === 0 ? 'place0' : 'place1';
      return f === 0 ? 'hammer0' : 'hammer1';
    }
    if (w.state === WORKER_STATE.WAITING) {
      return Math.sin(time * 1.8 + (w.idlePhase || 0)) > 0.2 ? 'idle1' : 'idle0';
    }
    if (w.isBlinking) return 'blink';
    return Math.sin(time * 2.3 + (w.idlePhase || 0)) > 0.28 ? 'idle1' : 'idle0';
  }

  drawNaturalWorldBorder(ctx, mapDef) {
    const sc = mapDef.scenery || {
      base: mapDef.voidColor || '#3e5430',
      midHill: '#3d562d',
      farHill: '#344731',
      ridge: '#4a4e52',
      ridgeHighlight: '#85919c',
      fogColor: 'rgba(196, 214, 198, 0.28)',
      mistEdge: 'rgba(116, 140, 110, 0.52)',
      canopyDark: '#20381b',
      canopyMid: '#305226',
      canopyLight: '#4b7336',
    };
    const m = (CAMERA_CONFIG.borderMargin || 190) + 180;
    const x0 = -m;
    const y0 = -m;
    const w = WORLD_WIDTH + m * 2;
    const h = WORLD_HEIGHT + m * 2;

    // Soft biome terrain apron beyond playable area (eliminates black void)
    ctx.fillStyle = sc.base;
    ctx.fillRect(x0, y0, w, h);

    // Distant rolling hills / dunes / glaciers (far layer around all 4 edges)
    ctx.fillStyle = sc.farHill;
    // Top ridge
    for (let x = x0; x < WORLD_WIDTH + m; x += 96) {
      const peak = 115 + Math.sin(x * 0.017) * 32 + Math.cos(x * 0.043) * 18;
      ctx.beginPath();
      ctx.moveTo(x - 18, -14);
      ctx.lineTo(x + 48, -peak);
      ctx.lineTo(x + 114, -14);
      ctx.closePath();
      ctx.fill();
    }
    // Bottom gentle hills
    for (let x = x0; x < WORLD_WIDTH + m; x += 110) {
      const depth = 95 + Math.cos(x * 0.021) * 28;
      ctx.beginPath();
      ctx.moveTo(x - 20, WORLD_HEIGHT + 16);
      ctx.lineTo(x + 55, WORLD_HEIGHT + depth);
      ctx.lineTo(x + 130, WORLD_HEIGHT + 16);
      ctx.closePath();
      ctx.fill();
    }
    // Side hills
    ctx.fillStyle = sc.midHill;
    for (let y = y0; y < WORLD_HEIGHT + m; y += 92) {
      const lw = 115 + Math.sin(y * 0.025) * 34;
      ctx.beginPath();
      ctx.moveTo(-12, y - 20);
      ctx.lineTo(-lw, y + 46);
      ctx.lineTo(-12, y + 112);
      ctx.closePath();
      ctx.fill();

      const rw = 115 + Math.cos(y * 0.023) * 34;
      ctx.beginPath();
      ctx.moveTo(WORLD_WIDTH + 12, y - 20);
      ctx.lineTo(WORLD_WIDTH + rw, y + 46);
      ctx.lineTo(WORLD_WIDTH + 12, y + 112);
      ctx.closePath();
      ctx.fill();
    }

    // Distant jagged mountain / glacier / mesa silhouettes behind top border
    ctx.fillStyle = sc.ridge;
    for (let x = x0 + 20; x < WORLD_WIDTH + m; x += 128) {
      const pk = 152 + ((Math.abs(Math.round(x * 13)) % 5) * 14);
      ctx.beginPath();
      ctx.moveTo(x - 36, -54);
      ctx.lineTo(x + 34, -pk);
      ctx.lineTo(x + 108, -54);
      ctx.closePath();
      ctx.fill();

      // Sunlit flank highlight
      ctx.fillStyle = sc.ridgeHighlight;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.moveTo(x + 34, -pk);
      ctx.lineTo(x + 62, -Math.round(pk * 0.55));
      ctx.lineTo(x + 38, -Math.round(pk * 0.62));
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = sc.ridge;
    }

    // Outer forest / grove canopy clusters framing playable edges
    const drawCluster = (cx, cy, s) => {
      ctx.fillStyle = sc.canopyDark;
      ctx.fillRect(Math.round(cx - 12 * s), Math.round(cy - 8 * s), Math.round(24 * s), Math.round(18 * s));
      ctx.fillStyle = sc.canopyMid;
      ctx.fillRect(Math.round(cx - 10 * s), Math.round(cy - 12 * s), Math.round(20 * s), Math.round(14 * s));
      ctx.fillStyle = sc.canopyLight;
      ctx.fillRect(Math.round(cx - 6 * s), Math.round(cy - 11 * s), Math.round(9 * s), Math.round(5 * s));
    };

    for (let x = -140; x <= WORLD_WIDTH + 140; x += 38) {
      const offTop = 26 + ((Math.abs(x * 7) % 5) * 7);
      drawCluster(x, -offTop, 1.05 + ((Math.abs(x) % 3) * 0.14));
      const offBot = 28 + ((Math.abs(x * 11) % 5) * 7);
      drawCluster(x + 14, WORLD_HEIGHT + offBot, 1.08 + ((Math.abs(x + 5) % 3) * 0.14));
    }
    for (let y = -10; y <= WORLD_HEIGHT + 10; y += 36) {
      const offL = 28 + ((Math.abs(y * 5) % 4) * 8);
      drawCluster(-offL, y, 1.0 + ((Math.abs(y) % 3) * 0.15));
      const offR = 28 + ((Math.abs(y * 9) % 4) * 8);
      drawCluster(WORLD_WIDTH + offR, y + 12, 1.02 + ((Math.abs(y + 3) % 3) * 0.15));
    }

    // Soft atmospheric mist bands fading outward past playable perimeter
    const bandTop = ctx.createLinearGradient(0, -10, 0, -190);
    bandTop.addColorStop(0, 'rgba(0,0,0,0)');
    bandTop.addColorStop(1, sc.fogColor);
    ctx.fillStyle = bandTop;
    ctx.fillRect(x0, -240, w, 240);

    const bandBot = ctx.createLinearGradient(0, WORLD_HEIGHT + 10, 0, WORLD_HEIGHT + 190);
    bandBot.addColorStop(0, 'rgba(0,0,0,0)');
    bandBot.addColorStop(1, sc.fogColor);
    ctx.fillStyle = bandBot;
    ctx.fillRect(x0, WORLD_HEIGHT, w, 240);

    const bandL = ctx.createLinearGradient(-10, 0, -190, 0);
    bandL.addColorStop(0, 'rgba(0,0,0,0)');
    bandL.addColorStop(1, sc.fogColor);
    ctx.fillStyle = bandL;
    ctx.fillRect(-240, y0, 240, h);

    const bandR = ctx.createLinearGradient(WORLD_WIDTH + 10, 0, WORLD_WIDTH + 190, 0);
    bandR.addColorStop(0, 'rgba(0,0,0,0)');
    bandR.addColorStop(1, sc.fogColor);
    ctx.fillStyle = bandR;
    ctx.fillRect(WORLD_WIDTH, y0, 240, h);

    // Subtle soft blend bevel hugging playable boundary (no harsh black border)
    ctx.fillStyle = sc.mistEdge;
    ctx.fillRect(-7, -7, WORLD_WIDTH + 14, WORLD_HEIGHT + 14);
    ctx.fillStyle = mapDef.borderInner || '#5c4329';
    ctx.fillRect(-2, -2, WORLD_WIDTH + 4, WORLD_HEIGHT + 4);
  }

  drawBuildingDamage(ctx, b, bx, by) {
    const ratio = b.hp / b.maxHp;
    if (ratio >= 0.92) return;
    const isHeavy = ratio < 0.4;
    const isMid = ratio < 0.75;

    const crack = (x, y, pts, color = '#221712') => {
      ctx.fillStyle = color;
      for (let i = 0; i < pts.length; i++) {
        ctx.fillRect(bx + pts[i][0] + x, by + pts[i][1] + y, pts[i][2] || 1, pts[i][3] || 1);
      }
    };

    if (b.type === 'house') {
      // Missing terracotta roof tiles & timber cracks
      if (isMid) {
        crack(0, 0, [[8, -4, 3, 2], [20, 0, 2, 2], [9, 14, 1, 3], [10, 17, 1, 2]]);
        crack(0, 0, [[8, -5, 3, 1], [20, -1, 2, 1]], '#43180c');
      } else {
        crack(0, 0, [[9, -3, 2, 1], [10, 15, 1, 2]]);
      }
      if (isHeavy) {
        // Dark breach in roof & loose wall planks/debris at base
        crack(0, 0, [[11, -3, 5, 4], [12, -2, 3, 2]], '#1d120d');
        crack(0, 0, [[22, 12, 3, 4], [6, 28, 3, 2], [24, 29, 2, 1]], '#463b38');
        crack(0, 0, [[18, 22, 4, 2], [10, 28, 2, 1]], '#765031');
      }
    } else if (b.type === 'barracks') {
      if (isMid) {
        crack(0, 0, [[14, 4, 4, 3], [42, 6, 3, 2], [22, 34, 1, 5], [23, 39, 1, 3], [46, 32, 2, 4]]);
        crack(0, 0, [[14, 3, 4, 1], [42, 5, 3, 1]], '#43180c');
      } else {
        crack(0, 0, [[22, 35, 1, 3], [43, 8, 2, 1]]);
      }
      if (isHeavy) {
        crack(0, 0, [[18, 6, 7, 5], [38, 12, 6, 4], [28, 38, 5, 5]], '#1f1511');
        crack(0, 0, [[12, 56, 4, 2], [44, 58, 5, 2], [24, 60, 3, 2]], '#6f6158');
        crack(0, 0, [[15, 54, 3, 1], [47, 56, 3, 1]], '#cfc0a7');
      }
    } else if (b.type === 'watchtower') {
      if (isMid) {
        crack(0, 0, [[12, -16, 2, 2], [10, 2, 1, 4], [11, 6, 1, 3], [21, -2, 2, 3]]);
        crack(0, 0, [[18, -14, 2, 2]], '#463b38');
      } else {
        crack(0, 0, [[11, 4, 1, 3]]);
      }
      if (isHeavy) {
        crack(0, 0, [[14, -18, 5, 4], [11, 10, 5, 5], [16, 20, 4, 4]], '#1e1612');
        crack(0, 0, [[6, 28, 4, 2], [22, 29, 3, 2], [12, 30, 3, 1]], '#a19380');
      }
    } else if (b.type === 'keep') {
      if (isMid) {
        crack(0, 0, [
          [22, 18, 1, 6], [23, 24, 2, 4], [64, 14, 2, 6], [66, 20, 1, 4],
          [34, 50, 2, 4], [58, 48, 1, 6],
        ]);
        crack(0, 0, [[44, 2, 3, 2], [72, 18, 3, 2]], '#463b38');
      } else {
        crack(0, 0, [[24, 22, 1, 4], [65, 18, 1, 4]]);
      }
      if (isHeavy) {
        crack(0, 0, [
          [24, 26, 6, 6], [60, 24, 7, 5], [30, 62, 6, 6], [56, 58, 5, 6],
        ], '#1f1612');
        crack(0, 0, [
          [16, 86, 5, 3], [70, 88, 6, 3], [36, 90, 4, 2], [58, 91, 4, 2],
        ], '#6f6158');
        crack(0, 0, [[17, 85, 3, 1], [72, 87, 3, 1]], '#cfc0a7');
      }
    } else if (b.type === 'farm') {
      if (isMid) {
        crack(0, 0, [[12, 14, 8, 3], [36, 34, 7, 3]], '#52341f');
      }
      if (isHeavy) {
        crack(0, 0, [[10, 12, 12, 6], [34, 30, 11, 7], [22, 44, 9, 4]], '#352013');
        crack(0, 0, [[14, 14, 4, 2], [38, 34, 5, 2]], '#967b52');
      }
    } else if (b.type === 'wall' && isHeavy) {
      // Extra fallen masonry rubble below heavily breached walls
      crack(0, 0, [[6, 26, 4, 2], [18, 28, 4, 2], [12, 29, 3, 1]], '#6f6158');
      crack(0, 0, [[7, 25, 2, 1], [19, 27, 2, 1]], '#cfc0a7');
    }
  }

  render(game) {
    const ctx = this.ctx;
    const { world, camera, buildings, units, workers, corpses, collapses, projectiles, particles, popups, ripples, time } = game;

    if (game.showcase && game.showcase.active) {
      game.showcase.render(ctx, this, time);
      return;
    }

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;

    const mapId = game.mapId || 'mountain';
    const mapDef = MAP_DEFS[mapId] || MAP_DEFS.mountain;
    const biome = (this.sprites.biomes && this.sprites.biomes[mapId]) || null;
    const groundTiles = biome ? biome.ground : this.sprites.grass;
    const roadTiles = biome ? biome.roads : this.sprites.roads;
    const waterTiles = biome ? biome.water : this.sprites.water;
    const treeSprites = biome ? biome.trees : this.sprites.trees;
    const stumpSprite = biome ? biome.stump : this.sprites.stump;
    const rockSprites = biome ? biome.rocks : this.sprites.rocks;
    const rockDepleted = biome ? biome.rockDepleted : this.sprites.rockDepleted;

    // Deep biome-matched outer background fill (matches scenery base so no black space shows)
    ctx.fillStyle = (mapDef.scenery && mapDef.scenery.base) || mapDef.voidColor || '#3e5430';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Subtle micro-shake on Keep siege hits
    const shakeX = game.shakeTimer > 0 ? Math.round((Math.random() - 0.5) * 4) : 0;
    const shakeY = game.shakeTimer > 0 ? Math.round((Math.random() - 0.5) * 4) : 0;

    ctx.save();
    const tx = Math.round(this.viewW / 2 - camera.x * camera.zoom) + shakeX;
    const ty = Math.round(this.viewH / 2 - camera.y * camera.zoom) + shakeY;
    ctx.translate(tx, ty);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.imageSmoothingEnabled = false;

    const minCol = Math.max(0, Math.floor((camera.x - this.viewW / (2 * camera.zoom)) / TILE_SIZE) - 1);
    const maxCol = Math.min(MAP_COLS - 1, Math.ceil((camera.x + this.viewW / (2 * camera.zoom)) / TILE_SIZE) + 1);
    const minRow = Math.max(0, Math.floor((camera.y - this.viewH / (2 * camera.zoom)) / TILE_SIZE) - 1);
    const maxRow = Math.min(MAP_ROWS - 1, Math.ceil((camera.y + this.viewH / (2 * camera.zoom)) / TILE_SIZE) + 1);

    const waterFrame = Math.floor(time * 2.1) % 3;
    const foamShift = Math.floor(time * 3) % 2;

    // 1. Natural Environmental Scenic World Border (hills, ridges, forests & mist)
    this.drawNaturalWorldBorder(ctx, mapDef);

    // 2. Terrain Layer (64x64 art drawn crisply into 32x32 world tiles)
    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        const tile = world.getTile(c, r);
        const pxX = c * TILE_SIZE;
        const pxY = r * TILE_SIZE;

        if (tile === TERRAIN.ROAD) {
          const mask = world.getRoadMask(c, r);
          ctx.drawImage(roadTiles[mask], pxX, pxY, TILE_SIZE, TILE_SIZE);
        } else if (tile === TERRAIN.WATER) {
          ctx.drawImage(waterTiles[waterFrame], pxX, pxY, TILE_SIZE, TILE_SIZE);
          // Detailed biome shore bank & animated lapping foam
          if (world.getTile(c, r - 1) !== TERRAIN.WATER) {
            ctx.fillStyle = mapDef.shoreDark || RAMPS.dirt[0];
            ctx.fillRect(pxX, pxY, TILE_SIZE, 1);
            ctx.fillStyle = mapDef.shoreColor || RAMPS.sand[2];
            ctx.fillRect(pxX, pxY + 1, TILE_SIZE, 2.5);
            ctx.fillStyle = mapDef.foamColor || RAMPS.water[5];
            ctx.fillRect(pxX + 4 + foamShift * 2, pxY + 4, 8, 1);
            ctx.fillRect(pxX + 18 - foamShift, pxY + 4, 7, 1);
          }
          if (world.getTile(c - 1, r) !== TERRAIN.WATER) {
            ctx.fillStyle = mapDef.shoreColor || RAMPS.sand[2];
            ctx.fillRect(pxX, pxY, 2.5, TILE_SIZE);
            ctx.fillStyle = mapDef.foamColor || RAMPS.water[5];
            ctx.fillRect(pxX + 3, pxY + 8 + foamShift, 1, 6);
          }
          if (world.getTile(c + 1, r) !== TERRAIN.WATER) {
            ctx.fillStyle = mapDef.shoreDark || RAMPS.sand[1];
            ctx.fillRect(pxX + TILE_SIZE - 2, pxY, 2, TILE_SIZE);
          }
          if (world.getTile(c, r + 1) !== TERRAIN.WATER) {
            ctx.fillStyle = mapDef.shoreDark || RAMPS.sand[1];
            ctx.fillRect(pxX, pxY + TILE_SIZE - 2, TILE_SIZE, 2);
          }
        } else {
          const v = world.getVariant(c, r) % groundTiles.length;
          ctx.drawImage(groundTiles[v], pxX, pxY, TILE_SIZE, TILE_SIZE);
        }
      }
    }

    // 3. Flat Farms Layer
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.type !== 'farm' || b.hp <= 0) continue;
      const bx = b.tx * TILE_SIZE;
      const by = b.ty * TILE_SIZE;
      if (!b.built) {
        const stage = getConstructionStage(b);
        const stArr = this.sprites.constructionStages && this.sprites.constructionStages.farm;
        if (stArr && stArr[stage.index]) {
          ctx.drawImage(stArr[stage.index], bx, by, 64, 64);
        } else {
          ctx.drawImage(this.sprites.construction['2x2'], bx, by - 8, 64, 72);
        }
      } else {
        const sp = b.farmRipe ? this.sprites.buildings.farmRipe : this.sprites.buildings.farmGrowing;
        ctx.drawImage(sp, bx, by, 64, 64);
        // Gentle golden breeze highlight ripple across ripe crops
        if (b.farmRipe) {
          const wx = bx + 10 + ((Math.floor(time * 8) + b.tx * 5) % 38);
          ctx.fillStyle = 'rgba(255, 244, 184, 0.25)';
          ctx.fillRect(wx, by + 10, 4, 12);
          ctx.fillRect(wx + 8, by + 34, 4, 12);
        }
        if (b.hp < b.maxHp) this.drawBuildingDamage(ctx, b, bx, by);
      }
      if (b.id === game.selectedBuildingId) {
        this.drawSelectionBrackets(ctx, bx + 1, by + 1, 62, 62);
      }
    }

    // 4. Fading Fallen Soldier Corpses (Death Animation)
    if (corpses) {
      for (let i = 0; i < corpses.length; i++) {
        const cp = corpses[i];
        const variants = this.sprites.units[cp.type];
        const frames = variants[cp.variant % variants.length];
        ctx.globalAlpha = Math.max(0, Math.min(1, cp.life / 1.0));
        ctx.save();
        ctx.translate(Math.round(cp.x), Math.round(cp.y - 22));
        if (cp.facing < 0) {
          ctx.scale(-1, 1);
          ctx.drawImage(frames.death, -12, 0, 24, 32);
        } else {
          ctx.drawImage(frames.death, -12, 0, 24, 32);
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    // 5. Move / Tap Destination Ripples
    for (let i = 0; i < ripples.length; i++) {
      const rp = ripples[i];
      const p = 1 - rp.life / rp.maxLife;
      const r = Math.round(4 + p * 12);
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = Math.max(0, 1 - p);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(Math.round(rp.x - r), Math.round(rp.y - r * 0.65), r * 2, Math.round(r * 1.3));
      ctx.globalAlpha = 1;
    }

    // 6. Selected Watchtower, Production Building, or Worker Target Resource Ring
    if (game.selectedBuildingId) {
      const selB = buildings.find((b) => b.id === game.selectedBuildingId);
      if (selB && selB.type === 'watchtower' && selB.built) {
        const c = getBuildingCenter(selB);
        this.drawRangeCircle(ctx, c.x, c.y, BUILDING_DEFS.watchtower.attackRange);
      } else if (selB && PRODUCTION_TABLES[selB.type] && PRODUCTION_TABLES[selB.type].radiusTiles > 0) {
        const c = getBuildingCenter(selB);
        this.drawRangeCircle(
          ctx,
          c.x,
          c.y,
          PRODUCTION_TABLES[selB.type].radiusTiles * TILE_SIZE,
          'rgba(145, 224, 130, 0.65)'
        );
      }
    }
    if (game.selectedDeposit) {
      const dtx = (game.selectedDeposit.tx + 0.5) * TILE_SIZE;
      const dty = (game.selectedDeposit.ty + 0.5) * TILE_SIZE;
      this.drawRangeCircle(ctx, dtx, dty, 18, 'rgba(245, 212, 110, 0.9)');
    }
    if (game.selectedWorkerId && workers) {
      const selW = workers.find((w) => w.id === game.selectedWorkerId);
      if (selW && selW.targetDeposit) {
        const dtx = (selW.targetDeposit.tx + 0.5) * TILE_SIZE;
        const dty = (selW.targetDeposit.ty + 0.5) * TILE_SIZE;
        const pulse = Math.sin(time * 5) > 0 ? 'rgba(245, 212, 110, 0.88)' : 'rgba(145, 224, 130, 0.82)';
        this.drawRangeCircle(ctx, dtx, dty, 16, pulse);
      }
    }

    // 7. Depth-Sorted Pass (Trees, Rocks, Gold, Props, Buildings, Soldiers, Workers)
    const items = this.renderItems;
    items.length = 0;

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        const t = world.getTile(c, r);
        if (t === TERRAIN.TREE || t === TERRAIN.ROCK || t === TERRAIN.GOLD) {
          items.push({
            sortY: (r + 1) * TILE_SIZE,
            kind: t === TERRAIN.TREE ? 'tree' : t === TERRAIN.GOLD ? 'gold' : 'rock',
            c,
            r,
          });
        }
      }
    }

    if (world.decorations) {
      for (let i = 0; i < world.decorations.length; i++) {
        const d = world.decorations[i];
        items.push({ sortY: d.y + 4, kind: 'deco', d });
      }
    }

    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.type === 'farm' || b.hp <= 0) continue;
      items.push({ sortY: (b.ty + b.height) * TILE_SIZE, kind: 'building', b });
    }

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.hp <= 0) continue;
      items.push({ sortY: u.y + 4, kind: 'unit', u });
    }

    if (workers) {
      for (let i = 0; i < workers.length; i++) {
        const w = workers[i];
        items.push({ sortY: w.y + 4, kind: 'worker', w });
      }
    }

    items.sort((a, b) => a.sortY - b.sortY);

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.kind === 'tree') {
        const info = world.getNodeInfo ? world.getNodeInfo(it.c, it.r) : null;
        const ready = info ? info.reserve > 0 : world.isNodeReady(it.c, it.r);
        const pxX = it.c * TILE_SIZE;
        const pxY = it.r * TILE_SIZE;
        if (!ready) {
          ctx.drawImage(stumpSprite, pxX, pxY, 32, 32);
        } else {
          const sp = treeSprites[world.getVariant(it.c, it.r) % treeSprites.length];
          const baseScale = info && info.def ? info.def.scale || 1.0 : 1.0;
          const ratio = info ? info.ratio : 1.0;
          // Show visible harvest wear as reserves drop (canopy shrinks slightly & fades mildly near depletion)
          const wearScale = ratio < 1 ? 0.72 + ratio * 0.28 : 1.0;
          const s = baseScale * wearScale;
          const dw = Math.round(36 * s);
          const dh = Math.round(42 * s);
          const sway = Math.sin(time * 1.5 + it.c * 0.8 + it.r * 0.4) > 0.72 ? 0.5 : 0;
          const dx = Math.round(pxX + 16 - dw / 2 + sway);
          const dy = Math.round(pxY + 29 - dh);
          if (ratio < 0.45) ctx.globalAlpha = 0.86;
          ctx.drawImage(sp, dx, dy, dw, dh);
          ctx.globalAlpha = 1;
          // Tiny wood-wear notch/mark on partially harvested trees
          if (ratio < 0.85) {
            ctx.fillStyle = '#d9b578';
            ctx.fillRect(pxX + 14, pxY + 24, 4, 2);
            ctx.fillStyle = '#52341f';
            ctx.fillRect(pxX + 14, pxY + 26, 4, 1);
          }
        }
      } else if (it.kind === 'rock') {
        const info = world.getNodeInfo ? world.getNodeInfo(it.c, it.r) : null;
        const ready = info ? info.reserve > 0 : world.isNodeReady(it.c, it.r);
        const pxX = it.c * TILE_SIZE;
        const pxY = it.r * TILE_SIZE;
        if (!ready) {
          ctx.drawImage(rockDepleted, pxX, pxY, 32, 32);
        } else {
          const sp = rockSprites[(it.c + it.r) % rockSprites.length];
          const baseScale = info && info.def ? info.def.scale || 1.0 : 1.0;
          const ratio = info ? info.ratio : 1.0;
          const s = baseScale * (ratio < 1 ? 0.76 + ratio * 0.24 : 1.0);
          const dw = Math.round(32 * s);
          const dh = Math.round(32 * s);
          if (ratio < 0.45) ctx.globalAlpha = 0.86;
          ctx.drawImage(sp, Math.round(pxX + 16 - dw / 2), Math.round(pxY + 28 - dh), dw, dh);
          ctx.globalAlpha = 1;
        }
      } else if (it.kind === 'gold') {
        const info = world.getNodeInfo ? world.getNodeInfo(it.c, it.r) : null;
        const ready = info ? info.reserve > 0 : world.isNodeReady(it.c, it.r);
        const pxX = it.c * TILE_SIZE;
        const pxY = it.r * TILE_SIZE;
        const sp = ready ? this.sprites.goldDeposit : this.sprites.goldDepositDepleted;
        if (sp) {
          if (!ready) {
            ctx.drawImage(sp, pxX, pxY, 32, 32);
          } else {
            const baseScale = info && info.def ? info.def.scale || 1.0 : 1.0;
            const ratio = info ? info.ratio : 1.0;
            const s = baseScale * (ratio < 1 ? 0.78 + ratio * 0.22 : 1.0);
            const dw = Math.round(32 * s);
            const dh = Math.round(32 * s);
            ctx.drawImage(sp, Math.round(pxX + 16 - dw / 2), Math.round(pxY + 28 - dh), dw, dh);
          }
        }
        // Subtle glint sparkle on active gold veins
        if (ready && Math.floor(time * 3.5 + it.c * 1.7 + it.r) % 5 === 0) {
          ctx.fillStyle = '#fff6c7';
          ctx.fillRect(pxX + 10 + ((it.c * 5) % 10), pxY + 11, 2, 2);
          ctx.fillRect(pxX + 19, pxY + 15, 1, 1);
        }
      } else if (it.kind === 'deco') {
        const d = it.d;
        const sp = this.sprites.decorations[d.kind];
        if (sp) {
          const w = sp.width / 2;
          const h = sp.height / 2;
          ctx.drawImage(sp, Math.round(d.x - w / 2), Math.round(d.y - h + 6), w, h);
          if (d.kind === 'campfireLogs') {
            this.drawTorchFlame(ctx, d.x, d.y - 2, time, 2.3, 1.4);
          }
        }
      } else if (it.kind === 'building') {
        const b = it.b;
        const bx = b.tx * TILE_SIZE;
        const by = b.ty * TILE_SIZE;
        const assembler = this.sprites.buildingAssembler;
        const variant = getBuildingVariant(b);
        const dmgTier = getDamageTier(b);

        if (!b.built) {
          const stage = getConstructionStage(b);
          const modSp = assembler
            ? assembler.getSprite(b.type, { variant, stage: stage.index, damageTier: 0 })
            : null;
          const stArr = this.sprites.constructionStages && this.sprites.constructionStages[b.type];
          const stSp = modSp || (stArr && stArr[stage.index]);
          if (stSp) {
            if (b.type === 'keep') ctx.drawImage(stSp, bx, by - 22, 96, 118);
            else if (b.type === 'house') ctx.drawImage(stSp, bx - 2, by - 14, 36, 46);
            else if (b.type === 'watchtower') ctx.drawImage(stSp, bx - 2, by - 30, 36, 64);
            else if (b.type === 'barracks') ctx.drawImage(stSp, bx - 2, by - 14, 68, 78);
            else if (b.type === 'wall') ctx.drawImage(stSp, bx, by - 8, 32, 40);
            else if (b.type === 'stockpile') ctx.drawImage(stSp, bx, by, 64, 64);
            else ctx.drawImage(stSp, bx - 2, by - 14, 68, 78);
          } else {
            const key = `${b.width}x${b.height}`;
            const sp = this.sprites.construction[key] || this.sprites.construction['1x1'];
            ctx.drawImage(sp, bx, by - 8, b.width * TILE_SIZE, b.height * TILE_SIZE + 8);
          }
        } else if (b.type === 'keep') {
          const sp = (assembler && assembler.getSprite('keep', { variant, stage: 5, damageTier: dmgTier })) || this.sprites.buildings.keep;
          ctx.drawImage(sp, bx, by - 22, 96, 118);
          this.drawWavingFlag(ctx, bx + 49, by - 20, time, true);
          this.drawTorchFlame(ctx, bx + 40.5, by + 70, time, 0.2, 0.9);
          this.drawTorchFlame(ctx, bx + 55.5, by + 70, time, 1.7, 0.9);
          if (dmgTier >= 3) this.drawTorchFlame(ctx, bx + 28, by + 22, time, 3.1, 1.3);
        } else if (b.type === 'watchtower') {
          const sp = (assembler && assembler.getSprite('watchtower', { variant, stage: 5, damageTier: dmgTier })) || this.sprites.buildings.watchtower;
          ctx.drawImage(sp, bx - 2, by - 30, 36, 64);
          this.drawWavingFlag(ctx, bx + 17, by - 29, time + b.tx * 0.7, false);
          if (dmgTier >= 3) this.drawTorchFlame(ctx, bx + 16, by - 4, time, b.tx, 1.1);
        } else if (b.type === 'barracks') {
          const sp = (assembler && assembler.getSprite('barracks', { variant, stage: 5, damageTier: dmgTier })) || this.sprites.buildings.barracks;
          ctx.drawImage(sp, bx - 2, by - 14, 68, 78);
          if (dmgTier >= 3) this.drawTorchFlame(ctx, bx + 24, by + 18, time, b.tx, 1.2);
        } else if (b.type === 'house') {
          const sp = (assembler && assembler.getSprite('house', { variant, stage: 5, damageTier: dmgTier })) || this.sprites.buildings.house;
          ctx.drawImage(sp, bx - 2, by - 14, 36, 46);
          if (dmgTier >= 3) this.drawTorchFlame(ctx, bx + 14, by + 4, time, b.ty, 1.0);
        } else if (b.type === 'wall') {
          const mask = getWallMask(b, buildings);
          const sp = (assembler && assembler.getSprite('wall', { stage: 5, damageTier: dmgTier, mask })) || (dmgTier >= 2 ? this.sprites.wallsDamaged[mask] : this.sprites.walls[mask]);
          ctx.drawImage(sp, bx, by - 8, 32, 40);
          if (dmgTier >= 3) this.drawBuildingDamage(ctx, b, bx, by);
        } else if (b.type === 'stockpile') {
          const sp = (assembler && assembler.getSprite('stockpile', { variant, stage: 5, damageTier: dmgTier })) || this.sprites.buildings.stockpile;
          ctx.drawImage(sp, bx, by, 64, 64);
        } else if (this.sprites.buildings[b.type]) {
          const sp = (assembler && assembler.getSprite(b.type, { variant, stage: 5, damageTier: dmgTier })) || this.sprites.buildings[b.type];
          ctx.drawImage(sp, bx - 2, by - 14, 68, 78);
          if (dmgTier >= 3) this.drawTorchFlame(ctx, bx + 28, by + 16, time, b.tx + b.ty, 1.1);
          if (b.type === 'market') {
            // Animated Merchant NPC gently gesturing behind the Market counter
            const bob = Math.sin(time * 2.6) > 0.35 ? -1 : 0;
            const wave = Math.sin(time * 4.2) > 0.5 ? -1 : 0;
            const mx = bx + 29;
            const my = by + 35 + bob;
            ctx.fillStyle = RAMPS.outline;
            ctx.fillRect(mx - 1, my - 1, 8, 10);
            ctx.fillStyle = RAMPS.green[2];
            ctx.fillRect(mx, my + 4, 6, 4);
            ctx.fillStyle = RAMPS.skin[3];
            ctx.fillRect(mx + 1, my, 4, 4);
            ctx.fillStyle = RAMPS.hairBrown[1];
            ctx.fillRect(mx + 1, my, 4, 1);
            ctx.fillStyle = RAMPS.gold[3];
            ctx.fillRect(mx + 1, my + 4, 4, 1);
            ctx.fillStyle = RAMPS.skin[3];
            ctx.fillRect(mx + 6, my + 3 + wave, 1, 2);
          }
        }

        if (b.hitFlash > 0) {
          ctx.fillStyle = 'rgba(255, 240, 200, 0.36)';
          ctx.fillRect(bx, by, b.width * TILE_SIZE, b.height * TILE_SIZE);
        }

        if (b.id === game.selectedBuildingId) {
          this.drawSelectionBrackets(ctx, bx + 1, by + 1, b.width * TILE_SIZE - 2, b.height * TILE_SIZE - 2);
        } else if (game.commandMode === COMMAND_MODES.REPAIR && b.built && b.hp < b.maxHp) {
          const pulse = Math.sin(time * 7) > 0 ? '#9be884' : '#f2d98a';
          this.drawSelectionBrackets(ctx, bx + 1, by + 1, b.width * TILE_SIZE - 2, b.height * TILE_SIZE - 2, pulse);
        }
      } else if (it.kind === 'unit') {
        const u = it.u;
        const variants = this.sprites.units[u.type];
        const frames = variants[(u.variant || 0) % variants.length];
        const pose = this.selectUnitPose(u, time);
        const sp = frames[pose] || frames.idle0;

        const ux = Math.round(u.x);
        const uy = Math.round(u.y);

        const isKing = u.type === 'king';
        const isRoyalGuard = u.type === 'royal_guard';
        const drawW = isKing ? 26 : isRoyalGuard ? 25 : 24;
        const drawH = isKing ? 35 : isRoyalGuard ? 33 : 32;

        // Subtle golden royal ground aura under The King
        if (isKing) {
          const pulseA = 0.20 + Math.sin(time * 3.1) * 0.06;
          ctx.strokeStyle = `rgba(245, 212, 110, ${pulseA + 0.35})`;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(ux - 10, uy - 4, 20, 8);
          ctx.fillStyle = `rgba(245, 212, 110, ${pulseA})`;
          ctx.fillRect(ux - 9, uy - 3, 18, 6);
        }

        // Stepped crisp ground contact shadow under boots
        ctx.fillStyle = RAMPS.shadowCast;
        ctx.fillRect(ux - (isKing ? 7 : 6), uy - 2, isKing ? 14 : 12, 4);
        ctx.fillStyle = RAMPS.shadowContact;
        ctx.fillRect(ux - 4, uy - 1, 8, 2);

        // Selection ring under selected player soldiers
        if (u.selected) {
          ctx.strokeStyle = RAMPS.outline;
          ctx.lineWidth = 3;
          ctx.strokeRect(ux - 9, uy - 4, 18, 7);
          ctx.strokeStyle = isKing ? '#ffe380' : '#f5d46e';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(ux - 9, uy - 4, 18, 7);
        }

        // Draw 36x48 handcrafted unit scaled crisply
        ctx.save();
        ctx.translate(ux, uy - (drawH - 4));
        if (u.facing < 0) {
          ctx.scale(-1, 1);
          ctx.drawImage(sp, -Math.round(drawW / 2), 0, drawW, drawH);
        } else {
          ctx.drawImage(sp, -Math.round(drawW / 2), 0, drawW, drawH);
        }
        ctx.restore();

        // Compact HP bar when damaged, selected, or King
        if (u.hp < u.maxHp || u.selected || isKing) {
          this.drawHealthBar(ctx, ux - (isKing ? 10 : 8), uy - (drawH + 1), isKing ? 20 : 16, u.hp / u.maxHp);
        }
      } else if (it.kind === 'worker') {
        const w = it.w;
        const profKey =
          w.state === WORKER_STATE.CONSTRUCTING || w.state === WORKER_STATE.REPAIRING
            ? 'builder'
            : w.workplaceType;
        const profSet =
          profKey &&
          this.sprites.workers &&
          this.sprites.workers.professions &&
          this.sprites.workers.professions[profKey];
        const workerVariants = profSet || this.sprites.workers;
        if (workerVariants && workerVariants.length > 0) {
          const frames = workerVariants[(w.variant || 0) % workerVariants.length];
          const pose = this.selectWorkerPose(w, time);
          const sp = frames[pose] || frames.idle0;

          const wx = Math.round(w.x);
          const wy = Math.round(w.y);

          // Crisp stepped contact shadow under boots
          ctx.fillStyle = RAMPS.shadowCast;
          ctx.fillRect(wx - 5, wy - 2, 10, 4);
          ctx.fillStyle = RAMPS.shadowContact;
          ctx.fillRect(wx - 4, wy - 1, 8, 2);

          // Selection ring under selected worker
          if (w.selected) {
            ctx.strokeStyle = RAMPS.outline;
            ctx.lineWidth = 3;
            ctx.strokeRect(wx - 8, wy - 4, 16, 7);
            ctx.strokeStyle = '#f5d46e';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(wx - 8, wy - 4, 16, 7);
          }

          // Draw 36x48 handcrafted worker scaled cleanly to 24x32 world pixels
          ctx.save();
          ctx.translate(wx, wy - 28);
          if (w.facing < 0) {
            ctx.scale(-1, 1);
            ctx.drawImage(sp, -12, 0, 24, 32);
          } else {
            ctx.drawImage(sp, -12, 0, 24, 32);
          }
          ctx.restore();

          // Visible resource bundle indicator when carrying economy goods to storage
          if (w.carrying && w.state === WORKER_STATE.TRANSPORTING) {
            const by = wy - 21;
            ctx.fillStyle = RAMPS.outline;
            ctx.fillRect(wx - 4, by - 1, 8, 5);
            if (w.carrying === 'wood') {
              ctx.fillStyle = RAMPS.wood[3];
              ctx.fillRect(wx - 3, by, 6, 3);
              ctx.fillStyle = RAMPS.wood[4];
              ctx.fillRect(wx - 3, by, 6, 1);
            } else if (w.carrying === 'stone') {
              ctx.fillStyle = RAMPS.stone[3];
              ctx.fillRect(wx - 3, by, 6, 3);
              ctx.fillStyle = RAMPS.stone[4];
              ctx.fillRect(wx - 2, by, 4, 1);
            } else if (w.carrying === 'gold') {
              ctx.fillStyle = RAMPS.gold[3];
              ctx.fillRect(wx - 3, by, 6, 3);
              ctx.fillStyle = RAMPS.gold[4];
              ctx.fillRect(wx - 2, by, 3, 1);
            } else if (w.carrying === 'food') {
              ctx.fillStyle = RAMPS.wheat[3];
              ctx.fillRect(wx - 3, by, 6, 3);
              ctx.fillStyle = RAMPS.wheat[4];
              ctx.fillRect(wx - 3, by, 5, 1);
            }
          } else if (w.workplaceType && !w.carrying) {
            // Subtle profession color pip on worker's shoulder/cap band
            const badgeColor =
              w.workplaceType === 'woodcutter'
                ? '#a87240'
                : w.workplaceType === 'quarry'
                  ? '#b8c0c8'
                  : w.workplaceType === 'gold_mine'
                    ? '#f5d46e'
                    : '#d6be62';
            ctx.fillStyle = RAMPS.outline;
            ctx.fillRect(wx + 3, wy - 22, 4, 4);
            ctx.fillStyle = badgeColor;
            ctx.fillRect(wx + 4, wy - 21, 2, 2);
          }

          if (w.state === WORKER_STATE.WAITING && w.waitReason === 'storage_full') {
            ctx.fillStyle = '#1d120b';
            ctx.fillRect(wx - 3, wy - 37, 6, 8);
            ctx.fillStyle = '#f5a642';
            ctx.fillRect(wx - 1, wy - 36, 2, 4);
            ctx.fillRect(wx - 1, wy - 31, 2, 1);
          }
        }
      }
    }

    // 8. Building Status Bars on Top
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.hp <= 0) continue;
      const center = getBuildingCenter(b);
      const topY = b.ty * TILE_SIZE - (b.type === 'keep' ? 25 : b.type === 'watchtower' ? 33 : 16);
      const barW = b.width * TILE_SIZE - 8;

      if (!b.built) {
        this.drawHealthBar(ctx, center.x - barW / 2, topY, barW, b.buildProgress / b.buildTime, true);
      } else if (b.type === 'keep' && b.trainQueue.length > 0) {
        this.drawHealthBar(ctx, center.x - barW / 2, topY, barW, b.trainProgress / WORKER_CONFIG.trainTime, true);
        if (b.hp < b.maxHp || b.id === game.selectedBuildingId) {
          this.drawHealthBar(ctx, center.x - barW / 2, topY - 6, barW, b.hp / b.maxHp, false);
        }
      } else if (b.type === 'barracks' && b.trainQueue.length > 0) {
        const nextType = b.trainQueue[0];
        const dur = nextType === 'archer' ? 4.0 : 3.5;
        this.drawHealthBar(ctx, center.x - barW / 2, topY, barW, b.trainProgress / dur, true);
      } else if (b.hp < b.maxHp || b.id === game.selectedBuildingId) {
        this.drawHealthBar(ctx, center.x - barW / 2, topY, barW, b.hp / b.maxHp, false);
      }

      // Economy warning indicator badge above idle/blocked/storage-full production buildings
      if (b.built && b.econWarning && PRODUCTION_TABLES[b.type]) {
        const bob = Math.sin(time * 4.5 + b.tx) * 1.5;
        const ix = Math.round(center.x);
        const iy = Math.round(topY - 9 + bob);
        ctx.fillStyle = '#1c120b';
        ctx.fillRect(ix - 5, iy - 5, 10, 10);
        ctx.fillStyle = b.econWarning === 'Storage full' ? '#e36e3b' : '#f2b844';
        ctx.fillRect(ix - 4, iy - 4, 8, 8);
        ctx.fillStyle = '#1c120b';
        ctx.fillRect(ix - 1, iy - 3, 2, 4);
        ctx.fillRect(ix - 1, iy + 2, 2, 1);
      }
    }

    // 9. Handcrafted Arrows in Flight
    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      const arcY = -Math.sin(p.progress * Math.PI) * p.arcHeight;
      const angle = Math.atan2(p.targetY - p.startY, p.targetX - p.startX);

      ctx.fillStyle = 'rgba(18, 12, 8, 0.28)';
      ctx.fillRect(Math.round(p.x - 1), Math.round(p.y + 4), 4, 1);

      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y + arcY));
      ctx.rotate(angle);
      ctx.fillStyle = RAMPS.outline;
      ctx.fillRect(-6, -1.5, 12, 3);
      ctx.fillStyle = RAMPS.wood[4];
      ctx.fillRect(-5, -0.5, 9, 1);
      ctx.fillStyle = RAMPS.steel[5];
      ctx.fillRect(3, -1, 3, 2);
      ctx.fillStyle = RAMPS.plaster[4];
      ctx.fillRect(-6, -1.5, 2, 1);
      ctx.fillRect(-6, 0.5, 2, 1);
      ctx.restore();
    }

    // 9b. Building Collapse Rubble & Debris Animation
    if (collapses && collapses.length > 0) {
      for (let i = 0; i < collapses.length; i++) {
        const col = collapses[i];
        const alpha = Math.max(0, Math.min(1, col.life / 1.1));
        ctx.globalAlpha = alpha;
        for (let p = 0; p < col.pieces.length; p++) {
          const pc = col.pieces[p];
          const py = Math.round(pc.y - pc.z);
          ctx.save();
          ctx.translate(Math.round(pc.x), py);
          ctx.rotate(pc.rot);
          ctx.fillStyle = '#1b1310';
          ctx.fillRect(-pc.w / 2 - 1, -pc.h / 2 - 1, pc.w + 2, pc.h + 2);
          ctx.fillStyle =
            pc.kind === 'stone' ? '#9e8f7e' : pc.kind === 'wood' ? '#794d2c' : '#a34622';
          ctx.fillRect(-pc.w / 2, -pc.h / 2, pc.w, pc.h);
          ctx.fillStyle =
            pc.kind === 'stone' ? '#e6dac1' : pc.kind === 'wood' ? '#c28a56' : '#e6844b';
          ctx.fillRect(-pc.w / 2, -pc.h / 2, pc.w, 1);
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
    }

    // 10. Particles (smoke, embers, dust, hit sparks, wood chips)
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 11. Placement Mode Ghost Preview
    if (game.placingType && game.hoverTile) {
      const def = BUILDING_DEFS[game.placingType];
      const { tx: ptx, ty: pty } = game.hoverTile;
      const check = world.canPlaceBuilding(def, ptx, pty, buildings, game.resources);
      const gx = ptx * TILE_SIZE;
      const gy = pty * TILE_SIZE;
      const gw = def.width * TILE_SIZE;
      const gh = def.height * TILE_SIZE;

      if (def.attackRange) {
        this.drawRangeCircle(
          ctx,
          gx + gw / 2,
          gy + gh / 2,
          def.attackRange,
          check.ok ? 'rgba(130, 224, 145, 0.85)' : 'rgba(235, 105, 88, 0.85)'
        );
      } else if (PRODUCTION_TABLES[game.placingType] && PRODUCTION_TABLES[game.placingType].radiusTiles > 0) {
        this.drawRangeCircle(
          ctx,
          gx + gw / 2,
          gy + gh / 2,
          PRODUCTION_TABLES[game.placingType].radiusTiles * TILE_SIZE,
          check.ok ? 'rgba(130, 224, 145, 0.85)' : 'rgba(235, 105, 88, 0.85)'
        );
      }

      ctx.fillStyle = check.ok ? 'rgba(92, 196, 98, 0.36)' : 'rgba(214, 70, 56, 0.42)';
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeStyle = check.ok ? '#8ef08e' : '#ff7b6b';
      ctx.lineWidth = 2;
      ctx.strokeRect(gx + 1, gy + 1, gw - 2, gh - 2);

      ctx.globalAlpha = 0.78;
      const variant = game.placingVariant || 0;
      const modGhost =
        game.placingType !== 'wall' &&
        this.sprites.buildingAssembler &&
        typeof this.sprites.buildingAssembler.getSprite === 'function'
          ? this.sprites.buildingAssembler.getSprite(game.placingType, { variant, stage: 5, damageTier: 0 })
          : null;
      if (game.placingType === 'wall') ctx.drawImage(this.sprites.walls[10], gx, gy - 8, 32, 40);
      else if (game.placingType === 'farm') ctx.drawImage(modGhost || this.sprites.buildings.farmRipe, gx, gy, 64, 64);
      else if (game.placingType === 'watchtower') ctx.drawImage(modGhost || this.sprites.buildings.watchtower, gx - 2, gy - 30, 36, 64);
      else if (game.placingType === 'barracks') ctx.drawImage(modGhost || this.sprites.buildings.barracks, gx - 2, gy - 14, 68, 78);
      else if (game.placingType === 'house') ctx.drawImage(modGhost || this.sprites.buildings.house, gx - 2, gy - 14, 36, 46);
      else if (game.placingType === 'stockpile') ctx.drawImage(modGhost || this.sprites.buildings.stockpile, gx, gy, 64, 64);
      else if (modGhost || this.sprites.buildings[game.placingType]) ctx.drawImage(modGhost || this.sprites.buildings[game.placingType], gx - 2, gy - 14, 68, 78);
      ctx.globalAlpha = 1;

      if (check.potential || !check.ok) {
        const label = check.ok
          ? t('depositsPreview', { potential: translateDynamicText(check.potential), count: check.count })
          : translateDynamicText(check.reason);
        ctx.font = 'bold 9px Tahoma, "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        if ('direction' in ctx) ctx.direction = isRTL() ? 'rtl' : 'ltr';
        const lx = Math.round(gx + gw / 2);
        const ly = Math.round(gy - 8);
        ctx.fillStyle = '#180f0a';
        ctx.fillText(label, lx + 1, ly + 1);
        ctx.fillStyle = check.ok ? '#a8f09c' : '#ff998a';
        ctx.fillText(label, lx, ly);
      }
    }

    // 12. Floating Damage & Resource Popups
    ctx.font = 'bold 9px Tahoma, "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    if ('direction' in ctx) ctx.direction = isRTL() ? 'rtl' : 'ltr';
    for (let i = 0; i < popups.length; i++) {
      const f = popups[i];
      const txt = translateDynamicText(f.text);
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life / (f.maxLife * 0.6)));
      const fx = Math.round(f.x);
      const fy = Math.round(f.y);
      ctx.fillStyle = '#180f0a';
      ctx.fillText(txt, fx + 1, fy + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(txt, fx, fy);
    }
    if ('direction' in ctx) ctx.direction = 'ltr';
    ctx.globalAlpha = 1;

    // 12b. Tutorial / Advisor World-Space Pulsing Highlight Beacon
    const assistTarget =
      (game.tutorial && typeof game.tutorial.getWorldHighlight === 'function' && game.tutorial.getWorldHighlight()) ||
      (game.advisor && typeof game.advisor.getWorldHighlight === 'function' && game.advisor.getWorldHighlight());
    if (assistTarget && !game.isTitleMode) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 5.2);
      const bx = assistTarget.tx * TILE_SIZE;
      const by = assistTarget.ty * TILE_SIZE;
      const bw = (assistTarget.w || 1) * TILE_SIZE;
      const bh = (assistTarget.h || 1) * TILE_SIZE;
      const cx = assistTarget.x || bx + bw * 0.5;
      const cy = assistTarget.y || by + bh * 0.5;

      // Soft pulsing tile frame
      ctx.save();
      ctx.fillStyle = `rgba(255, 214, 102, ${(0.12 + pulse * 0.14).toFixed(3)})`;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = `rgba(255, 226, 128, ${(0.72 + pulse * 0.28).toFixed(3)})`;
      ctx.lineWidth = 2;
      const pad = 2 + Math.round(pulse * 2);
      ctx.strokeRect(bx - pad, by - pad, bw + pad * 2, bh + pad * 2);

      // Bouncing golden pixel arrow pointing down onto target
      const ay = Math.round(Math.min(by, cy - 14) - 14 - Math.abs(Math.sin(time * 4.5)) * 7);
      const ax = Math.round(cx);
      ctx.fillStyle = '#1b1109';
      ctx.fillRect(ax - 3, ay - 9, 6, 8);
      ctx.fillRect(ax - 7, ay - 3, 14, 4);
      ctx.fillRect(ax - 5, ay + 1, 10, 3);
      ctx.fillRect(ax - 3, ay + 4, 6, 3);
      ctx.fillRect(ax - 1, ay + 7, 2, 2);

      ctx.fillStyle = '#ffd86b';
      ctx.fillRect(ax - 2, ay - 8, 4, 7);
      ctx.fillRect(ax - 6, ay - 2, 12, 2);
      ctx.fillRect(ax - 4, ay, 8, 2);
      ctx.fillRect(ax - 2, ay + 2, 4, 2);
      ctx.fillRect(ax - 1, ay + 4, 2, 2);
      ctx.restore();
    }

    // Optional developer-only simulation debug overlay (disabled by default)
    renderDebugOverlay(ctx, game);

    ctx.restore();

    // 13. Subtle Biome Atmosphere & Weather Particles (skipped on Performance quality)
    const quality = game.settings ? game.settings.visualQuality : 'high';
    if (quality !== 'performance') {
      if (mapDef.ambientTint) {
        ctx.fillStyle = mapDef.ambientTint;
        ctx.fillRect(0, 0, this.viewW, this.viewH);
      }
      if (mapDef.weather === 'snow') {
        ctx.fillStyle = 'rgba(245, 252, 255, 0.78)';
        const count = quality === 'balanced' ? 24 : 42;
        for (let i = 0; i < count; i++) {
          const sx = Math.round(((i * 97 + Math.sin(time * 0.9 + i) * 28 + this.viewW) % this.viewW));
          const sy = Math.round(((i * 53 + time * (26 + (i % 5) * 6)) % this.viewH));
          ctx.fillRect(sx, sy, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2);
        }
      } else if (mapDef.weather === 'sand') {
        ctx.fillStyle = 'rgba(247, 214, 138, 0.45)';
        const count = quality === 'balanced' ? 16 : 28;
        for (let i = 0; i < count; i++) {
          const sx = Math.round(((i * 113 + time * (48 + (i % 4) * 14)) % this.viewW));
          const sy = Math.round(((i * 67 + Math.sin(time * 1.4 + i) * 12 + this.viewH) % this.viewH));
          ctx.fillRect(sx, sy, 4, 2);
        }
      } else if (mapDef.weather === 'cloud') {
        ctx.fillStyle = 'rgba(18, 28, 36, 0.06)';
        const cx = ((time * 14) % (this.viewW + 260)) - 220;
        ctx.fillRect(Math.round(cx), Math.round(this.viewH * 0.16), 190, 90);
        ctx.fillRect(Math.round(((cx + this.viewW * 0.55) % (this.viewW + 260)) - 220), Math.round(this.viewH * 0.58), 220, 110);
      }

      const grad = ctx.createRadialGradient(
        this.viewW * 0.5,
        this.viewH * 0.45,
        Math.min(this.viewW, this.viewH) * 0.36,
        this.viewW * 0.5,
        this.viewH * 0.5,
        Math.max(this.viewW, this.viewH) * 0.74
      );
      grad.addColorStop(0, 'rgba(255, 240, 200, 0)');
      grad.addColorStop(1, quality === 'balanced' ? 'rgba(20, 14, 10, 0.20)' : 'rgba(20, 14, 10, 0.32)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    // 14. Desktop Drag-Box Select
    if (game.selectBox) {
      const sb = game.selectBox;
      const x = Math.min(sb.x0, sb.x1);
      const y = Math.min(sb.y0, sb.y1);
      const w = Math.abs(sb.x1 - sb.x0);
      const h = Math.abs(sb.y1 - sb.y0);
      ctx.fillStyle = 'rgba(245, 212, 110, 0.16)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#f5d46e';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
    }
  }

  renderMinimap(miniCanvas, game) {
    if (!miniCanvas) return;
    const mctx = miniCanvas.getContext('2d');
    const mw = miniCanvas.width;
    const mh = miniCanvas.height;
    const sx = mw / WORLD_WIDTH;
    const sy = mh / WORLD_HEIGHT;

    const mapId = game.mapId || 'mountain';
    const mp =
      mapId === 'desert'
        ? { bg: '#6e4e26', g0: '#d6ae65', g1: '#c99f57', road: '#9e723d', water: '#248c94', tree: '#406e2e', rock: '#966b43' }
        : mapId === 'snow'
          ? { bg: '#26384a', g0: '#cfe1f0', g1: '#bdd2e3', road: '#7b8a99', water: '#4682ab', tree: '#264a3b', rock: '#5c6e80' }
          : { bg: '#24351c', g0: '#5c7a3b', g1: '#537035', road: '#8c7e6a', water: '#2a5d76', tree: '#244221', rock: '#697078' };

    mctx.imageSmoothingEnabled = false;
    mctx.fillStyle = mp.bg;
    mctx.fillRect(0, 0, mw, mh);

    // Terrain tiles
    const tw = Math.ceil(TILE_SIZE * sx);
    const th = Math.ceil(TILE_SIZE * sy);
    for (let r = 0; r < MAP_ROWS; r++) {
      for (let c = 0; c < MAP_COLS; c++) {
        const t = game.world.getTile(c, r);
        if (t === TERRAIN.GRASS) mctx.fillStyle = (c + r) % 2 === 0 ? mp.g0 : mp.g1;
        else if (t === TERRAIN.ROAD) mctx.fillStyle = mp.road;
        else if (t === TERRAIN.WATER) mctx.fillStyle = mp.water;
        else if (t === TERRAIN.TREE) mctx.fillStyle = mp.tree;
        else if (t === TERRAIN.ROCK) mctx.fillStyle = mp.rock;
        else if (t === TERRAIN.GOLD) mctx.fillStyle = '#f2cc4d';
        mctx.fillRect(Math.floor(c * TILE_SIZE * sx), Math.floor(r * TILE_SIZE * sy), tw, th);
      }
    }

    // Buildings
    for (let i = 0; i < game.buildings.length; i++) {
      const b = game.buildings[i];
      if (b.hp <= 0) continue;
      if (!b.built) mctx.fillStyle = '#d4b375';
      else if (b.type === 'keep') mctx.fillStyle = '#f5d46e';
      else if (b.hp < b.maxHp * 0.6) mctx.fillStyle = '#e0765e';
      else if (b.type === 'farm') mctx.fillStyle = '#d8b24c';
      else mctx.fillStyle = '#5a94d6';
      mctx.fillRect(
        Math.floor(b.tx * TILE_SIZE * sx),
        Math.floor(b.ty * TILE_SIZE * sy),
        Math.max(2, Math.ceil(b.width * TILE_SIZE * sx)),
        Math.max(2, Math.ceil(b.height * TILE_SIZE * sy))
      );
    }

    // Workers (gold dots)
    mctx.fillStyle = '#f2dc9b';
    for (let i = 0; i < game.workers.length; i++) {
      const w = game.workers[i];
      mctx.fillRect(Math.floor(w.x * sx) - 1, Math.floor(w.y * sy) - 1, 2, 2);
    }

    // Units (blue = player, red = enemy)
    for (let i = 0; i < game.units.length; i++) {
      const u = game.units[i];
      if (u.hp <= 0) continue;
      mctx.fillStyle = u.team === 'enemy' ? '#e34c3b' : '#73b3ff';
      mctx.fillRect(Math.floor(u.x * sx) - 1, Math.floor(u.y * sy) - 1, 3, 3);
    }

    // Live camera viewport frame
    const halfW = this.viewW / (2 * game.camera.zoom);
    const halfH = this.viewH / (2 * game.camera.zoom);
    const vx = Math.max(0, (game.camera.x - halfW) * sx);
    const vy = Math.max(0, (game.camera.y - halfH) * sy);
    const vw = Math.min(mw - vx, halfW * 2 * sx);
    const vh = Math.min(mh - vy, halfH * 2 * sy);
    mctx.strokeStyle = '#fff5cf';
    mctx.lineWidth = 1.5;
    mctx.strokeRect(vx, vy, vw, vh);
  }
}
