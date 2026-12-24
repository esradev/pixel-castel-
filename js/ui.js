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

export class UIController {
  constructor(game, sprites) {
    this.game = game;
    this.sprites = sprites;
    this.activeSheet = null;

    this.el = {
      hudTop: document.getElementById('hud-top'),
      cameraControls: document.getElementById('camera-controls'),
      titleOverlay: document.getElementById('title-overlay'),
      raidBanner: document.getElementById('raid-banner'),
      raidBannerText: document.getElementById('raid-banner-text'),
      notifStack: document.getElementById('notif-stack'),
      placementBar: document.getElementById('placement-bar'),
      placementIcon: document.getElementById('placement-icon'),
      placementTitle: document.getElementById('placement-title'),
      placementHint: document.getElementById('placement-hint'),
      contextMenu: document.getElementById('context-menu'),
      selectionPanel: document.getElementById('selection-panel'),
      bottomSheet: document.getElementById('bottom-sheet'),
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
      btnQuickBuild: document.getElementById('btn-quick-build'),
      btnQuickMap: document.getElementById('btn-quick-map'),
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
    }
    if (this.el.btnSpeed) {
      this.el.btnSpeed.textContent = `${this.game.gameSpeed}x`;
      this.el.btnSpeed.classList.toggle('is-fast', this.game.gameSpeed > 1);
    }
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
      item.addEventListener('click', () => this.toggleSheet('kingdom'));
    });

    if (this.el.btnQuickBuild) {
      this.el.btnQuickBuild.addEventListener('click', () => this.toggleSheet('build'));
    }
    if (this.el.btnQuickMap) {
      this.el.btnQuickMap.addEventListener('click', () => this.toggleSheet('map'));
    }

    const zoomIn = document.getElementById('btn-zoom-in');
    const zoomOut = document.getElementById('btn-zoom-out');
    const centerKeep = document.getElementById('btn-center-keep');
    const cancelPlace = document.getElementById('btn-cancel-place');
    const closeSheet = document.getElementById('btn-close-sheet');

    if (zoomIn) zoomIn.addEventListener('click', () => this.game.setZoom(this.game.camera.zoom * 1.22));
    if (zoomOut) zoomOut.addEventListener('click', () => this.game.setZoom(this.game.camera.zoom * 0.82));
    if (centerKeep) centerKeep.addEventListener('click', () => this.game.centerOnKeep());
    if (cancelPlace) cancelPlace.addEventListener('click', () => this.game.cancelAction());
    if (closeSheet) closeSheet.addEventListener('click', () => this.closeSheet());

    window.addEventListener('resize', () => {
      this.contextMenu.refreshPosition();
    });
  }

  showPlayingHUD() {
    this.welcomeScreen.hide();
    this.el.hudTop.classList.remove('is-hidden');
    this.el.cameraControls.classList.remove('is-hidden');
    this.el.raidBanner.classList.remove('is-hidden');
    this.syncAll();
  }

  showTitleScreen() {
    this.welcomeScreen.show();
    this.el.hudTop.classList.add('is-hidden');
    this.el.cameraControls.classList.add('is-hidden');
    this.el.raidBanner.classList.add('is-hidden');
    this.el.selectionPanel.classList.add('is-hidden');
    this.el.placementBar.classList.add('is-hidden');
    this.el.bottomSheet.classList.add('is-hidden');
    this.contextMenu.close();
    this.notifications.clear();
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
  }

  closeContextMenu() {
    this.contextMenu.close();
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
  }

  closeSheet() {
    this.activeSheet = null;
    this.el.bottomSheet.classList.add('is-hidden');
    this.updateDockTabs();
    this.renderSelectionPanel();
  }

  updateDockTabs() {
    if (this.el.btnQuickBuild) {
      this.el.btnQuickBuild.classList.toggle('is-active', this.activeSheet === 'build');
    }
    if (this.el.btnQuickMap) {
      this.el.btnQuickMap.classList.toggle('is-active', this.activeSheet === 'map');
    }
  }

  renderSheetContent() {
    if (!this.activeSheet) return;
    const close = () => this.closeSheet();
    const rerender = () => this.renderSheetContent();

    switch (this.activeSheet) {
      case 'build':
        this.el.sheetTitle.textContent = 'Build';
        this.buildingMenu.render(this.el.sheetBody, rerender);
        break;
      case 'army':
        this.el.sheetTitle.textContent = 'Army';
        this.managementPanels.renderArmy(this.el.sheetBody, close, rerender);
        break;
      case 'workers':
        this.el.sheetTitle.textContent = 'Workers';
        this.managementPanels.renderWorkers(this.el.sheetBody, close, rerender);
        break;
      case 'kingdom':
        this.el.sheetTitle.textContent = 'Economy';
        this.managementPanels.renderKingdom(this.el.sheetBody, close, rerender);
        break;
      case 'map':
        this.el.sheetTitle.textContent = 'Map';
        this.managementPanels.renderMap(this.el.sheetBody, close);
        break;
      case 'settings':
        this.el.sheetTitle.textContent = 'Settings';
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
  }

  renderPlacementBar() {
    this.renderCommandModeBar();
  }

  renderSelectionPanel() {
    if (this.activeSheet || this.game.commandMode !== COMMAND_MODES.NORMAL || this.game.isTitleMode) {
      this.selectionPanel.hide();
      return;
    }
    this.selectionPanel.render();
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
      this.el.raidBannerText.textContent = `${Math.ceil(g.waveTimer)}s`;
    } else {
      this.el.raidBanner.classList.remove('is-active');
      this.el.raidBannerText.textContent = `W${g.waveNumber}`;
    }
  }

  showModal(type) {
    this.contextMenu.close();
    this.pauseMenu.show(type);
  }

  hideModal() {
    this.pauseMenu.hide();
  }

  syncAll() {
    this.syncResources();
    this.syncWaveBanner();
    this.renderCommandModeBar();
    this.renderSelectionPanel();
    this.updateTopButtons();
    if (this.activeSheet) this.renderSheetContent();
  }
}
