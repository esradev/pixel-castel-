// Crownhold — Core Game Engine & State Machine
// Pure ES6+ module orchestrating simulation, rendering, input, audio, and UI.

import {
  BUILDING_DEFS,
  CAMERA_CONFIG,
  COMMAND_MODES,
  DEFAULT_CAMPAIGN,
  DEFAULT_SETTINGS,
  DIFFICULTY_DEFS,
  GAME_SPEEDS,
  INITIAL_RESOURCES,
  MAP_DEFS,
  RAID_WAVES,
  SAVE_KEY,
  TERRAIN,
  TILE_SIZE,
  UNIT_DEFS,
  WORKER_CONFIG,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';
import { applyDocumentDirection, setLanguage, translateDynamicText } from './i18n.js';
import { AssistanceSettings } from './assistance/AssistanceSettings.js';
import { createSpriteLibrary } from './sprites.js';
import { WorldMap } from './world.js';
import {
  computePopulationCap,
  computeRepairCost,
  createBuilding,
  getBuildingAtWorld,
  getBuildingCenter,
  resetBuildingIds,
  updateBuildings,
} from './buildings.js';
import {
  assignFormationMove,
  createUnit,
  findUnitAtWorld,
  resetUnitIds,
  stopUnits,
} from './soldiers.js';
import {
  assignWorkerToBuilding,
  createWorker,
  findWorkerAtWorld,
  releaseWorkerTask,
  resetWorkerIds,
  sendWorkerHome,
  sendWorkerToWorkplace,
} from './workers.js';
import {
  EconomyManager,
  PRODUCTION_TABLES,
  ResourceManager,
  TradingManager,
  WorkplaceManager,
} from './economy.js';
import { spawnParticles, spawnPopup, spawnRipple, updateEffects } from './entities.js';
import { NavigationSystem } from './sim/core.js';
import { ReservationSystem } from './sim/interactions.js';
import { CombatSystem, TaskSystem, UnitManager } from './sim/simulation.js';
import { toggleDebugMode } from './sim/debug.js';
import { VisualShowcase } from './art/showcase.js';
import { Renderer } from './renderer.js';
import { Renderer3D } from './renderer3d.js';
import { InputController } from './input.js';
import { UIController } from './ui.js';
import { sound } from './audio.js';

export class CrownholdGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.sprites = createSpriteLibrary();
    try {
      this.renderer = new Renderer3D(this.canvas, this.sprites);
    } catch (err) {
      console.warn('WebGL unavailable, falling back to 2D renderer:', err);
      if (!this.canvas.getContext('2d') && this.canvas.parentNode) {
        const fresh = this.canvas.cloneNode(false);
        this.canvas.parentNode.replaceChild(fresh, this.canvas);
        this.canvas = fresh;
      }
      this.renderer = new Renderer(this.canvas, this.sprites);
    }
    this.campaign = { ...DEFAULT_CAMPAIGN };
    this.mapId = this.campaign.map;
    this.difficultyId = this.campaign.difficulty;
    this.world = new WorldMap(MAP_DEFS[this.mapId].seed);
    this.input = new InputController(this.canvas, this);

    this.state = 'TITLE_MENU'; // TITLE_MENU | PLAYING | PAUSED | VICTORY | GAME_OVER
    this.isTitleMode = true;
    this.endlessMode = false;
    this.soundMuted = false;
    this.gameSpeed = 1;
    this.settings = this.loadSettings();
    this.assistanceSettings = new AssistanceSettings();
    this.eventListeners = new Map();
    this.tutorial = null;
    this.advisor = null;
    this.commandMode = COMMAND_MODES.NORMAL;
    this.ui = new UIController(this, this.sprites);

    this.camera = { x: 400, y: 315, zoom: 1.35, yaw: 0, pitch: 0.78, targetYaw: 0, targetPitch: 0.78 };
    this.resources = { ...INITIAL_RESOURCES };
    this.economy = new EconomyManager();
    this.buildings = [];
    this.units = [];
    this.workers = [];
    this.autoRepairEnabled = WORKER_CONFIG.autoRepairDefault;
    this.projectiles = [];
    this.particles = [];
    this.popups = [];
    this.ripples = [];
    this.corpses = [];
    this.collapses = [];
    this.showcase = new VisualShowcase(this);

    this.selectedBuildingId = null;
    this.selectedWorkerId = null;
    this.selectedDeposit = null;
    this.placingType = null;
    this.placingVariant = 0;
    this.hoverTile = null;
    this.selectBox = null;

    this.waveNumber = 1;
    this.waveTimer = RAID_WAVES[0].delay;
    this.waveActive = false;
    this.victoryShown = false;
    this.kingFallen = false;
    this.defeatReason = null;

    this.time = 0;
    this.lastFrameTime = 0;
    this.uiSyncTimer = 0;
    this.uiDirty = false;
    this.shakeTimer = 0;
    this.pausedByHidden = false;

    this.stats = {
      enemiesDefeated: 0,
      buildingsConstructed: 0,
      soldiersLost: 0,
    };

    this.applySettings();
    this.resetWorld();
    this.bindWindowEvents();
    this.startLoop();
  }

  loadSettings() {
    try {
      const raw = localStorage.getItem('crownhold_settings_v1');
      if (raw) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
      }
    } catch {
      // Ignore storage failures
    }
    return { ...DEFAULT_SETTINGS };
  }

  saveSettings() {
    try {
      localStorage.setItem('crownhold_settings_v1', JSON.stringify(this.settings));
    } catch {
      // Ignore storage failures
    }
  }

  applySettings() {
    document.documentElement.style.setProperty('--ui-scale', String(this.settings.uiScale || 1.0));
    document.body.classList.toggle('hide-hints', !this.settings.showHints);
    applyDocumentDirection();
  }

  setLanguage(lang) {
    setLanguage(lang);
    sound.playSelect();
    if (this.ui && typeof this.ui.applyLanguage === 'function') {
      this.ui.applyLanguage();
    }
  }

  updateSetting(key, value) {
    if (!(key in DEFAULT_SETTINGS)) return;
    this.settings[key] = value;
    this.saveSettings();
    this.applySettings();
    this.ui.syncAll();
  }

  cycleGameSpeed() {
    const idx = GAME_SPEEDS.indexOf(this.gameSpeed);
    this.gameSpeed = GAME_SPEEDS[(idx + 1) % GAME_SPEEDS.length];
    sound.playSelect();
    this.notify(`Game speed: ${this.gameSpeed}x`, 'info', 1100);
    this.ui.syncAll();
  }

  setGameSpeed(speed) {
    if (!GAME_SPEEDS.includes(speed)) return;
    this.gameSpeed = speed;
    sound.playSelect();
    this.notify(`Game speed: ${speed}x`, 'info', 1100);
    this.ui.syncAll();
  }

  notify(text, kind = 'info', duration = 2400) {
    this.ui.showToast(translateDynamicText(text), duration, kind);
  }

  on(eventName, listener) {
    if (typeof listener !== 'function') return () => {};
    if (!this.eventListeners.has(eventName)) {
      this.eventListeners.set(eventName, new Set());
    }
    const set = this.eventListeners.get(eventName);
    set.add(listener);
    return () => {
      set.delete(listener);
    };
  }

  emit(eventName, payload = null) {
    const set = this.eventListeners && this.eventListeners.get(eventName);
    if (!set || set.size === 0) return;
    set.forEach((fn) => {
      try {
        fn(payload);
      } catch {
        // Isolate listener errors from core simulation
      }
    });
  }

  bindWindowEvents() {
    window.addEventListener('resize', () => {
      this.renderer.resize();
      this.clampCamera();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pausedByHidden = true;
      } else {
        this.pausedByHidden = false;
        this.lastFrameTime = performance.now();
      }
    });

    // Hidden developer-only debug overlay (Ctrl+Shift+D) & visual showcase (Ctrl+Shift+V)
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        toggleDebugMode();
      } else if (e.ctrlKey && e.shiftKey && (e.key === 'V' || e.key === 'v')) {
        e.preventDefault();
        if (this.showcase) this.showcase.toggle();
      }
    });
  }

  resetWorld(mapId = this.mapId, difficultyId = this.difficultyId) {
    this.mapId = MAP_DEFS[mapId] ? mapId : DEFAULT_CAMPAIGN.map;
    this.difficultyId = DIFFICULTY_DEFS[difficultyId] ? difficultyId : DEFAULT_CAMPAIGN.difficulty;
    this.campaign = { map: this.mapId, difficulty: this.difficultyId };
    const mapDef = MAP_DEFS[this.mapId];
    const diffDef = DIFFICULTY_DEFS[this.difficultyId];

    resetBuildingIds();
    resetUnitIds();
    resetWorkerIds();
    this.world.generate(mapDef.seed, this.mapId);
    NavigationSystem.invalidate(this.world);
    ReservationSystem.reset(this.world);
    this.resources = { ...INITIAL_RESOURCES };
    if (this.economy) this.economy.reset();
    this.buildings = [];
    this.units = [];
    this.workers = [];
    this.autoRepairEnabled = WORKER_CONFIG.autoRepairDefault;
    this.projectiles = [];
    this.particles = [];
    this.popups = [];
    this.ripples = [];
    this.corpses = [];
    this.collapses = [];

    this.selectedBuildingId = null;
    this.selectedWorkerId = null;
    this.selectedDeposit = null;
    this.commandMode = COMMAND_MODES.NORMAL;
    this.placingType = null;
    this.hoverTile = null;
    this.selectBox = null;

    this.waveNumber = 1;
    this.waveTimer = Math.round(RAID_WAVES[0].delay * diffDef.waveDelayMult);
    this.waveActive = false;
    this.victoryShown = false;
    this.kingFallen = false;
    this.defeatReason = null;
    this.endlessMode = false;
    this.shakeTimer = 0;

    this.stats = {
      enemiesDefeated: 0,
      buildingsConstructed: 0,
      soldiersLost: 0,
    };

    // New campaign starting kingdom: ONLY 2 buildings (1 Keep + 1 Small House)
    this.buildings.push(createBuilding('keep', 11, 7, true));
    this.buildings.push(createBuilding('house', 9, 9, true));

    // Starting royal retinue: 1 King + 5 sworn Royal Guards in protective arc
    const kingX = 12.5 * TILE_SIZE;
    const kingY = 10.65 * TILE_SIZE;
    const king = createUnit('king', kingX, kingY);
    this.units = [king];
    const guardOffsets = [
      [0, 26],
      [-24, 14],
      [24, 14],
      [-22, -16],
      [22, -16],
    ];
    for (let i = 0; i < guardOffsets.length; i++) {
      const [ox, oy] = guardOffsets[i];
      const g = createUnit('royal_guard', kingX + ox, kingY + oy);
      g.formationSlot = i;
      g.guardingKingId = king.id;
      this.units.push(g);
    }

    // Starting workforce: 3 available workers assigned to the Keep (uses 3/3 House pop)
    const workerPositions = [
      [11.3, 10.5],
      [13.6, 10.5],
      [12.5, 11.9],
    ];
    for (let i = 0; i < Math.min(WORKER_CONFIG.initialCount, workerPositions.length); i++) {
      const [tx, ty] = workerPositions[i];
      this.workers.push(createWorker(tx * TILE_SIZE, ty * TILE_SIZE));
    }

    const isMobile = window.innerWidth < 720;
    const targetZoom = isMobile ? CAMERA_CONFIG.defaultZoomMobile : CAMERA_CONFIG.defaultZoomDesktop;
    this.camera.zoom = Math.max(this.getMinZoom(), Math.min(CAMERA_CONFIG.maxZoom, targetZoom));
    this.centerOnKeep();
  }

  getDifficultyDef() {
    return DIFFICULTY_DEFS[this.difficultyId] || DIFFICULTY_DEFS.normal;
  }

  getMapDef() {
    return MAP_DEFS[this.mapId] || MAP_DEFS.mountain;
  }

  hasValidSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      return Boolean(
        data &&
          data.version === 1 &&
          MAP_DEFS[data.mapId] &&
          DIFFICULTY_DEFS[data.difficultyId] &&
          Array.isArray(data.buildings) &&
          data.buildings.some((b) => b.type === 'keep' && b.hp > 0) &&
          data.resources &&
          typeof data.resources.gold === 'number'
      );
    } catch {
      return false;
    }
  }

  getSaveSummary() {
    try {
      if (!this.hasValidSave()) return null;
      const data = JSON.parse(localStorage.getItem(SAVE_KEY));
      return {
        mapId: data.mapId,
        mapName: MAP_DEFS[data.mapId].name,
        difficultyId: data.difficultyId,
        difficultyName: DIFFICULTY_DEFS[data.difficultyId].name,
        waveNumber: data.waveNumber || 1,
        savedAt: data.savedAt || null,
      };
    } catch {
      return null;
    }
  }

  saveGame(silent = false) {
    if (this.isTitleMode || this.state === 'GAME_OVER') return false;
    try {
      const payload = {
        version: 1,
        savedAt: Date.now(),
        mapId: this.mapId,
        difficultyId: this.difficultyId,
        resources: { ...this.resources },
        waveNumber: this.waveNumber,
        waveTimer: this.waveTimer,
        waveActive: this.waveActive,
        endlessMode: this.endlessMode,
        autoRepairEnabled: this.autoRepairEnabled,
        stats: { ...this.stats },
        buildings: this.buildings.filter((b) => b.hp > 0).map((b) => ({ ...b, trainQueue: [...(b.trainQueue || [])] })),
        units: this.units.filter((u) => u.hp > 0).map((u) => ({ ...u, selected: false })),
        workers: this.workers.map((w) => ({ ...w, selected: false, path: [] })),
        nodeTypes: Array.from(this.world.nodeTypes.entries()),
        nodeMaxReserves: Array.from(this.world.nodeMaxReserves.entries()),
        nodeReserves: Array.from(this.world.nodeReserves.entries()),
        kingFallen: this.kingFallen,
        defeatReason: this.defeatReason,
        economy: {
          incoming: { ...this.economy.incoming },
          outgoing: { ...this.economy.outgoing },
        },
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      if (!silent) {
        sound.playCoin();
        this.notify('Kingdom saved.', 'good', 1800);
      }
      return true;
    } catch {
      if (!silent) this.notify('Unable to save game.', 'warn', 1800);
      return false;
    }
  }

  loadSavedGame() {
    if (!this.hasValidSave()) return false;
    try {
      const data = JSON.parse(localStorage.getItem(SAVE_KEY));
      this.unlockAudio();
      this.ui.hideModal();
      this.ui.closeSheet();
      this.resetWorld(data.mapId, data.difficultyId);
      this.resources = { ...INITIAL_RESOURCES, ...data.resources };
      this.waveNumber = data.waveNumber || 1;
      this.waveTimer = typeof data.waveTimer === 'number' ? data.waveTimer : 20;
      this.waveActive = Boolean(data.waveActive);
      this.endlessMode = Boolean(data.endlessMode);
      this.autoRepairEnabled = Boolean(data.autoRepairEnabled);
      this.stats = {
        enemiesDefeated: (data.stats && data.stats.enemiesDefeated) || 0,
        buildingsConstructed: (data.stats && data.stats.buildingsConstructed) || 0,
        soldiersLost: (data.stats && data.stats.soldiersLost) || 0,
      };
      this.buildings = data.buildings;
      this.units = Array.isArray(data.units) ? data.units : [];
      this.workers = Array.isArray(data.workers) ? data.workers : [];
      if (Array.isArray(data.nodeTypes)) {
        this.world.nodeTypes = new Map(data.nodeTypes);
      }
      if (Array.isArray(data.nodeMaxReserves)) {
        this.world.nodeMaxReserves = new Map(data.nodeMaxReserves);
      }
      if (Array.isArray(data.nodeReserves)) {
        this.world.nodeReserves = new Map(data.nodeReserves);
      }
      if (this.world.nodeReservations) {
        this.world.nodeReservations.clear();
      }
      NavigationSystem.invalidate(this.world);
      ReservationSystem.reset(this.world);
      this.kingFallen = Boolean(data.kingFallen);
      this.defeatReason = data.defeatReason || null;
      if (data.economy) {
        this.economy.incoming = { wood: 0, stone: 0, food: 0, gold: 0, iron: 0, ...(data.economy.incoming || {}) };
        this.economy.outgoing = { wood: 0, stone: 0, food: 0, gold: 0, iron: 0, ...(data.economy.outgoing || {}) };
      }
      this.centerOnKeep();
      this.isTitleMode = false;
      this.state = 'PLAYING';
      sound.playBuildComplete();
      this.ui.showPlayingHUD();
      this.emit('gameLoaded', { mapId: this.mapId, waveNumber: this.waveNumber });
      this.notify(`Resumed ${this.getMapDef().name} (Wave ${this.waveNumber}).`, 'good', 2400);
      return true;
    } catch {
      this.notify('Save data could not be loaded.', 'warn', 2000);
      return false;
    }
  }

  startCampaign(config = {}) {
    const mapId = MAP_DEFS[config.map] ? config.map : DEFAULT_CAMPAIGN.map;
    const difficultyId = DIFFICULTY_DEFS[config.difficulty] ? config.difficulty : DEFAULT_CAMPAIGN.difficulty;
    this.unlockAudio();
    this.ui.hideModal();
    this.ui.closeSheet();
    this.resetWorld(mapId, difficultyId);
    sound.playBuildComplete();

    const beginPlay = () => {
      this.isTitleMode = false;
      this.state = 'PLAYING';
      this.ui.showPlayingHUD();
      this.emit('gameStarted', { mapId, difficultyId });
      this.notify(`${this.getMapDef().name} · ${this.getDifficultyDef().name}. Defend Crownhold!`, 'info', 2800);
    };

    if (this.ui && this.ui.welcomeScreen) {
      this.ui.welcomeScreen.playTransition(mapId, difficultyId, beginPlay);
    } else {
      beginPlay();
    }
  }

  startGame() {
    this.startCampaign(this.campaign);
  }

  restartGame() {
    this.unlockAudio();
    this.ui.hideModal();
    this.ui.closeSheet();
    this.resetWorld(this.mapId, this.difficultyId);
    this.isTitleMode = false;
    this.state = 'PLAYING';
    this.ui.showPlayingHUD();
    this.emit('gameStarted', { mapId: this.mapId, difficultyId: this.difficultyId, restart: true });
    this.ui.showToast('New kingdom founded!');
  }

  continueEndless() {
    this.ui.hideModal();
    this.endlessMode = true;
    this.state = 'PLAYING';
    this.waveNumber++;
    this.waveTimer = Math.round(38 * this.getDifficultyDef().waveDelayMult);
    this.waveActive = false;
    this.ui.syncAll();
    this.ui.showToast('Endless defense continues!');
  }

  returnToMainMenu() {
    this.ui.hideModal();
    this.ui.closeSheet();
    this.resetWorld();
    this.isTitleMode = true;
    this.state = 'TITLE_MENU';
    this.emit('returnedToMenu');
    this.ui.showTitleScreen();
  }

  togglePause() {
    if (this.isTitleMode) return;
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.ui.showModal('PAUSED');
      this.ui.updateTopButtons();
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.ui.hideModal();
      this.ui.updateTopButtons();
      this.lastFrameTime = performance.now();
    }
  }

  unlockAudio() {
    sound.unlock();
  }

  toggleMute() {
    this.soundMuted = sound.toggleMute();
    this.ui.updateTopButtons();
  }

  getMinZoom() {
    const viewW = (this.renderer && this.renderer.viewW) || window.innerWidth || 320;
    const viewH = (this.renderer && this.renderer.viewH) || window.innerHeight || 240;
    const margin = CAMERA_CONFIG.borderMargin || 190;
    const maxSpanX = WORLD_WIDTH + margin * 2;
    const maxSpanY = WORLD_HEIGHT + margin * 2;
    const fitZoom = Math.max(viewW / maxSpanX, viewH / maxSpanY);
    return Math.max(CAMERA_CONFIG.minZoom, fitZoom);
  }

  setZoom(nextZoom, screenX = null, screenY = null) {
    const minZoom = this.getMinZoom();
    const clampedZoom = Math.max(minZoom, Math.min(CAMERA_CONFIG.maxZoom, nextZoom));
    const viewW = (this.renderer && this.renderer.viewW) || window.innerWidth || 320;
    const viewH = (this.renderer && this.renderer.viewH) || window.innerHeight || 240;

    if (screenX !== null && screenY !== null && this.camera.zoom > 0) {
      const worldBeforeX = (screenX - viewW / 2) / this.camera.zoom + this.camera.x;
      const worldBeforeY = (screenY - viewH / 2) / this.camera.zoom + this.camera.y;
      this.camera.zoom = clampedZoom;
      this.camera.x = worldBeforeX - (screenX - viewW / 2) / clampedZoom;
      this.camera.y = worldBeforeY - (screenY - viewH / 2) / clampedZoom;
    } else {
      this.camera.zoom = clampedZoom;
    }
    this.clampCamera();
  }

  panBy(dx, dy) {
    this.camera.x += dx;
    this.camera.y += dy;
    this.clampCamera();
  }

  panScreen(dxScreen, dyScreen) {
    const yaw = this.camera.yaw || 0;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const worldDx = dxScreen * cos + dyScreen * sin;
    const worldDy = -dxScreen * sin + dyScreen * cos;
    this.panBy(worldDx, worldDy);
  }

  rotateCameraBy(dYaw, dPitch = 0) {
    if (typeof this.camera.targetYaw !== 'number') this.camera.targetYaw = this.camera.yaw || 0;
    if (typeof this.camera.targetPitch !== 'number') this.camera.targetPitch = this.camera.pitch ?? 0.78;
    this.camera.targetYaw += dYaw;
    if (dPitch !== 0) {
      this.camera.targetPitch = Math.max(0.38, Math.min(1.38, this.camera.targetPitch + dPitch));
    }
  }

  resetCameraAngle() {
    const cur = this.camera.yaw || 0;
    // Rotate smoothly via shortest path back to north (0 mod 2π)
    const turns = Math.round(cur / (Math.PI * 2));
    this.camera.targetYaw = turns * Math.PI * 2;
    this.camera.targetPitch = 0.78;
  }

  clampCamera() {
    const minZoom = this.getMinZoom();
    if (this.camera.zoom < minZoom) {
      this.camera.zoom = minZoom;
    } else if (this.camera.zoom > CAMERA_CONFIG.maxZoom) {
      this.camera.zoom = CAMERA_CONFIG.maxZoom;
    }
    const viewW = (this.renderer && this.renderer.viewW) || window.innerWidth || 320;
    const viewH = (this.renderer && this.renderer.viewH) || window.innerHeight || 240;
    const margin = CAMERA_CONFIG.borderMargin || 190;
    const halfW = viewW / (2 * this.camera.zoom);
    const halfH = viewH / (2 * this.camera.zoom);

    const minX = -margin + halfW;
    const maxX = WORLD_WIDTH + margin - halfW;
    const minY = -margin + halfH;
    const maxY = WORLD_HEIGHT + margin - halfH;

    if (minX > maxX) this.camera.x = WORLD_WIDTH / 2;
    else this.camera.x = Math.max(minX, Math.min(maxX, this.camera.x));

    if (minY > maxY) this.camera.y = WORLD_HEIGHT / 2;
    else this.camera.y = Math.max(minY, Math.min(maxY, this.camera.y));

    if (this.ui && this.ui.contextMenu && this.ui.contextMenu.isOpen()) {
      this.ui.contextMenu.refreshPosition();
    }
  }

  centerOnKeep() {
    const c = this.world.getKeepWorldCenter(this.buildings);
    this.camera.x = c.x;
    this.camera.y = c.y + 18;
    this.clampCamera();
  }

  canAfford(cost) {
    return ResourceManager.canAfford(this.resources, cost);
  }

  spendResources(cost) {
    const ok = ResourceManager.spendAtomic(this.resources, cost, (k, kind) => {
      this.markResourceFlash(k, kind);
    });
    if (ok) {
      for (const k of ['wood', 'stone', 'food', 'gold', 'iron']) {
        const amt = cost[k] || 0;
        if (amt > 0 && this.economy) this.economy.recordFlow(k, 0, amt);
      }
      this.uiDirty = true;
    }
    return ok;
  }

  markResourceFlash(res, type) {
    this.ui.flashResource(res, type);
  }

  sendWorkerToWorkplace(worker, building) {
    sendWorkerToWorkplace(this, worker, building);
  }

  sendWorkerHome(worker) {
    sendWorkerHome(this, worker);
  }

  assignWorkerToBuildingWorkplace(building, workerId = null) {
    const res = WorkplaceManager.assignWorker(this, building, workerId);
    if (res.ok) {
      sound.playSelect();
      this.emit('workerAssigned', { worker: res.worker, building });
      this.notify(`${res.worker.name} assigned to ${building.name}.`, 'good', 1500);
      this.uiDirty = true;
      this.ui.syncAll();
    } else {
      sound.playError();
      this.notify(res.reason, 'warn', 1600);
    }
    return res;
  }

  removeWorkerFromWorkplace(building, workerId = null) {
    const res = WorkplaceManager.removeWorker(this, building, workerId);
    if (res.ok) {
      sound.playSelect();
      this.notify(`${res.worker.name} released to Keep.`, 'info', 1400);
      this.uiDirty = true;
      this.ui.syncAll();
    } else {
      sound.playError();
      this.notify(res.reason, 'warn', 1400);
    }
    return res;
  }

  executeTrade(action, resource, qty) {
    const res = TradingManager.executeTrade(this, action, resource, qty);
    if (res.ok) {
      this.emit('tradeExecuted', { action, resource, qty });
      this.notify(res.message, 'good', 1900);
      this.uiDirty = true;
      this.ui.syncAll();
    } else {
      this.notify(res.reason, 'warn', 1800);
    }
    return res;
  }

  getPopulationUsed() {
    const aliveSoldiersPop = this.units.reduce((sum, u) => {
      if (u.team !== 'player' || u.hp <= 0) return sum;
      const def = UNIT_DEFS[u.type];
      return sum + (def && typeof def.popCost === 'number' ? def.popCost : 1);
    }, 0);
    const queuedSoldiersPop = this.buildings.reduce((sum, b) => {
      if (b.type !== 'barracks' || !b.trainQueue) return sum;
      return (
        sum +
        b.trainQueue.reduce((qs, uType) => {
          const def = UNIT_DEFS[uType];
          return qs + (def && typeof def.popCost === 'number' ? def.popCost : 1);
        }, 0)
      );
    }, 0);
    const queuedWorkers = this.buildings.reduce(
      (sum, b) => sum + (b.type === 'keep' && b.trainQueue ? b.trainQueue.length : 0),
      0
    );
    return this.workers.length + queuedWorkers + aliveSoldiersPop + queuedSoldiersPop;
  }

  getPopulationBreakdown() {
    let soldiers = 0;
    let regularSoldiers = 0;
    let royalGuards = 0;
    let kingAlive = false;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.team !== 'player' || u.hp <= 0) continue;
      soldiers++;
      if (u.type === 'king') kingAlive = true;
      else if (u.type === 'royal_guard') royalGuards++;
      else regularSoldiers++;
    }
    const queuedSoldiers = this.buildings.reduce(
      (sum, b) => sum + (b.type === 'barracks' && b.trainQueue ? b.trainQueue.length : 0),
      0
    );
    const queuedWorkers = this.buildings.reduce(
      (sum, b) => sum + (b.type === 'keep' && b.trainQueue ? b.trainQueue.length : 0),
      0
    );
    const cap = computePopulationCap(this.buildings);
    return {
      used: this.getPopulationUsed(),
      cap,
      workers: this.workers.length,
      soldiers,
      regularSoldiers,
      royalGuards,
      kingAlive,
      royalRetinue: (kingAlive ? 1 : 0) + royalGuards,
      queuedWorkers,
      queuedSoldiers,
    };
  }

  spawnPlayerUnit(type, x, y) {
    this.units.push(createUnit(type, x, y));
  }

  setCommandMode(mode) {
    this.commandMode = mode || COMMAND_MODES.NORMAL;
    if (this.commandMode !== COMMAND_MODES.BUILDING) {
      this.placingType = null;
      this.hoverTile = null;
    }
    this.canvas.classList.toggle('is-placing', this.commandMode === COMMAND_MODES.BUILDING);
    this.canvas.classList.toggle('is-command-move', this.commandMode === COMMAND_MODES.MOVE);
    this.canvas.classList.toggle('is-command-attack', this.commandMode === COMMAND_MODES.ATTACK);
    this.canvas.classList.toggle('is-command-patrol', this.commandMode === COMMAND_MODES.PATROL);
    this.canvas.classList.toggle('is-command-repair', this.commandMode === COMMAND_MODES.REPAIR);
    if (this.commandMode !== COMMAND_MODES.NORMAL && this.ui) {
      this.ui.closeContextMenu();
    }
    this.ui.renderCommandModeBar();
  }

  enterPlacementMode(type, targetTx = null, targetTy = null) {
    const def = BUILDING_DEFS[type];
    if (!def) return false;
    if (!this.canAfford(def.cost)) {
      sound.playError();
      const missing = [];
      if (this.resources.wood < (def.cost.wood || 0)) missing.push('wood');
      if (this.resources.stone < (def.cost.stone || 0)) missing.push('stone');
      if (this.resources.food < (def.cost.food || 0)) missing.push('food');
      if (this.resources.gold < (def.cost.gold || 0)) missing.push('gold');
      this.notify(`Not enough ${missing.join(' or ')}!`, 'warn');
      return false;
    }
    this.ui.closeSheet();
    this.ui.closeContextMenu();
    this.clearSelection();
    this.placingType = type;
    this.placingVariant = 0;
    this.hoverTile = {
      tx: Number.isInteger(targetTx) ? targetTx : Math.floor(this.camera.x / TILE_SIZE),
      ty: Number.isInteger(targetTy) ? targetTy : Math.floor(this.camera.y / TILE_SIZE),
    };
    this.setCommandMode(COMMAND_MODES.BUILDING);
    sound.playSelect();
    return true;
  }

  rotatePlacementVariant() {
    if (!this.placingType) return;
    this.placingVariant = ((this.placingVariant || 0) + 1) % 3;
    sound.playSelect();
  }

  confirmPlacement() {
    if (this.commandMode !== COMMAND_MODES.BUILDING || !this.placingType || !this.hoverTile) return;
    const wx = (this.hoverTile.tx + 0.5) * TILE_SIZE;
    const wy = (this.hoverTile.ty + 0.5) * TILE_SIZE;
    this.handleTap(wx, wy);
  }

  openMarketOrBuild() {
    const market = this.buildings.find((b) => b.type === 'market' && b.built && b.hp > 0);
    if (market) {
      this.ui.closeSheet();
      this.selectedBuildingId = market.id;
      this.selectedWorkerId = null;
      this.selectedDeposit = null;
      this.camera.x = (market.tx + market.width * 0.5) * TILE_SIZE;
      this.camera.y = (market.ty + market.height * 0.5) * TILE_SIZE;
      this.clampCamera();
      sound.playSelect();
      this.emit('buildingSelected', { building: market });
      this.ui.renderSelectionPanel();
    } else {
      this.enterPlacementMode('market');
    }
  }

  cancelPlacementOnly() {
    this.placingType = null;
    this.hoverTile = null;
    if (this.commandMode === COMMAND_MODES.BUILDING) {
      this.setCommandMode(COMMAND_MODES.NORMAL);
    } else {
      this.canvas.classList.remove('is-placing');
      this.ui.renderCommandModeBar();
    }
  }

  cancelAction() {
    if (this.commandMode !== COMMAND_MODES.NORMAL) {
      this.setCommandMode(COMMAND_MODES.NORMAL);
      return;
    }
    if (this.ui.contextMenu && this.ui.contextMenu.isOpen()) {
      this.ui.closeContextMenu();
      return;
    }
    if (this.ui.activeSheet) {
      this.ui.closeSheet();
      return;
    }
    this.clearSelection();
  }

  clearSelection() {
    this.selectedBuildingId = null;
    this.selectedWorkerId = null;
    this.selectedDeposit = null;
    if (this.ui) this.ui.closeContextMenu();
    for (let i = 0; i < this.units.length; i++) this.units[i].selected = false;
    for (let i = 0; i < this.workers.length; i++) this.workers[i].selected = false;
    this.ui.renderSelectionPanel();
  }

  selectWorker(workerId) {
    const w = this.workers.find((o) => o.id === workerId);
    if (!w) return;
    this.selectedBuildingId = null;
    this.selectedDeposit = null;
    this.selectedWorkerId = w.id;
    for (let i = 0; i < this.units.length; i++) this.units[i].selected = false;
    for (let i = 0; i < this.workers.length; i++) this.workers[i].selected = this.workers[i].id === w.id;
    this.camera.x = w.x;
    this.camera.y = w.y;
    this.clampCamera();
    spawnRipple(this.ripples, w.x, w.y, '#f2d06b');
    sound.playSelect();
    this.emit('workerSelected', { worker: w });
    this.ui.renderSelectionPanel();
  }

  cancelWorkerTask(workerId) {
    const w = this.workers.find((o) => o.id === workerId);
    if (!w) return;
    releaseWorkerTask(w, this.world);
    sound.playSelect();
    this.notify(`${w.name} task cancelled.`, 'info', 1400);
    this.uiDirty = true;
    this.ui.syncAll();
  }

  assignWorkerToNearestJob(workerId) {
    const w = this.workers.find((o) => o.id === workerId);
    if (!w) return;
    const site = this.buildings.find((b) => !b.built && b.hp > 0);
    if (site) {
      assignWorkerToBuilding(this, w, site, 'build');
      sound.playBuild();
      this.notify(`${w.name} assigned to ${site.name}.`, 'info', 1600);
      this.uiDirty = true;
      this.ui.syncAll();
      return;
    }
    const damaged = this.buildings.find((b) => b.built && b.hp < b.maxHp && b.repairRequested);
    if (damaged) {
      assignWorkerToBuilding(this, w, damaged, 'repair');
      sound.playBuild();
      this.notify(`${w.name} sent to repair ${damaged.name}.`, 'info', 1600);
      this.uiDirty = true;
      this.ui.syncAll();
      return;
    }
    this.notify('No active construction or repair jobs.', 'warn', 1500);
  }

  assignWorkerToBuild(workerId) {
    const w = this.workers.find((o) => o.id === workerId);
    if (!w) return;
    const site = this.buildings.find((b) => !b.built && b.hp > 0);
    if (!site) {
      this.notify('No active construction site.', 'warn', 1400);
      return;
    }
    assignWorkerToBuilding(this, w, site, 'build');
    sound.playBuild();
    this.uiDirty = true;
    this.ui.syncAll();
  }

  assignWorkerToRepair(workerId) {
    const w = this.workers.find((o) => o.id === workerId);
    if (!w) return;
    const damaged = this.buildings.find((b) => b.built && b.hp < b.maxHp);
    if (!damaged) {
      this.notify('All buildings intact.', 'info', 1400);
      return;
    }
    damaged.repairRequested = true;
    assignWorkerToBuilding(this, w, damaged, 'repair');
    sound.playBuild();
    this.uiDirty = true;
    this.ui.syncAll();
  }

  selectUnitsByFilter(predicate) {
    this.selectedBuildingId = null;
    this.selectedWorkerId = null;
    for (let i = 0; i < this.workers.length; i++) this.workers[i].selected = false;
    let count = 0;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.team === 'player' && u.hp > 0 && predicate(u)) {
        u.selected = true;
        count++;
      } else {
        u.selected = false;
      }
    }
    if (count > 0) {
      sound.playSelect();
      this.emit('soldierSelected', { units: this.units.filter((u) => u.selected && u.hp > 0) });
    } else {
      this.notify('No matching soldiers available.', 'warn');
    }
    this.ui.renderSelectionPanel();
  }

  selectVisibleSoldiers() {
    const halfW = this.renderer.viewW / (2 * this.camera.zoom);
    const halfH = this.renderer.viewH / (2 * this.camera.zoom);
    const x0 = this.camera.x - halfW;
    const x1 = this.camera.x + halfW;
    const y0 = this.camera.y - halfH;
    const y1 = this.camera.y + halfH;
    this.selectUnitsByFilter((u) => u.x >= x0 && u.x <= x1 && u.y >= y0 && u.y <= y1);
  }

  stopSelectedSoldiers() {
    const sel = this.units.filter((u) => u.selected && u.hp > 0);
    if (sel.length === 0) return;
    stopUnits(sel, this.world);
    sound.playSelect();
    this.emit('soldierCommanded', { command: 'stop', units: sel });
    this.notify(`${sel.length} soldier${sel.length === 1 ? '' : 's'} holding position.`, 'info', 1200);
    this.uiDirty = true;
  }

  holdSelectedSoldiers() {
    const sel = this.units.filter((u) => u.selected && u.hp > 0);
    if (sel.length === 0) return;
    stopUnits(sel, this.world);
    for (let i = 0; i < sel.length; i++) {
      sel[i].stance = 'hold';
      sel[i].holdPosition = { x: sel[i].x, y: sel[i].y };
    }
    sound.playSelect();
    this.emit('soldierCommanded', { command: 'hold', units: sel });
    this.uiDirty = true;
  }

  defendSelectedSoldiers() {
    const sel = this.units.filter((u) => u.selected && u.hp > 0);
    if (sel.length === 0) return;
    CombatSystem.orderDefend(sel, this.world);
    sound.playSelect();
    this.emit('soldierCommanded', { command: 'defend', units: sel });
    this.notify(`${sel.length} soldier${sel.length === 1 ? '' : 's'} defending position.`, 'info', 1200);
    this.uiDirty = true;
  }

  selectUnitsInScreenBox(box) {
    const x0 = Math.min(box.x0, box.x1);
    const x1 = Math.max(box.x0, box.x1);
    const y0 = Math.min(box.y0, box.y1);
    const y1 = Math.max(box.y0, box.y1);
    this.selectedBuildingId = null;
    this.selectedWorkerId = null;
    for (let i = 0; i < this.workers.length; i++) this.workers[i].selected = false;
    let count = 0;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.team !== 'player' || u.hp <= 0) continue;
      const pt = this.renderer.worldToScreen(u.x, u.y, this.camera, 0.5);
      if (pt.x >= x0 && pt.x <= x1 && pt.y >= y0 && pt.y <= y1) {
        u.selected = true;
        count++;
      } else {
        u.selected = false;
      }
    }
    if (count > 0) {
      sound.playSelect();
      this.emit('soldierSelected', { units: this.units.filter((u) => u.selected && u.hp > 0) });
    }
    this.ui.renderSelectionPanel();
  }

  handleTap(wx, wy) {
    // 1. Placement / BUILDING Mode
    if (this.commandMode === COMMAND_MODES.BUILDING && this.placingType) {
      const tx = Math.floor(wx / TILE_SIZE);
      const ty = Math.floor(wy / TILE_SIZE);
      this.hoverTile = { tx, ty };
      const def = BUILDING_DEFS[this.placingType];
      const check = this.world.canPlaceBuilding(def, tx, ty, this.buildings, this.resources);
      if (!check.ok) {
        sound.playError();
        this.notify(check.reason, 'warn');
        return;
      }
      this.spendResources(def.cost);
      const b = createBuilding(this.placingType, tx, ty, false);
      if (Number.isInteger(this.placingVariant)) {
        b.variant = this.placingVariant;
      }
      this.buildings.push(b);
      NavigationSystem.invalidate(this.world);
      const center = getBuildingCenter(b);
      spawnParticles(this.particles, center.x, center.y, 8, '#cbb185', 30, 0.4, 2);
      spawnRipple(this.ripples, center.x, center.y, '#8ef08e');
      sound.playBuild();
      this.emit('buildingPlaced', { building: b });
      this.notify(`${def.name} construction started.`, 'good', 1800);

      // Multi-place mode for Walls so players can draw defenses smoothly!
      if (def.multiPlace && this.canAfford(def.cost)) {
        this.uiDirty = true;
        return;
      }
      this.setCommandMode(COMMAND_MODES.NORMAL);
      this.selectedBuildingId = b.id;
      this.selectedWorkerId = null;
      this.ui.syncAll();
      return;
    }

    // Close open bottom sheet if player taps map directly
    if (this.ui.activeSheet) {
      this.ui.closeSheet();
    }

    // Explicit REPAIR mode: tap any damaged built structure
    if (this.commandMode === COMMAND_MODES.REPAIR) {
      const targetB = getBuildingAtWorld(this.buildings, wx, wy);
      if (targetB && targetB.built && targetB.hp < targetB.maxHp) {
        this.repairBuilding(targetB);
        this.selectedBuildingId = targetB.id;
        this.setCommandMode(COMMAND_MODES.NORMAL);
        this.ui.renderSelectionPanel();
      } else {
        sound.playError();
        this.notify('Select a damaged building to repair.', 'warn', 1500);
      }
      return;
    }

    const selectedUnits = this.units.filter((u) => u.selected && u.hp > 0);
    const selectedWorker = this.selectedWorkerId
      ? this.workers.find((w) => w.id === this.selectedWorkerId)
      : null;
    const tx = Math.floor(wx / TILE_SIZE);
    const ty = Math.floor(wy / TILE_SIZE);
    const tile = this.world.getTile(tx, ty);

    // Explicit MOVE mode (supports BOTH soldiers and selected worker!)
    if (this.commandMode === COMMAND_MODES.MOVE) {
      if (selectedWorker && tile !== TERRAIN.WATER) {
        const res = TaskSystem.orderWorkerMove(this, selectedWorker, wx, wy);
        if (res.ok) {
          spawnRipple(this.ripples, res.goal.x, res.goal.y, res.snapped ? '#f2d06b' : '#8ef08e');
          sound.playMove();
          if (res.snapped) this.notify('Moved to nearest reachable ground.', 'info', 1400);
        } else {
          sound.playError();
          this.notify(res.reason || 'Destination unreachable.', 'warn', 1500);
        }
        this.setCommandMode(COMMAND_MODES.NORMAL);
        this.ui.renderSelectionPanel();
      } else if (selectedUnits.length > 0 && tile !== TERRAIN.WATER) {
        assignFormationMove(selectedUnits, wx, wy, this.world, this.buildings);
        spawnRipple(this.ripples, wx, wy, '#8ef08e');
        sound.playMove();
        this.emit('soldierCommanded', { command: 'move', units: selectedUnits });
        this.setCommandMode(COMMAND_MODES.NORMAL);
      } else {
        this.notify('Tap passable land to move.', 'warn', 1400);
      }
      return;
    }

    // Explicit ATTACK mode
    if (this.commandMode === COMMAND_MODES.ATTACK) {
      const enemy = findUnitAtWorld(this.units, wx, wy, 'enemy', 22);
      if (enemy && selectedUnits.length > 0) {
        CombatSystem.orderAttackTarget(selectedUnits, enemy, this.world);
        spawnRipple(this.ripples, enemy.x, enemy.y - 4, '#ff7b6b');
        sound.playSword();
        this.setCommandMode(COMMAND_MODES.NORMAL);
      } else if (selectedUnits.length > 0) {
        this.orderAttackNearest();
        this.setCommandMode(COMMAND_MODES.NORMAL);
      } else {
        this.notify('Select soldiers first to order an attack.', 'warn', 1400);
        this.setCommandMode(COMMAND_MODES.NORMAL);
      }
      return;
    }

    // Explicit PATROL mode
    if (this.commandMode === COMMAND_MODES.PATROL) {
      if (selectedUnits.length > 0 && tile !== TERRAIN.WATER) {
        CombatSystem.orderPatrol(selectedUnits, wx, wy, this.world, this.buildings);
        spawnRipple(this.ripples, wx, wy, '#f2d06b');
        sound.playMove();
        this.emit('soldierCommanded', { command: 'patrol', units: selectedUnits });
        this.setCommandMode(COMMAND_MODES.NORMAL);
      } else if (selectedUnits.length === 0) {
        this.setCommandMode(COMMAND_MODES.NORMAL);
      } else {
        sound.playError();
      }
      return;
    }

    // 2. If units selected and player taps an enemy unit -> Attack!
    const enemy = findUnitAtWorld(this.units, wx, wy, 'enemy', 18);
    if (enemy && selectedUnits.length > 0) {
      CombatSystem.orderAttackTarget(selectedUnits, enemy, this.world);
      spawnRipple(this.ripples, enemy.x, enemy.y - 4, '#ff7b6b');
      sound.playSword();
      return;
    }

    // 3. Tap a player soldier -> Select it
    const soldier = findUnitAtWorld(this.units, wx, wy, 'player', 16);
    if (soldier) {
      this.selectedBuildingId = null;
      this.selectedWorkerId = null;
      this.selectedDeposit = null;
      for (let i = 0; i < this.workers.length; i++) this.workers[i].selected = false;
      for (let i = 0; i < this.units.length; i++) {
        this.units[i].selected = this.units[i].id === soldier.id;
      }
      spawnRipple(this.ripples, soldier.x, soldier.y, '#f2d06b');
      sound.playSelect();
      this.emit('soldierSelected', { units: [soldier] });
      this.ui.renderSelectionPanel();
      return;
    }

    // 3b. Tap a Worker -> Select it!
    const worker = findWorkerAtWorld(this.workers, wx, wy, 15);
    if (worker) {
      this.selectedBuildingId = null;
      this.selectedDeposit = null;
      this.selectedWorkerId = worker.id;
      for (let i = 0; i < this.units.length; i++) this.units[i].selected = false;
      for (let i = 0; i < this.workers.length; i++) {
        this.workers[i].selected = this.workers[i].id === worker.id;
      }
      spawnRipple(this.ripples, worker.x, worker.y, '#f2d06b');
      sound.playSelect();
      this.emit('workerSelected', { worker });
      this.ui.renderSelectionPanel();
      return;
    }

    // 4. Tap a building -> Select it
    const building = getBuildingAtWorld(this.buildings, wx, wy);
    if (building) {
      for (let i = 0; i < this.units.length; i++) this.units[i].selected = false;
      for (let i = 0; i < this.workers.length; i++) this.workers[i].selected = false;
      this.selectedWorkerId = null;
      this.selectedDeposit = null;
      this.selectedBuildingId = building.id;
      const c = getBuildingCenter(building);
      spawnRipple(this.ripples, c.x, c.y, '#f2d06b');
      sound.playSelect();
      this.emit('buildingSelected', { building });
      this.ui.renderSelectionPanel();
      return;
    }

    // 5. Tap a natural Tree, Stone, or Gold deposit (shows live selection panel with reserve & active workers)
    if (tile === TERRAIN.TREE || tile === TERRAIN.ROCK || tile === TERRAIN.GOLD) {
      for (let i = 0; i < this.units.length; i++) this.units[i].selected = false;
      for (let i = 0; i < this.workers.length; i++) this.workers[i].selected = false;
      this.selectedBuildingId = null;
      this.selectedWorkerId = null;
      this.selectedDeposit = { tx, ty };
      const px = (tx + 0.5) * TILE_SIZE;
      const py = (ty + 0.5) * TILE_SIZE;
      spawnRipple(this.ripples, px, py, '#f2d06b');
      sound.playSelect();
      const depRes = tile === TERRAIN.TREE ? 'wood' : tile === TERRAIN.ROCK ? 'stone' : 'gold';
      this.emit('depositSelected', { tx, ty, resource: depRes });
      this.ui.renderSelectionPanel();
      return;
    }

    // 6. Tap empty land with worker selected -> Move worker there!
    if (selectedWorker && tile !== TERRAIN.WATER) {
      const res = TaskSystem.orderWorkerMove(this, selectedWorker, wx, wy);
      if (res.ok) {
        spawnRipple(this.ripples, res.goal.x, res.goal.y, res.snapped ? '#f2d06b' : '#8ef08e');
        sound.playMove();
        if (res.snapped) this.notify('Moved to nearest reachable ground.', 'info', 1400);
      } else {
        sound.playError();
        this.notify(res.reason || 'Destination unreachable.', 'warn', 1500);
      }
      this.ui.renderSelectionPanel();
      return;
    }

    // 7. Tap empty land with soldiers selected -> Move in formation!
    if (selectedUnits.length > 0 && tile !== TERRAIN.WATER) {
      assignFormationMove(selectedUnits, wx, wy, this.world, this.buildings);
      spawnRipple(this.ripples, wx, wy, '#8ef08e');
      sound.playMove();
      this.emit('soldierCommanded', { command: 'move', units: selectedUnits });
      return;
    }

    // Tap empty land with nothing selected -> Open contextual location action menu!
    if (tile !== TERRAIN.WATER) {
      this.clearSelection();
      spawnRipple(this.ripples, (tx + 0.5) * TILE_SIZE, (ty + 0.5) * TILE_SIZE, '#f2d06b');
      sound.playSelect();
      this.ui.openContextMenu(tx, ty);
      return;
    }

    // Otherwise clear selection
    this.clearSelection();
  }

  handleSecondaryAction(wx, wy) {
    const selectedWorker = this.selectedWorkerId
      ? this.workers.find((w) => w.id === this.selectedWorkerId)
      : null;
    if (selectedWorker) {
      const res = TaskSystem.orderWorkerMove(this, selectedWorker, wx, wy);
      if (res.ok) {
        spawnRipple(this.ripples, res.goal.x, res.goal.y, res.snapped ? '#f2d06b' : '#8ef08e');
        sound.playMove();
      } else {
        sound.playError();
        this.notify(res.reason || 'Destination unreachable.', 'warn', 1400);
      }
      this.ui.renderSelectionPanel();
      return;
    }

    const selectedUnits = this.units.filter((u) => u.selected && u.hp > 0);
    if (selectedUnits.length === 0) return;

    const enemy = findUnitAtWorld(this.units, wx, wy, 'enemy', 18);
    if (enemy) {
      CombatSystem.orderAttackTarget(selectedUnits, enemy, this.world);
      spawnRipple(this.ripples, enemy.x, enemy.y - 4, '#ff7b6b');
      sound.playSword();
      this.emit('soldierCommanded', { command: 'attack', units: selectedUnits });
      return;
    }

    const tx = Math.floor(wx / TILE_SIZE);
    const ty = Math.floor(wy / TILE_SIZE);
    if (this.world.getTile(tx, ty) !== TERRAIN.WATER) {
      assignFormationMove(selectedUnits, wx, wy, this.world, this.buildings);
      spawnRipple(this.ripples, wx, wy, '#8ef08e');
      sound.playMove();
      this.emit('soldierCommanded', { command: 'move', units: selectedUnits });
    }
  }

  rallyToKeep() {
    const selected = this.units.filter((u) => u.selected && u.hp > 0);
    const targets = selected.length > 0 ? selected : this.units.filter((u) => u.team === 'player');
    const c = this.world.getKeepWorldCenter(this.buildings);
    assignFormationMove(targets, c.x + 12, c.y + 52, this.world, this.buildings);
    spawnRipple(this.ripples, c.x + 12, c.y + 52, '#f2d06b');
    sound.playMove();
    this.emit('soldierCommanded', { command: 'rally', units: targets });
  }

  orderAttackNearest() {
    const enemies = this.units.filter((u) => u.team === 'enemy' && u.hp > 0);
    if (enemies.length === 0) {
      this.ui.showToast('No raiders in the valley.');
      return;
    }
    const selected = this.units.filter((u) => u.selected && u.hp > 0);
    if (selected.length === 0) return;
    for (const u of selected) {
      let best = enemies[0];
      let bestD = Infinity;
      for (const e of enemies) {
        const d = Math.hypot(e.x - u.x, e.y - u.y);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      CombatSystem.orderAttackTarget([u], best, this.world);
    }
    sound.playHorn();
    this.ui.showToast('Charge!');
  }

  queueUnit(barracks, type) {
    if (!barracks || barracks.type !== 'barracks' || !barracks.built) return;
    const def = UNIT_DEFS[type];
    if (!def || def.recruitable === false) {
      sound.playError();
      this.ui.showToast('This unit cannot be recruited.');
      return;
    }
    const popCost = typeof def.popCost === 'number' ? def.popCost : 1;
    const popCap = computePopulationCap(this.buildings);
    if (popCost > 0 && this.getPopulationUsed() + popCost > popCap) {
      sound.playError();
      this.ui.showToast('Build a House for more population!');
      return;
    }
    if (!this.canAfford(def.cost)) {
      sound.playError();
      this.ui.showToast('Not enough food or gold!');
      return;
    }
    if (barracks.trainQueue.length >= 5) {
      this.ui.showToast('Barracks queue is full.');
      return;
    }
    this.spendResources(def.cost);
    barracks.trainQueue.push(type);
    sound.playSelect();
    this.emit('unitRecruited', { type });
    this.ui.showToast(`Training ${def.name}...`, 1100);
    this.ui.syncAll();
  }

  queueUnitFromAnyBarracks(type) {
    const barracks = this.buildings
      .filter((b) => b.type === 'barracks' && b.built && b.hp > 0)
      .sort((a, b) => a.trainQueue.length - b.trainQueue.length)[0];
    if (!barracks) {
      this.ui.showToast('Build a Barracks first!');
      return;
    }
    this.queueUnit(barracks, type);
  }

  recruitWorker(keep) {
    const targetKeep = keep || this.buildings.find((b) => b.type === 'keep' && b.hp > 0);
    if (!targetKeep) return;
    const popCap = computePopulationCap(this.buildings);
    if (this.getPopulationUsed() >= popCap) {
      sound.playError();
      this.ui.showToast('Build a House for more population!');
      return;
    }
    const totalPending = this.workers.length + targetKeep.trainQueue.length;
    if (totalPending >= WORKER_CONFIG.maxPerKingdom) {
      sound.playError();
      this.ui.showToast(`Max ${WORKER_CONFIG.maxPerKingdom} workers reached.`);
      return;
    }
    if (!this.canAfford(WORKER_CONFIG.cost)) {
      sound.playError();
      this.ui.showToast('Need 20 Gold & 10 Food to recruit a worker.');
      return;
    }
    if (targetKeep.trainQueue.length >= 5) {
      this.ui.showToast('Keep worker queue is full.');
      return;
    }
    this.spendResources(WORKER_CONFIG.cost);
    targetKeep.trainQueue.push('worker');
    sound.playSelect();
    this.emit('unitRecruited', { type: 'worker' });
    this.ui.showToast('Recruiting Worker...', 1100);
    this.ui.syncAll();
  }

  toggleAutoRepair() {
    this.autoRepairEnabled = !this.autoRepairEnabled;
    sound.playSelect();
    this.ui.showToast(`Auto-Repair ${this.autoRepairEnabled ? 'enabled' : 'disabled'}.`, 1300);
    this.uiDirty = true;
    this.ui.syncAll();
  }

  repairBuilding(b) {
    if (!b || !b.built || b.hp >= b.maxHp) return;
    if (b.repairRequested) {
      this.ui.showToast('Workers are already assigned to repair this.', 1200);
      return;
    }
    const cost = computeRepairCost(b);
    if (!this.canAfford(cost)) {
      sound.playError();
      this.ui.showToast('Not enough materials to order repair.');
      return;
    }
    this.spendResources(cost);
    b.repairRequested = true;
    const c = getBuildingCenter(b);
    spawnParticles(this.particles, c.x, c.y, 6, '#f2d98a', 24, 0.35, 2);
    spawnPopup(this.popups, c.x, c.y - 14, 'Repair ordered', '#f2d98a', 0.9);
    sound.playBuild();
    this.uiDirty = true;
    this.ui.syncAll();
  }

  demolishBuilding(b) {
    if (!b || b.type === 'keep') return;
    const def = BUILDING_DEFS[b.type];
    const remainingBuildings = this.buildings.filter((o) => o.id !== b.id);
    for (const r of ['wood', 'stone', 'gold']) {
      const refund = Math.round((def.cost[r] || 0) * 0.5);
      if (refund > 0) {
        ResourceManager.addAtomic(this.resources, remainingBuildings, r, refund);
      }
    }
    for (let i = 0; i < this.workers.length; i++) {
      if (this.workers[i].taskBuildingId === b.id) {
        releaseWorkerTask(this.workers[i], this.world);
      }
    }
    WorkplaceManager.clearBuildingWorkers(this, b.id);
    ReservationSystem.releaseBuilding(this.world, b.id);
    const c = getBuildingCenter(b);
    spawnParticles(this.particles, c.x, c.y, 12, '#a19380', 40, 0.5, 2);
    spawnPopup(this.popups, c.x, c.y - 12, 'Removed', '#e5c17d', 0.8);
    this.buildings = remainingBuildings;
    NavigationSystem.invalidate(this.world);
    this.selectedBuildingId = null;
    sound.playChop();
    this.ui.syncAll();
  }

  triggerRaidNow() {
    if (this.units.some((u) => u.team === 'enemy' && u.hp > 0)) {
      this.ui.showToast('Raiders are already attacking!');
      return;
    }
    this.waveTimer = 0.1;
  }

  spawnWave(waveIdx) {
    const diffDef = this.getDifficultyDef();
    let composition;
    let label;
    if (waveIdx <= RAID_WAVES.length) {
      const def = RAID_WAVES[waveIdx - 1];
      composition = def.enemies;
      label = def.label;
    } else {
      composition = [
        { type: 'raider', count: 5 + waveIdx },
        { type: 'bandit_archer', count: 2 + Math.floor(waveIdx * 0.6) },
      ];
      label = `Siege Wave ${waveIdx}`;
    }

    let spawnCount = 0;
    for (const group of composition) {
      const scaledCount = Math.max(1, Math.round(group.count * diffDef.waveSizeMult));
      for (let i = 0; i < scaledCount; i++) {
        const pt = this.world.getRaidSpawnPoint(waveIdx - 1, spawnCount * 0.37);
        this.units.push(createUnit(group.type, pt.x, pt.y, diffDef));
        spawnCount++;
      }
    }

    this.waveActive = true;
    sound.playHorn();
    this.emit('waveSpawned', { waveNumber: waveIdx });
    this.ui.showToast(`Wave ${waveIdx}: ${label} approaching!`, 3200);
    this.ui.syncWaveBanner();
  }

  updateGame(rawDt) {
    const dt = rawDt * (this.isTitleMode ? 1 : this.gameSpeed);
    this.time += dt;
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - rawDt);

    // Smooth 360° camera rotation & pitch damping (gentle orbit showcase on title screen)
    if (this.isTitleMode) {
      this.camera.targetYaw = (this.camera.targetYaw || 0) + rawDt * 0.14;
      this.camera.targetPitch = 0.62;
    }
    const camBlend = 1 - Math.exp(-10 * rawDt);
    this.camera.yaw = (this.camera.yaw || 0) + ((this.camera.targetYaw || 0) - (this.camera.yaw || 0)) * camBlend;
    this.camera.pitch = (this.camera.pitch ?? 0.78) + ((this.camera.targetPitch ?? 0.78) - (this.camera.pitch ?? 0.78)) * camBlend;

    // Keep camera panning snappy at real-time speed
    this.input.update(rawDt);
    this.world.update(dt);
    updateBuildings(this, dt);
    if (this.economy) this.economy.update(this, dt);
    UnitManager.update(this, dt);
    updateEffects(this.particles, this.popups, this.ripples, dt, this.corpses);

    // Update falling/tumbling building collapse rubble debris
    if (this.collapses && this.collapses.length > 0) {
      for (let i = this.collapses.length - 1; i >= 0; i--) {
        const col = this.collapses[i];
        col.life -= dt;
        if (col.life <= 0) {
          this.collapses.splice(i, 1);
          continue;
        }
        for (let p = 0; p < col.pieces.length; p++) {
          const pc = col.pieces[p];
          if (pc.z > 0 || pc.vz > 0) {
            pc.x += pc.vx * dt;
            pc.y += pc.vy * dt;
            pc.z += pc.vz * dt;
            pc.vz -= 120 * dt;
            pc.rot += pc.vrot * dt;
            if (pc.z <= 0) {
              pc.z = 0;
              pc.vz *= -0.28;
              pc.vx *= 0.45;
              pc.vy *= 0.45;
              pc.vrot *= 0.35;
              if (Math.abs(pc.vz) < 8) pc.vz = 0;
            }
          }
        }
      }
    }

    if (this.isTitleMode) return;

    // Check defeat conditions (King fallen OR Keep destroyed)
    const kingAlive = this.units.some((u) => u.type === 'king' && u.hp > 0);
    if (!kingAlive || this.kingFallen) {
      this.kingFallen = true;
      this.defeatReason = 'KING_FALLEN';
      this.state = 'GAME_OVER';
      sound.playDefeat();
      this.ui.showModal('GAME_OVER');
      return;
    }
    const keep = this.buildings.find((b) => b.type === 'keep');
    if (!keep || keep.hp <= 0) {
      this.defeatReason = 'KEEP_FALLEN';
      this.state = 'GAME_OVER';
      sound.playDefeat();
      this.ui.showModal('GAME_OVER');
      return;
    }

    // Raid Wave State Machine
    const enemiesAlive = this.units.some((u) => u.team === 'enemy' && u.hp > 0);
    if (this.waveActive) {
      if (!enemiesAlive) {
        this.waveActive = false;
        const reward = 45 + this.waveNumber * 20;
        const added = ResourceManager.addAtomic(this.resources, this.buildings, 'gold', reward, (k, t) =>
          this.markResourceFlash(k, t)
        );
        if (this.economy && added > 0) this.economy.recordFlow('gold', added, 0);
        sound.playCoin();
        this.emit('waveCleared', { waveNumber: this.waveNumber });
        this.notify(`Wave ${this.waveNumber} cleared! +${reward} Gold`, 'good', 2800);

        if (this.waveNumber >= RAID_WAVES.length && !this.endlessMode && !this.victoryShown) {
          this.victoryShown = true;
          this.state = 'VICTORY';
          sound.playVictory();
          this.ui.showModal('VICTORY');
          return;
        }
        this.waveNumber++;
        const baseDelay = this.waveNumber <= RAID_WAVES.length ? RAID_WAVES[this.waveNumber - 1].delay : 46;
        this.waveTimer = Math.round(baseDelay * this.getDifficultyDef().waveDelayMult);
        this.saveGame(true);
      }
    } else if (this.waveTimer > 0) {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) {
        this.waveTimer = 0;
        this.spawnWave(this.waveNumber);
      }
    }

    // Throttle DOM HUD updates for mobile performance
    this.uiSyncTimer += rawDt;
    if (this.uiDirty || this.uiSyncTimer >= 0.35) {
      const wasDirty = this.uiDirty;
      this.uiSyncTimer = 0;
      this.uiDirty = false;
      this.ui.syncResources();
      this.ui.syncWaveBanner();
      const hasSelection =
        this.selectedBuildingId || this.selectedWorkerId || this.selectedDeposit || this.units.some((u) => u.selected);
      if (wasDirty && hasSelection && !this.ui.activeSheet) {
        this.ui.renderSelectionPanel();
      } else if (!this.ui.activeSheet && this.commandMode === COMMAND_MODES.NORMAL && hasSelection) {
        this.ui.updateSelectionBarsOnly();
      }
      if (this.ui.activeSheet === 'map') {
        this.ui.renderMinimap();
      } else if (wasDirty && this.ui.activeSheet) {
        const scroller = this.ui.el.sheetBody.querySelector('.card-scroller');
        const scrollLeft = scroller ? scroller.scrollLeft : 0;
        this.ui.renderSheetContent();
        const nextScroller = this.ui.el.sheetBody.querySelector('.card-scroller');
        if (nextScroller) nextScroller.scrollLeft = scrollLeft;
      }
    }
  }

  startLoop() {
    this.lastFrameTime = performance.now();
    const tick = (now) => {
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      // Clamp dt to protect physics after tab switches
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      if (!this.pausedByHidden && (this.state === 'PLAYING' || this.isTitleMode)) {
        this.updateGame(dt);
      }
      this.renderer.render(this);
      if (this.renderer.isSoftwareGl && typeof this.renderer.afterDraw === 'function') {
        this.renderer.afterDraw(() => tick(performance.now()));
      } else {
        requestAnimationFrame(tick);
      }
    };
    requestAnimationFrame(tick);
  }
}
