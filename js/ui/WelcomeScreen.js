// Crownhold — Premium Medieval RTS Welcome Screen, New Campaign Setup & Transition
// Pure ES6+ module. Zero external libraries, fonts, or images.

import {
  DEFAULT_CAMPAIGN,
  DIFFICULTY_DEFS,
  DIFFICULTY_ORDER,
  INITIAL_RESOURCES,
  MAP_DEFS,
  MAP_ORDER,
  WORKER_CONFIG,
} from '../config.js';
import { renderBiomePreview, renderWelcomeHeroCanvas } from '../biomeSprites.js';
import { sound } from '../audio.js';
import { getDiffLoc, getMapLoc, isRTL, t } from '../i18n.js';

export class WelcomeScreen {
  constructor(game, sprites, rootEl, settingsPanel) {
    this.game = game;
    this.sprites = sprites;
    this.rootEl = rootEl;
    this.settingsPanel = settingsPanel;

    this.view = 'WELCOME'; // WELCOME | SETUP | SETTINGS | ABOUT | TRANSITION
    this.selectedMap = DEFAULT_CAMPAIGN.map;
    this.selectedDifficulty = DEFAULT_CAMPAIGN.difficulty;
    this.rafId = null;
    this.animTime = 0;
    this.lastTs = 0;
    this.transitionTimer = null;
    this.isVisible = true;

    this.render();
    this.startAnim();
  }

  show() {
    this.isVisible = true;
    this.view = 'WELCOME';
    this.rootEl.classList.remove('is-hidden', 'is-fading-out');
    this.render();
    this.startAnim();
  }

  hide() {
    this.isVisible = false;
    this.stopAnim();
    if (this.transitionTimer) {
      clearTimeout(this.transitionTimer);
      this.transitionTimer = null;
    }
    this.rootEl.classList.add('is-hidden');
    this.rootEl.classList.remove('is-fading-out');
  }

  startAnim() {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    const step = (now) => {
      if (!this.isVisible) {
        this.rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.animTime += dt;
      this.drawCanvases();
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  stopAnim() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  drawCanvases() {
    const hero = this.rootEl.querySelector('#welcome-hero-canvas');
    if (hero) renderWelcomeHeroCanvas(hero, this.animTime);

    if (this.view === 'SETUP') {
      for (const mapId of MAP_ORDER) {
        const mc = this.rootEl.querySelector(`#map-preview-${mapId}`);
        if (mc) renderBiomePreview(mc, mapId, this.animTime);
      }
    } else if (this.view === 'TRANSITION') {
      const tc = this.rootEl.querySelector('#transition-preview-canvas');
      if (tc) renderBiomePreview(tc, this.selectedMap, this.animTime);
    }
  }

  playTransition(mapId, difficultyId, onComplete) {
    this.selectedMap = MAP_DEFS[mapId] ? mapId : DEFAULT_CAMPAIGN.map;
    this.selectedDifficulty = DIFFICULTY_DEFS[difficultyId] ? difficultyId : DEFAULT_CAMPAIGN.difficulty;
    this.view = 'TRANSITION';
    this.isVisible = true;
    this.rootEl.classList.remove('is-hidden', 'is-fading-out');
    this.render();
    this.startAnim();

    if (this.transitionTimer) clearTimeout(this.transitionTimer);
    this.transitionTimer = setTimeout(() => {
      this.rootEl.classList.add('is-fading-out');
      this.transitionTimer = setTimeout(() => {
        this.hide();
        if (typeof onComplete === 'function') onComplete();
      }, 420);
    }, 1250);
  }

  render() {
    if (this.view === 'SETUP') this.renderSetup();
    else if (this.view === 'SETTINGS') this.renderSettings();
    else if (this.view === 'ABOUT') this.renderAbout();
    else if (this.view === 'TRANSITION') this.renderTransition();
    else this.renderWelcome();
    this.drawCanvases();
  }

  renderWelcome() {
    const hasSave = this.game.hasValidSave();
    const saveInfo = hasSave ? this.game.getSaveSummary() : null;
    const crestSrc = this.sprites.icons.crest || '';

    this.rootEl.innerHTML = `
      <div class="welcome-stage">
        <canvas id="welcome-hero-canvas" class="welcome-hero-canvas" width="360" height="260" aria-hidden="true"></canvas>
        <div class="welcome-vignette" aria-hidden="true"></div>

        <div class="welcome-content">
          <div class="welcome-brand">
            <div class="welcome-crest-wrap">
              <img class="pixel-img welcome-crest" src="${crestSrc}" alt="Crownhold emblem" />
            </div>
            <div class="welcome-ornament" aria-hidden="true">
              <span class="orn-line"></span><span class="orn-gem"></span><span class="orn-line"></span>
            </div>
            <h1 class="welcome-title">${t('appTitle')}</h1>
            <p class="welcome-tagline">${t('appTagline')}</p>
          </div>

          <nav class="welcome-menu" aria-label="${t('mainMenu')}">
            <button type="button" class="gold-btn welcome-btn primary" id="w-new-campaign">${t('newCampaign')}</button>
            ${
              hasSave && saveInfo
                ? `<button type="button" class="wood-btn welcome-btn" id="w-continue">
                     <span>${t('continueCampaign')}</span>
                     <small>${getMapLoc(saveInfo.mapId || 'mountain', { name: saveInfo.mapName }).name} · ${t('wavePrefix')}${saveInfo.waveNumber} (${getDiffLoc(saveInfo.difficultyId || 'normal', { name: saveInfo.difficultyName }).name})</small>
                   </button>`
                : ''
            }
            <div class="welcome-btn-pair">
              <button type="button" class="wood-btn welcome-btn secondary" id="w-settings">${t('settings')}</button>
              <button type="button" class="wood-btn welcome-btn secondary" id="w-about">${t('about')}</button>
            </div>
          </nav>

          <div class="welcome-footer">${t('appFooter')}</div>
        </div>
      </div>
    `;

    this.rootEl.querySelector('#w-new-campaign').addEventListener('click', () => {
      this.game.unlockAudio();
      sound.playSelect();
      this.view = 'SETUP';
      this.render();
    });

    const contBtn = this.rootEl.querySelector('#w-continue');
    if (contBtn) {
      contBtn.addEventListener('click', () => {
        this.game.unlockAudio();
        sound.playSelect();
        this.game.loadSavedGame();
      });
    }

    this.rootEl.querySelector('#w-settings').addEventListener('click', () => {
      this.game.unlockAudio();
      sound.playSelect();
      this.view = 'SETTINGS';
      this.render();
    });

    this.rootEl.querySelector('#w-about').addEventListener('click', () => {
      this.game.unlockAudio();
      sound.playSelect();
      this.view = 'ABOUT';
      this.render();
    });
  }

  renderSetup() {
    const mapDef = MAP_DEFS[this.selectedMap] || MAP_DEFS.mountain;
    const diffDef = DIFFICULTY_DEFS[this.selectedDifficulty] || DIFFICULTY_DEFS.normal;
    const mapLoc = getMapLoc(this.selectedMap, mapDef);
    const diffLoc = getDiffLoc(this.selectedDifficulty, diffDef);
    const res = INITIAL_RESOURCES;
    const icons = this.sprites.icons;
    const backArrow = isRTL() ? '&rarr;' : '&larr;';

    const mapCardsHtml = MAP_ORDER.map((id) => {
      const m = MAP_DEFS[id];
      const ml = getMapLoc(id, m);
      const active = this.selectedMap === id;
      const traitsHtml = ml.traits.map((tr) => `<span class="trait-tag">${tr}</span>`).join('');
      return `
        <button type="button" class="map-card ${active ? 'is-selected' : ''}" data-map="${id}" aria-pressed="${active}">
          <div class="map-preview-frame">
            <canvas id="map-preview-${id}" class="map-preview-canvas" width="220" height="118"></canvas>
            <span class="map-select-badge">${active ? t('selected') : ml.environment}</span>
          </div>
          <div class="map-card-body">
            <div class="map-card-title">${ml.name}</div>
            <div class="map-card-tagline">${ml.tagline}</div>
            <p class="map-card-desc">${ml.description}</p>
            <div class="trait-list">${traitsHtml}</div>
          </div>
        </button>
      `;
    }).join('');

    const diffCardsHtml = DIFFICULTY_ORDER.map((id) => {
      const d = DIFFICULTY_DEFS[id];
      const dl = getDiffLoc(id, d);
      const active = this.selectedDifficulty === id;
      const traitsHtml = dl.traits.map((tr) => `<li>${tr}</li>`).join('');
      return `
        <button type="button" class="diff-card is-${id} ${active ? 'is-selected' : ''}" data-diff="${id}" aria-pressed="${active}">
          <div class="diff-card-head">
            <span class="diff-name">${dl.name}</span>
            <span class="diff-sub">${dl.subtitle}</span>
          </div>
          <p class="diff-desc">${dl.description}</p>
          <ul class="diff-traits">${traitsHtml}</ul>
        </button>
      `;
    }).join('');

    this.rootEl.innerHTML = `
      <div class="setup-stage">
        <canvas id="welcome-hero-canvas" class="welcome-hero-canvas setup-bg-canvas" width="360" height="260" aria-hidden="true"></canvas>
        <div class="setup-backdrop" aria-hidden="true"></div>

        <div class="setup-panel">
          <header class="setup-header">
            <button type="button" class="wood-btn small" id="s-back">${backArrow} ${t('back')}</button>
            <div class="setup-header-titles">
              <h2 class="setup-title">${t('newCampaign')}</h2>
              <span class="setup-subtitle">${t('setupSubtitle')}</span>
            </div>
            <div class="setup-header-spacer" aria-hidden="true"></div>
          </header>

          <div class="setup-scroll">
            <section class="setup-section">
              <div class="section-heading">
                <span class="section-step">I</span>
                <h3>${t('selectBattlefield')}</h3>
              </div>
              <div class="map-grid">${mapCardsHtml}</div>
            </section>

            <section class="setup-section">
              <div class="section-heading">
                <span class="section-step">II</span>
                <h3>${t('enemyDifficulty')}</h3>
              </div>
              <div class="diff-grid">${diffCardsHtml}</div>
            </section>

            <section class="setup-section summary-section">
              <div class="section-heading">
                <span class="section-step">III</span>
                <h3>${t('campaignSummary')}</h3>
              </div>
              <div class="campaign-summary">
                <div class="summary-col">
                  <div class="sum-row"><span>${t('map')}</span><strong>${mapLoc.name}</strong></div>
                  <div class="sum-row"><span>${t('environment')}</span><strong>${mapLoc.environment}</strong></div>
                  <div class="sum-row"><span>${t('difficulty')}</span><strong class="sum-diff-${diffDef.id}">${diffLoc.name} — ${diffLoc.subtitle}</strong></div>
                </div>
                <div class="summary-col">
                  <div class="sum-label">${t('startingResources')}</div>
                  <div class="sum-resources">
                    <span class="num-ltr"><img class="pixel-img" src="${icons.wood || ''}" alt="" />${res.wood}</span>
                    <span class="num-ltr"><img class="pixel-img" src="${icons.stone || ''}" alt="" />${res.stone}</span>
                    <span class="num-ltr"><img class="pixel-img" src="${icons.food || ''}" alt="" />${res.food}</span>
                    <span class="num-ltr"><img class="pixel-img" src="${icons.gold || ''}" alt="" />${res.gold}</span>
                  </div>
                  <div class="sum-row compact"><span>${t('initialKeep')}</span><strong>${t('initialKeepVal')}</strong></div>
                  <div class="sum-row compact"><span>${t('startingForce')}</span><strong>${t('startingForceVal', { count: WORKER_CONFIG.initialCount })}</strong></div>
                </div>
              </div>
            </section>
          </div>

          <footer class="setup-footer">
            <div class="setup-footer-note">
              ${t('selected')}: <strong>${mapLoc.name}</strong> · <strong>${diffLoc.name}</strong>
            </div>
            <button type="button" class="gold-btn start-campaign-btn" id="s-start">${t('startCampaign')}</button>
          </footer>
        </div>
      </div>
    `;

    this.rootEl.querySelector('#s-back').addEventListener('click', () => {
      sound.playSelect();
      this.view = 'WELCOME';
      this.render();
    });

    this.rootEl.querySelectorAll('[data-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMap = btn.getAttribute('data-map');
        if (MAP_DEFS[nextMap]) {
          this.selectedMap = nextMap;
          sound.playSelect();
          const scroller = this.rootEl.querySelector('.setup-scroll');
          const scrollTop = scroller ? scroller.scrollTop : 0;
          this.render();
          const nextScroller = this.rootEl.querySelector('.setup-scroll');
          if (nextScroller) nextScroller.scrollTop = scrollTop;
        }
      });
    });

    this.rootEl.querySelectorAll('[data-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextDiff = btn.getAttribute('data-diff');
        if (DIFFICULTY_DEFS[nextDiff]) {
          this.selectedDifficulty = nextDiff;
          sound.playSelect();
          const scroller = this.rootEl.querySelector('.setup-scroll');
          const scrollTop = scroller ? scroller.scrollTop : 0;
          this.render();
          const nextScroller = this.rootEl.querySelector('.setup-scroll');
          if (nextScroller) nextScroller.scrollTop = scrollTop;
        }
      });
    });

    this.rootEl.querySelector('#s-start').addEventListener('click', () => {
      this.game.startCampaign({
        map: this.selectedMap,
        difficulty: this.selectedDifficulty,
      });
    });
  }

  renderSettings() {
    const backArrow = isRTL() ? '&rarr;' : '&larr;';
    this.rootEl.innerHTML = `
      <div class="setup-stage">
        <canvas id="welcome-hero-canvas" class="welcome-hero-canvas setup-bg-canvas" width="360" height="260" aria-hidden="true"></canvas>
        <div class="setup-backdrop" aria-hidden="true"></div>
        <div class="welcome-subpanel">
          <div class="subpanel-head">
            <h2>${t('settings')}</h2>
            <button type="button" class="wood-btn small" id="ws-back">${backArrow} ${t('back')}</button>
          </div>
          <div id="welcome-settings-slot" class="welcome-settings-slot"></div>
        </div>
      </div>
    `;
    const slot = this.rootEl.querySelector('#welcome-settings-slot');
    this.settingsPanel.render(slot, () => this.renderSettings());
    this.rootEl.querySelector('#ws-back').addEventListener('click', () => {
      sound.playSelect();
      this.view = 'WELCOME';
      this.render();
    });
  }

  renderAbout() {
    const crestSrc = this.sprites.icons.crest || '';
    const backArrow = isRTL() ? '&rarr;' : '&larr;';
    this.rootEl.innerHTML = `
      <div class="setup-stage">
        <canvas id="welcome-hero-canvas" class="welcome-hero-canvas setup-bg-canvas" width="360" height="260" aria-hidden="true"></canvas>
        <div class="setup-backdrop" aria-hidden="true"></div>
        <div class="welcome-subpanel">
          <div class="subpanel-head">
            <h2>${t('aboutTitle')}</h2>
            <button type="button" class="wood-btn small" id="wa-back">${backArrow} ${t('back')}</button>
          </div>
          <div class="about-body">
            <img class="pixel-img about-crest" src="${crestSrc}" alt="${t('appTitle')}" />
            <p>${t('aboutP1')}</p>
            <p>${t('aboutP2')}</p>
            <div class="about-features">
              <div><strong>${t('aboutF1Title')}</strong> ${t('aboutF1Text')}</div>
              <div><strong>${t('aboutF2Title')}</strong> ${t('aboutF2Text')}</div>
              <div><strong>${t('aboutF3Title')}</strong> ${t('aboutF3Text')}</div>
            </div>
          </div>
        </div>
      </div>
    `;
    this.rootEl.querySelector('#wa-back').addEventListener('click', () => {
      sound.playSelect();
      this.view = 'WELCOME';
      this.render();
    });
  }

  renderTransition() {
    const mapDef = MAP_DEFS[this.selectedMap] || MAP_DEFS.mountain;
    const diffDef = DIFFICULTY_DEFS[this.selectedDifficulty] || DIFFICULTY_DEFS.normal;
    const mapLoc = getMapLoc(this.selectedMap, mapDef);
    const diffLoc = getDiffLoc(this.selectedDifficulty, diffDef);

    this.rootEl.innerHTML = `
      <div class="transition-stage">
        <div class="transition-card">
          <div class="transition-frame">
            <canvas id="transition-preview-canvas" class="transition-preview-canvas" width="280" height="146"></canvas>
          </div>
          <div class="transition-kicker">${t('campaignLabel', { diff: diffLoc.name, env: mapLoc.environment })}</div>
          <h2 class="transition-map-name">${mapLoc.name}</h2>
          <div class="welcome-ornament" aria-hidden="true">
            <span class="orn-line"></span><span class="orn-gem"></span><span class="orn-line"></span>
          </div>
          <p class="transition-motto">${t('kingdomBegins')}</p>
        </div>
      </div>
    `;
  }
}
