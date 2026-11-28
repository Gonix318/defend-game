function createTower(typeKey, x, y) {
  const spec = TOWER_SPECS[typeKey];
  const rally = spec.isBarracks ? closestPointOnPath(x, y) : null;

  const tower = {
    ...spec,
    x,
    y,
    level: 1,
    cd: 0,
    angle: 0,
    totalInvested: spec.cost,
    rallyPoint: rally ? { x: rally.x, y: rally.y } : null,
    soldiers: []
  };

  if (tower.isBarracks) {
    for (let i = 0; i < tower.maxSoldiers; i++) {
      tower.soldiers.push(createSoldier(tower, i));
    }
  }
  return tower;
}

function createSoldier(tower, slotIndex) {
  const offset = (slotIndex === 0 ? -12 : 12);
  return {
    x: tower.x,
    y: tower.y,
    homeX: tower.rallyPoint.x + offset,
    homeY: tower.rallyPoint.y + (slotIndex === 0 ? -4 : 4),
    hp: tower.soldierHp,
    maxHp: tower.soldierHp,
    dmg: tower.soldierDmg,
    atkRate: tower.soldierAtkRate,
    cd: 0,
    speed: 75,
    target: null
  };
}

function createEnemy(kind, wave) {
  const spec = ENEMY_SPECS[kind];
  const scale = 1 + (wave - 1) * 0.22;
  const start = MAP_DATA.waypoints[0];

  return {
    ...spec,
    hp: spec.hp * scale,
    maxHp: spec.hp * scale,
    x: start.x,
    y: start.y - (spec.flying ? 18 : 0),
    wpIndex: 1,
    slowTimer: 0,
    slowFactor: 0,
    blockedBy: null
  };
}

function updateBarracks(tower, dt, state) {
  // Hồi lính nếu thiếu quân số
  if (tower.soldiers.length < tower.maxSoldiers) {
    tower.cd -= dt;
    if (tower.cd <= 0) {
      const slot = tower.soldiers.length;
      tower.soldiers.push(createSoldier(tower, slot));
      tower.cd = tower.spawnCooldown;
      spawnParticles(state.particles, tower.x, tower.y, tower.color, 6);
    }
  }

  for (let i = tower.soldiers.length - 1; i >= 0; i--) {
    const s = tower.soldiers[i];
    if (s.cd > 0) s.cd -= dt;

    // Kiểm tra mục tiêu hiện tại còn sống và trong tầm không
    if (s.target && (s.target.hp <= 0 || Math.hypot(s.target.x - s.homeX, s.target.y - s.homeY) > 75)) {
      if (s.target.blockedBy === s) s.target.blockedBy = null;
      s.target = null;
    }

    // Tìm quái bộ binh gần điểm tập kết
    if (!s.target) {
      let bestDist = 65;
      for (const e of state.enemies) {
        if (e.flying || e.hp <= 0) continue;
        if (e.blockedBy && e.blockedBy !== s) continue;
        const d = Math.hypot(e.x - s.homeX, e.y - s.homeY);
        if (d < bestDist) {
          bestDist = d;
          s.target = e;
        }
      }
      if (s.target) s.target.blockedBy = s;
    }

    if (s.target) {
      const dx = s.target.x - s.x;
      const dy = s.target.y - s.y;
      const d = Math.hypot(dx, dy);
      if (d > 18) {
        s.x += (dx / d) * s.speed * dt;
        s.y += (dy / d) * s.speed * dt;
      } else if (s.cd <= 0) {
        s.cd = s.atkRate;
        s.target.hp -= s.dmg;
        spawnParticles(state.particles, s.target.x, s.target.y, "#3fb950", 3);
      }
    } else {
      // Quay về điểm tập kết
      const dx = s.homeX - s.x;
      const dy = s.homeY - s.y;
      const d = Math.hypot(dx, dy);
      if (d > 2) {
        s.x += (dx / d) * s.speed * dt;
        s.y += (dy / d) * s.speed * dt;
      }
      // Tự hồi máu nhẹ khi rảnh
      s.hp = Math.min(s.maxHp, s.hp + 10 * dt);
    }

    if (s.hp <= 0) {
      if (s.target && s.target.blockedBy === s) s.target.blockedBy = null;
      spawnParticles(state.particles, s.x, s.y, "#3fb950", 8);
      tower.soldiers.splice(i, 1);
      tower.cd = tower.spawnCooldown;
    }
  }
}

function updateTowers(dt, state, playTone) {
  for (const t of state.towers) {
    if (t.isBarracks) {
      updateBarracks(t, dt, state);
      continue;
    }

    t.cd -= dt;
    let chosen = null;
    let bestScore = -1;

    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      if (t.aaOnly && !e.flying) continue;
      if (Math.hypot(e.x - t.x, e.y - t.y) <= t.range) {
        const score = e.wpIndex * 1000 - Math.hypot(
          e.x - MAP_DATA.waypoints[Math.min(e.wpIndex, MAP_DATA.waypoints.length - 1)].x,
          e.y - MAP_DATA.waypoints[Math.min(e.wpIndex, MAP_DATA.waypoints.length - 1)].y
        );
        if (score > bestScore) {
          bestScore = score;
          chosen = e;
        }
      }
    }

    if (chosen) {
      t.angle = Math.atan2(chosen.y - t.y, chosen.x - t.x);
      if (t.cd <= 0) {
        t.cd = t.fireRate;
        state.projectiles.push({
          x: t.x + Math.cos(t.angle) * 14,
          y: t.y + Math.sin(t.angle) * 14,
          vx: Math.cos(t.angle) * t.projSpeed,
          vy: Math.sin(t.angle) * t.projSpeed,
          dmg: t.dmg,
          aoe: t.aoe,
          slow: t.slow,
          slowDuration: t.slowDuration,
          color: t.color,
          aaOnly: t.aaOnly
        });
        playTone(t.aoe > 0 ? 220 : 620, 0.04, "square", 0.015);
      }
    }
  }
}

function updateEnemies(dt, state, playTone) {
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];

    if (e.slowTimer > 0) e.slowTimer -= dt;

    // Nếu đang bị lính chặn đường giữ chân
    if (e.blockedBy && e.blockedBy.hp > 0 && !e.flying) {
      e.blockAtkCd = (e.blockAtkCd || 0) - dt;
      if (e.blockAtkCd <= 0) {
        e.blockAtkCd = 0.9;
        e.blockedBy.hp -= (e.kind === "boss" ? 35 : (e.kind === "tank" ? 20 : 12));
      }
      continue;
    } else {
      e.blockedBy = null;
    }

    const spd = e.speed * (e.slowTimer > 0 ? (1 - e.slowFactor) : 1);
    const wp = MAP_DATA.waypoints[e.wpIndex];

    if (!wp) {
      state.hp -= e.baseDmg;
      spawnParticles(state.particles, e.x, e.y, "#f85149", 14);
      spawnShockwave(state.shockwaves, e.x, e.y, 45, "#f85149");
      playTone(150, 0.2, "sawtooth", 0.06);
      state.enemies.splice(i, 1);
      if (state.hp <= 0) {
        state.hp = 0;
        state.gameOver = true;
      }
      continue;
    }

    const tx = wp.x;
    const ty = wp.y - (e.flying ? 18 : 0);
    const dx = tx - e.x;
    const dy = ty - e.y;
    const d = Math.hypot(dx, dy);

    if (d <= spd * dt) {
      e.x = tx;
      e.y = ty;
      e.wpIndex += 1;
    } else {
      e.x += (dx / d) * spd * dt;
      e.y += (dy / d) * spd * dt;
    }
  }
}

function updateProjectiles(dt, state, playTone) {
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    let hit = false;
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      if (p.aaOnly && !e.flying) continue;

      if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + 6) {
        hit = true;
        if (p.aoe > 0) {
          spawnParticles(state.particles, p.x, p.y, p.color, 12);
          spawnShockwave(state.shockwaves, p.x, p.y, p.aoe, p.color);
          playTone(180, 0.08, "sawtooth", 0.025);

          for (const other of state.enemies) {
            if (other.hp <= 0) continue;
            if (Math.hypot(other.x - p.x, other.y - p.y) <= p.aoe) {
              other.hp -= p.dmg;
              if (p.slow > 0) {
                other.slowTimer = Math.max(other.slowTimer, p.slowDuration);
                other.slowFactor = Math.max(other.slowFactor, p.slow);
              }
            }
          }
        } else {
          spawnParticles(state.particles, p.x, p.y, p.color, 4);
          e.hp -= p.dmg;
          if (p.slow > 0) {
            e.slowTimer = Math.max(e.slowTimer, p.slowDuration);
            e.slowFactor = Math.max(e.slowFactor, p.slow);
          }
        }
        break;
      }
    }

    if (
      hit ||
      p.x < -30 ||
      p.x > GAME_CONFIG.canvasWidth + 30 ||
      p.y < -30 ||
      p.y > GAME_CONFIG.canvasHeight + 30
    ) {
      state.projectiles.splice(i, 1);
    }
  }
}

function spawnParticles(particles, x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 25 + Math.random() * 95;
    particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life: 0.35 + Math.random() * 0.25,
      color
    });
  }
}

function spawnShockwave(shockwaves, x, y, maxRadius, color) {
  shockwaves.push({
    x,
    y,
    radius: 6,
    maxRadius,
    alpha: 0.9,
    color
  });
}

function spawnFloatingText(floatingTexts, x, y, text, color = "#f2cc60") {
  floatingTexts.push({
    x,
    y,
    text,
    color,
    life: 0.9
  });
}

function updateEffects(dt, state) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }

  for (let i = state.shockwaves.length - 1; i >= 0; i--) {
    const sw = state.shockwaves[i];
    sw.radius += 220 * dt;
    sw.alpha -= 2.4 * dt;
    if (sw.alpha <= 0 || sw.radius >= sw.maxRadius) {
      state.shockwaves.splice(i, 1);
    }
  }

  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.y -= 28 * dt;
    ft.life -= dt;
    if (ft.life <= 0) state.floatingTexts.splice(i, 1);
  }
}
