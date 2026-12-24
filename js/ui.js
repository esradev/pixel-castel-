// Crownhold — Modular Medieval RTS UI Orchestrator
// Coordinates ResourceBar, BuildingMenu, SelectionPanel, ManagementPanels,
// NotificationManager, CommandModeIndicator, SettingsPanel, and PauseMenu.

import { COMMAND_MODES, RAID_WAVES } from './config.js';
import { ResourceBar } from './ui/ResourceBar.js';
import { BuildingMenu } from './ui/BuildingMenu.js';
import { SelectionPanel } from './ui/SelectionPanel.js';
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
      rateWood: document.getElementById('rate-wood'),
      rateStone: document.getElementById('rate-stone'),
      rateFood: document.getElementById('rate-food'),
      rateGold: document.getElementById('rate-gold'),
      resPop: document.getElementById('res-pop'),
      resWorkers: document.getElementById('res-workers'),
      resMilitary: document.getElementById('res-military'),
      resDetails: document.getElementById('res-details'),
      hudWave: document.getElementById('hud-wave'),
      btnSpeed: document.getElementById('btn-speed'),
      btnMute: document.getElementById('btn-mute'),
      btnPause: document.getElementById('btn-pause'),
      btnResExpand: document.getElementById('btn-res-expand'),
      tabBuild: document.getElementById('tab-build'),
      tabArmy: document.getElementById('tab-army'),
      tabWorkers: document.getElementById('tab-workers'),
      tabKingdom: document.getElementById('tab-kingdom'),
      tabMap: document.getElementById('tab-map'),
      tabSettings: document.getElementById('tab-settings'),
    };

    // Component instances
    this.resourceBar = new ResourceBar(game, sprites, {
      resWood: this.el.resWood,
      resStone: this.el.resStone,
      resFood: this.el.resFood,
      resGold: this.el.resGold,
      rateWood: this.el.rateWood,
      rateStone: this.el.rateStone,
      rateFood: this.el.rateFood,
      rateGold: this.el.rateGold,
      resPop: this.el.resPop,
      resWorkers: this.el.resWorkers,
      resMilitary: this.el.resMilitary,
      resDetails: this.el.resDetails,
      btnSpeed: this.el.btnSpeed,
    });
    this.buildingMenu = new BuildingMenu(game, sprites);
    this.selectionPanel = new SelectionPanel(game, sprites, this.el.selectionPanel);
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
    this.el.btnMute.innerHTML = `<img class="pixel-img" src="${
      this.game.soundMuted ? this.sprites.icons.soundOff : this.sprites.icons.soundOn
    }" alt="" />`;
    this.el.btnPause.innerHTML = `<img class="pixel-img" src="${
      this.game.state === 'PAUSED' ? this.sprites.icons.play : this.sprites.icons.pause
    }" alt="" />`;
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
    this.el.btnSpeed.addEventListener('click', () => this.game.cycleGameSpeed());
    this.el.btnMute.addEventListener('click', () => this.game.toggleMute());
    this.el.btnPause.addEventListener('click', () => this.game.togglePause());
    if (this.el.btnResExpand) {
      this.el.btnResExpand.addEventListener('click', () => this.resourceBar.toggleExpand());
    }
    document.querySelectorAll('.res-item[data-res]').forEach((item) => {
      item.addEventListener('click', () => this.toggleSheet('kingdom'));
    });

    document.getElementById('btn-zoom-in').addEventListener('click', () => {
      this.game.setZoom(this.game.camera.zoom * 1.22);
    });
    document.getElementById('btn-zoom-out').addEventListener('click', () => {
      this.game.setZoom(this.game.camera.zoom * 0.82);
    });
    document.getElementById('btn-center-keep').addEventListener('click', () => {
      this.game.centerOnKeep();
    });
    document.getElementById('btn-cancel-place').addEventListener('click', () => {
      this.game.cancelAction();
    });
    document.getElementById('btn-close-sheet').addEventListener('click', () => {
      this.closeSheet();
    });

    this.el.tabBuild.addEventListener('click', () => this.toggleSheet('build'));
    this.el.tabArmy.addEventListener('click', () => this.toggleSheet('army'));
    this.el.tabWorkers.addEventListener('click', () => this.toggleSheet('workers'));
    this.el.tabKingdom.addEventListener('click', () => this.toggleSheet('kingdom'));
    this.el.tabMap.addEventListener('click', () => this.toggleSheet('map'));
    this.el.tabSettings.addEventListener('click', () => this.toggleSheet('settings'));
  }

  showPlayingHUD() {
    this.welcomeScreen.hide();
    this.el.hudTop.classList.remove('is-hidden');
    this.el.hudBottom.classList.remove('is-hidden');
    this.el.cameraControls.classList.remove('is-hidden');
    this.el.raidBanner.classList.remove('is-hidden');
    this.syncAll();
  }

  showTitleScreen() {
    this.welcomeScreen.show();
    this.el.hudTop.classList.add('is-hidden');
    this.el.hudBottom.classList.add('is-hidden');
    this.el.cameraControls.classList.add('is-hidden');
    this.el.raidBanner.classList.add('is-hidden');
    this.el.selectionPanel.classList.add('is-hidden');
    this.el.placementBar.classList.add('is-hidden');
    this.el.bottomSheet.classList.add('is-hidden');
    this.notifications.clear();
  }

  showToast(text, duration = 2200, kind = 'info') {
    this.notifications.push(text, kind, duration);
  }

  flashResource(res, type) {
    this.resourceBar.flash(res, type);
  }

  toggleSheet(tab) {
    this.game.unlockAudio();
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
    this.el.tabBuild.classList.toggle('is-active', this.activeSheet === 'build');
    this.el.tabArmy.classList.toggle('is-active', this.activeSheet === 'army');
    this.el.tabWorkers.classList.toggle('is-active', this.activeSheet === 'workers');
    this.el.tabKingdom.classList.toggle('is-active', this.activeSheet === 'kingdom');
    this.el.tabMap.classList.toggle('is-active', this.activeSheet === 'map');
    this.el.tabSettings.classList.toggle('is-active', this.activeSheet === 'settings');
  }

  renderSheetContent() {
    if (!this.activeSheet) return;
    const close = () => this.closeSheet();
    const rerender = () => this.renderSheetContent();

    switch (this.activeSheet) {
      case 'build':
        this.el.sheetTitle.textContent = 'Build Structures';
        this.buildingMenu.render(this.el.sheetBody, rerender);
        break;
      case 'army':
        this.el.sheetTitle.textContent = 'Royal Army';
        this.managementPanels.renderArmy(this.el.sheetBody, close, rerender);
        break;
      case 'workers':
        this.el.sheetTitle.textContent = 'Workers Guild';
        this.managementPanels.renderWorkers(this.el.sheetBody, close, rerender);
        break;
      case 'kingdom':
        this.el.sheetTitle.textContent = 'Kingdom Economy';
        this.managementPanels.renderKingdom(this.el.sheetBody, close, rerender);
        break;
      case 'map':
        this.el.sheetTitle.textContent = 'Valley Map';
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

  // Backward-compatibility alias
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
  }

  syncWaveBanner() {
    const g = this.game;
    const totalWaves = RAID_WAVES.length;
    this.el.hudWave.textContent = g.endlessMode ? `W${g.waveNumber}` : `W${Math.min(g.waveNumber, totalWaves)}/${totalWaves}`;

    const enemiesAlive = g.units.filter((u) => u.team === 'enemy' && u.hp > 0).length;
    if (enemiesAlive > 0) {
      this.el.raidBanner.classList.add('is-active');
      this.el.raidBannerText.textContent = `Under Attack · ${enemiesAlive} Raider${enemiesAlive === 1 ? '' : 's'}`;
    } else if (g.waveTimer > 0) {
      this.el.raidBanner.classList.remove('is-active');
      this.el.raidBannerText.textContent = `Next Raid: ${Math.ceil(g.waveTimer)}s`;
    } else {
      this.el.raidBanner.classList.remove('is-active');
      this.el.raidBannerText.textContent = 'Valley Peaceful';
    }
  }

  showModal(type) {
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
