// Crownhold — Contextual, Icon-First Medieval RTS UI Orchestrator
// Coordinates minimal persistent HUD, ContextMenu, SelectionPanel, BuildingMenu,
// ManagementPanels, NotificationManager, CommandModeIndicator, SettingsPanel, and PauseMenu.

import { COMMAND_MODES } from './config.js';
import { ResourceBar } from './ui/ResourceBar.js';
import { BuildingMenu } from './ui/BuildingMenu.js';
import { SelectionPanel } from './ui/SelectionPanel.js';
import { ContextMenu } from './ui/ContextMenu.js';
import { ManagementPanels } from './ui/ManagementPanels.js';
import {
  CommandModeIndicator,
  NotificationManager,
  PauseMenu,
  SettingsPanel,
} from './ui/Overlays.js';
import { WelcomeScreen } from './ui/WelcomeScreen.js';
import { getInfoDetails, InfoModal } from './ui/InfoModal.js';
import { TooltipController } from './ui/Tooltip.js';
import { applyDocumentDirection, applyStaticTranslations, t } from './i18n.js';
import { TutorialOverlay } from './assistance/TutorialOverlay.js';
import { TutorialManager } from './assistance/TutorialManager.js';
import { AdvisorPanel } from './assistance/AdvisorPanel.js';
import { AdvisorManager } from './assistance/AdvisorManager.js';

export class UIController {
  constructor(game, sprites) {
    this.game = game;
    this.sprites = sprites;
    this.activeSheet = null;

    this.el = {
      hudTop: document.getElementById('hud-top'),
      hudBottom: document.getElementById('hud-bottom'),
      cameraControls: document.getElementById('camera-controls'),
      titleOverlay: document.getElementById('title-overlay'),
      raidBanner: document.getElementById('raid-banner'),
      raidBannerText: document.getElementById('raid-banner-text'),
      notifStack: document.getElementById('notif-stack'),
      placementBar: document.getElementById('placement-bar'),
      placementIcon: document.getElementById('placement-icon'),
      placementTitle: document.getElementById('placement-title'),
      placementHint: document.getElementById('placement-hint'),
      btnRotatePlace: document.getElementById('btn-rotate-place'),
      btnConfirmPlace: document.getElementById('btn-confirm-place'),
      contextMenu: document.getElementById('context-menu'),
      selectionPanel: document.getElementById('selection-panel'),
      bottomSheet: document.getElementById('bottom-sheet'),
      sheetIcon: document.getElementById('sheet-icon'),
      sheetTitle: document.getElementById('sheet-title'),
      sheetBody: document.getElementById('sheet-body'),
      stateModal: document.getElementById('state-modal'),
      infoModal: document.getElementById('info-modal'),
      modalTitle: document.getElementById('modal-title'),
      modalMessage: document.getElementById('modal-message'),
      modalStats: document.getElementById('modal-stats'),
      modalActions: document.getElementById('modal-actions'),
      resWood: document.getElementById('res-wood'),
      resStone: document.getElementById('res-stone'),
      resFood: document.getElementById('res-food'),
      resGold: document.getElementById('res-gold'),
      resPop: document.getElementById('res-pop'),
      btnSpeed: document.getElementById('btn-speed'),
      btnPause: document.getElementById('btn-pause'),
      badgeKingdom: document.getElementById('badge-kingdom'),
      badgeWorkers: document.getElementById('badge-workers'),
      badgeArmy: document.getElementById('badge-army'),
    };

    // Component instances
    this.resourceBar = new ResourceBar(game, sprites, {
      resWood: this.el.resWood,
      resStone: this.el.resStone,
      resFood: this.el.resFood,
      resGold: this.el.resGold,
      resPop: this.el.resPop,
      btnSpeed: this.el.btnSpeed,
    });
    this.buildingMenu = new BuildingMenu(game, sprites);
    this.selectionPanel = new SelectionPanel(game, sprites, this.el.selectionPanel);
    this.contextMenu = new ContextMenu(game, sprites, this.el.contextMenu);
    this.managementPanels = new ManagementPanels(game, sprites);
    this.notifications = new NotificationManager(this.el.notifStack);
    this.commandModeIndicator = new CommandModeIndicator(game, sprites, {
      bar: this.el.placementBar,
      icon: this.el.placementIcon,
      title: this.el.placementTitle,
      hint: this.el.placementHint,
    });
    this.settingsPanel = new SettingsPanel(game, sprites);
    this.pauseMenu = new PauseMenu(
      game,
      sprites,
      {
        modal: this.el.stateModal,
        title: this.el.modalTitle,
        message: this.el.modalMessage,
        stats: this.el.modalStats,
        actions: this.el.modalActions,
      },
      this.settingsPanel
    );
    this.welcomeScreen = new WelcomeScreen(game, sprites, this.el.titleOverlay, this.settingsPanel);
    this.infoModal = new InfoModal(this.el.infoModal, sprites);
    this.tooltips = new TooltipController();

    // First-Time Interactive Tutorial + Persistent Kingdom Advisor
    const tutRoot = document.getElementById('tutorial-overlay');
    const advRoot = document.getElementById('advisor-panel');
    if (game.assistanceSettings) {
      this.tutorial = new TutorialManager(game, game.assistanceSettings, null);
      this.tutorialOverlay = new TutorialOverlay(this.tutorial, sprites, tutRoot);
      this.tutorial.overlay = this.tutorialOverlay;
      this.tutorial.bindEvents();
      game.tutorial = this.tutorial;

      this.advisor = new AdvisorManager(game, game.assistanceSettings, null);
      this.advisorPanel = new AdvisorPanel(this.advisor, sprites, advRoot);
      this.advisor.panel = this.advisorPanel;
      this.advisor.bindEvents();
      game.advisor = this.advisor;
    }

    applyDocumentDirection();
    applyStaticTranslations();
    this.hydrateStaticIcons();
    this.bindEvents();
  }

  hydrateStaticIcons() {
    document.querySelectorAll('[data-icon]').forEach((img) => {
      const key = img.getAttribute('data-icon');
      if (this.sprites.icons[key]) img.src = this.sprites.icons[key];
    });
    this.updateTopButtons();
  }

  updateTopButtons() {
    if (this.el.btnPause) {
      this.el.btnPause.innerHTML = `<img class="pixel-img" src="${
        this.game.state === 'PAUSED' ? this.sprites.icons.play : this.sprites.icons.pause
      }" alt="" />`;
      const lbl = this.game.state === 'PAUSED' ? t('resume') : t('pause');
      this.el.btnPause.setAttribute('data-tooltip', lbl);
      this.el.btnPause.setAttribute('aria-label', lbl);
    }
    if (this.el.btnSpeed) {
      const spd = this.game.gameSpeed;
      const key = spd >= 2 ? 'speed3' : spd > 1 ? 'speed2' : 'speed1';
      this.el.btnSpeed.innerHTML = `<img class="pixel-img" src="${this.sprites.icons[key]}" alt="" />`;
      this.el.btnSpeed.setAttribute('data-tooltip', `${t('speed')} ${spd}x`);
      this.el.btnSpeed.setAttribute('aria-label', `${t('speed')} ${spd}x`);
      this.el.btnSpeed.classList.toggle('is-fast', spd > 1);
    }
  }

  applyLanguage() {
    applyDocumentDirection();
    applyStaticTranslations();
    if (this.tooltips) this.tooltips.hide();
    if (this.welcomeScreen && this.welcomeScreen.isVisible) {
      this.welcomeScreen.render();
    }
    if (this.el.stateModal && !this.el.stateModal.classList.contains('is-hidden')) {
      if (this.pauseMenu.subView === 'settings') this.pauseMenu.renderPauseSettings();
      else if (this.pauseMenu.subView === 'help') this.pauseMenu.renderPauseHelp();
      else this.pauseMenu.show(this.game.state === 'VICTORY' || this.game.state === 'GAME_OVER' ? this.game.state : 'PAUSED');
    }
    if (this.el.infoModal && !this.el.infoModal.classList.contains('is-hidden')) {
      this.infoModal.hide();
    }
    if (this.tutorialOverlay) this.tutorialOverlay.render();
    if (this.advisorPanel) this.advisorPanel.render();
    if (this.contextMenu) this.contextMenu.refreshPosition();
    this.syncAll();
  }

  bindEvents() {
    document.addEventListener('click', (event) => {
      const button = event.target.closest('[data-info-kind][data-info-id]');
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      const info = getInfoDetails(button.dataset.infoKind, button.dataset.infoId);
      if (info) this.infoModal.show(info);
    }, true);

    if (this.el.btnSpeed) this.el.btnSpeed.addEventListener('click', () => this.game.cycleGameSpeed());
    if (this.el.btnPause) this.el.btnPause.addEventListener('click', () => this.game.togglePause());

    document.querySelectorAll('.res-item[data-res]').forEach((item) => {
      item.addEventListener('click', () => {
        if (typeof this.game.emit === 'function') {
          this.game.emit('resourceInspected', { resource: item.getAttribute('data-res') });
        }
        this.toggleSheet('kingdom');
      });
    });

    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => this.toggleSheet(btn.getAttribute('data-tab')));
    });

    const zoomIn = document.getElementById('btn-zoom-in');
    const zoomOut = document.getElementById('btn-zoom-out');
    const centerKeep = document.getElementById('btn-center-keep');
    const rotLeft = document.getElementById('btn-rotate-left');
    const rotRight = document.getElementById('btn-rotate-right');
    const resetAngle = document.getElementById('btn-reset-angle');
    const cancelPlace = document.getElementById('btn-cancel-place');
    const closeSheet = document.getElementById('btn-close-sheet');

    if (zoomIn) zoomIn.addEventListener('click', () => this.game.setZoom(this.game.camera.zoom * 1.22));
    if (zoomOut) zoomOut.addEventListener('click', () => this.game.setZoom(this.game.camera.zoom * 0.82));
    if (centerKeep) centerKeep.addEventListener('click', () => this.game.centerOnKeep());
    if (rotLeft) rotLeft.addEventListener('click', () => this.game.rotateCameraBy(Math.PI * 0.25, 0));
    if (rotRight) rotRight.addEventListener('click', () => this.game.rotateCameraBy(-Math.PI * 0.25, 0));
    if (resetAngle) resetAngle.addEventListener('click', () => this.game.resetCameraAngle());
    if (cancelPlace) cancelPlace.addEventListener('click', () => this.game.cancelAction());
    if (this.el.btnRotatePlace) this.el.btnRotatePlace.addEventListener('click', () => this.game.rotatePlacementVariant());
    if (this.el.btnConfirmPlace) this.el.btnConfirmPlace.addEventListener('click', () => this.game.confirmPlacement());
    if (closeSheet) closeSheet.addEventListener('click', () => this.closeSheet());

    const refreshFloatingUI = () => {
      if (this.tooltips) this.tooltips.hide();
      if (this.contextMenu) this.contextMenu.refreshPosition();
      if (this.tutorialOverlay) this.tutorialOverlay.updateSpotlight();
    };
    window.addEventListener('resize', refreshFloatingUI);
    window.addEventListener('orientationchange', () => {
      refreshFloatingUI();
      setTimeout(refreshFloatingUI, 120);
    });
  }

  showPlayingHUD() {
    this.welcomeScreen.hide();
    this.el.hudTop.classList.remove('is-hidden');
    this.el.cameraControls.classList.remove('is-hidden');
    this.el.raidBanner.classList.remove('is-hidden');
    this.syncAll();
    this.updateDockVisibility();
  }

  hasContextualSelection() {
    const g = this.game;
    if (!g) return false;
    if (g.selectedBuildingId && g.buildings.some((b) => b.id === g.selectedBuildingId && b.hp > 0)) return true;
    if (g.selectedWorkerId && g.workers.some((w) => w.id === g.selectedWorkerId)) return true;
    if (g.selectedDeposit) return true;
    if (g.units.some((u) => u.selected && u.hp > 0)) return true;
    return false;
  }

  updateDockVisibility() {
    if (!this.el.hudBottom) return;
    const g = this.game;
    const hideForContext =
      !g ||
      g.isTitleMode ||
      this.activeSheet !== null ||
      g.commandMode !== COMMAND_MODES.NORMAL ||
      this.contextMenu.isOpen() ||
      this.hasContextualSelection();
    this.el.hudBottom.classList.toggle('is-hidden', hideForContext);
  }

  showTitleScreen() {
    this.welcomeScreen.show();
    this.el.hudTop.classList.add('is-hidden');
    if (this.el.hudBottom) this.el.hudBottom.classList.add('is-hidden');
    this.el.cameraControls.classList.add('is-hidden');
    this.el.raidBanner.classList.add('is-hidden');
    this.el.selectionPanel.classList.add('is-hidden');
    this.el.placementBar.classList.add('is-hidden');
    this.el.bottomSheet.classList.add('is-hidden');
    this.contextMenu.close();
    this.notifications.clear();
    if (this.tutorialOverlay) this.tutorialOverlay.hide();
    if (this.advisorPanel) this.advisorPanel.hide();
  }

  showToast(text, duration = 2200, kind = 'info') {
    this.notifications.push(text, kind, duration);
  }

  flashResource(res, type) {
    this.resourceBar.flash(res, type);
  }

  openContextMenu(tx, ty) {
    this.closeSheet();
    this.contextMenu.open(tx, ty);
    this.updateDockVisibility();
  }

  closeContextMenu() {
    this.contextMenu.close();
    this.updateDockVisibility();
  }

  toggleSheet(tab) {
    this.game.unlockAudio();
    this.contextMenu.close();
    if (this.activeSheet === tab) {
      this.closeSheet();
      return;
    }
    this.game.cancelPlacementOnly();
    if (this.game.commandMode !== COMMAND_MODES.NORMAL) {
      this.game.setCommandMode(COMMAND_MODES.NORMAL);
    }
    this.activeSheet = tab;
    this.updateDockTabs();
    this.el.bottomSheet.classList.remove('is-hidden');
    this.selectionPanel.hide();
    this.renderSheetContent();
    this.updateDockVisibility();
    if (typeof this.game.emit === 'function') {
      this.game.emit('sheetOpened', { tab });
    }
  }

  closeSheet() {
    this.activeSheet = null;
    this.el.bottomSheet.classList.add('is-hidden');
    this.updateDockTabs();
    this.renderSelectionPanel();
    this.updateDockVisibility();
  }

  updateDockTabs() {
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-tab') === this.activeSheet);
    });
  }

  updateDockBadges() {
    const g = this.game;
    if (this.el.badgeWorkers) {
      const idle = g.workers.filter((w) => !w.workplaceId && w.state === 'IDLE').length;
      this.el.badgeWorkers.textContent = idle > 0 ? String(idle) : '';
      this.el.badgeWorkers.classList.toggle('is-hidden', idle <= 0);
    }
    if (this.el.badgeArmy) {
      const enemies = g.units.filter((u) => u.team === 'enemy' && u.hp > 0).length;
      this.el.badgeArmy.textContent = enemies > 0 ? String(enemies) : '';
      this.el.badgeArmy.classList.toggle('is-hidden', enemies <= 0);
      this.el.badgeArmy.classList.toggle('is-alert', enemies > 0);
    }
    if (this.el.badgeKingdom) {
      const warnCount = g.economy ? g.economy.getSnapshot(g).warnings.length : 0;
      this.el.badgeKingdom.textContent = warnCount > 0 ? String(warnCount) : '';
      this.el.badgeKingdom.classList.toggle('is-hidden', warnCount <= 0);
      this.el.badgeKingdom.classList.toggle('is-warn', warnCount > 0);
    }
  }

  renderSheetContent() {
    if (!this.activeSheet) return;
    const close = () => this.closeSheet();
    const rerender = () => this.renderSheetContent();
    const ic = this.sprites.icons;

    const iconMap = {
      build: ic.house,
      army: ic.attack,
      workers: ic.worker,
      kingdom: ic.crown,
      map: ic.map,
      settings: ic.settings,
    };
    if (this.el.sheetIcon && iconMap[this.activeSheet]) {
      this.el.sheetIcon.src = iconMap[this.activeSheet];
    }

    switch (this.activeSheet) {
      case 'build':
        this.el.sheetTitle.textContent = t('build');
        this.buildingMenu.render(this.el.sheetBody, rerender);
        break;
      case 'army':
        this.el.sheetTitle.textContent = t('army');
        this.managementPanels.renderArmy(this.el.sheetBody, close, rerender);
        break;
      case 'workers':
        this.el.sheetTitle.textContent = t('workers');
        this.managementPanels.renderWorkers(this.el.sheetBody, close, rerender);
        break;
      case 'kingdom':
        this.el.sheetTitle.textContent = t('economy');
        this.managementPanels.renderKingdom(this.el.sheetBody, close, rerender);
        break;
      case 'map':
        this.el.sheetTitle.textContent = t('map');
        this.managementPanels.renderMap(this.el.sheetBody, close);
        break;
      case 'settings':
        this.el.sheetTitle.textContent = t('settings');
        this.settingsPanel.render(this.el.sheetBody, rerender);
        break;
    }
  }

  renderMinimap() {
    const mini = document.getElementById('minimap-canvas');
    if (mini) this.game.renderer.renderMinimap(mini, this.game);
  }

  renderCommandModeBar() {
    this.commandModeIndicator.render();
    this.updateDockVisibility();
  }

  renderPlacementBar() {
    this.renderCommandModeBar();
  }

  renderSelectionPanel() {
    if (this.activeSheet || this.game.commandMode !== COMMAND_MODES.NORMAL || this.game.isTitleMode) {
      this.selectionPanel.hide();
      this.updateDockVisibility();
      return;
    }
    this.selectionPanel.render();
    this.updateDockVisibility();
  }

  updateSelectionBarsOnly() {
    if (this.activeSheet || this.game.commandMode !== COMMAND_MODES.NORMAL || this.game.isTitleMode) {
      return;
    }
    this.selectionPanel.updateBarsOnly();
  }

  syncResources() {
    this.resourceBar.sync();
    if (this.contextMenu.isOpen()) {
      this.contextMenu.render();
    }
  }

  syncWaveBanner() {
    const g = this.game;
    const enemiesAlive = g.units.filter((u) => u.team === 'enemy' && u.hp > 0).length;
    if (enemiesAlive > 0) {
      this.el.raidBanner.classList.add('is-active');
      this.el.raidBannerText.textContent = `${enemiesAlive}`;
    } else if (g.waveTimer > 0) {
      this.el.raidBanner.classList.remove('is-active');
      this.el.raidBannerText.textContent = `${Math.ceil(g.waveTimer)}${t('secShort')}`;
    } else {
      this.el.raidBanner.classList.remove('is-active');
      this.el.raidBannerText.textContent = `${t('wavePrefix')}${g.waveNumber}`;
    }
  }

  showModal(type) {
    this.contextMenu.close();
    this.pauseMenu.show(type);
    if (this.tutorialOverlay) this.tutorialOverlay.render();
    if (this.advisorPanel) this.advisorPanel.render();
    this.updateDockVisibility();
  }

  hideModal() {
    this.pauseMenu.hide();
    if (this.tutorialOverlay) this.tutorialOverlay.render();
    if (this.advisorPanel) this.advisorPanel.render();
    this.updateDockVisibility();
  }

  syncAll() {
    this.syncResources();
    this.syncWaveBanner();
    this.updateDockBadges();
    this.renderCommandModeBar();
    this.renderSelectionPanel();
    this.updateTopButtons();
    if (this.activeSheet) this.renderSheetContent();
    if (this.tutorialOverlay) this.tutorialOverlay.updateSpotlight();
    if (this.advisorPanel) this.advisorPanel.render();
    this.updateDockVisibility();
  }
}
