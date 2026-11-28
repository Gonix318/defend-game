const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const goldText = document.getElementById("goldText");
const dmText = document.getElementById("dmText");
const hpText = document.getElementById("hpText");
const waveText = document.getElementById("waveText");
const selectedInfo = document.getElementById("selectedInfo");

let audioCtx = null;
function playTone(freq = 440, duration = 0.06, type = "square", gainVal = 0.03) {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (_) {}
}

function createInitialState(prevMouse = { x: 0, y: 0, inside: false }) {
  return {
    gold: GAME_CONFIG.startGold,
    dm: GAME_CONFIG.startDm,
    hp: GAME_CONFIG.startHp,
    wave: 0,
    speed: 1,
    paused: false,
    gameOver: false,
    buildType: null,
    selectedTower: null,
    mouse: prevMouse,
    passiveGoldTimer: 0,
    spawnQueue: [],
    spawnTimer: 0,
    towers: [],
    enemies: [],
    projectiles: [],
    particles: [],
    shockwaves: [],
    floatingTexts: []
  };
}

let state = createInitialState();

function startWave() {
  if (state.gameOver || state.spawnQueue.length > 0 || state.enemies.length > 0) return;

  state.wave += 1;
  const w = state.wave;
  const count = 6 + w * 2;
  const interval = Math.max(0.32, 0.95 - w * 0.04);

  for (let i = 0; i < count; i++) {
    let kind = "normal";
    if (w >= 2 && i % 4 === 3) kind = "tank";
    if (w >= 3 && i % 5 === 2) kind = "flyer";
    state.spawnQueue.push({ kind, interval });
  }

  if (w % 3 === 0) {
    state.spawnQueue.push({ kind: "boss", interval: 1.25 });
  }

  playTone(540, 0.12, "triangle", 0.05);
  spawnFloatingText(state.floatingTexts, canvas.width / 2, 70, `WAVE ${state.wave}!`, "#79c0ff");
}

function castBarrage() {
  const spec = SKILL_SPECS.barrage;
  if (state.gameOver || state.dm < spec.dmCost) return;

  state.dm -= spec.dmCost;
  playTone(260, 0.18, "sawtooth", 0.05);

  for (let i = 0; i < spec.rocketCount; i++) {
    const targetX = 80 + Math.random() * (canvas.width - 160);
    const targetY = 70 + Math.random() * (canvas.height - 140);
    const startX = targetX - 110;
    const startY = -20 - i * 28;
    const dx = targetX - startX;
    const dy = targetY - startY;
    const dist = Math.hypot(dx, dy) || 1;
    const spd = 480;

    state.projectiles.push({
      x: startX,
      y: startY,
      vx: (dx / dist) * spd,
      vy: (dy / dist) * spd,
      dmg: spec.dmg,
      aoe: spec.aoe,
      slow: 0,
      slowDuration: 0,
      color: "#ffa657",
      aaOnly: false
    });
  }

  spawnFloatingText(state.floatingTexts, canvas.width / 2, 100, "MƯA TÊN LỬA!", "#ffa657");
  updateHUD();
}

function castFreeze() {
  const spec = SKILL_SPECS.freeze;
  if (state.gameOver || state.dm < spec.dmCost) return;

  state.dm -= spec.dmCost;
  playTone(760, 0.2, "sine", 0.05);

  for (const e of state.enemies) {
    if (e.hp > 0) {
      e.slowTimer = Math.max(e.slowTimer, spec.duration);
      e.slowFactor = Math.max(e.slowFactor, spec.slowFactor);
      spawnParticles(state.particles, e.x, e.y, "#79c0ff", 6);
    }
  }

  spawnShockwave(state.shockwaves, canvas.width / 2, canvas.height / 2, 360, "#79c0ff");
  spawnFloatingText(state.floatingTexts, canvas.width / 2, 100, "BÃO BĂNG!", "#79c0ff");
  updateHUD();
}

function updateSelectedPanel() {
  const t = state.selectedTower;
  if (!t) {
    selectedInfo.innerHTML = `<p class="hint">Chọn trụ trên bản đồ để nâng cấp hoặc bán.</p>`;
    return;
  }

  const isMax = t.level >= GAME_CONFIG.maxTowerLevel;
  const upCost = Math.round(t.totalInvested * GAME_CONFIG.upgradeCostRatio);
  const sellValue = Math.round(t.totalInvested * GAME_CONFIG.sellRefundRatio);

  const statLine = t.isBarracks
    ? `Lính: <b>${t.soldiers.length}/${t.maxSoldiers}</b> | Máu lính: <b>${Math.round(t.soldierHp)}</b>`
    : `ST: <b>${Math.round(t.dmg)}</b> | Tầm: <b>${Math.round(t.range)}</b>`;

  selectedInfo.innerHTML = `
    <div><strong>${t.name}</strong> (Lv.${t.level}${isMax ? " - MAX" : ""})</div>
    <div>${statLine}</div>
    <div class="row-btns">
      <button id="btnUpgrade" type="button" ${isMax || state.gold < upCost ? "disabled" : ""}>
        ${isMax ? "Tối đa" : `Nâng (${upCost}G)`}
      </button>
      <button id="btnSell" class="danger" type="button">Bán (+${sellValue}G)</button>
    </div>
  `;

  const btnUp = document.getElementById("btnUpgrade");
  const btnSell = document.getElementById("btnSell");

  if (btnUp && !isMax) {
    btnUp.onclick = () => {
      if (state.gold < upCost || t.level >= GAME_CONFIG.maxTowerLevel) return;
      state.gold -= upCost;
      t.totalInvested += upCost;
      t.level += 1;
      t.range += GAME_CONFIG.upgradeRangeBonus;

      if (t.isBarracks) {
        t.soldierHp *= GAME_CONFIG.upgradeDmgMult;
        t.soldierDmg *= GAME_CONFIG.upgradeDmgMult;
        for (const s of t.soldiers) {
          s.maxHp = t.soldierHp;
          s.hp = s.maxHp;
          s.dmg = t.soldierDmg;
        }
      } else {
        t.dmg *= GAME_CONFIG.upgradeDmgMult;
        t.fireRate = Math.max(0.08, t.fireRate * GAME_CONFIG.upgradeFireRateMult);
      }

      playTone(700, 0.1, "sine", 0.05);
      spawnParticles(state.particles, t.x, t.y, "#58a6ff", 10);
      spawnFloatingText(state.floatingTexts, t.x, t.y - 18, `LV.${t.level}!`, "#58a6ff");
      updateHUD();
    };
  }

  if (btnSell) {
    btnSell.onclick = () => {
      state.gold += sellValue;
      state.towers = state.towers.filter(item => item !== t);
      state.selectedTower = null;
      playTone(300, 0.09, "triangle", 0.04);
      spawnFloatingText(state.floatingTexts, t.x, t.y - 14, `+${sellValue}G`);
      updateHUD();
    };
  }
}

function updateHUD() {
  goldText.textContent = Math.floor(state.gold);
  dmText.textContent = Math.floor(state.dm);
  hpText.textContent = Math.max(0, state.hp);
  waveText.textContent = state.wave;

  document.querySelectorAll(".tower-btn").forEach(btn => {
    const type = btn.dataset.type;
    const cost = TOWER_SPECS[type].cost;
    btn.classList.toggle("active", state.buildType === type);
    btn.disabled = state.gameOver || (state.gold < cost && state.buildType !== type);
  });

  document.getElementById("btnNextWave").disabled =
    state.gameOver || state.spawnQueue.length > 0 || state.enemies.length > 0;

  document.getElementById("btnSkillBarrage").disabled =
    state.gameOver || state.dm < SKILL_SPECS.barrage.dmCost;

  document.getElementById("btnSkillFreeze").disabled =
    state.gameOver || state.dm < SKILL_SPECS.freeze.dmCost;

  updateSelectedPanel();
}

function update(dt) {
  if (state.paused || state.gameOver) return;

  // Vàng thụ động theo thời gian
  state.passiveGoldTimer += dt;
  if (state.passiveGoldTimer >= 1) {
    const wholeSecs = Math.floor(state.passiveGoldTimer);
    state.passiveGoldTimer -= wholeSecs;
    state.gold += wholeSecs * GAME_CONFIG.passiveGoldPerSec;
  }

  // Spawn quái theo hàng đợi
  if (state.spawnQueue.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      const next = state.spawnQueue.shift();
      state.enemies.push(createEnemy(next.kind, state.wave));
      state.spawnTimer = state.spawnQueue.length > 0 ? state.spawnQueue[0].interval : 0;
    }
  }

  updateTowers(dt, state, playTone);
  updateEnemies(dt, state, playTone);
  updateProjectiles(dt, state, playTone);

  // Thu thập phần thưởng khi quái chết
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    if (e.hp <= 0) {
      if (e.blockedBy && e.blockedBy.target === e) {
        e.blockedBy.target = null;
      }
      state.gold += e.reward;
      state.dm += e.dmDrop;
      spawnParticles(state.particles, e.x, e.y, e.color, 11);
      spawnFloatingText(state.floatingTexts, e.x, e.y - 12, `+${e.reward}G +${e.dmDrop}DM`, "#f2cc60");
      state.enemies.splice(i, 1);
    }
  }

  updateEffects(dt, state);
  updateHUD();
}

function drawTowersAndSoldiers() {
  for (const t of state.towers) {
    ctx.save();

    if (t.isBarracks) {
      // Vẽ điểm tập kết lính chặn
      if (t.rallyPoint) {
        ctx.strokeStyle = "rgba(63, 185, 80, 0.35)";
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(t.rallyPoint.x, t.rallyPoint.y, 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Thân nhà lính
      ctx.fillStyle = "#1b2b22";
      ctx.strokeStyle = state.selectedTower === t ? "#f2cc60" : t.color;
      ctx.lineWidth = state.selectedTower === t ? 3 : 2;
      ctx.beginPath();
      ctx.roundRect(t.x - 16, t.y - 16, 32, 32, 6);
      ctx.fill();
      ctx.stroke();

      // Vẽ từng lính chặn
      for (const s of t.soldiers) {
        ctx.fillStyle = "#3fb950";
        ctx.strokeStyle = "#0d1117";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const hpPct = Math.max(0, s.hp / s.maxHp);
        ctx.fillStyle = "#30363d";
        ctx.fillRect(s.x - 8, s.y - 13, 16, 3);
        ctx.fillStyle = "#3fb950";
        ctx.fillRect(s.x - 8, s.y - 13, 16 * hpPct, 3);
      }
    } else {
      // Trụ hỏa lực
      ctx.translate(t.x, t.y);
      ctx.fillStyle = "#21262d";
      ctx.strokeStyle = state.selectedTower === t ? "#f2cc60" : t.color;
      ctx.lineWidth = state.selectedTower === t ? 3 : 2;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.rotate(t.angle);
      ctx.fillStyle = t.color;
      ctx.fillRect(0, -4, 21, 8);
    }

    ctx.restore();

    ctx.fillStyle = "#e6edf3";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`L${t.level}`, t.x, t.y + 27);
  }
}

function drawEnemies() {
  for (const e of state.enemies) {
    ctx.save();

    if (e.flying) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 18, e.radius * 0.85, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = e.slowTimer > 0 ? "#79c0ff" : e.color;
    ctx.strokeStyle = "#0d1117";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const bw = e.radius * 2;
    const pct = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = "#30363d";
    ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw, 4);
    ctx.fillStyle = e.slowTimer > 0 ? "#79c0ff" : "#3fb950";
    ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw * pct, 4);

    if (e.label) {
      ctx.fillStyle = "#f2cc60";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(e.label, e.x, e.y - e.radius - 14);
    }

    ctx.restore();
  }
}

function draw() {
  drawMap(ctx, canvas.width, canvas.height);

  // Xem trước vị trí đặt trụ
  if (state.buildType && state.mouse.inside && !state.gameOver) {
    const spec = TOWER_SPECS[state.buildType];
    const valid = canPlaceTower(state.mouse.x, state.mouse.y, state.towers, canvas.width, canvas.height);

    ctx.save();
    ctx.beginPath();
    ctx.arc(state.mouse.x, state.mouse.y, spec.range, 0, Math.PI * 2);
    ctx.fillStyle = valid ? "rgba(88, 166, 255, 0.12)" : "rgba(248, 81, 73, 0.16)";
    ctx.fill();
    ctx.strokeStyle = valid ? "#58a6ff" : "#f85149";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(state.mouse.x, state.mouse.y, 15, 0, Math.PI * 2);
    ctx.fillStyle = valid ? spec.color : "#f85149";
    ctx.globalAlpha = 0.65;
    ctx.fill();
    ctx.restore();
  }

  // Tầm hoạt động của trụ đang chọn
  if (state.selectedTower) {
    const s = state.selectedTower;
    ctx.save();
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.range, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(242, 204, 96, 0.1)";
    ctx.fill();
    ctx.strokeStyle = "#f2cc60";
    ctx.stroke();
    ctx.restore();
  }

  drawTowersAndSoldiers();
  drawEnemies();

  // Đạn
  for (const p of state.projectiles) {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.aoe > 0 ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sóng xung kích
  for (const sw of state.shockwaves) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, sw.alpha);
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Hạt hiệu ứng
  for (const pt of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life * 2);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    ctx.restore();
  }

  // Chữ nổi
  for (const ft of state.floatingTexts) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, ft.life);
    ctx.fillStyle = ft.color;
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  if (state.gameOver) {
    ctx.save();
    ctx.fillStyle = "rgba(13, 17, 23, 0.8)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ff7b72";
    ctx.font = "bold 40px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CĂN CỨ ĐÃ THẤT THỦ!", canvas.width / 2, canvas.height / 2 - 12);
    ctx.fillStyle = "#8b949e";
    ctx.font = "18px sans-serif";
    ctx.fillText(`Bạn đã trụ được đến Wave ${state.wave}`, canvas.width / 2, canvas.height / 2 + 26);
    ctx.restore();
  }
}

// Sự kiện giao diện
document.querySelectorAll(".tower-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const type = btn.dataset.type;
    state.buildType = state.buildType === type ? null : type;
    state.selectedTower = null;
    updateHUD();
  });
});

canvas.addEventListener("mousemove", e => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  state.mouse.x = (e.clientX - rect.left) * scaleX;
  state.mouse.y = (e.clientY - rect.top) * scaleY;
  state.mouse.inside = true;
});

canvas.addEventListener("mouseleave", () => {
  state.mouse.inside = false;
});

canvas.addEventListener("click", () => {
  if (state.gameOver) return;
  const { x, y } = state.mouse;

  if (state.buildType) {
    const spec = TOWER_SPECS[state.buildType];
    if (state.gold >= spec.cost && canPlaceTower(x, y, state.towers, canvas.width, canvas.height)) {
      state.gold -= spec.cost;
      state.towers.push(createTower(state.buildType, x, y));
      playTone(460, 0.08, "sine", 0.04);
      spawnParticles(state.particles, x, y, spec.color, 9);
      state.buildType = null;
    }
    updateHUD();
    return;
  }

  const clicked = state.towers.find(t => Math.hypot(t.x - x, t.y - y) <= 19);
  state.selectedTower = clicked || null;
  updateHUD();
});

window.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    state.buildType = null;
    state.selectedTower = null;
    updateHUD();
    return;
  }
  const matchedType = Object.values(TOWER_SPECS).find(spec => spec.key === e.key);
  if (matchedType && !state.gameOver) {
    state.buildType = state.buildType === matchedType.id ? null : matchedType.id;
    state.selectedTower = null;
    updateHUD();
  }
});

document.getElementById("btnNextWave").onclick = () => {
  startWave();
  updateHUD();
};

document.getElementById("btnSkillBarrage").onclick = castBarrage;
document.getElementById("btnSkillFreeze").onclick = castFreeze;

document.getElementById("btnPause").onclick = function () {
  state.paused = !state.paused;
  this.textContent = state.paused ? "Tiếp tục" : "Tạm dừng";
  this.classList.toggle("active", state.paused);
};

function setSpeed(spd, btnId) {
  state.speed = spd;
  ["btnSpeed1", "btnSpeed2", "btnSpeed3"].forEach(id => {
    document.getElementById(id).classList.toggle("active", id === btnId);
  });
}

document.getElementById("btnSpeed1").onclick = () => setSpeed(1, "btnSpeed1");
document.getElementById("btnSpeed2").onclick = () => setSpeed(2, "btnSpeed2");
document.getElementById("btnSpeed3").onclick = () => setSpeed(3, "btnSpeed3");

document.getElementById("btnRestart").onclick = () => {
  state = createInitialState(state.mouse);
  document.getElementById("btnPause").textContent = "Tạm dừng";
  document.getElementById("btnPause").classList.remove("active");
  setSpeed(1, "btnSpeed1");
  updateHUD();
};

let lastTime = performance.now();
function loop(now) {
  const rawDt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(rawDt * state.speed);
  draw();
  requestAnimationFrame(loop);
}

updateHUD();
requestAnimationFrame(loop);
