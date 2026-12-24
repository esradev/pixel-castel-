// Crownhold — Kingdom Advisor Manager
// Evaluates AdvisorRules on gameplay events & calm intervals (never every frame).
// Enforces stability cooldown, dismissal without disabling, cycling, and click-to-highlight.

import { evaluateAdvisorRules } from './AdvisorRules.js';
import { findBestPlacementTile } from './TutorialSteps.js';
import { TILE_SIZE } from '../config.js';

const STABILITY_MS = 6000;
const DISMISS_COOLDOWN_MS = 45000;
const EVAL_INTERVAL_MS = 1500;

export class AdvisorManager {
  constructor(game, assistanceSettings, panel = null) {
    this.game = game;
    this.settings = assistanceSettings;
    this.panel = panel;

    this.current = null;
    this.candidates = [];
    this.lastChangeAt = 0;
    this.dismissedUntil = new Map(); // ruleId -> timestamp
    this.unsubscribers = [];
    this.evalTimer = null;
    this.worldHighlight = null; // { tx, ty, w, h, x, y, expiresAt }
  }

  bindEvents() {
    this.unbindEvents();
    if (!this.game || typeof this.game.on !== 'function') return;

    const trigger = () => this.evaluate(false);
    const sub = (name, fn = trigger) => {
      const off = this.game.on(name, fn);
      if (typeof off === 'function') this.unsubscribers.push(off);
    };

    sub('gameStarted', () => {
      this.dismissedUntil.clear();
      this.current = null;
      this.lastChangeAt = 0;
      this.syncActivationState(true);
    });
    sub('gameLoaded', () => this.syncActivationState(true));
    sub('tutorialFinished', () => this.syncActivationState(true));
    sub('tutorialNotRunning', () => this.syncActivationState(true));
    sub('tutorialStateChanged', () => this.syncActivationState(false));
    sub('tutorialRestarted', () => {
      this.dismissedUntil.clear();
      this.deactivate();
    });
    sub('buildingPlaced', trigger);
    sub('workerAssigned', trigger);
    sub('resourceDelivered', trigger);
    sub('tradeExecuted', trigger);
    sub('waveSpawned', () => this.evaluate(true));
    sub('waveCleared', () => this.evaluate(true));
    sub('unitRecruited', trigger);
    sub('returnedToMenu', () => {
      this.worldHighlight = null;
      if (this.panel) this.panel.render();
    });

    if (typeof setInterval === 'function' && !this.evalTimer) {
      this.evalTimer = setInterval(() => {
        if (this.game && !this.game.isTitleMode && this.game.state === 'PLAYING' && this.isActivated()) {
          this.evaluate(false);
        }
      }, EVAL_INTERVAL_MS);
    }
  }

  unbindEvents() {
    while (this.unsubscribers.length > 0) {
      const off = this.unsubscribers.pop();
      try {
        off();
      } catch {
        // Ignore cleanup errors
      }
    }
    if (this.evalTimer) {
      clearInterval(this.evalTimer);
      this.evalTimer = null;
    }
  }

  destroy() {
    this.unbindEvents();
    this.worldHighlight = null;
    if (this.panel) this.panel.hide();
  }

  isEnabled() {
    return Boolean(this.settings.get('advisorEnabled'));
  }

  isActivated() {
    return Boolean(this.settings.canActivateAdvisor());
  }

  deactivate() {
    this.current = null;
    this.candidates = [];
    this.worldHighlight = null;
    this.settings.set('advisorActivated', false);
    if (this.panel) this.panel.hide();
  }

  syncActivationState(forceEvaluate = false) {
    const canActivate = this.settings.canActivateAdvisor();
    if (!canActivate) {
      this.deactivate();
      return false;
    }
    this.settings.set('advisorActivated', true);
    if (forceEvaluate || !this.current) {
      this.evaluate(true);
    } else if (this.panel) {
      this.panel.render();
    }
    return true;
  }

  setEnabled(enabled) {
    this.settings.set('advisorEnabled', Boolean(enabled));
    this.syncActivationState(Boolean(enabled));
  }

  evaluate(force = false, now = Date.now()) {
    // Strictly remain inactive until tutorial is completed, skipped, or disabled
    if (!this.settings.canActivateAdvisor()) {
      // Allow background candidate evaluation ONLY when advisor itself is simply disabled after tutorial
      const st = this.settings.get('tutorialStatus');
      const tutorialDone = st === 'completed' || st === 'skipped' || (!this.settings.get('autoTutorial') && st === 'not_started');
      if (!tutorialDone) {
        this.current = null;
        this.candidates = [];
        if (this.panel) this.panel.hide();
        return null;
      }
    }

    const all = evaluateAdvisorRules(this.game);
    const active = all.filter((r) => {
      const until = this.dismissedUntil.get(r.id) || 0;
      return now >= until;
    });
    this.candidates = active;

    if (active.length === 0) {
      if (this.current !== null) {
        this.current = null;
        if (this.panel) this.panel.render();
      }
      return null;
    }

    const top = active[0];
    if (force || !this.current) {
      this.current = top;
      this.lastChangeAt = now;
      if (this.panel) this.panel.render();
      return this.current;
    }

    // Check whether current suggestion is still valid and not dismissed
    const stillValid = active.find((r) => r.id === this.current.id);
    if (!stillValid) {
      this.current = top;
      this.lastChangeAt = now;
      if (this.panel) this.panel.render();
      return this.current;
    }

    // Switch immediately if a strictly higher-priority urgent issue arises
    if (top.priority < stillValid.priority) {
      this.current = top;
      this.lastChangeAt = now;
      if (this.panel) this.panel.render();
      return this.current;
    }

    // Otherwise hold current recommendation steadily until cooldown expires
    if (now - this.lastChangeAt >= STABILITY_MS && top.id !== stillValid.id) {
      this.current = top;
      this.lastChangeAt = now;
      if (this.panel) this.panel.render();
      return this.current;
    }

    this.current = stillValid;
    if (this.panel) this.panel.render();
    return this.current;
  }

  dismissCurrent(now = Date.now()) {
    if (!this.current) return;
    // Dismissing hides this suggestion temporarily — NEVER disables the advisor!
    this.dismissedUntil.set(this.current.id, now + DISMISS_COOLDOWN_MS);
    this.current = null;
    this.evaluate(true, now);
    if (this.panel) this.panel.render();
  }

  requestNext(now = Date.now()) {
    if (this.candidates.length === 0) {
      this.dismissedUntil.clear();
      this.evaluate(true, now);
      return;
    }
    if (this.candidates.length === 1) {
      this.evaluate(true, now);
      return;
    }
    const idx = this.current ? this.candidates.findIndex((r) => r.id === this.current.id) : -1;
    const next = this.candidates[(idx + 1) % this.candidates.length];
    this.current = next;
    this.lastChangeAt = now;
    if (this.panel) this.panel.render();
  }

  activateCurrent() {
    const rec = this.current;
    const g = this.game;
    if (!rec || !rec.action || !g) return;
    const act = rec.action;

    if (act.type === 'openSheet' && g.ui && typeof g.ui.toggleSheet === 'function') {
      g.ui.toggleSheet(act.tab);
      return;
    }
    if (act.type === 'openMarket' && typeof g.openMarketOrBuild === 'function') {
      g.openMarketOrBuild();
      return;
    }
    if (act.type === 'placeBuilding' && typeof g.enterPlacementMode === 'function') {
      const spot = findBestPlacementTile(g, act.buildingType);
      if (spot) {
        g.camera.x = spot.x;
        g.camera.y = spot.y;
        if (typeof g.clampCamera === 'function') g.clampCamera();
        this.setWorldHighlight(spot);
        g.enterPlacementMode(act.buildingType, spot.tx, spot.ty);
      } else {
        g.enterPlacementMode(act.buildingType);
      }
      return;
    }
    if (act.type === 'focusBuilding') {
      const b = (g.buildings || []).find((o) => o.id === act.id && o.hp > 0);
      if (b) {
        const cx = (b.tx + b.width * 0.5) * TILE_SIZE;
        const cy = (b.ty + b.height * 0.5) * TILE_SIZE;
        g.camera.x = cx;
        g.camera.y = cy;
        if (typeof g.clampCamera === 'function') g.clampCamera();
        g.selectedBuildingId = b.id;
        g.selectedWorkerId = null;
        if (g.ui && typeof g.ui.renderSelectionPanel === 'function') g.ui.renderSelectionPanel();
        this.setWorldHighlight({ tx: b.tx, ty: b.ty, w: b.width, h: b.height, x: cx, y: cy });
      }
      return;
    }
    if (act.type === 'focusEntity') {
      const u = (g.units || []).find((o) => o.id === act.id && o.hp > 0);
      if (u) {
        g.camera.x = u.x;
        g.camera.y = u.y;
        if (typeof g.clampCamera === 'function') g.clampCamera();
        this.setWorldHighlight({
          tx: Math.floor(u.x / TILE_SIZE),
          ty: Math.floor(u.y / TILE_SIZE),
          w: 1,
          h: 1,
          x: u.x,
          y: u.y,
        });
      }
    }
  }

  setWorldHighlight(target, durationMs = 4500) {
    if (!target) {
      this.worldHighlight = null;
      return;
    }
    this.worldHighlight = { ...target, expiresAt: Date.now() + durationMs };
  }

  getWorldHighlight() {
    if (!this.worldHighlight) return null;
    if (Date.now() > this.worldHighlight.expiresAt) {
      this.worldHighlight = null;
      return null;
    }
    return this.worldHighlight;
  }
}
