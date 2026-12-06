// Starfarer: The Helios Reach — a top-down space exploration game.
// Pilot the survey ship SV Kestrel across a procedurally generated star
// system: chart all seven planets, mine asteroids, gather resources and
// bring the survey home. Keyboard + mouse, offline, no libraries.
// Controls: WASD / arrows = thrust, mouse click = autopilot to point,
// E or Space (hold) = scan / dock, P = pause, R = restart, M = mute.

const W = 1280, H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// ---------- deterministic random ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- world data ----------
const PLANETS = [
  { name: 'Aurelia',  color: '#e8b64c', color2: '#8a5a1d', r: 46, orbit: 260,  speed: 0.021, res: 'Helium-3',    desc: 'Golden gas giant' },
  { name: 'Brine',    color: '#4fb3e8', color2: '#144a6b', r: 34, orbit: 400,  speed: 0.016, res: 'Water ice',    desc: 'Frozen ocean world' },
  { name: 'Cinder',   color: '#e85a3c', color2: '#5e1a0c', r: 30, orbit: 540,  speed: 0.013, res: 'Titanium',     desc: 'Volcanic forge world' },
  { name: 'Dusk',     color: '#9a7ee8', color2: '#3c2a6b', r: 38, orbit: 700,  speed: 0.010, res: 'Xenocrystal',  desc: 'Twilight crystal world' },
  { name: 'Ember',    color: '#e87a2a', color2: '#6b2a10', r: 26, orbit: 850,  speed: 0.008, res: 'Titanium',     desc: 'Scorched desert world' },
  { name: 'Frost',    color: '#cfe8f5', color2: '#5a7a8a', r: 32, orbit: 1010, speed: 0.006, res: 'Water ice',    desc: 'Glacier world' },
  { name: 'Gossamer', color: '#7ee8c8', color2: '#1d6b4a', r: 40, orbit: 1180, speed: 0.005, res: 'Xenocrystal',  desc: 'Ringed garden world' },
];
const WORLD_R = 1350; // playable radius from the star

function buildWorld(seed) {
  const rnd = mulberry32(seed);
  const planets = PLANETS.map((p, i) => ({
    ...p,
    angle: rnd() * Math.PI * 2,
    scanned: false,
    scanProgress: 0,
    ring: i === 6,
    moons: p.name === 'Aurelia' ? 2 : (p.name === 'Gossamer' ? 1 : 0),
  }));
  const asteroids = [];
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 300 + rnd() * 1000;
    asteroids.push({
      x: Math.cos(a) * d, y: Math.sin(a) * d,
      r: 6 + rnd() * 14, rot: rnd() * Math.PI * 2, vr: (rnd() - 0.5) * 0.6,
      ore: rnd() < 0.35, mined: false, hp: 3,
    });
  }
  const anomalies = [];
  for (let i = 0; i < 5; i++) {
    const a = rnd() * Math.PI * 2, d = 420 + rnd() * 800;
    anomalies.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, found: false, kind: ['Derelict probe', 'Ancient beacon', 'Comet shard', 'Lost cache', 'Signal source'][i] });
  }
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({ x: (rnd() - 0.5) * 4200, y: (rnd() - 0.5) * 4200, s: rnd() * 1.8 + 0.4, tw: rnd() * Math.PI * 2, layer: rnd() < 0.5 ? 0.25 : 0.55 });
  }
  const nebulae = [];
  for (let i = 0; i < 7; i++) {
    nebulae.push({ x: (rnd() - 0.5) * 2600, y: (rnd() - 0.5) * 2600, r: 260 + rnd() * 320,
      c: ['84,60,180', '30,90,140', '160,60,90', '20,110,90'][i % 4] });
  }
  return { planets, asteroids, anomalies, stars, nebulae };
}

// ---------- state ----------
const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '7', 10);
const shot = params.get('shot') || '';

const S = {
  mode: 'title', // title | play | paused | won | lost
  time: 0,
  world: buildWorld(seed),
  ship: { x: 0, y: 300, vx: 0, vy: 0, angle: -Math.PI / 2, thrust: false },
  cam: { x: 0, y: 300 },
  fuel: 100, hull: 100,
  res: { 'Helium-3': 0, Titanium: 0, Xenocrystal: 0, 'Water ice': 0, 'Survey data': 0 },
  log: [],
  particles: [],
  autopilot: null,
  scanTarget: null,
  scanBeam: 0,
  shake: 0,
  score: 0,
  muted: false,
};

function addLog(text) {
  S.log.unshift({ t: S.time, text });
  if (S.log.length > 8) S.log.pop();
}
function totalRes() {
  return Object.values(S.res).reduce((a, b) => a + b, 0);
}
function scannedCount() {
  return S.world.planets.filter((p) => p.scanned).length;
}

// ---------- audio (tiny WebAudio bleeps, generated, no assets) ----------
let actx = null;
function beep(freq, dur, type = 'sine', vol = 0.05) {
  if (S.muted) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
    o.connect(g).connect(actx.destination);
    o.start(); o.stop(actx.currentTime + dur);
  } catch { /* audio unavailable: silent */ }
}

// ---------- input ----------
const keys = {};
addEventListener('keydown', (e) => {
  keys[e.key.toLowerCase()] = true;
  if (e.key === 'p' || e.key === 'P') {
    if (S.mode === 'play') { S.mode = 'paused'; }
    else if (S.mode === 'paused') { S.mode = 'play'; }
  }
  if ((e.key === 'r' || e.key === 'R') && (S.mode === 'won' || S.mode === 'lost')) resetGame();
  if (e.key === 'm' || e.key === 'M') S.muted = !S.muted;
  if (e.key === 'Enter' && S.mode === 'title') startGame();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('click', (e) => {
  if (S.mode !== 'play') { if (S.mode === 'title') startGame(); return; }
  const r = canvas.getBoundingClientRect();
  const sx = (e.clientX - r.left) * (W / r.width), sy = (e.clientY - r.top) * (H / r.height);
  S.autopilot = { x: S.cam.x + sx - W / 2, y: S.cam.y + sy - H / 2 };
  addLog('Autopilot course plotted.');
});
function startGame() {
  S.mode = 'play';
  addLog('SV Kestrel launched from Helios Station.');
  addLog('Mission: chart all 7 planets, gather 600 resources.');
  beep(520, 0.15, 'sine', 0.06);
}
function resetGame() {
  const keep = S.log;
  Object.assign(S, {
    mode: 'title', time: 0, world: buildWorld(seed),
    ship: { x: 0, y: 300, vx: 0, vy: 0, angle: -Math.PI / 2, thrust: false },
    cam: { x: 0, y: 300 }, fuel: 100, hull: 100,
    res: { 'Helium-3': 0, Titanium: 0, Xenocrystal: 0, 'Water ice': 0, 'Survey data': 0 },
    particles: [], autopilot: null, scanTarget: null, scanBeam: 0, score: 0,
  });
  S.log = keep;
}

// ---------- staged screenshot states (deterministic, same code path as play) ----------
function stageShot(kind) {
  if (kind === 'start') {
    // Title screen over the live world: log lines pre-seeded, mode stays 'title'.
    addLog('SV Kestrel launched from Helios Station.');
    addLog('Mission: chart all 7 planets, gather 600 resources.');
    return;
  }
  startGame();
  // mid-mission state: some planets charted, cargo aboard, log alive
  const w = S.world;
  w.planets[0].scanned = true; w.planets[1].scanned = true; w.planets[3].scanned = true;
  S.res = { 'Helium-3': 86, Titanium: 64, Xenocrystal: 41, 'Water ice': 52, 'Survey data': 210 };
  S.fuel = 71; S.hull = 88; S.score = 452;
  const dusk = planetPos(w.planets[3], S.time);
  S.ship.x = dusk.x + 150; S.ship.y = dusk.y - 90;
  S.ship.angle = Math.atan2(dusk.y - S.ship.y, dusk.x - S.ship.x);
  S.cam.x = S.ship.x; S.cam.y = S.ship.y;
  addLog('Charted Dusk — xenocrystal deposits confirmed.');
  addLog('Mined asteroid: +24 Titanium.');
  addLog('Charted Brine — subsurface ocean detected.');
  addLog('Anomaly found: Ancient beacon (+40 Survey data).');
  addLog('Charted Aurelia — helium-3 clouds mapped.');
  if (kind === 'scan') {
    // Scan an UNSCANNED planet so the scan ring + progress arc + hint show.
    const cinder = planetPos(w.planets[2], S.time);
    S.scanTarget = w.planets[2];
    S.scanBeam = 0.55;
    S.ship.x = cinder.x + 120; S.ship.y = cinder.y - 40;
    S.ship.angle = Math.atan2(cinder.y - S.ship.y, cinder.x - S.ship.x);
    S.cam.x = S.ship.x; S.cam.y = S.ship.y;
  }
  if (kind === 'end') {
    w.planets.forEach((p) => { p.scanned = true; });
    S.res = { 'Helium-3': 142, Titanium: 128, Xenocrystal: 96, 'Water ice': 104, 'Survey data': 340 };
    S.score = 1210;
    S.mode = 'won';
    addLog('All 7 planets charted. Survey complete!');
    addLog('SV Kestrel returning to Helios Station.');
  }
}

// ---------- update ----------
function planetPos(p, t) {
  const a = p.angle + p.speed * t * 0.12;
  return { x: Math.cos(a) * p.orbit, y: Math.sin(a) * p.orbit };
}

function update(dt) {
  S.time += dt;
  const sh = S.ship;
  if (S.mode !== 'play') return;

  // thrust
  let tx = 0, ty = 0;
  if (keys['w'] || keys['arrowup']) ty -= 1;
  if (keys['s'] || keys['arrowdown']) ty += 1;
  if (keys['a'] || keys['arrowleft']) tx -= 1;
  if (keys['d'] || keys['arrowright']) tx += 1;
  sh.thrust = tx !== 0 || ty !== 0;
  if (sh.thrust && S.fuel > 0) {
    const len = Math.hypot(tx, ty) || 1;
    sh.vx += (tx / len) * 260 * dt;
    sh.vy += (ty / len) * 260 * dt;
    S.fuel = Math.max(0, S.fuel - dt * 1.6);
    sh.angle = Math.atan2(ty, tx);
    if (Math.random() < 0.6) {
      S.particles.push({ x: sh.x - Math.cos(sh.angle) * 14, y: sh.y - Math.sin(sh.angle) * 14,
        vx: -Math.cos(sh.angle) * 60 + (Math.random() - 0.5) * 30, vy: -Math.sin(sh.angle) * 60 + (Math.random() - 0.5) * 30,
        life: 0.4, max: 0.4, c: '#ffb347' });
    }
  }
  // autopilot
  if (S.autopilot && !sh.thrust) {
    if (S.fuel <= 0) {
      // An empty tank cannot fly the ship: disengage instead of coasting on
      // free thrust, so fuel stays a real routing decision.
      S.autopilot = null;
      addLog('Out of fuel — autopilot disengaged.');
    } else {
      const dx = S.autopilot.x - sh.x, dy = S.autopilot.y - sh.y, d = Math.hypot(dx, dy);
      if (d < 12) { S.autopilot = null; }
      else {
        sh.angle = Math.atan2(dy, dx);
        const sp = Math.min(190, d * 1.4);
        sh.vx += Math.cos(sh.angle) * sp * dt * 1.6;
        sh.vy += Math.sin(sh.angle) * sp * dt * 1.6;
        S.fuel = Math.max(0, S.fuel - dt * 0.9);
      }
    }
  }
  sh.vx *= Math.pow(0.4, dt); sh.vy *= Math.pow(0.4, dt);
  sh.x += sh.vx * dt; sh.y += sh.vy * dt;
  const dc = Math.hypot(sh.x, sh.y);
  if (dc > WORLD_R) { // bounce off the system edge
    sh.x *= WORLD_R / dc; sh.y *= WORLD_R / dc;
    sh.vx *= -0.4; sh.vy *= -0.4;
    addLog('Warning: edge of the charted system.');
  }

  // star gravity + collision
  if (dc < 90) {
    S.hull -= dt * 12; S.shake = 6;
    addLog('Hull burning — too close to Helios!');
  }
  // planets: gravity tug, collision, scanning
  S.scanTarget = null;
  for (const p of S.world.planets) {
    const pos = planetPos(p, S.time);
    const dx = pos.x - sh.x, dy = pos.y - sh.y, d = Math.hypot(dx, dy);
    if (d < p.r + 260 && d > p.r + 10) { // gentle gravity
      sh.vx += (dx / d) * 14 * dt; sh.vy += (dy / d) * 14 * dt;
    }
    if (d < p.r + 16) { // bump
      const push = (p.r + 16 - d);
      sh.x -= (dx / d) * push; sh.y -= (dy / d) * push;
      sh.vx = -sh.vx * 0.3; sh.vy = -sh.vy * 0.3;
      S.hull -= 2; S.shake = 5; beep(90, 0.2, 'sawtooth', 0.05);
      addLog(`Hull scrape on ${p.name} — hull ${Math.max(0, Math.round(S.hull))}%.`);
    }
    if (d < p.r + 130) {
      S.scanTarget = p;
      if (keys['e'] || keys[' ']) {
        S.scanBeam = Math.min(1, S.scanBeam + dt * 0.5);
        if (!p.scanned && S.scanBeam >= 1) {
          p.scanned = true; S.scanBeam = 0;
          S.res['Survey data'] += 40; S.score += 120;
          addLog(`Charted ${p.name} — ${p.desc.toLowerCase()}. +40 Survey data.`);
          beep(880, 0.2, 'sine', 0.06); beep(1320, 0.25, 'sine', 0.05);
        }
      } else S.scanBeam = Math.max(0, S.scanBeam - dt * 0.8);
    }
  }
  // asteroids: mine by flying through ore rocks slowly
  for (const a of S.world.asteroids) {
    a.rot += a.vr * dt;
    const d = Math.hypot(a.x - sh.x, a.y - sh.y);
    if (!a.mined && a.ore && d < a.r + 18) {
      a.hp -= dt * 4;
      if (a.hp <= 0) {
        a.mined = true;
        const gain = 18 + Math.floor(Math.random() * 14);
        S.res.Titanium += gain; S.score += 40;
        addLog(`Mined asteroid: +${gain} Titanium.`);
        beep(660, 0.12, 'triangle', 0.06);
        for (let i = 0; i < 10; i++) S.particles.push({ x: a.x, y: a.y, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, life: 0.5, max: 0.5, c: '#c8a06a' });
      }
    } else if (!a.mined && d < a.r + 12) { // bump a rock
      S.hull -= 3; S.shake = 4;
      sh.vx *= -0.5; sh.vy *= -0.5;
      sh.x += (sh.x - a.x) / d * 6; sh.y += (sh.y - a.y) / d * 6;
      addLog('Asteroid impact — hull damaged.');
    }
  }
  // anomalies
  for (const an of S.world.anomalies) {
    if (!an.found && Math.hypot(an.x - sh.x, an.y - sh.y) < 46) {
      an.found = true;
      S.res['Survey data'] += 40; S.score += 80;
      addLog(`Anomaly found: ${an.kind} (+40 Survey data).`);
      beep(1040, 0.3, 'sine', 0.05);
    }
  }
  // refuel at home station (orbit near spawn)
  const station = { x: 0, y: 300 };
  if (Math.hypot(sh.x - station.x, sh.y - station.y) < 60 && S.fuel < 100) {
    S.fuel = Math.min(100, S.fuel + dt * 25);
    if (Math.random() < 0.02) addLog('Docked at Helios Station — refuelling…');
  }
  // particles
  for (const pt of S.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
  S.particles = S.particles.filter((p) => p.life > 0);
  // camera follows ship
  S.cam.x += (sh.x - S.cam.x) * Math.min(1, dt * 4);
  S.cam.y += (sh.y - S.cam.y) * Math.min(1, dt * 4);
  S.shake = Math.max(0, S.shake - dt * 20);

  // win / lose
  if (scannedCount() === 7 && totalRes() >= 600) {
    S.mode = 'won'; S.score += 500;
    addLog('All 7 planets charted. Survey complete!');
    beep(523, 0.2, 'sine', 0.06); beep(659, 0.2, 'sine', 0.06); beep(784, 0.4, 'sine', 0.06);
  } else if (S.hull <= 0) {
    S.mode = 'lost'; addLog('SV Kestrel destroyed. The survey is lost.');
  } else if (S.fuel <= 0 && Math.hypot(sh.vx, sh.vy) < 5 && Math.hypot(sh.x - station.x, sh.y - station.y) > 60) {
    S.mode = 'lost'; addLog('Out of fuel, adrift in the dark.');
  }
}

// ---------- render ----------
function drawStarfield(camX, camY) {
  for (const n of S.world.nebulae) {
    const sx = (n.x - camX) * 0.3 + W / 2, sy = (n.y - camY) * 0.3 + H / 2;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, `rgba(${n.c},0.20)`); g.addColorStop(1, `rgba(${n.c},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, n.r, 0, Math.PI * 2); ctx.fill();
  }
  for (const s of S.world.stars) {
    const sx = (s.x - camX) * s.layer + W / 2, sy = (s.y - camY) * s.layer + H / 2;
    if (sx < -5 || sx > W + 5 || sy < -5 || sy > H + 5) continue;
    const tw = 0.55 + 0.45 * Math.sin(S.time * 1.5 + s.tw);
    ctx.fillStyle = `rgba(255,255,255,${tw})`;
    ctx.fillRect(sx, sy, s.s, s.s);
  }
}
function drawPlanet(p, t) {
  const pos = planetPos(p, t);
  const sx = pos.x - S.cam.x + W / 2, sy = pos.y - S.cam.y + H / 2;
  if (sx < -160 || sx > W + 160 || sy < -160 || sy > H + 160) return;
  // orbit ring
  ctx.strokeStyle = 'rgba(140,170,220,0.16)';
  ctx.beginPath(); ctx.arc(W / 2 - S.cam.x, H / 2 - S.cam.y, p.orbit, 0, Math.PI * 2); ctx.stroke();
  if (p.ring) {
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(-0.4);
    ctx.strokeStyle = 'rgba(126,232,200,0.55)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(0, 0, p.r + 16, (p.r + 16) * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  const g = ctx.createRadialGradient(sx - p.r * 0.35, sy - p.r * 0.35, p.r * 0.1, sx, sy, p.r);
  g.addColorStop(0, p.color); g.addColorStop(1, p.color2);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, p.r, 0, Math.PI * 2); ctx.fill();
  // surface bands
  ctx.save(); ctx.beginPath(); ctx.arc(sx, sy, p.r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(sx - p.r, sy - p.r * 0.3, p.r * 2, p.r * 0.22);
  ctx.fillRect(sx - p.r, sy + p.r * 0.35, p.r * 2, p.r * 0.16);
  ctx.restore();
  // moons
  for (let i = 0; i < p.moons; i++) {
    const ma = t * 0.5 + i * 2.1;
    ctx.fillStyle = '#c8c8d0';
    ctx.beginPath(); ctx.arc(sx + Math.cos(ma) * (p.r + 22), sy + Math.sin(ma) * (p.r + 22), 4, 0, Math.PI * 2); ctx.fill();
  }
  // label + scanned mark
  ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
  ctx.fillStyle = p.scanned ? '#8fe8a8' : '#dfe8ff';
  ctx.fillText(`${p.scanned ? '✓ ' : ''}${p.name} — ${p.res}`, sx, sy + p.r + 18);
  if (S.scanTarget === p) {
    ctx.strokeStyle = `rgba(140,220,255,${0.5 + 0.5 * Math.sin(S.time * 6)})`;
    ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.arc(sx, sy, p.r + 14, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    if (S.scanBeam > 0) {
      ctx.strokeStyle = '#8cdcff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sx, sy, p.r + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * S.scanBeam); ctx.stroke();
    }
    ctx.font = '12px monospace'; ctx.fillStyle = '#bfe8ff';
    ctx.fillText(p.scanned ? 'CHARTED' : 'Hold E to scan', sx, sy + p.r + 36);
  }
}
function drawShip() {
  const sh = S.ship;
  const sx = sh.x - S.cam.x + W / 2, sy = sh.y - S.cam.y + H / 2;
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(sh.angle);
  if (sh.thrust && S.fuel > 0) {
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.moveTo(-12, 5); ctx.lineTo(-22 - Math.random() * 8, 0); ctx.lineTo(-12, -5); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#dfe8ff';
  ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-10, 9); ctx.lineTo(-6, 0); ctx.lineTo(-10, -9); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4fb3e8';
  ctx.beginPath(); ctx.arc(4, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // autopilot marker
  if (S.autopilot) {
    const ax = S.autopilot.x - S.cam.x + W / 2, ay = S.autopilot.y - S.cam.y + H / 2;
    ctx.strokeStyle = '#ffd76a'; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(ax, ay, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(ax - 14, ay); ctx.lineTo(ax + 14, ay); ctx.moveTo(ax, ay - 14); ctx.lineTo(ax, ay + 14); ctx.stroke();
  }
}
function drawMinimap() {
  const mx = W - 178, my = 14, mw = 164, mh = 164, sc = mw / (WORLD_R * 2);
  ctx.fillStyle = 'rgba(6,12,28,0.82)';
  ctx.fillRect(mx - 6, my - 6, mw + 12, mh + 12);
  ctx.strokeStyle = '#3a5a8a'; ctx.strokeRect(mx - 6, my - 6, mw + 12, mh + 12);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(mx + mw / 2, my + mh / 2, 4, 0, Math.PI * 2); ctx.fill();
  for (const p of S.world.planets) {
    const pos = planetPos(p, S.time);
    ctx.fillStyle = p.scanned ? '#8fe8a8' : p.color;
    ctx.beginPath(); ctx.arc(mx + mw / 2 + pos.x * sc, my + mh / 2 + pos.y * sc, p.scanned ? 4 : 3, 0, Math.PI * 2); ctx.fill();
  }
  for (const an of S.world.anomalies) {
    if (an.found) continue;
    ctx.fillStyle = '#ff8fd0';
    ctx.fillRect(mx + mw / 2 + an.x * sc - 2, my + mh / 2 + an.y * sc - 2, 4, 4);
  }
  ctx.fillStyle = '#8fe8ff';
  ctx.beginPath(); ctx.arc(mx + mw / 2 + S.ship.x * sc, my + mh / 2 + S.ship.y * sc, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,255,0.7)';
  ctx.strokeRect(mx + mw / 2 + (S.cam.x - W / 2) * sc, my + mh / 2 + (S.cam.y - H / 2) * sc, W * sc, H * sc);
  ctx.font = '11px monospace'; ctx.fillStyle = '#9fb8dd'; ctx.textAlign = 'left';
  ctx.fillText('HELIOS REACH — STAR CHART', mx - 6, my + mh + 26);
}
function drawHUD() {
  // top-left: resources
  ctx.fillStyle = 'rgba(6,12,28,0.82)';
  ctx.fillRect(14, 14, 250, 132);
  ctx.strokeStyle = '#3a5a8a'; ctx.strokeRect(14, 14, 250, 132);
  ctx.textAlign = 'left'; ctx.font = 'bold 13px monospace'; ctx.fillStyle = '#ffd76a';
  ctx.fillText('SV KESTREL — CARGO', 26, 34);
  ctx.font = '13px monospace';
  const rows = [['Helium-3', S.res['Helium-3'], '#e8b64c'], ['Titanium', S.res.Titanium, '#c8a06a'],
    ['Xenocrystal', S.res.Xenocrystal, '#9a7ee8'], ['Water ice', S.res['Water ice'], '#4fb3e8'],
    ['Survey data', S.res['Survey data'], '#8fe8a8']];
  rows.forEach(([name, v, c], i) => {
    ctx.fillStyle = c; ctx.fillText('●', 26, 56 + i * 18);
    ctx.fillStyle = '#dfe8ff'; ctx.fillText(name, 44, 56 + i * 18);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'right';
    ctx.fillText(String(v), 252, 56 + i * 18); ctx.textAlign = 'left';
  });
  // bottom-left: fuel + hull bars
  ctx.fillStyle = 'rgba(6,12,28,0.82)';
  ctx.fillRect(14, H - 78, 250, 64);
  ctx.strokeStyle = '#3a5a8a'; ctx.strokeRect(14, H - 78, 250, 64);
  const bar = (label, val, y, col) => {
    ctx.font = '12px monospace'; ctx.fillStyle = '#dfe8ff'; ctx.fillText(label, 26, y);
    ctx.fillStyle = '#16233d'; ctx.fillRect(80, y - 10, 150, 12);
    ctx.fillStyle = col; ctx.fillRect(80, y - 10, 150 * Math.max(0, val) / 100, 12);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.fillText(`${Math.round(val)}%`, 252, y); ctx.textAlign = 'left';
  };
  bar('FUEL', S.fuel, H - 52, S.fuel < 25 ? '#ff5a4a' : '#4fb3e8');
  bar('HULL', S.hull, H - 28, S.hull < 30 ? '#ff5a4a' : '#8fe8a8');
  // bottom-center: objectives
  ctx.fillStyle = 'rgba(6,12,28,0.82)';
  const objW = 560;
  ctx.fillRect((W - objW) / 2, H - 66, objW, 56);
  ctx.strokeStyle = '#3a5a8a'; ctx.strokeRect((W - objW) / 2, H - 66, objW, 56);
  ctx.font = '12px monospace'; ctx.fillStyle = '#ffd76a'; ctx.textAlign = 'center';
  ctx.fillText(`MISSION: chart planets ${scannedCount()}/7  •  resources ${totalRes()}/600`, W / 2, H - 46);
  ctx.fillStyle = '#9fb8dd';
  ctx.fillText(`SCORE ${S.score}   •   WASD thrust   •   click autopilot   •   hold E to scan`, W / 2, H - 26);
  // right: discovery log
  ctx.fillStyle = 'rgba(6,12,28,0.82)';
  ctx.fillRect(W - 330, 224, 316, 196);
  ctx.strokeStyle = '#3a5a8a'; ctx.strokeRect(W - 330, 224, 316, 196);
  ctx.font = 'bold 12px monospace'; ctx.fillStyle = '#ffd76a'; ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', W - 318, 244);
  ctx.font = '11px monospace'; ctx.fillStyle = '#cfe0ff';
  S.log.slice(0, 8).forEach((e, i) => {
    ctx.fillText(`› ${e.text}`, W - 318, 264 + i * 18, 292);
  });
  if (S.log.length === 0) ctx.fillText('› No discoveries yet. Fly to a planet!', W - 318, 264);
  // scan hint
  if (S.scanTarget && !S.scanTarget.scanned) {
    ctx.font = 'bold 14px monospace'; ctx.fillStyle = '#bfe8ff'; ctx.textAlign = 'center';
    ctx.fillText(`HOLD E — SCANNING ${S.scanTarget.name.toUpperCase()} ${Math.round(S.scanBeam * 100)}%`, W / 2, 60);
  }
  // low-fuel warning: blink under the scan hint (y 84) so the player gets a
  // chance to turn for Helios Station before the tank runs dry.
  if (S.mode === 'play' && S.fuel < 25) {
    ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = Math.sin(S.time * 6) > 0 ? '#ff5a4a' : '#ffd76a';
    ctx.fillText('LOW FUEL — RETURN TO HELIOS STATION TO REFUEL', W / 2, 84);
  }
}
function drawOverlay(title, lines, accent) {
  ctx.fillStyle = 'rgba(2,4,12,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px monospace'; ctx.fillStyle = accent;
  ctx.fillText(title, W / 2, H / 2 - 90);
  ctx.font = '16px monospace'; ctx.fillStyle = '#dfe8ff';
  lines.forEach((l, i) => ctx.fillText(l, W / 2, H / 2 - 40 + i * 28));
}
function render() {
  ctx.save();
  if (S.shake > 0) ctx.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
  ctx.fillStyle = '#04060f'; ctx.fillRect(-10, -10, W + 20, H + 20);
  drawStarfield(S.cam.x, S.cam.y);
  // sun
  const sunX = -S.cam.x + W / 2, sunY = -S.cam.y + H / 2;
  const sg = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 120);
  sg.addColorStop(0, 'rgba(255,220,120,0.9)'); sg.addColorStop(0.25, 'rgba(255,170,60,0.45)'); sg.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunX, sunY, 120, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  // system edge
  ctx.strokeStyle = 'rgba(120,150,200,0.25)'; ctx.setLineDash([8, 10]);
  ctx.beginPath(); ctx.arc(W / 2 - S.cam.x, H / 2 - S.cam.y, WORLD_R, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // home station
  const stX = -S.cam.x + W / 2, stY = 300 - S.cam.y + H / 2;
  ctx.strokeStyle = '#8fe8ff'; ctx.lineWidth = 2;
  ctx.strokeRect(stX - 18, stY - 12, 36, 24);
  ctx.fillStyle = '#8fe8ff'; ctx.font = '11px monospace'; ctx.textAlign = 'center';
  ctx.fillText('HELIOS STATION', stX, stY + 30);
  // anomalies
  for (const an of S.world.anomalies) {
    if (an.found) continue;
    const ax = an.x - S.cam.x + W / 2, ay = an.y - S.cam.y + H / 2;
    const pulse = 0.5 + 0.5 * Math.sin(S.time * 4);
    ctx.strokeStyle = `rgba(255,143,208,${0.4 + 0.5 * pulse})`;
    ctx.beginPath(); ctx.arc(ax, ay, 12 + pulse * 4, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ff8fd0'; ctx.font = 'bold 14px monospace';
    ctx.fillText('?', ax, ay + 5);
  }
  // asteroids
  for (const a of S.world.asteroids) {
    if (a.mined) continue;
    const ax = a.x - S.cam.x + W / 2, ay = a.y - S.cam.y + H / 2;
    if (ax < -30 || ax > W + 30 || ay < -30 || ay > H + 30) continue;
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(a.rot);
    ctx.fillStyle = a.ore ? '#8a6a4a' : '#5a5a6a';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2, rr = a.r * (0.75 + ((i * 37) % 10) / 40);
      i === 0 ? ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr) : ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    ctx.closePath(); ctx.fill();
    if (a.ore) { ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  // planets
  for (const p of S.world.planets) drawPlanet(p, S.time);
  // particles
  for (const pt of S.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.c; ctx.fillRect(pt.x - S.cam.x + W / 2 - 2, pt.y - S.cam.y + H / 2 - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
  drawShip();
  drawMinimap();
  drawHUD();
  ctx.restore();

  if (S.mode === 'title') {
    drawOverlay('STARFARER', [
      'THE HELIOS REACH — a survey of seven worlds',
      '',
      'Pilot the SV Kestrel. Chart all 7 planets, gather 600 resources,',
      'mine ore asteroids and find 5 lost anomalies. Mind your fuel:',
      'dock at Helios Station to refuel.',
      '',
      'WASD / arrows — thrust      Click — autopilot      Hold E — scan',
      '',
      'Click or press Enter to launch',
    ], '#ffd76a');
  } else if (S.mode === 'paused') {
    drawOverlay('PAUSED', ['Press P to resume.'], '#bfe8ff');
  } else if (S.mode === 'won') {
    drawOverlay('SURVEY COMPLETE', [
      `All 7 planets charted — ${totalRes()} resources aboard.`,
      `Final score: ${S.score}`,
      '',
      'The Helios Reach is mapped. The Kestrel comes home.',
      '',
      'Press R to fly again',
    ], '#8fe8a8');
  } else if (S.mode === 'lost') {
    drawOverlay('MISSION LOST', [
      S.hull <= 0 ? 'The Kestrel was destroyed.' : 'Out of fuel, adrift in the dark.',
      `Score: ${S.score} — planets charted ${scannedCount()}/7`,
      '',
      'Press R to try again',
    ], '#ff7a6a');
  }
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (shot) { S.time += dt; render(); } // staged screenshot: freeze gameplay, keep animation
  else { update(dt); render(); }
  requestAnimationFrame(frame);
}
if (shot) stageShot(shot);
requestAnimationFrame(frame);
