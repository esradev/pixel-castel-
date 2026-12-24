// Crownhold — Projectiles, Particles, Popups & Touch Ripples

export function spawnArrow(projectiles, fromX, fromY, target, damage, team, speed = 195) {
  projectiles.push({
    x: fromX,
    y: fromY,
    startX: fromX,
    startY: fromY,
    targetX: target.x,
    targetY: target.y - 6,
    targetId: target.id,
    progress: 0,
    duration: Math.max(0.18, Math.hypot(target.x - fromX, target.y - fromY) / speed),
    damage,
    team,
    arcHeight: Math.min(26, Math.max(8, Math.hypot(target.x - fromX, target.y - fromY) * 0.16)),
  });
}

export function spawnParticles(particles, x, y, count, color, speed = 28, life = 0.45, size = 2) {
  for (let i = 0; i < count; i++) {
    if (particles.length > 180) particles.shift();
    const angle = Math.random() * Math.PI * 2;
    const spd = speed * (0.4 + Math.random() * 0.8);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - 14,
      life,
      maxLife: life,
      color,
      size,
      gravity: 65,
    });
  }
}

export function spawnSmoke(particles, x, y) {
  if (particles.length > 180) return;
  particles.push({
    x: x + (Math.random() - 0.5) * 2,
    y,
    vx: 5 + Math.random() * 4,
    vy: -12 - Math.random() * 6,
    life: 1.5 + Math.random() * 0.5,
    maxLife: 2.0,
    color: Math.random() < 0.5 ? '#ded8cb' : '#bdb6a8',
    size: 3,
    gravity: -4,
  });
}

export function spawnPopup(popups, x, y, text, color = '#f6e08c', life = 0.85) {
  if (popups.length > 40) popups.shift();
  popups.push({
    x,
    y,
    text,
    color,
    life,
    maxLife: life,
  });
}

export function spawnRipple(ripples, x, y, color = '#f2d98a') {
  if (ripples.length > 12) ripples.shift();
  ripples.push({
    x,
    y,
    life: 0.45,
    maxLife: 0.45,
    color,
  });
}

export function spawnDust(particles, x, y) {
  if (particles.length > 180) return;
  particles.push({
    x: x + (Math.random() - 0.5) * 4,
    y: y + (Math.random() - 0.5) * 2,
    vx: (Math.random() - 0.5) * 8,
    vy: -6 - Math.random() * 5,
    life: 0.35 + Math.random() * 0.2,
    maxLife: 0.55,
    color: Math.random() < 0.5 ? '#cbb185' : '#dfd0b4',
    size: 2,
    gravity: -2,
  });
}

export function spawnCorpse(corpses, unit) {
  if (!corpses) return;
  if (corpses.length > 24) corpses.shift();
  corpses.push({
    type: unit.type,
    variant: unit.variant || 0,
    x: unit.x,
    y: unit.y,
    facing: unit.facing || 1,
    life: 2.2,
    maxLife: 2.2,
  });
}

export function updateEffects(particles, popups, ripples, dt, corpses = null) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.gravity * dt;
  }

  for (let i = popups.length - 1; i >= 0; i--) {
    const f = popups[i];
    f.life -= dt;
    if (f.life <= 0) {
      popups.splice(i, 1);
      continue;
    }
    f.y -= 18 * dt;
  }

  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.life -= dt;
    if (r.life <= 0) {
      ripples.splice(i, 1);
    }
  }

  if (corpses) {
    for (let i = corpses.length - 1; i >= 0; i--) {
      corpses[i].life -= dt;
      if (corpses[i].life <= 0) corpses.splice(i, 1);
    }
  }
}
