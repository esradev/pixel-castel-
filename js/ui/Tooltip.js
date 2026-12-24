// Crownhold — Reusable Desktop Hover & Mobile Long-Press Tooltip System
// Keeps icon-first buttons crystal clear without permanent text labels.
// Pure DOM + vanilla JS. Zero dependencies.

export class TooltipController {
  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'pixel-tooltip is-hidden';
    this.el.setAttribute('role', 'tooltip');
    document.body.appendChild(this.el);

    this.activeTarget = null;
    this.pressTimer = null;
    this.hideTimer = null;

    this.bind();
  }

  bind() {
    // Desktop hover & keyboard focus
    document.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch') return;
      const target = e.target.closest('[data-tooltip]');
      if (!target) return;
      this.show(target, target.getAttribute('data-tooltip'));
    });

    document.addEventListener('pointerout', (e) => {
      if (e.pointerType === 'touch') return;
      const target = e.target.closest('[data-tooltip]');
      if (target && target === this.activeTarget) {
        this.hide();
      }
    });

    document.addEventListener('focusin', (e) => {
      const target = e.target.closest('[data-tooltip]');
      if (target) this.show(target, target.getAttribute('data-tooltip'));
    });

    document.addEventListener('focusout', () => this.hide());

    // Mobile long-press tooltip (400ms hold, clears on release/move)
    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') {
        this.hide();
        return;
      }
      const target = e.target.closest('[data-tooltip]');
      if (!target) {
        this.hide();
        return;
      }
      clearTimeout(this.pressTimer);
      this.pressTimer = setTimeout(() => {
        this.show(target, target.getAttribute('data-tooltip'));
        clearTimeout(this.hideTimer);
        this.hideTimer = setTimeout(() => this.hide(), 1800);
      }, 380);
    }, { passive: true });

    const cancelPress = () => {
      clearTimeout(this.pressTimer);
    };
    document.addEventListener('pointerup', cancelPress, { passive: true });
    document.addEventListener('pointercancel', cancelPress, { passive: true });
    document.addEventListener('pointermove', cancelPress, { passive: true });
    window.addEventListener('scroll', () => this.hide(), { passive: true });
    window.addEventListener('resize', () => this.hide());
  }

  show(target, text) {
    if (!text || !target) return;
    this.activeTarget = target;
    this.el.textContent = text;
    this.el.classList.remove('is-hidden');

    const rect = target.getBoundingClientRect();
    const tRect = this.el.getBoundingClientRect();
    const pad = 6;
    let left = rect.left + rect.width / 2 - tRect.width / 2;
    left = Math.max(pad, Math.min(window.innerWidth - tRect.width - pad, left));

    // Prefer above button; flip below if near top HUD edge
    let top = rect.top - tRect.height - 6;
    if (top < 6) {
      top = rect.bottom + 6;
    }
    top = Math.max(pad, Math.min(window.innerHeight - tRect.height - pad, top));

    this.el.style.left = `${Math.round(left)}px`;
    this.el.style.top = `${Math.round(top)}px`;
  }

  hide() {
    this.activeTarget = null;
    clearTimeout(this.pressTimer);
    clearTimeout(this.hideTimer);
    this.el.classList.add('is-hidden');
  }
}
