// Crownhold — Reusable Pixel-Art Interactive Tutorial Overlay
// Non-blocking compact card + pulsing spotlight outline over the highlighted UI control.
// Supports English & Persian (RTL) plus mobile and desktop layouts.

import { isRTL, t } from '../i18n.js';

export class TutorialOverlay {
  constructor(manager, sprites, rootEl) {
    this.manager = manager;
    this.sprites = sprites;
    this.rootEl = rootEl;
    this.cardEl = null;
    this.spotlightEl = null;
    this.pointerEl = null;
    this.resizeHandler = () => this.updateSpotlight();
    this.spotlightRaf = 0;
    this.buildDOM();
    window.addEventListener('resize', this.resizeHandler);
    window.addEventListener('orientationchange', this.resizeHandler);
  }

  buildDOM() {
    if (!this.rootEl) return;
    this.rootEl.innerHTML = `
      <div class="tut-spotlight is-hidden" id="tut-spotlight" aria-hidden="true"></div>
      <div class="tut-card is-hidden" id="tut-card" role="region" aria-live="polite">
        <div class="tut-pointer" id="tut-pointer" aria-hidden="true"></div>
        <div class="tut-head">
          <img class="tut-icon pixel-img" id="tut-icon" alt="" />
          <div class="tut-head-text">
            <strong class="tut-title" id="tut-title"></strong>
            <span class="tut-progress num-ltr" id="tut-progress">1/9</span>
          </div>
          <div class="tut-head-actions">
            <button type="button" class="tut-mini-btn" id="tut-btn-locate" data-tooltip="" aria-label=""></button>
            <button type="button" class="tut-mini-btn" id="tut-btn-pause" data-tooltip="" aria-label=""></button>
            <button type="button" class="tut-mini-btn" id="tut-btn-skip" data-tooltip="" aria-label=""></button>
          </div>
        </div>
        <p class="tut-desc" id="tut-desc"></p>
        <div class="tut-footer" id="tut-footer">
          <span class="tut-action-hint" id="tut-action-hint"></span>
          <button type="button" class="gold-btn small tut-continue-btn is-hidden" id="tut-btn-continue"></button>
        </div>
      </div>
    `;
    this.spotlightEl = this.rootEl.querySelector('#tut-spotlight');
    this.cardEl = this.rootEl.querySelector('#tut-card');
    this.pointerEl = this.rootEl.querySelector('#tut-pointer');

    this.rootEl.querySelector('#tut-btn-locate').addEventListener('click', () => this.manager.locateCurrentTarget());
    this.rootEl.querySelector('#tut-btn-pause').addEventListener('click', () => {
      if (this.manager.paused) this.manager.resume();
      else this.manager.pause();
    });
    this.rootEl.querySelector('#tut-btn-skip').addEventListener('click', () => this.manager.skip());
    this.rootEl.querySelector('#tut-btn-continue').addEventListener('click', () => this.manager.continueStep());
  }

  hide() {
    if (this.spotlightEl) this.spotlightEl.classList.add('is-hidden');
    if (this.cardEl) this.cardEl.classList.add('is-hidden');
  }

  render() {
    if (!this.rootEl || !this.cardEl) return;
    const mgr = this.manager;
    const game = mgr.game;

    if (!mgr.active || (game && (game.isTitleMode || game.state === 'GAME_OVER' || game.state === 'VICTORY'))) {
      this.hide();
      return;
    }

    const step = mgr.getCurrentStep();
    if (!step) {
      this.hide();
      return;
    }

    const ic = this.sprites.icons;
    this.cardEl.classList.remove('is-hidden');
    this.cardEl.classList.toggle('is-paused', mgr.paused);
    this.cardEl.classList.toggle('is-rtl', isRTL());
    this.cardEl.dataset.placement = step.placement || 'bottom';

    const iconEl = this.rootEl.querySelector('#tut-icon');
    const titleEl = this.rootEl.querySelector('#tut-title');
    const progressEl = this.rootEl.querySelector('#tut-progress');
    const descEl = this.rootEl.querySelector('#tut-desc');
    const locateBtn = this.rootEl.querySelector('#tut-btn-locate');
    const pauseBtn = this.rootEl.querySelector('#tut-btn-pause');
    const skipBtn = this.rootEl.querySelector('#tut-btn-skip');
    const hintEl = this.rootEl.querySelector('#tut-action-hint');
    const continueBtn = this.rootEl.querySelector('#tut-btn-continue');

    if (iconEl) iconEl.src = ic[step.icon] || ic.advisor || ic.crown;
    if (titleEl) titleEl.textContent = mgr.paused ? t('tut_pausedLabel') : t(step.titleKey);
    if (progressEl) progressEl.textContent = mgr.getProgressText();
    if (descEl) descEl.textContent = mgr.paused ? '' : t(step.descKey);

    const hasWorldTarget = !mgr.paused && Boolean(mgr.getWorldHighlight());
    locateBtn.classList.toggle('is-hidden', !hasWorldTarget);
    locateBtn.innerHTML = `<img class="pixel-img" src="${ic.target || ic.home}" alt="" />`;
    locateBtn.setAttribute('data-tooltip', t('tut_locate'));
    locateBtn.setAttribute('aria-label', t('tut_locate'));

    const pauseLabel = mgr.paused ? t('tut_resume') : t('tut_pause');
    pauseBtn.innerHTML = `<img class="pixel-img" src="${mgr.paused ? ic.play : ic.pause}" alt="" />`;
    pauseBtn.setAttribute('data-tooltip', pauseLabel);
    pauseBtn.setAttribute('aria-label', pauseLabel);

    skipBtn.innerHTML = `<img class="pixel-img" src="${ic.skip || ic.close}" alt="" />`;
    skipBtn.setAttribute('data-tooltip', t('tut_skip'));
    skipBtn.setAttribute('aria-label', t('tut_skip'));

    if (mgr.paused) {
      hintEl.classList.add('is-hidden');
      continueBtn.classList.add('is-hidden');
      descEl.classList.add('is-hidden');
    } else {
      descEl.classList.remove('is-hidden');
      if (step.mode === 'continue') {
        hintEl.classList.add('is-hidden');
        continueBtn.classList.remove('is-hidden');
        continueBtn.textContent = mgr.stepIndex >= mgr.steps.length - 1 ? t('tut_finish') : t('tut_continue');
      } else {
        hintEl.classList.remove('is-hidden');
        hintEl.textContent = t('tut_actionHint');
        continueBtn.classList.add('is-hidden');
      }
    }

    this.updateSpotlight();
    if (typeof requestAnimationFrame === 'function') {
      cancelAnimationFrame(this.spotlightRaf);
      this.spotlightRaf = requestAnimationFrame(() => this.updateSpotlight());
    }
  }

  updateSpotlight() {
    if (!this.spotlightEl || !this.cardEl || !this.pointerEl) return;
    const mgr = this.manager;
    if (!mgr.active || mgr.paused || (mgr.game && mgr.game.isTitleMode)) {
      this.spotlightEl.classList.add('is-hidden');
      this.pointerEl.classList.add('is-hidden');
      return;
    }

    const step = mgr.getCurrentStep();
    if (!step || !step.uiSelector) {
      this.spotlightEl.classList.add('is-hidden');
      this.pointerEl.classList.add('is-hidden');
      return;
    }

    const target = document.querySelector(step.uiSelector);
    if (!target) {
      this.spotlightEl.classList.add('is-hidden');
      this.pointerEl.classList.add('is-hidden');
      return;
    }

    const rect = target.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      this.spotlightEl.classList.add('is-hidden');
      this.pointerEl.classList.add('is-hidden');
      return;
    }

    const pad = 4;
    const vv = window.visualViewport;
    const viewW = vv ? vv.width : window.innerWidth;
    const viewH = vv ? vv.height : window.innerHeight;
    const sLeft = Math.max(2, Math.round(rect.left - pad));
    const sTop = Math.max(2, Math.round(rect.top - pad));
    const sRight = Math.min(viewW - 2, Math.round(rect.right + pad));
    const sBottom = Math.min(viewH - 2, Math.round(rect.bottom + pad));
    const sW = Math.max(12, sRight - sLeft);
    const sH = Math.max(12, sBottom - sTop);

    this.spotlightEl.classList.remove('is-hidden');
    this.spotlightEl.style.left = `${sLeft}px`;
    this.spotlightEl.style.right = 'auto';
    this.spotlightEl.style.top = `${sTop}px`;
    this.spotlightEl.style.width = `${sW}px`;
    this.spotlightEl.style.height = `${sH}px`;

    // Show subtle directional pointer on the tutorial card pointing up/down toward the control
    if (step.pointerDir === 'up' || step.pointerDir === 'down') {
      this.pointerEl.classList.remove('is-hidden');
      this.pointerEl.dataset.dir = step.pointerDir;
      const cardRect = this.cardEl.getBoundingClientRect();
      const targetCenter = rect.left + rect.width * 0.5;
      const maxOffset = Math.max(20, (cardRect.width || 300) - 20);
      const clampedOffset = Math.max(20, Math.min(maxOffset, targetCenter - cardRect.left));
      this.pointerEl.style.left = `${Math.round(clampedOffset)}px`;
      this.pointerEl.style.right = 'auto';
    } else {
      this.pointerEl.classList.add('is-hidden');
    }
  }

  destroy() {
    window.removeEventListener('resize', this.resizeHandler);
    window.removeEventListener('orientationchange', this.resizeHandler);
    if (typeof cancelAnimationFrame === 'function' && this.spotlightRaf) {
      cancelAnimationFrame(this.spotlightRaf);
    }
  }
}
