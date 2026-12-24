// Crownhold — NotificationManager, CommandModeIndicator, PauseMenu & SettingsPanel

import { BUILDING_DEFS, COMMAND_MODES, GAME_SPEEDS } from '../config.js';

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

    if (g.commandMode === COMMAND_MODES.BUILDING && g.placingType) {
      const def = BUILDING_DEFS[g.placingType];
      const costParts = [];
      if (def.cost.wood) costParts.push(`${def.cost.wood}W`);
      if (def.cost.stone) costParts.push(`${def.cost.stone}S`);
      if (def.cost.gold) costParts.push(`${def.cost.gold}G`);
      this.els.icon.src = this.sprites.icons[def.id];
      this.els.title.textContent = `BUILDING · ${def.name} (${def.width}x${def.height})`;
      this.els.hint.textContent = `${costParts.join(' ')} · Select an available location to construct${def.multiPlace ? ' (multi-place)' : ''}.`;
    } else if (g.commandMode === COMMAND_MODES.MOVE) {
      this.els.icon.src = this.sprites.icons.move;
      this.els.title.textContent = 'MOVE MODE';
      this.els.hint.textContent = 'Tap a passable location to move selected soldiers.';
    } else if (g.commandMode === COMMAND_MODES.ATTACK) {
      this.els.icon.src = this.sprites.icons.attack;
      this.els.title.textContent = 'ATTACK MODE';
      this.els.hint.textContent = 'Select an enemy target to charge.';
    } else if (g.commandMode === COMMAND_MODES.REPAIR) {
      this.els.icon.src = this.sprites.icons.repair;
      this.els.title.textContent = 'REPAIR MODE';
      this.els.hint.textContent = 'Select a damaged building to order repairs.';
    } else {
      this.els.icon.src = this.sprites.icons.shield;
      this.els.title.textContent = g.commandMode;
      this.els.hint.textContent = 'Tap Esc or Cancel to return to normal mode.';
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
    const speedBtns = GAME_SPEEDS.map(
      (spd) =>
        `<button type="button" class="wood-btn small ${g.gameSpeed === spd ? 'royal' : ''}" data-set-speed="${spd}">${spd}x</button>`
    ).join('');

    const qBtn = (val, label) =>
      `<button type="button" class="wood-btn small ${s.visualQuality === val ? 'royal' : ''}" data-set-q="${val}">${label}</button>`;
    const scaleBtn = (val, label) =>
      `<button type="button" class="wood-btn small ${Math.abs(s.uiScale - val) < 0.02 ? 'royal' : ''}" data-set-scale="${val}">${label}</button>`;
    const sensBtn = (val, label) =>
      `<button type="button" class="wood-btn small ${Math.abs(s.cameraSensitivity - val) < 0.05 ? 'royal' : ''}" data-set-sens="${val}">${label}</button>`;

    container.innerHTML = `
      <div class="settings-grid">
        <div class="setting-row">
          <div class="setting-label"><strong>Sound Effects</strong><span>Synthesized medieval SFX</span></div>
          <button type="button" class="wood-btn small ${g.soundMuted ? '' : 'royal'}" id="set-sound">${g.soundMuted ? 'Muted' : 'On'}</button>
        </div>
        <div class="setting-row">
          <div class="setting-label"><strong>Music</strong><span>Not bundled (SFX only)</span></div>
          <button type="button" class="wood-btn small" disabled>Unavailable</button>
        </div>
        <div class="setting-row">
          <div class="setting-label"><strong>Game Speed</strong><span>Simulation pace</span></div>
          <div class="setting-btns">${speedBtns}</div>
        </div>
        <div class="setting-row">
          <div class="setting-label"><strong>Visual Quality</strong><span>Lighting &amp; vignette</span></div>
          <div class="setting-btns">${qBtn('high', 'High')}${qBtn('balanced', 'Med')}${qBtn('performance', 'Fast')}</div>
        </div>
        <div class="setting-row">
          <div class="setting-label"><strong>UI Scale</strong><span>Panel &amp; button sizing</span></div>
          <div class="setting-btns">${scaleBtn(0.9, '90%')}${scaleBtn(1.0, '100%')}${scaleBtn(1.1, '110%')}</div>
        </div>
        <div class="setting-row">
          <div class="setting-label"><strong>Camera Speed</strong><span>Panning sensitivity</span></div>
          <div class="setting-btns">${sensBtn(0.7, 'Low')}${sensBtn(1.0, 'Med')}${sensBtn(1.4, 'High')}</div>
        </div>
        <div class="setting-row">
          <div class="setting-label"><strong>Interface Hints</strong><span>Tooltips &amp; hotkey cues</span></div>
          <button type="button" class="wood-btn small ${s.showHints ? 'royal' : ''}" id="set-hints">${s.showHints ? 'Shown' : 'Hidden'}</button>
        </div>
      </div>
    `;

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
      <div class="modal-stat">Wave<strong>${g.waveNumber}</strong></div>
      <div class="modal-stat">Raiders Slain<strong>${g.stats.enemiesDefeated}</strong></div>
      <div class="modal-stat">Built<strong>${g.stats.buildingsConstructed}</strong></div>
      <div class="modal-stat">Lost<strong>${g.stats.soldiersLost}</strong></div>
    `;

    if (type === 'VICTORY') {
      this.els.title.textContent = 'Victory!';
      this.els.message.textContent = 'All raiding waves have been repelled. Crownhold stands strong!';
      this.els.actions.innerHTML = `
        <button type="button" class="gold-btn" id="m-endless">Keep Playing</button>
        <button type="button" class="wood-btn" id="m-restart">Play Again</button>
        <button type="button" class="wood-btn" id="m-menu">Main Menu</button>
      `;
      document.getElementById('m-endless').addEventListener('click', () => g.continueEndless());
      document.getElementById('m-restart').addEventListener('click', () => g.restartGame());
      document.getElementById('m-menu').addEventListener('click', () => g.returnToMainMenu());
    } else if (type === 'GAME_OVER') {
      if (g.defeatReason === 'KING_FALLEN') {
        this.els.title.textContent = 'The King Has Fallen!';
        this.els.message.textContent = 'Your sovereign fell in battle. Defend the King and rally Crownhold anew.';
      } else {
        this.els.title.textContent = 'Keep Fallen';
        this.els.message.textContent = 'Your stone keep was breached by raiders. Rally anew and defend the valley.';
      }
      this.els.actions.innerHTML = `
        <button type="button" class="gold-btn" id="m-restart">Play Again</button>
        <button type="button" class="wood-btn" id="m-menu">Main Menu</button>
      `;
      document.getElementById('m-restart').addEventListener('click', () => g.restartGame());
      document.getElementById('m-menu').addEventListener('click', () => g.returnToMainMenu());
    }
  }

  renderPauseRoot() {
    const g = this.game;
    this.els.title.textContent = 'Paused';
    this.els.message.textContent = 'Your kingdom awaits your next command.';
    this.els.stats.classList.remove('is-hidden');
    this.els.stats.innerHTML = `
      <div class="modal-stat">Wave<strong>${g.waveNumber}</strong></div>
      <div class="modal-stat">Raiders Slain<strong>${g.stats.enemiesDefeated}</strong></div>
      <div class="modal-stat">Built<strong>${g.stats.buildingsConstructed}</strong></div>
      <div class="modal-stat">Workers<strong>${g.workers.length}</strong></div>
    `;
    this.els.actions.innerHTML = `
      <button type="button" class="gold-btn" id="m-resume">Resume</button>
      <div class="modal-btn-row">
        <button type="button" class="wood-btn" id="m-save">Save Game</button>
        <button type="button" class="wood-btn" id="m-settings">Settings</button>
      </div>
      <div class="modal-btn-row">
        <button type="button" class="wood-btn" id="m-help">Help</button>
        <button type="button" class="wood-btn" id="m-restart">Restart</button>
      </div>
      <button type="button" class="wood-btn danger" id="m-menu">Main Menu</button>
    `;
    document.getElementById('m-resume').addEventListener('click', () => g.togglePause());
    document.getElementById('m-save').addEventListener('click', () => g.saveGame(false));
    document.getElementById('m-settings').addEventListener('click', () => this.renderPauseSettings());
    document.getElementById('m-help').addEventListener('click', () => this.renderPauseHelp());
    document.getElementById('m-restart').addEventListener('click', () => g.restartGame());
    document.getElementById('m-menu').addEventListener('click', () => g.returnToMainMenu());
  }

  renderPauseSettings() {
    this.els.title.textContent = 'Settings';
    this.els.message.textContent = 'Tune display, pace, and audio controls.';
    this.els.stats.classList.add('is-hidden');
    this.els.actions.innerHTML = `
      <div id="modal-settings-slot" class="modal-settings-slot"></div>
      <button type="button" class="gold-btn" id="m-back">Back</button>
    `;
    this.settingsPanel.render(document.getElementById('modal-settings-slot'), () => this.renderPauseSettings());
    document.getElementById('m-back').addEventListener('click', () => this.renderPauseRoot());
  }

  renderPauseHelp() {
    this.els.title.textContent = 'Field Guide';
    this.els.message.textContent = 'Essential controls for commanding Crownhold.';
    this.els.stats.classList.add('is-hidden');
    this.els.actions.innerHTML = `
      <div class="help-box">
        <p><strong>Mobile:</strong> Drag to pan · Pinch to zoom · Tap resource nodes to inspect reserves · Tap building/worker/soldier to command.</p>
        <p><strong>Economy:</strong> Build a Woodcutter's Hut, Quarry, Gold Mine, or Farm; one free worker is auto-assigned and physically gathers &amp; hauls goods to storage.</p>
        <p><strong>Royal Retinue:</strong> Protect The King! Five Royal Guards escort and defend him automatically. Houses add +3 population capacity each.</p>
        <p><strong>Hotkeys:</strong> B Build · U Army · G Workers · K Kingdom · M Map · O Settings · H Keep · P Pause · Esc Cancel.</p>
      </div>
      <button type="button" class="gold-btn" id="m-back">Back</button>
    `;
    document.getElementById('m-back').addEventListener('click', () => this.renderPauseRoot());
  }
}
