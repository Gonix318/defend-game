const MAP_DATA = {
  waypoints: [
    { x: -24, y: 125 },
    { x: 185, y: 125 },
    { x: 185, y: 375 },
    { x: 430, y: 375 },
    { x: 430, y: 145 },
    { x: 615, y: 145 },
    { x: 615, y: 405 },
    { x: 785, y: 405 }
  ],
  pathClearance: 36,
  towerSpacing: 38,
  edgeMargin: 24
};

function distToSegment(p, v, w) {
  const dx = w.x - v.x;
  const dy = w.y - v.y;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(p.x - v.x, p.y - v.y);
  let t = ((p.x - v.x) * dx + (p.y - v.y) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (v.x + t * dx), p.y - (v.y + t * dy));
}

function closestPointOnPath(x, y, waypoints = MAP_DATA.waypoints) {
  let bestDist = Infinity;
  let bestPt = { x: waypoints[0].x, y: waypoints[0].y, segIndex: 0 };

  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy;
    let t = l2 === 0 ? 0 : ((x - a.x) * dx + (y - a.y) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    const px = a.x + t * dx;
    const py = a.y + t * dy;
    const d = Math.hypot(x - px, y - py);
    if (d < bestDist) {
      bestDist = d;
      bestPt = { x: px, y: py, segIndex: i, dist: d };
    }
  }
  return bestPt;
}

function canPlaceTower(x, y, towers, width = GAME_CONFIG.canvasWidth, height = GAME_CONFIG.canvasHeight) {
  const m = MAP_DATA.edgeMargin;
  if (x < m || x > width - m || y < m || y > height - m) return false;

  for (let i = 0; i < MAP_DATA.waypoints.length - 1; i++) {
    if (distToSegment({ x, y }, MAP_DATA.waypoints[i], MAP_DATA.waypoints[i + 1]) < MAP_DATA.pathClearance) {
      return false;
    }
  }

  for (const t of towers) {
    if (Math.hypot(t.x - x, t.y - y) < MAP_DATA.towerSpacing) {
      return false;
    }
  }
  return true;
}

function drawMap(ctx, width, height) {
  ctx.save();

  // Nền & lưới chiến thuật mờ
  ctx.fillStyle = "#101620";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(88, 166, 255, 0.05)";
  ctx.lineWidth = 1;
  const gridSize = 40;
  for (let gx = gridSize; gx < width; gx += gridSize) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let gy = gridSize; gy < height; gy += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  // Tuyến đường di chuyển
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.strokeStyle = "#1e2736";
  ctx.lineWidth = 48;
  ctx.beginPath();
  MAP_DATA.waypoints.forEach((wp, idx) => {
    if (idx === 0) ctx.moveTo(wp.x, wp.y);
    else ctx.lineTo(wp.x, wp.y);
  });
  ctx.stroke();

  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 42;
  ctx.stroke();

  ctx.strokeStyle = "#64748b";
  ctx.setLineDash([12, 12]);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);

  // Cổng vào (Spawn) và Căn cứ đích (Base)
  const start = MAP_DATA.waypoints[1];
  const end = MAP_DATA.waypoints[MAP_DATA.waypoints.length - 2];

  ctx.fillStyle = "#f85149";
  ctx.beginPath();
  ctx.arc(start.x, start.y, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffa198";
  ctx.font = "bold 11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SPAWN", start.x, start.y - 18);

  ctx.fillStyle = "#238636";
  ctx.strokeStyle = "#58a6ff";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(end.x - 16, end.y - 22, 32, 44, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#79c0ff";
  ctx.fillText("HQ", end.x, end.y - 28);

  ctx.restore();
}
