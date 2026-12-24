// Crownhold — Compact Top-Left Kingdom Advisor Panel
// Minimal medieval pixel-art suggestion bar with portrait, concise tip,
// optional locate/action icon, next suggestion icon, and dismiss button.
// Adapts cleanly to Persian (RTL) and mobile/desktop screens.

import { isRTL, t } from '../i18n.js';

export class AdvisorPanel {
  constructor(manager, sprites, rootEl) {
    this.manager = manager;
    this.sprites = sprites;
    this.rootEl = rootEl;
    this.buildDOM();
  }

  buildDOM() {
    if (!this.rootEl) return;
    this.rootEl.innerHTML = `
      <div class="adv-portrait-wrap">
        <img class="adv-portrait pixel-img" id="adv-portrait" alt="" />
        <img class="adv-action-badge pixel-img is-hidden" id="adv-action-badge" alt="" />
      </div>
      <button type="button" class="adv-body" id="adv-body" aria-label="">
        <span class="adv-text" id="adv-text"></span>
      </button>
      <div class="adv-controls">
        <button type="button" class="adv-mini-btn" id="adv-btn-next" data-tooltip="" aria-label=""></button>
        <button type="button" class="adv-mini-btn" id="adv-btn-dismiss" data-tooltip="" aria-label=""></button>
      </div>
    `;

    this.rootEl.querySelector('#adv-body').addEventListener('click', () => this.manager.activateCurrent());
    this.rootEl.querySelector('#adv-btn-next').addEventListener('click', (e) => {
      e.stopPropagation();
      this.manager.requestNext();
    });
    this.rootEl.querySelector('#adv-btn-dismiss').addEventListener('click', (e) => {
      e.stopPropagation();
      this.manager.dismissCurrent();
    });
  }

  hide() {
    if (this.rootEl) this.rootEl.classList.add('is-hidden');
  }

  render() {
    if (!this.rootEl) return;
    const mgr = this.manager;
    const g = mgr.game;

    if (
      !mgr.isEnabled() ||
      (typeof mgr.isActivated === 'function' && !mgr.isActivated()) ||
      !mgr.current ||
      (g && (g.isTitleMode || g.state === 'GAME_OVER' || g.state === 'VICTORY'))
    ) {
      this.hide();
      return;
    }

    const rec = mgr.current;
    const ic = this.sprites.icons;
    this.rootEl.classList.remove('is-hidden');
    this.rootEl.classList.toggle('is-rtl', isRTL());
    this.rootEl.dataset.severity = rec.severity || 'info';

    const portrait = this.rootEl.querySelector('#adv-portrait');
    const badge = this.rootEl.querySelector('#adv-action-badge');
    const bodyBtn = this.rootEl.querySelector('#adv-body');
    const textEl = this.rootEl.querySelector('#adv-text');
    const nextBtn = this.rootEl.querySelector('#adv-btn-next');
    const dismissBtn = this.rootEl.querySelector('#adv-btn-dismiss');

    if (portrait) portrait.src = ic.advisor || ic.crown;
    if (badge) {
      const actionIcon = ic[rec.icon];
      if (actionIcon && rec.icon !== 'advisor') {
        badge.src = actionIcon;
        badge.classList.remove('is-hidden');
      } else {
        badge.classList.add('is-hidden');
      }
    }

    const msg = t(rec.textKey);
    if (textEl) textEl.textContent = msg;
    if (bodyBtn) {
      bodyBtn.setAttribute('aria-label', `${t('adv_title')}: ${msg}`);
      bodyBtn.setAttribute('data-tooltip', t('adv_locate'));
    }

    nextBtn.classList.toggle('is-hidden', mgr.candidates.length <= 1);
    nextBtn.innerHTML = `<img class="pixel-img" src="${ic.nextIcon || ic.rotate}" alt="" />`;
    nextBtn.setAttribute('data-tooltip', t('adv_next'));
    nextBtn.setAttribute('aria-label', t('adv_next'));

    dismissBtn.innerHTML = `<img class="pixel-img" src="${ic.close}" alt="" />`;
    dismissBtn.setAttribute('data-tooltip', t('adv_dismiss'));
    dismissBtn.setAttribute('aria-label', t('adv_dismiss'));
  }
}
