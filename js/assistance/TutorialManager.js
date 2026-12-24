// Crownhold — Event-Driven Interactive Tutorial Manager
// Subscribes to CrownholdGame events, recognizes pre-completed actions,
// supports pause/resume/skip/restart, and persists progress separately from saves.

import { createTutorialSteps } from './TutorialSteps.js';
import { TUTORIAL_STATUS } from './AssistanceSettings.js';
import { t } from '../i18n.js';

export class TutorialManager {
  constructor(game, assistanceSettings, overlay = null) {
    this.game = game;
    this.settings = assistanceSettings;
    this.overlay = overlay;
    this.steps = createTutorialSteps();

    this.active = false;
    this.paused = false;
    this.stepIndex = 0;
    this.unsubscribers = [];
    this.history = this.createEmptyHistory();
    this.worldHighlight = null;
    this.onChange = null;
  }

  createEmptyHistory() {
    return {
      inspectedResource: false,
      selectedDeposit: false,
      builtWoodcutter: false,
      selectedWorker: false,
      assignedWorker: false,
      openedWorkers: false,
      deliveredResource: false,
      exploredEconomy: false,
      builtQuarryOrMine: false,
      exploredKingdom: false,
      builtHouse: false,
      tradedResource: false,
      selectedSoldier: false,
      commandedSoldier: false,
    };
  }

  bindEvents() {
    this.unbindEvents();
    if (!this.game || typeof this.game.on !== 'function') return;

    const sub = (name, fn) => {
      const off = this.game.on(name, fn);
      if (typeof off === 'function') this.unsubscribers.push(off);
    };

    sub('gameStarted', () => this.handleCampaignStart());
    sub('gameLoaded', () => this.handleLoadedGame());
    sub('returnedToMenu', () => this.hideTemporary());

    sub('resourceInspected', () => {
      this.history.inspectedResource = true;
      this.checkProgress();
    });
    sub('depositSelected', (payload) => {
      this.history.selectedDeposit = true;
      if (payload && (payload.resource === 'stone' || payload.resource === 'gold')) {
        this.history.exploredEconomy = true;
      }
      this.checkProgress();
    });
    sub('sheetOpened', (payload) => {
      const tab = payload && payload.tab;
      if (tab === 'workers') this.history.openedWorkers = true;
      if (tab === 'kingdom') {
        this.history.inspectedResource = true;
        this.history.exploredKingdom = true;
      }
      if (tab === 'build' && this.getCurrentStep()?.id === 'expand_economy') {
        this.history.exploredEconomy = true;
      }
      this.checkProgress();
    });
    sub('buildingPlaced', (payload) => {
      const b = payload && payload.building;
      if (!b) return;
      if (b.type === 'woodcutter') this.history.builtWoodcutter = true;
      if (b.type === 'quarry' || b.type === 'gold_mine') this.history.builtQuarryOrMine = true;
      if (b.type === 'house') this.history.builtHouse = true;
      if (b.type === 'market') this.history.exploredKingdom = true;
      this.checkProgress();
    });
    sub('buildingSelected', (payload) => {
      const b = payload && payload.building;
      if (!b) return;
      if (b.type === 'quarry' || b.type === 'gold_mine') this.history.exploredEconomy = true;
      if (b.type === 'market') this.history.exploredKingdom = true;
      this.checkProgress();
    });
    sub('workerSelected', () => {
      this.history.selectedWorker = true;
      this.checkProgress();
    });
    sub('workerAssigned', () => {
      this.history.assignedWorker = true;
      this.checkProgress();
    });
    sub('resourceDelivered', () => {
      this.history.deliveredResource = true;
      this.checkProgress();
    });
    sub('tradeExecuted', () => {
      this.history.tradedResource = true;
      this.history.exploredKingdom = true;
      this.checkProgress();
    });
    sub('soldierSelected', () => {
      this.history.selectedSoldier = true;
      this.checkProgress();
    });
    sub('soldierCommanded', () => {
      this.history.commandedSoldier = true;
      this.checkProgress();
    });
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
  }

  destroy() {
    this.unbindEvents();
    this.active = false;
    this.worldHighlight = null;
    if (this.overlay) this.overlay.hide();
  }

  handleCampaignStart() {
    this.history = this.createEmptyHistory();
    if (this.settings.shouldAutoLaunchTutorial()) {
      const savedIdx = Math.min(this.steps.length - 1, Math.max(0, this.settings.get('tutorialStepIndex') || 0));
      const wasPaused = this.settings.get('tutorialStatus') === TUTORIAL_STATUS.PAUSED;
      this.start(savedIdx, wasPaused);
    } else {
      this.active = false;
      this.paused = false;
      this.worldHighlight = null;
      this.notifyUI();
      if (this.game && typeof this.game.emit === 'function') {
        this.game.emit('tutorialNotRunning', { status: this.settings.get('tutorialStatus') });
      }
    }
  }

  handleLoadedGame() {
    if (this.settings.shouldAutoLaunchTutorial()) {
      const savedIdx = Math.min(this.steps.length - 1, Math.max(0, this.settings.get('tutorialStepIndex') || 0));
      const wasPaused = this.settings.get('tutorialStatus') === TUTORIAL_STATUS.PAUSED;
      this.start(savedIdx, wasPaused);
    } else {
      this.active = false;
      this.paused = false;
      this.worldHighlight = null;
      this.notifyUI();
      if (this.game && typeof this.game.emit === 'function') {
        this.game.emit('tutorialNotRunning', { status: this.settings.get('tutorialStatus') });
      }
    }
  }

  hideTemporary() {
    this.active = false;
    this.worldHighlight = null;
    if (this.overlay) this.overlay.hide();
    if (this.onChange) this.onChange();
  }

  start(stepIndex = 0, startPaused = false) {
    this.active = true;
    this.paused = Boolean(startPaused);
    this.stepIndex = Math.max(0, Math.min(this.steps.length - 1, stepIndex));
    this.settings.update({
      tutorialStatus: this.paused ? TUTORIAL_STATUS.PAUSED : TUTORIAL_STATUS.ACTIVE,
      tutorialStepIndex: this.stepIndex,
      advisorActivated: false,
    });
    if (!this.paused) {
      this.advancePastCompletedSteps();
    }
    this.refreshWorldHighlight();
    this.notifyUI();
    if (this.game && typeof this.game.emit === 'function') {
      this.game.emit('tutorialStateChanged', { status: this.settings.get('tutorialStatus') });
    }
  }

  restart() {
    this.history = this.createEmptyHistory();
    this.settings.resetTutorialProgress();
    if (this.game && !this.game.isTitleMode) {
      this.start(0, false);
      if (typeof this.game.emit === 'function') {
        this.game.emit('tutorialRestarted');
      }
      if (typeof this.game.notify === 'function') {
        this.game.notify(t('tut_msgRestarted'), 'info', 2000);
      }
    } else {
      this.notifyUI();
    }
  }

  skip() {
    this.active = false;
    this.paused = false;
    this.worldHighlight = null;
    this.settings.update({
      tutorialStatus: TUTORIAL_STATUS.SKIPPED,
    });
    if (this.game && typeof this.game.emit === 'function') {
      this.game.emit('tutorialFinished', { status: TUTORIAL_STATUS.SKIPPED });
    }
    if (this.game && typeof this.game.notify === 'function') {
      this.game.notify(t('tut_msgSkipped'), 'info', 2400);
    }
    this.notifyUI();
  }

  pause() {
    if (!this.active) return;
    this.paused = true;
    this.settings.update({
      tutorialStatus: TUTORIAL_STATUS.PAUSED,
      advisorActivated: false,
    });
    this.worldHighlight = null;
    this.notifyUI();
    if (this.game && typeof this.game.emit === 'function') {
      this.game.emit('tutorialStateChanged', { status: TUTORIAL_STATUS.PAUSED });
    }
  }

  resume() {
    if (!this.active) return;
    this.paused = false;
    this.settings.update({
      tutorialStatus: TUTORIAL_STATUS.ACTIVE,
      advisorActivated: false,
    });
    this.advancePastCompletedSteps();
    this.refreshWorldHighlight();
    this.notifyUI();
    if (this.game && typeof this.game.emit === 'function') {
      this.game.emit('tutorialStateChanged', { status: TUTORIAL_STATUS.ACTIVE });
    }
  }

  completeTutorial() {
    this.active = false;
    this.paused = false;
    this.worldHighlight = null;
    this.stepIndex = this.steps.length - 1;
    this.settings.update({
      tutorialStatus: TUTORIAL_STATUS.COMPLETED,
      tutorialStepIndex: this.stepIndex,
    });
    if (this.game && typeof this.game.emit === 'function') {
      this.game.emit('tutorialFinished', { status: TUTORIAL_STATUS.COMPLETED });
    }
    if (this.game && typeof this.game.notify === 'function') {
      this.game.notify(t('tut_msgCompleted'), 'good', 2800);
    }
    this.notifyUI();
  }

  continueStep() {
    if (!this.active || this.paused) return;
    const step = this.getCurrentStep();
    if (!step) return;
    // Strict rule: never advance an action step simply by clicking Continue
    if (step.mode !== 'continue') return;

    if (this.stepIndex >= this.steps.length - 1) {
      this.completeTutorial();
      return;
    }

    this.stepIndex++;
    this.settings.set('tutorialStepIndex', this.stepIndex);
    this.advancePastCompletedSteps();
    this.refreshWorldHighlight();
    this.notifyUI();
  }

  advancePastCompletedSteps() {
    let guard = 0;
    while (this.active && guard < this.steps.length) {
      guard++;
      const step = this.getCurrentStep();
      if (!step) break;
      if (step.mode === 'action' && typeof step.isSatisfied === 'function' && step.isSatisfied(this.game, this.history)) {
        if (this.stepIndex >= this.steps.length - 1) {
          this.completeTutorial();
          break;
        }
        this.stepIndex++;
        this.settings.set('tutorialStepIndex', this.stepIndex);
      } else {
        break;
      }
    }
  }

  checkProgress() {
    if (!this.active || this.paused) return;
    const prevIdx = this.stepIndex;
    this.advancePastCompletedSteps();
    if (this.stepIndex !== prevIdx || !this.active) {
      this.refreshWorldHighlight();
      this.notifyUI();
    }
  }

  getCurrentStep() {
    return this.steps[this.stepIndex] || null;
  }

  getProgressText() {
    return `${this.stepIndex + 1}/${this.steps.length}`;
  }

  refreshWorldHighlight() {
    if (!this.active || this.paused) {
      this.worldHighlight = null;
      return;
    }
    const step = this.getCurrentStep();
    if (!step || typeof step.getWorldTarget !== 'function') {
      this.worldHighlight = null;
      return;
    }
    this.worldHighlight = step.getWorldTarget(this.game);
  }

  locateCurrentTarget() {
    this.refreshWorldHighlight();
    const target = this.worldHighlight;
    if (!target || !this.game || !this.game.camera) return;
    this.game.camera.x = target.x;
    this.game.camera.y = target.y;
    if (typeof this.game.clampCamera === 'function') this.game.clampCamera();
  }

  getWorldHighlight() {
    if (!this.active || this.paused) return null;
    if (!this.worldHighlight) this.refreshWorldHighlight();
    return this.worldHighlight;
  }

  notifyUI() {
    if (this.overlay) this.overlay.render();
    if (typeof this.onChange === 'function') this.onChange();
  }
}
