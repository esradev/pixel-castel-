// Crownhold — Dedicated Visual Quality Review Scene
// Triggered ONLY via `?showcase=1` URL query or `Ctrl+Shift+V` shortcut.
// Never adds any permanent buttons or clutter to the normal gameplay HUD.

import { BUILDING_RECIPES, getBuildingVariant } from './buildingDefs.js';
import { getRamp, px } from './materials.js';
import { TILE_SIZE } from '../config.js';

export class VisualShowcase {
  constructor(game) {
    this.game = game;
    this.active = false;
    this.zoomMode = 'normal'; // 'min' | 'normal' | 'close'
    this.overlay = null;
    this.savedState = null;

    if (typeof window !== 'undefined' && window.location && window.location.search.includes('showcase=1')) {
      setTimeout(() => this.enter(), 150);
    }
  }

  toggle() {
    if (this.active) this.exit();
    else this.enter();
  }

  setZoom(mode) {
    this.zoomMode = mode;
    const g = this.game;
    if (mode === 'min') g.camera.zoom = 0.9;
    else if (mode === 'close') g.camera.zoom = 2.4;
    else g.camera.zoom = 1.45;
    g.camera.x = 13 * TILE_SIZE;
    g.camera.y = 10 * TILE_SIZE;
    g.clampCamera();
    if (this.overlay) {
      this.overlay.querySelectorAll('button[data-zoom]').forEach((btn) => {
        btn.style.background = btn.dataset.zoom === mode ? '#e0b854' : '#2d221c';
        btn.style.color = btn.dataset.zoom === mode ? '#1b1310' : '#f2e6c9';
      });
    }
  }

  enter() {
    if (this.active) return;
    this.active = true;
    this.mountOverlay();
    this.setZoom('normal');
  }

  exit() {
    this.active = false;
    if (this.overlay) {
      this.overlay.remove();
      this.overlay = null;
    }
  }

  mountOverlay() {
    if (this.overlay) return;
    const bar = document.createElement('div');
    bar.id = 'crownhold-showcase-bar';
    bar.style.cssText =
      'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;gap:6px;align-items:center;padding:6px 10px;background:rgba(27,19,16,0.92);border:2px solid #c79a44;border-radius:6px;font:bold 12px monospace;color:#f2e6c9;';

    const title = document.createElement('span');
    title.textContent = 'ART SHOWCASE';
    title.style.marginRight = '8px';
    title.style.color = '#f5d46e';
    bar.appendChild(title);

    for (const mode of ['min', 'normal', 'close']) {
      const btn = document.createElement('button');
      btn.dataset.zoom = mode;
      btn.textContent = mode.toUpperCase();
      btn.style.cssText =
        'cursor:pointer;padding:3px 8px;border:1px solid #9e7531;border-radius:4px;background:#2d221c;color:#f2e6c9;font:bold 11px monospace;';
      btn.onclick = () => this.setZoom(mode);
      bar.appendChild(btn);
    }

    const exitBtn = document.createElement('button');
    exitBtn.textContent = 'CLOSE';
    exitBtn.style.cssText =
      'cursor:pointer;margin-left:8px;padding:3px 8px;border:1px solid #b5342a;border-radius:4px;background:#521714;color:#fff;font:bold 11px monospace;';
    exitBtn.onclick = () => this.exit();
    bar.appendChild(exitBtn);

    document.body.appendChild(bar);
    this.overlay = bar;
  }

  render(ctx, renderer, time) {
    if (!this.active) return;
    const g = this.game;
    const sprites = renderer.sprites;
    const assembler = sprites.buildingAssembler;
    if (!assembler) return;

    ctx.save();
    ctx.setTransform(renderer.dpr, 0, 0, renderer.dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;

    // Warm sunlit meadow diorama backdrop
    ctx.fillStyle = '#4e6b34';
    ctx.fillRect(0, 0, renderer.viewW, renderer.viewH);

    ctx.translate(renderer.viewW / 2, renderer.viewH / 2);
    ctx.scale(g.camera.zoom, g.camera.zoom);
    ctx.translate(-g.camera.x, -g.camera.y);

    // Subtle tile checkerboard lawn
    for (let r = 2; r < 18; r++) {
      for (let c = 2; c < 24; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#5c7d3b' : '#567536';
        ctx.fillRect(c * 32, r * 32, 32, 32);
      }
    }

    const drawLabel = (text, x, y) => {
      ctx.font = 'bold 6px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#180f0a';
      ctx.fillText(text, Math.round(x) + 1, Math.round(y) + 1);
      ctx.fillStyle = '#f5e6c4';
      ctx.fillText(text, Math.round(x), Math.round(y));
    };

    const drawB = (type, x, y, opts = {}, label = '') => {
      const rec = BUILDING_RECIPES[type];
      if (!rec) return;
      const sp = assembler.getSprite(type, opts);
      if (sp) ctx.drawImage(sp, x + rec.drawOffsetX, y + rec.drawOffsetY, rec.drawW, rec.drawH);
      if (label) drawLabel(label, x + rec.drawW / 2 + rec.drawOffsetX, y + rec.drawH + rec.drawOffsetY + 7);
    };

    // Row 1: Royal Citadel, Defensive Line & All 3 House Variants + Damaged Tier 3 House
    drawB('keep', 100, 96, { stage: 5, damageTier: 0 }, 'KEEP');
    renderer.drawWavingFlag(ctx, 149, 76, time, true);
    renderer.drawTorchFlame(ctx, 140.5, 166, time, 0.2, 0.9);
    renderer.drawTorchFlame(ctx, 155.5, 166, time, 1.7, 0.9);

    drawB('watchtower', 214, 128, { stage: 5 }, 'TOWER');
    renderer.drawWavingFlag(ctx, 231, 99, time + 0.5, false);

    // Connected Wall segment
    for (let i = 0; i < 3; i++) {
      const mask = i === 0 ? 2 : i === 2 ? 8 : 10;
      drawB('wall', 260 + i * 32, 160, { stage: 5, mask }, i === 1 ? 'WALLS' : '');
    }

    // 4 Neighboring Houses (all 3 distinct material variants + 1 heavily damaged)
    drawB('house', 380, 128, { stage: 5, variant: 0 }, 'HOUSE V1');
    drawB('house', 428, 128, { stage: 5, variant: 1 }, 'HOUSE V2');
    drawB('house', 476, 128, { stage: 5, variant: 2 }, 'HOUSE V3');
    drawB('house', 524, 128, { stage: 5, variant: 0, damageTier: 3 }, 'DMG T3');

    // Row 2: All Economy, Storage, Trade & Military Buildings
    drawB('woodcutter', 96, 224, { stage: 5 }, 'WOODCUTTER');
    drawB('quarry', 178, 224, { stage: 5 }, 'QUARRY');
    drawB('gold_mine', 260, 224, { stage: 5 }, 'GOLD MINE');
    drawB('stockpile', 342, 232, { stage: 5 }, 'STOCKPILE');
    drawB('granary', 424, 224, { stage: 5 }, 'GRANARY');
    drawB('market', 506, 224, { stage: 5 }, 'MARKET');
    drawB('barracks', 588, 224, { stage: 5 }, 'BARRACKS');

    // Row 3: 5-Stage Progressive Construction Showcase (House & Barracks)
    const stages = ['STG 0: FOUND', 'STG 1: FRAME', 'STG 2: WALLS', 'STG 3: ROOF', 'STG 4: FINISH'];
    for (let st = 0; st < 5; st++) {
      drawB('house', 110 + st * 56, 344, { stage: st, variant: getBuildingVariant({ tx: st, ty: 2 }) }, stages[st]);
    }
    for (let st = 0; st < 5; st++) {
      drawB('barracks', 400 + st * 76, 336, { stage: st }, `BKS S${st}`);
    }

    // Row 4: Full Character Roster + Active Animations
    const drawUnit = (type, variant, pose, x, y, label) => {
      const arr = sprites.units[type];
      if (!arr) return;
      const sp = arr[variant % arr.length][pose] || arr[0].idle0;
      const isK = type === 'king';
      const isRG = type === 'royal_guard';
      const w = isK ? 26 : isRG ? 25 : 24;
      const h = isK ? 35 : isRG ? 33 : 32;
      px(ctx, x - 6, y - 2, 12, 4, 'rgba(18,12,10,0.34)');
      ctx.drawImage(sp, Math.round(x - w / 2), Math.round(y - (h - 4)), w, h);
      drawLabel(label, x, y + 10);
    };

    const drawWorker = (prof, pose, x, y, label) => {
      const set = (prof && sprites.workers.professions && sprites.workers.professions[prof]) || sprites.workers;
      const sp = set[0][pose] || set[0].idle0;
      px(ctx, x - 5, y - 2, 10, 4, 'rgba(18,12,10,0.34)');
      ctx.drawImage(sp, Math.round(x - 12), Math.round(y - 28), 24, 32);
      drawLabel(label, x, y + 10);
    };

    const animTick = Math.floor(time * 3) % 2;
    drawUnit('king', 0, 'command', 120, 468, 'KING');
    drawUnit('royal_guard', 0, animTick ? 'idle1' : 'idle0', 164, 468, 'ROYAL GUARD');
    drawUnit('royal_guard', 1, 'block', 208, 468, 'RG BLOCK');
    drawUnit('swordsman', 0, animTick ? 'attack0' : 'attack1', 252, 468, 'SWORDSMAN');
    drawUnit('elite_swordsman', 0, `walk${Math.floor(time * 5) % 4}`, 296, 468, 'ELITE SWORD');
    drawUnit('archer', 0, animTick ? 'attack0' : 'idle0', 340, 468, 'ARCHER');
    drawUnit('raider', 0, animTick ? 'attack0' : 'attack1', 384, 468, 'RAIDER');
    drawUnit('bandit_archer', 0, 'hurt', 428, 468, 'HURT');

    // Workers performing every job
    drawWorker('woodcutter', animTick ? 'chop0' : 'chop1', 492, 468, 'CHOP');
    drawWorker('quarry', animTick ? 'mine0' : 'mine1', 536, 468, 'MINE');
    drawWorker('builder', animTick ? 'hammer0' : 'hammer1', 580, 468, 'HAMMER');
    drawWorker('gold_mine', animTick ? 'carryGold0' : 'carryGold1', 624, 468, 'CARRY GOLD');
    drawWorker('woodcutter', animTick ? 'carryWood0' : 'carryWood1', 668, 468, 'CARRY WOOD');
    drawWorker('farm', animTick ? 'carryFood0' : 'carryFood1', 712, 468, 'CARRY FOOD');

    ctx.restore();
  }
}
