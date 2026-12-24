// Crownhold — NotificationManager, CommandModeIndicator, PauseMenu & SettingsPanel

import { BUILDING_DEFS, COMMAND_MODES, GAME_SPEEDS } from '../config.js';
import { getVariantCount } from '../art/buildingDefs.js';
import { getBuildingVariantIconUrl } from '../art/uiArt.js';
import { getBuildingName, getLanguage, t } from '../i18n.js';

export class NotificationManager {
  constructor(stackEl) {
    this.stackEl = stackEl;
    this.items = [];
  }

  push(text, kind = 'info', duration = 2400) {
    if (!this.stackEl) return;
    const node = document.createElement('div');
    node.className = `notif-item is-${kind}`;
    node.textContent = text;
    this.stackEl.appendChild(node);
    this.items.push(node);

    // Keep at most 3 simultaneous notifications so the map stays clear
    while (this.items.length > 3) {
      const oldest = this.items.shift();
      if (oldest.parentNode) oldest.parentNode.removeChild(oldest);
    }

    setTimeout(() => {
      node.classList.add('is-fading');
      setTimeout(() => {
        if (node.parentNode) node.parentNode.removeChild(node);
        const idx = this.items.indexOf(node);
        if (idx >= 0) this.items.splice(idx, 1);
      }, 220);
    }, duration);
  }

  clear() {
    this.items = [];
    if (this.stackEl) this.stackEl.innerHTML = '';
  }
}

export class CommandModeIndicator {
  constructor(game, sprites, els) {
    this.game = game;
    this.sprites = sprites;
    this.els = els;
  }

  render() {
    const g = this.game;
    const bar = this.els.bar;
    if (!bar) return;

    if (g.commandMode === COMMAND_MODES.NORMAL || g.isTitleMode) {
      bar.classList.add('is-hidden');
      return;
    }

    bar.classList.remove('is-hidden');
    bar.dataset.mode = g.commandMode;

    const ic = this.sprites.icons;
    const isBuilding = g.commandMode === COMMAND_MODES.BUILDING && Boolean(g.placingType);
    const hasVariants = isBuilding && getVariantCount(g.placingType) > 1;
    const rotateBtn = document.getElementById('btn-rotate-place');
    const confirmBtn = document.getElementById('btn-confirm-place');
    if (rotateBtn) rotateBtn.classList.toggle('is-hidden', !hasVariants);
    if (confirmBtn) confirmBtn.classList.toggle('is-hidden', !isBuilding);

    if (isBuilding) {
      const def = BUILDING_DEFS[g.placingType];
      const bName = getBuildingName(def.id, def.name);
      const costChips = ['wood', 'stone', 'food', 'gold']
        .filter((k) => (def.cost[k] || 0) > 0)
        .map((k) => `<span class="cost-chip ${(g.resources[k] || 0) < def.cost[k] ? 'is-short' : ''}"><img class="pixel-img" src="${ic[k]}" alt="" />${def.cost[k]}</span>`)
        .join('');
      const variantUrl = getBuildingVariantIconUrl(this.sprites, def.id, g.placingVariant || 0);
      this.els.icon.src = variantUrl || ic[def.id];
      this.els.title.textContent = bName;
      bar.dataset.tooltip = bName;
      this.els.hint.innerHTML = `${costChips}`;
    } else if (g.commandMode === COMMAND_MODES.MOVE) {
      this.els.icon.src = ic.move;
      this.els.title.textContent = t('move');
      bar.dataset.tooltip = t('move');
      this.els.hint.innerHTML = '';
    } else if (g.commandMode === COMMAND_MODES.ATTACK) {
      this.els.icon.src = ic.attack;
      this.els.title.textContent = t('attack');
      bar.dataset.tooltip = t('attack');
      this.els.hint.innerHTML = '';
    } else if (g.commandMode === COMMAND_MODES.PATROL) {
      this.els.icon.src = ic.patrol;
      this.els.title.textContent = t('patrol');
      bar.dataset.tooltip = t('patrol');
      this.els.hint.innerHTML = '';
    } else if (g.commandMode === COMMAND_MODES.REPAIR) {
      this.els.icon.src = ic.repair;
      this.els.title.textContent = t('repair');
      bar.dataset.tooltip = t('repair');
      this.els.hint.innerHTML = '';
    } else {
      this.els.icon.src = ic.shield;
      this.els.title.textContent = g.commandMode;
      bar.dataset.tooltip = g.commandMode;
      this.els.hint.innerHTML = '';
    }
  }
}

export class SettingsPanel {
  constructor(game, sprites) {
    this.game = game;
    this.sprites = sprites;
  }

  render(container, rerender) {
    const g = this.game;
    const s = g.settings;
    const ic = this.sprites.icons;
    const lang = getLanguage();
    const speedIcons = { 1: ic.speed1, 1.5: ic.speed2, 2: ic.speed3 };
    const speedBtns = GAME_SPEEDS.map(
      (spd) =>
        `<button type="button" class="wood-btn small icon-chip-btn ${g.gameSpeed === spd ? 'royal' : ''}" data-set-speed="${spd}" data-tooltip="${spd}x" aria-label="${spd}x"><img class="btn-icon pixel-img" src="${speedIcons[spd] || ic.speed1}" alt="" /><span class="num-ltr">${spd}x</span></button>`
    ).join('');

    const qBtn = (val, label) =>
      `<button type="button" class="wood-btn small ${s.visualQuality === val ? 'royal' : ''}" data-set-q="${val}">${label}</button>`;
    const scaleBtn = (val, label) =>
      `<button type="button" class="wood-btn small ${Math.abs(s.uiScale - val) < 0.02 ? 'royal' : ''}" data-set-scale="${val}"><span class="num-ltr">${label}</span></button>`;
    const sensBtn = (val, label) =>
      `<button type="button" class="wood-btn small ${Math.abs(s.cameraSensitivity - val) < 0.05 ? 'royal' : ''}" data-set-sens="${val}"><span class="num-ltr">${label}</span></button>`;

    container.innerHTML = `
      <div class="settings-grid">
        <div class="setting-row">
          <div class="setting-label setting-icon-label"><img class="btn-icon pixel-img" src="${ic.map}" alt="" /><strong>${t('language')}</strong></div>
          <div class="setting-btns" role="group" aria-label="${t('language')}">
            <button type="button" class="wood-btn small lang-btn ${lang === 'en' ? 'royal' : ''}" data-set-lang="en">${t('langEn')}</button>
            <button type="button" class="wood-btn small lang-btn ${lang === 'fa' ? 'royal' : ''}" data-set-lang="fa">${t('langFa')}</button>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-label setting-icon-label"><img class="btn-icon pixel-img" src="${g.soundMuted ? ic.soundOff : ic.soundOn}" alt="" /><strong>${t('set_sfx')}</strong></div>
          <button type="button" class="wood-btn small icon-chip-btn ${g.soundMuted ? '' : 'royal'}" id="set-sound" data-tooltip="${g.soundMuted ? t('set_soundOff') : t('set_soundOn')}" aria-label="${g.soundMuted ? t('set_soundOff') : t('set_soundOn')}"><img class="btn-icon pixel-img" src="${g.soundMuted ? ic.soundOff : ic.soundOn}" alt="" /></button>
        </div>
        <div class="setting-row">
          <div class="setting-label setting-icon-label"><img class="btn-icon pixel-img" src="${ic.speed2}" alt="" /><strong>${t('set_speed')}</strong></div>
          <div class="setting-btns">${speedBtns}</div>
        </div>
        <div class="setting-row">
          <div class="setting-label setting-icon-label"><img class="btn-icon pixel-img" src="${ic.settings}" alt="" /><strong>${t('set_quality')}</strong></div>
          <div class="setting-btns">${qBtn('high', t('set_hi'))}${qBtn('balanced', t('set_med'))}${qBtn('performance', t('set_lo'))}</div>
        </div>
        <div class="setting-row">
          <div class="setting-label setting-icon-label"><img class="btn-icon pixel-img" src="${ic.zoomIn}" alt="" /><strong>${t('set_scale')}</strong></div>
          <div class="setting-btns">${scaleBtn(0.9, '90%')}${scaleBtn(1.0, '100%')}${scaleBtn(1.1, '110%')}</div>
        </div>
        <div class="setting-row">
          <div class="setting-label setting-icon-label"><img class="btn-icon pixel-img" src="${ic.move}" alt="" /><strong>${t('set_pan')}</strong></div>
          <div class="setting-btns">${sensBtn(0.7, '0.7')}${sensBtn(1.0, '1.0')}${sensBtn(1.4, '1.4')}</div>
        </div>
        <div class="setting-row">
          <div class="setting-label setting-icon-label"><img class="btn-icon pixel-img" src="${ic.info}" alt="" /><strong>${t('set_hints')}</strong></div>
          <button type="button" class="wood-btn small icon-chip-btn ${s.showHints ? 'royal' : ''}" id="set-hints" data-tooltip="${s.showHints ? t('set_hintsOn') : t('set_hintsOff')}" aria-label="${s.showHints ? t('set_hintsOn') : t('set_hintsOff')}"><img class="btn-icon pixel-img" src="${s.showHints ? ic.check : ic.blocked}" alt="" /></button>
        </div>
        ${g.assistanceSettings ? `
        <div class="settings-divider"><span>${t('set_assistanceTitle')}</span></div>
        <div class="setting-row">
          <div class="setting-label setting-icon-label"><img class="btn-icon pixel-img" src="${ic.advisor || ic.crown}" alt="" /><strong>${t('set_advisor')}</strong></div>
          <button type="button" class="wood-btn small ${g.assistanceSettings.get('advisorEnabled') ? 'royal' : ''}" id="set-advisor">${g.assistanceSettings.get('advisorEnabled') ? t('set_on') : t('set_off')}</button>
        </div>
        <div class="setting-row">
          <div class="setting-label setting-icon-label"><img class="btn-icon pixel-img" src="${ic.help || ic.info}" alt="" /><strong>${t('set_autoTutorial')}</strong></div>
          <button type="button" class="wood-btn small ${g.assistanceSettings.get('autoTutorial') ? 'royal' : ''}" id="set-auto-tut">${g.assistanceSettings.get('autoTutorial') ? t('set_on') : t('set_off')}</button>
        </div>
        <div class="setting-row">
          <div class="setting-label setting-icon-label"><img class="btn-icon pixel-img" src="${ic.restart || ic.rotate}" alt="" /><strong>${t('set_tutorialStatus')}</strong></div>
          <div class="setting-btns">
            <span class="tut-status-chip">${t(g.assistanceSettings.getTutorialStatusKey())}</span>
            <button type="button" class="wood-btn small" id="set-restart-tut">${t('set_restartTutorial')}</button>
          </div>
        </div>
        ` : ''}
      </div>
    `;

    container.querySelectorAll('[data-set-lang]').forEach((b) => {
      b.addEventListener('click', () => {
        g.setLanguage(b.getAttribute('data-set-lang'));
        if (rerender) rerender();
      });
    });
    document.getElementById('set-sound').addEventListener('click', () => { g.toggleMute(); rerender(); });
    document.getElementById('set-hints').addEventListener('click', () => {
      g.updateSetting('showHints', !g.settings.showHints);
      rerender();
    });
    container.querySelectorAll('[data-set-speed]').forEach((b) => {
      b.addEventListener('click', () => { g.setGameSpeed(parseFloat(b.getAttribute('data-set-speed'))); rerender(); });
    });
    container.querySelectorAll('[data-set-q]').forEach((b) => {
      b.addEventListener('click', () => { g.updateSetting('visualQuality', b.getAttribute('data-set-q')); rerender(); });
    });
    container.querySelectorAll('[data-set-scale]').forEach((b) => {
      b.addEventListener('click', () => { g.updateSetting('uiScale', parseFloat(b.getAttribute('data-set-scale'))); rerender(); });
    });
    container.querySelectorAll('[data-set-sens]').forEach((b) => {
      b.addEventListener('click', () => { g.updateSetting('cameraSensitivity', parseFloat(b.getAttribute('data-set-sens'))); rerender(); });
    });
    const setAdvisor = document.getElementById('set-advisor');
    if (setAdvisor && g.assistanceSettings) {
      setAdvisor.addEventListener('click', () => {
        const next = !g.assistanceSettings.get('advisorEnabled');
        if (g.advisor) g.advisor.setEnabled(next);
        else g.assistanceSettings.set('advisorEnabled', next);
        rerender();
      });
    }
    const setAutoTut = document.getElementById('set-auto-tut');
    if (setAutoTut && g.assistanceSettings) {
      setAutoTut.addEventListener('click', () => {
        const next = !g.assistanceSettings.get('autoTutorial');
        g.assistanceSettings.set('autoTutorial', next);
        if (g.advisor && typeof g.advisor.syncActivationState === 'function') {
          g.advisor.syncActivationState(true);
        }
        rerender();
      });
    }
    const setRestartTut = document.getElementById('set-restart-tut');
    if (setRestartTut && g.tutorial) {
      setRestartTut.addEventListener('click', () => {
        if (g.ui && typeof g.ui.closeSheet === 'function' && g.ui.activeSheet === 'settings') {
          g.ui.closeSheet();
        }
        if (g.state === 'PAUSED') g.togglePause();
        g.tutorial.restart();
      });
    }
  }
}

export class PauseMenu {
  constructor(game, sprites, els, settingsPanel) {
    this.game = game;
    this.sprites = sprites;
    this.els = els;
    this.settingsPanel = settingsPanel;
    this.subView = null; // null | 'settings' | 'help'
  }

  hide() {
    this.subView = null;
    this.els.modal.classList.add('is-hidden');
  }

  show(type) {
    const g = this.game;
    this.subView = null;
    this.els.modal.classList.remove('is-hidden');

    if (type === 'PAUSED') {
      this.renderPauseRoot();
      return;
    }

    this.els.stats.classList.remove('is-hidden');
    this.els.stats.innerHTML = `
      <div class="modal-stat">${t('statWave')}<strong>${g.waveNumber}</strong></div>
      <div class="modal-stat">${t('statRaidersSlain')}<strong>${g.stats.enemiesDefeated}</strong></div>
      <div class="modal-stat">${t('statBuilt')}<strong>${g.stats.buildingsConstructed}</strong></div>
      <div class="modal-stat">${t('statLost')}<strong>${g.stats.soldiersLost}</strong></div>
    `;

    if (type === 'VICTORY') {
      this.els.title.textContent = t('victoryTitle');
      this.els.message.textContent = t('victoryMsg');
      this.els.actions.innerHTML = `
        <button type="button" class="gold-btn" id="m-endless">${t('keepPlaying')}</button>
        <button type="button" class="wood-btn" id="m-restart">${t('playAgain')}</button>
        <button type="button" class="wood-btn" id="m-menu">${t('mainMenu')}</button>
      `;
      document.getElementById('m-endless').addEventListener('click', () => g.continueEndless());
      document.getElementById('m-restart').addEventListener('click', () => g.restartGame());
      document.getElementById('m-menu').addEventListener('click', () => g.returnToMainMenu());
    } else if (type === 'GAME_OVER') {
      if (g.defeatReason === 'KING_FALLEN') {
        this.els.title.textContent = t('kingFallenTitle');
        this.els.message.textContent = t('kingFallenMsg');
      } else {
        this.els.title.textContent = t('keepFallenTitle');
        this.els.message.textContent = t('keepFallenMsg');
      }
      this.els.actions.innerHTML = `
        <button type="button" class="gold-btn" id="m-restart">${t('playAgain')}</button>
        <button type="button" class="wood-btn" id="m-menu">${t('mainMenu')}</button>
      `;
      document.getElementById('m-restart').addEventListener('click', () => g.restartGame());
      document.getElementById('m-menu').addEventListener('click', () => g.returnToMainMenu());
    }
  }

  renderPauseRoot() {
    this.subView = null;
    const g = this.game;
    const ic = this.sprites.icons;
    this.els.title.textContent = t('paused');
    this.els.message.textContent = '';
    this.els.stats.classList.remove('is-hidden');
    this.els.stats.innerHTML = `
      <div class="modal-stat" data-tooltip="${t('statWave')}"><img class="stat-icon pixel-img" src="${ic.raidHorn}" alt="" /><strong>${g.waveNumber}</strong></div>
      <div class="modal-stat" data-tooltip="${t('raiders')}"><img class="stat-icon pixel-img" src="${ic.attack}" alt="" /><strong>${g.stats.enemiesDefeated}</strong></div>
      <div class="modal-stat" data-tooltip="${t('statBuilt')}"><img class="stat-icon pixel-img" src="${ic.house}" alt="" /><strong>${g.stats.buildingsConstructed}</strong></div>
      <div class="modal-stat" data-tooltip="${t('workers')}"><img class="stat-icon pixel-img" src="${ic.worker}" alt="" /><strong>${g.workers.length}</strong></div>
    `;
    this.els.actions.innerHTML = `
      <button type="button" class="gold-btn icon-cta-btn" id="m-resume" data-tooltip="${t('resume')}" aria-label="${t('resume')}"><img class="btn-icon pixel-img" src="${ic.play}" alt="" /></button>
      <div class="modal-icon-grid">
        <button type="button" class="wood-btn icon-grid-btn ${g.soundMuted ? '' : 'royal'}" id="m-sound" data-tooltip="${g.soundMuted ? t('set_soundOff') : t('set_soundOn')}" aria-label="${g.soundMuted ? t('set_soundOff') : t('set_soundOn')}"><img class="btn-icon pixel-img" src="${g.soundMuted ? ic.soundOff : ic.soundOn}" alt="" /></button>
        <button type="button" class="wood-btn icon-grid-btn" id="m-save" data-tooltip="${t('save')}" aria-label="${t('save')}"><img class="btn-icon pixel-img" src="${ic.save}" alt="" /></button>
        <button type="button" class="wood-btn icon-grid-btn" id="m-settings" data-tooltip="${t('settings')}" aria-label="${t('settings')}"><img class="btn-icon pixel-img" src="${ic.settings}" alt="" /></button>
        <button type="button" class="wood-btn icon-grid-btn" id="m-help" data-tooltip="${t('help')}" aria-label="${t('help')}"><img class="btn-icon pixel-img" src="${ic.help}" alt="" /></button>
        <button type="button" class="wood-btn icon-grid-btn" id="m-restart" data-tooltip="${t('restart')}" aria-label="${t('restart')}"><img class="btn-icon pixel-img" src="${ic.restart}" alt="" /></button>
        <button type="button" class="wood-btn danger icon-grid-btn" id="m-menu" data-tooltip="${t('mainMenu')}" aria-label="${t('mainMenu')}"><img class="btn-icon pixel-img" src="${ic.menuExit}" alt="" /></button>
      </div>
    `;
    document.getElementById('m-resume').addEventListener('click', () => g.togglePause());
    document.getElementById('m-sound').addEventListener('click', () => { g.toggleMute(); this.renderPauseRoot(); });
    document.getElementById('m-save').addEventListener('click', () => g.saveGame(false));
    document.getElementById('m-settings').addEventListener('click', () => this.renderPauseSettings());
    document.getElementById('m-help').addEventListener('click', () => this.renderPauseHelp());
    document.getElementById('m-restart').addEventListener('click', () => g.restartGame());
    document.getElementById('m-menu').addEventListener('click', () => g.returnToMainMenu());
  }

  renderPauseSettings() {
    this.subView = 'settings';
    this.els.title.textContent = t('settings');
    this.els.message.textContent = t('set_tuneDesc');
    this.els.stats.classList.add('is-hidden');
    this.els.actions.innerHTML = `
      <div id="modal-settings-slot" class="modal-settings-slot"></div>
      <button type="button" class="gold-btn" id="m-back">${t('back')}</button>
    `;
    this.settingsPanel.render(document.getElementById('modal-settings-slot'), () => this.renderPauseSettings());
    document.getElementById('m-back').addEventListener('click', () => this.renderPauseRoot());
  }

  renderPauseHelp() {
    this.subView = 'help';
    this.els.title.textContent = t('guideTitle');
    this.els.message.textContent = t('guideSubtitle');
    this.els.stats.classList.add('is-hidden');
    this.els.actions.innerHTML = `
      <div class="help-box">
        <p><strong>${t('guideMobileLabel')}</strong> ${t('guideMobileText')}</p>
        <p><strong>${t('guideEconLabel')}</strong> ${t('guideEconText')}</p>
        <p><strong>${t('guideRoyalLabel')}</strong> ${t('guideRoyalText')}</p>
        <p><strong>${t('guideHotkeysLabel')}</strong> ${t('guideHotkeysText')}</p>
      </div>
      <button type="button" class="gold-btn" id="m-back">${t('back')}</button>
    `;
    document.getElementById('m-back').addEventListener('click', () => this.renderPauseRoot());
  }
}
