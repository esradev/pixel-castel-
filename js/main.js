// Crownhold — Application Entry Point

import { CrownholdGame } from './game.js';

function boot() {
  window.crownhold = new CrownholdGame();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
