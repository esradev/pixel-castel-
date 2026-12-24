// Crownhold — Developer-Only Navigation & Simulation Debug Overlay
// Strictly disabled by default and never exposed as a button in normal gameplay.
// Enable via ?debug=1, window.__CROWNHOLD_DEBUG__ = true, or Ctrl+Shift+D.

import { TILE_SIZE } from '../config.js';
import { CollisionSystem, NavigationSystem } from './core.js';
import { ReservationSystem } from './interactions.js';

let debugFlag = false;

export function isDebugEnabled() {
  if (typeof window === 'undefined') return false;
  if (window.__CROWNHOLD_DEBUG__ === true) return true;
  if (debugFlag) return true;
  try {
    return new URLSearchParams(window.location.search).get('debug') === '1';
  } catch {
    return false;
  }
}

export function setDebugEnabled(enabled) {
  debugFlag = Boolean(enabled);
  if (typeof window !== 'undefined') {
    window.__CROWNHOLD_DEBUG__ = debugFlag;
  }
}

export function toggleDebugMode() {
  const next = !isDebugEnabled();
  setDebugEnabled(next);
  return next;
}

export function renderDebugOverlay(ctx, game) {
  if (!isDebugEnabled() || !game || !game.world) return;
  const { world, buildings, workers, units } = game;
  const nav = NavigationSystem.getNavState(world, buildings);
  const reg = ReservationSystem.forWorld(world).getDebugSnapshot();

  ctx.save();

  // 1. Navigation grid & blocked cells
  ctx.lineWidth = 0.6;
  for (let ty = 0; ty < nav.rows; ty++) {
    for (let tx = 0; tx < nav.cols; tx++) {
      const blocked = nav.blocked[ty * nav.cols + tx] === 1;
      const x = tx * TILE_SIZE;
      const y = ty * TILE_SIZE;
      if (blocked) {
        ctx.fillStyle = 'rgba(220, 50, 50, 0.24)';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);
    }
  }

  // 2. Reserved resource nodes
  for (let i = 0; i < reg.resNodes.length; i++) {
    const rn = reg.resNodes[i];
    ctx.strokeStyle = '#6cf0a0';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(rn.tx * TILE_SIZE + 2, rn.ty * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
  }

  // 3. Draw helper for paths, destinations, collision circles, states, stuck markers
  const drawActor = (a, isWorker) => {
    const r = CollisionSystem.getUnitRadius(a);

    // Current path
    if (a.path && a.path.length > 0) {
      ctx.strokeStyle = isWorker ? 'rgba(245, 212, 110, 0.85)' : a.team === 'enemy' ? 'rgba(255, 100, 100, 0.85)' : 'rgba(110, 195, 255, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      for (let k = 0; k < a.path.length; k++) {
        ctx.lineTo(a.path[k].x, a.path[k].y);
      }
      ctx.stroke();

      const last = a.path[a.path.length - 1];
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.arc(last.x, last.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Collision circle
    ctx.strokeStyle = a.isStuck ? '#ff4242' : isWorker ? '#f5d46e' : a.team === 'enemy' ? '#ff7070' : '#7ac2ff';
    ctx.lineWidth = a.isStuck ? 1.8 : 1.0;
    ctx.beginPath();
    ctx.arc(a.x, a.y, r, 0, Math.PI * 2);
    ctx.stroke();

    // State & stuck tag
    ctx.font = 'bold 6px monospace';
    ctx.textAlign = 'center';
    const label = a.isStuck ? `!${a.state}` : a.state;
    ctx.fillStyle = '#000';
    ctx.fillText(label, a.x + 0.7, a.y - r - 2.3);
    ctx.fillStyle = a.isStuck ? '#ff5c5c' : '#ffffff';
    ctx.fillText(label, a.x, a.y - r - 3);
  };

  for (let i = 0; i < workers.length; i++) drawActor(workers[i], true);
  for (let i = 0; i < units.length; i++) {
    if (units[i].hp > 0) drawActor(units[i], false);
  }

  ctx.restore();
}
