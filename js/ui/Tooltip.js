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
    window.addEventListener('orientationchange', () => this.hide());
  }

  show(target, text) {
    if (!text || !target) return;
    this.activeTarget = target;
    this.el.textContent = text;
    // Reset physical edges before measuring so RTL/LTR width wraps accurately
    this.el.style.left = '0px';
    this.el.style.right = 'auto';
    this.el.style.top = '0px';
    this.el.classList.remove('is-hidden');

    const vv = window.visualViewport;
    const viewW = vv ? vv.width : window.innerWidth;
    const viewH = vv ? vv.height : window.innerHeight;
    const offsetX = vv ? vv.offsetLeft : 0;
    const offsetY = vv ? vv.offsetTop : 0;
    const pad = 8;

    const rect = target.getBoundingClientRect();
    const maxW = Math.max(120, Math.min(260, viewW - pad * 2));
    this.el.style.maxWidth = `${Math.round(maxW)}px`;

    const tRect = this.el.getBoundingClientRect();
    const tw = Math.min(tRect.width || this.el.offsetWidth || 100, viewW - pad * 2);
    const th = Math.min(tRect.height || this.el.offsetHeight || 28, viewH - pad * 2);

    let left = rect.left + rect.width / 2 - tw / 2;
    left = Math.max(offsetX + pad, Math.min(offsetX + viewW - tw - pad, left));

    // Prefer above button; flip below if near top HUD edge
    let top = rect.top - th - 6;
    if (top < offsetY + pad) {
      top = rect.bottom + 6;
    }
    top = Math.max(offsetY + pad, Math.min(offsetY + viewH - th - pad, top));

    this.el.style.left = `${Math.round(left)}px`;
    this.el.style.right = 'auto';
    this.el.style.top = `${Math.round(top)}px`;
  }

  hide() {
    this.activeTarget = null;
    clearTimeout(this.pressTimer);
    clearTimeout(this.hideTimer);
    this.el.classList.add('is-hidden');
  }
}
