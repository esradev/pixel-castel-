// Crownhold — Unified Mobile Touch & Desktop Mouse/Keyboard Input Handler

import { CAMERA_CONFIG, TILE_SIZE } from './config.js';

export class InputController {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.pointers = new Map();
    this.dragStart = null;
    this.lastPan = null;
    this.isDragging = false;
    this.isBoxSelecting = false;
    this.pinchDist = 0;
    this.keys = new Set();

    this.bindEvents();
  }

  bindEvents() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    c.addEventListener('pointermove', (e) => this.onPointerMove(e));
    c.addEventListener('pointerup', (e) => this.onPointerUp(e));
    c.addEventListener('pointercancel', (e) => this.onPointerUp(e));
    c.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    c.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
  }

  getLocalPos(e) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  onPointerDown(e) {
    this.game.unlockAudio();
    if (this.game.isTitleMode || this.game.state !== 'PLAYING') return;

    const pos = this.getLocalPos(e);
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, pos);

    // Right-click on desktop issues direct move/attack order
    if (e.button === 2) {
      const worldPt = this.game.renderer.screenToWorld(pos.x, pos.y, this.game.camera);
      this.game.handleSecondaryAction(worldPt.x, worldPt.y);
      return;
    }

    if (this.pointers.size === 2) {
      const pts = Array.from(this.pointers.values());
      this.pinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      this.isDragging = true;
      this.isBoxSelecting = false;
      this.game.selectBox = null;
      return;
    }

    // Shift + left drag selects multiple soldiers in a box
    if (e.shiftKey && e.pointerType === 'mouse' && !this.game.placingType) {
      this.isBoxSelecting = true;
      this.game.selectBox = { x0: pos.x, y0: pos.y, x1: pos.x, y1: pos.y };
      return;
    }

    this.dragStart = { ...pos, time: performance.now() };
    this.lastPan = { ...pos };
    this.isDragging = false;
  }

  onPointerMove(e) {
    const pos = this.getLocalPos(e);
    const worldPt = this.game.renderer.screenToWorld(pos.x, pos.y, this.game.camera);

    // Update ghost placement tile preview
    if (this.game.placingType) {
      const tx = Math.floor(worldPt.x / TILE_SIZE);
      const ty = Math.floor(worldPt.y / TILE_SIZE);
      this.game.hoverTile = { tx, ty };
    }

    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.set(e.pointerId, pos);

    if (this.isBoxSelecting && this.game.selectBox) {
      this.game.selectBox.x1 = pos.x;
      this.game.selectBox.y1 = pos.y;
      return;
    }

    // Two-finger pinch zoom on mobile
    if (this.pointers.size === 2) {
      const pts = Array.from(this.pointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (this.pinchDist > 8) {
        const factor = dist / this.pinchDist;
        const mx = (pts[0].x + pts[1].x) * 0.5;
        const my = (pts[0].y + pts[1].y) * 0.5;
        this.game.setZoom(this.game.camera.zoom * factor, mx, my);
      }
      this.pinchDist = dist;
      return;
    }

    if (this.dragStart && this.lastPan) {
      const moved = Math.hypot(pos.x - this.dragStart.x, pos.y - this.dragStart.y);
      if (moved > 8) {
        this.isDragging = true;
        this.canvas.classList.add('is-dragging');
      }
      if (this.isDragging) {
        const sens = this.game.settings ? this.game.settings.cameraSensitivity : 1.0;
        const dx = pos.x - this.lastPan.x;
        const dy = pos.y - this.lastPan.y;
        this.game.panBy((-dx / this.game.camera.zoom) * sens, (-dy / this.game.camera.zoom) * sens);
        this.lastPan = { ...pos };
      }
    }
  }

  onPointerUp(e) {
    if (!this.pointers.has(e.pointerId)) return;
    const pos = this.getLocalPos(e);
    this.pointers.delete(e.pointerId);
    this.canvas.classList.remove('is-dragging');

    if (this.isBoxSelecting && this.game.selectBox) {
      this.game.selectUnitsInScreenBox(this.game.selectBox);
      this.isBoxSelecting = false;
      this.game.selectBox = null;
      return;
    }

    if (this.pointers.size === 0) {
      if (!this.isDragging && this.dragStart) {
        const worldPt = this.game.renderer.screenToWorld(pos.x, pos.y, this.game.camera);
        this.game.handleTap(worldPt.x, worldPt.y);
      }
      this.dragStart = null;
      this.lastPan = null;
      this.isDragging = false;
      this.pinchDist = 0;
    }
  }

  onWheel(e) {
    e.preventDefault();
    if (this.game.isTitleMode) return;
    const pos = this.getLocalPos(e);
    const delta = e.deltaY < 0 ? 1.12 : 0.89;
    this.game.setZoom(this.game.camera.zoom * delta, pos.x, pos.y);
  }

  onKeyDown(e) {
    const k = e.key.toLowerCase();
    if (k === 'escape') {
      this.game.cancelAction();
      return;
    }
    if (!this.game.isTitleMode && this.game.state === 'PLAYING') {
      if (k === 'b') { this.game.ui.toggleSheet('build'); return; }
      if (k === 'g') { this.game.ui.toggleSheet('workers'); return; }
      if (k === 'k') { this.game.ui.toggleSheet('kingdom'); return; }
      if (k === 'm') { this.game.ui.toggleSheet('map'); return; }
      if (k === 'u') { this.game.ui.toggleSheet('army'); return; }
      if (k === 'o') { this.game.ui.toggleSheet('settings'); return; }
      if (k === 'h') { this.game.centerOnKeep(); return; }
      if (k === 'p') { this.game.togglePause(); return; }
    } else if (k === 'p' && this.game.state === 'PAUSED') {
      this.game.togglePause();
      return;
    }
    this.keys.add(k);
  }

  onKeyUp(e) {
    this.keys.delete(e.key.toLowerCase());
  }

  update(dt) {
    if (this.game.isTitleMode || this.game.state !== 'PLAYING') return;
    let dx = 0;
    let dy = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) dy -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) dy += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) dx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1;
    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      const sens = this.game.settings ? this.game.settings.cameraSensitivity : 1.0;
      const speed = (CAMERA_CONFIG.panSpeedKeyboard * sens) / this.game.camera.zoom;
      this.game.panBy((dx / len) * speed * dt, (dy / len) * speed * dt);
    }
  }
}
