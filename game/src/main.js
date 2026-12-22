// DRIFTBANK GP — slipstream-bank kart racing.
// Signature mechanic: DRIFTBANK. Drift corners (Shift + steer) or tuck
// into a rival's slipstream to BANK boost in the meter; spend the bank
// (release drift, or E) for a tiered boost — the longer you dare to hold
// it, the bigger the payout. 8 circuits x 2 directions = 16 layouts,
// 48 named corners, 12 named karts/drivers, 8 items, 12-race cup,
// 60 medals, time trial with ghost, synthesized sound, zero network.

import { DRIVERS, ITEMS, TRACKS, CUP, POINTS, layoutName } from "./data.js";
import { drawKart, drawProp, drawItemBox, drawSky, rr, text, outlinedText, shade } from "./art.js";
import { audioInit, engine, sfx, musicStart, musicStop, setMuted, isMuted } from "./audio.js";

const W = 1280, H = 720;
const canvas = document.getElementById("game");
const g = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");
let seed = parseInt(params.get("seed") || "7", 10) || 7;
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function fmtTime(s) {
  if (!isFinite(s) || s == null) return "--:--.---";
  const m = Math.floor(s / 60), sec = s - m * 60;
  return `${m}:${sec.toFixed(3).padStart(6, "0")}`;
}

// ---------- track building ----------
const SEG = 200, RUMBLE = 3, ROAD_W = 2100, CAM_H = 1050, CAM_D = 0.84;
const PLAYER_Z = CAM_H * CAM_D, DRAW_DIST = 92, FOG_DENSITY = 4.2;
const MAX_SPEED = SEG * 62;

const trackCache = {};
function buildTrack(trackIdx, reverse) {
  const cacheKey = trackIdx + (reverse ? "r" : "f");
  if (trackCache[cacheKey]) return trackCache[cacheKey];
  const def = TRACKS[trackIdx];
  let sections = def.sections.map((s) => [...s]);
  if (reverse) sections = sections.slice().reverse().map(([n, c, h]) => [n, -c, -h]);
  const segs = [];
  let cornerAt = [];
  sections.forEach(([len, curve, hill], si) => {
    if (si % 2 === 0 || si === sections.length - 1) {
      const ci = Math.min(def.corners.length - 1, Math.floor(si / sections.length * def.corners.length));
      cornerAt.push({ seg: segs.length + 4, name: def.corners[reverse ? def.corners.length - 1 - ci : ci] });
    }
    for (let i = 0; i < len * 4; i++) segs.push({ curve, hill: hill / (len * 4), section: si });
  });
  // smooth curves (wrap-around moving average) so corners ease in/out
  for (let pass = 0; pass < 3; pass++) {
    const src = segs.map((s) => s.curve);
    segs.forEach((s, i) => {
      let sum = 0;
      for (let k = -4; k <= 4; k++) sum += src[(i + k + segs.length) % segs.length];
      s.curve = sum / 9;
    });
  }
  // heights: integrate hill, remove linear trend to close the loop, smooth
  let y = 0; const ys = segs.map((s) => (y += s.hill * 26));
  const trend = ys[ys.length - 1] / ys.length;
  ys.forEach((v, i) => { ys[i] = v - trend * (i + 1); });
  for (let pass = 0; pass < 2; pass++) {
    const src = [...ys];
    ys.forEach((v, i) => {
      let sum = 0;
      for (let k = -5; k <= 5; k++) sum += src[(i + k + ys.length) % ys.length];
      ys[i] = sum / 11;
    });
  }
  const segments = segs.map((s, i) => ({
    index: i, curve: s.curve,
    p1: { world: { x: 0, y: ys[i], z: i * SEG }, camera: {}, screen: {} },
    p2: { world: { x: 0, y: ys[(i + 1) % ys.length], z: (i + 1) * SEG }, camera: {}, screen: {} },
    color: Math.floor(i / RUMBLE) % 2,
    sprites: [], boxes: [], fog: 0, clip: 0, looped: false,
  }));
  // roadside props + item-box rows + corner signs
  let propSeed = trackIdx * 31 + (reverse ? 7 : 3);
  const nextRand = () => { propSeed = (propSeed * 1103515245 + 12345) & 0x7fffffff; return propSeed / 0x7fffffff; };
  segments.forEach((seg, i) => {
    if (i > 6 && i % 4 === 0) {
      const side = i % 8 === 0 ? 1 : -1;
      seg.sprites.push({
        kind: def.props[Math.floor(nextRand() * def.props.length)],
        offset: side * (1.7 + nextRand() * 1.9), seed: Math.floor(nextRand() * 9),
      });
      if (i % 12 === 0) seg.sprites.push({
        kind: def.props[Math.floor(nextRand() * def.props.length)],
        offset: -side * (2.1 + nextRand() * 1.6), seed: Math.floor(nextRand() * 9),
      });
    }
    if (i > 20 && i % 36 === 0) seg.boxes = [-0.62, 0, 0.62];
  });
  cornerAt.forEach((c) => {
    const seg = segments[c.seg % segments.length];
    seg.sprites.push({ kind: "sign", offset: 1.45, seed: 1 });
    seg.corner = c.name;
  });
  // minimap outline by integrating heading
  let hx = 0, hy = 0, heading = 0; const pts = [];
  segments.forEach((s) => {
    heading += (Math.PI * 2) / segments.length + s.curve * 0.0026;
    hx += Math.sin(heading); hy -= Math.cos(heading);
    pts.push([hx, hy]);
  });
  // close the loop by distributing the endpoint error, uniform scale
  const endX = pts[pts.length - 1][0], endY = pts[pts.length - 1][1];
  pts.forEach((pt, i) => { const f = i / pts.length; pt[0] -= endX * f; pt[1] -= endY * f; });
  const xs = pts.map((p) => p[0]), ysv = pts.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ysv), maxY = Math.max(...ysv);
  const range = Math.max(maxX - minX, maxY - minY, 1);
  const mapPts = pts.map(([px, py]) => [
    0.5 + (px - (minX + maxX) / 2) / range, 0.5 + (py - (minY + maxY) / 2) / range,
  ]);
  const built = { def, trackIdx, reverse, segments, length: segments.length * SEG, cornerAt, mapPts };
  trackCache[cacheKey] = built;
  return built;
}

// ---------- game state ----------
const S = {
  state: "title", mode: "cup", driverIdx: 0, trackIdx: 0, reverse: false,
  track: null, racers: [], player: null, time: 0, raceTime: 0, countdown: 0,
  laps: 3, message: "", messageT: 0, cornerMsg: "", cornerT: 0,
  bank: 0, boostT: 0, boostPower: 0, driftDir: 0, slipT: 0,
  item: null, itemCharges: 0, rouletteT: 0, shield: false, starT: 0, magnetT: 0,
  projectiles: [], slicks: [], particles: [], buttons: [], hover: -1,
  cupIndex: 0, cupPoints: new Array(12).fill(0), cupWins: new Array(12).fill(0),
  lastResults: [], lapStart: 0, lapTimes: [], bestLap: null, ghost: [], ghostRec: [], ghostT: 0,
  skyScroll: 0, shake: 0, finishT: 0, pausedFrom: null, menuSel: 0,
  medals: {}, bestTimes: {}, cupMedalRaces: {},
};
try {
  S.medals = JSON.parse(localStorage.getItem("driftbank-medals") || "{}");
  S.bestTimes = JSON.parse(localStorage.getItem("driftbank-best") || "{}");
  S.cupMedalRaces = JSON.parse(localStorage.getItem("driftbank-cup-medals") || "{}");
} catch (e) { /* private mode */ }
function saveProgress() {
  try {
    localStorage.setItem("driftbank-medals", JSON.stringify(S.medals));
    localStorage.setItem("driftbank-best", JSON.stringify(S.bestTimes));
    localStorage.setItem("driftbank-cup-medals", JSON.stringify(S.cupMedalRaces));
  } catch (e) { /* ignore */ }
}
function medalCount() {
  return Object.keys(S.medals).length + Object.keys(S.cupMedalRaces).length;
}

const keys = {};
let mouseX = 0, mouseY = 0;
addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
  if (!keys[e.key]) onKey(e.key);
  keys[e.key] = true;
  audioInit();
});
addEventListener("keyup", (e) => { keys[e.key] = false; });
canvas.addEventListener("mousemove", (e) => {
  const r = canvas.getBoundingClientRect();
  mouseX = (e.clientX - r.left) / r.width * W;
  mouseY = (e.clientY - r.top) / r.height * H;
});
canvas.addEventListener("click", () => {
  audioInit();
  const b = S.buttons.find((btn) => mouseX >= btn.x && mouseX <= btn.x + btn.w && mouseY >= btn.y && mouseY <= btn.y + btn.h);
  if (b) { sfx.click(); b.action(); }
  else if (S.state === "race") useItem();
});

function say(msg, t = 2.2) { S.message = msg; S.messageT = t; }

function onKey(k) {
  if (k === "m" || k === "M") { audioInit(); say(setMuted(!isMuted()) ? "Sound off" : "Sound on", 1.2); return; }
  if (S.state === "race" || S.state === "countdown") {
    if (k === "Escape" || k === "p" || k === "P") { S.pausedFrom = S.state; S.state = "pause"; engine(0, false); }
    if (k === " " || k === "x" || k === "X") useItem();
    if (k === "e" || k === "E") spendBank();
    return;
  }
  if (S.state === "pause") {
    if (k === "Escape" || k === "p" || k === "P" || k === "Enter") S.state = S.pausedFrom || "race";
    if (k === "q" || k === "Q") { S.state = "title"; engine(0, false); }
    return;
  }
  if (k === "Escape") { S.state = "title"; return; }
  if (S.state === "title") {
    if (k === "ArrowDown") S.menuSel = (S.menuSel + 1) % 4;
    if (k === "ArrowUp") S.menuSel = (S.menuSel + 3) % 4;
    if (k === "Enter") titleAction(S.menuSel);
  } else if (S.state === "drivers") {
    if (k === "ArrowRight") S.driverIdx = (S.driverIdx + 1) % 12;
    if (k === "ArrowLeft") S.driverIdx = (S.driverIdx + 11) % 12;
    if (k === "ArrowDown") S.driverIdx = (S.driverIdx + 6) % 12;
    if (k === "ArrowUp") S.driverIdx = (S.driverIdx + 6) % 12;
    if (k === "Enter") afterDriver();
  } else if (S.state === "tracks") {
    if (k === "ArrowDown") S.trackIdx = (S.trackIdx + 1) % 8;
    if (k === "ArrowUp") S.trackIdx = (S.trackIdx + 7) % 8;
    if (k === "r" || k === "R" || k === "ArrowRight" || k === "ArrowLeft") S.reverse = !S.reverse;
    if (k === "Enter") startRace(S.trackIdx, S.reverse);
  } else if (S.state === "results" || S.state === "cup" || S.state === "help") {
    if (k === "Enter") {
      const primary = S.buttons[0];
      if (primary) primary.action();
    }
  }
}

function titleAction(i) {
  audioInit(); musicStart();
  if (i === 0) { S.mode = "cup"; S.state = "drivers"; }
  else if (i === 1) { S.mode = "single"; S.state = "drivers"; }
  else if (i === 2) { S.mode = "trial"; S.state = "drivers"; }
  else S.state = "help";
}
function afterDriver() {
  if (S.mode === "cup") {
    S.cupIndex = 0; S.cupPoints.fill(0); S.cupWins.fill(0);
    const leg = CUP[0];
    startRace(leg.track, leg.reverse);
  } else S.state = "tracks";
}

// ---------- race setup ----------
function startRace(trackIdx, reverse) {
  S.trackIdx = trackIdx; S.reverse = reverse;
  S.track = buildTrack(trackIdx, reverse);
  S.laps = 3; S.raceTime = 0; S.bank = 0; S.boostT = 0; S.driftDir = 0;
  S.item = null; S.itemCharges = 0; S.rouletteT = 0; S.shield = false;
  S.starT = 0; S.magnetT = 0; S.projectiles = []; S.slicks = []; S.particles = [];
  S.lapTimes = []; S.bestLap = null; S.finishT = 0; S.message = ""; S.cornerMsg = "";
  const order = DRIVERS.map((_, i) => i);
  // grid: cup legs seed by standings (leader front), player starts mid-pack
  if (S.mode === "cup" && S.cupIndex > 0) {
    order.sort((a, b) => S.cupPoints[b] - S.cupPoints[a]);
  } else {
    order.sort(() => rnd() - 0.5);
  }
  const pi = order.indexOf(S.driverIdx);
  order.splice(pi, 1); order.splice(6, 0, S.driverIdx); // player 7th on grid
  S.racers = order.map((driverIdx, slot) => {
    const row = Math.floor(slot / 2), col = slot % 2;
    return {
      driverIdx, isPlayer: driverIdx === S.driverIdx,
      progress: -row * 620 - 200, offset: col === 0 ? -0.42 : 0.42,
      speed: 0, finished: false, finishTime: null, spinT: 0, slowT: 0,
      shield: false, starT: 0, itemT: 4 + rnd() * 8, phase: rnd() * 9,
      skill: 0.9 + rnd() * 0.1, lap: 1, lastLapT: 0,
    };
  });
  if (S.mode === "trial") S.racers = S.racers.filter((r) => r.isPlayer);
  S.player = S.racers.find((r) => r.isPlayer);
  S.player.offset = 0; S.player.progress = -1950;
  S.ghost = []; S.ghostRec = []; S.ghostT = 0;
  S.state = "countdown"; S.countdown = 3.6; S.countBeep = 4;
  say(layoutName(trackIdx, reverse), 3);
}

function segmentAt(progress) {
  const n = S.track.segments.length;
  const idx = Math.floor(progress / SEG) % n;
  return S.track.segments[(idx + n) % n];
}
function playerSegment() { return segmentAt(S.player.progress + PLAYER_Z); }
function racePosition() {
  const sorted = [...S.racers].sort((a, b) => b.progress - a.progress);
  return sorted.indexOf(S.player) + 1;
}
function sortedRacers() {
  return [...S.racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

// ---------- items ----------
function grantItem() {
  const pos = racePosition(), total = S.racers.length;
  const back = total > 1 ? (pos - 1) / (total - 1) : 0; // 0 front, 1 last
  const weights = ITEMS.map((it) => {
    switch (it.id) {
      case "turbo": return 3; case "triple": return 1 + back * 3;
      case "shield": return 2.4; case "lantern": return 1 + back * 2;
      case "slick": return 2.6 - back; case "comet": return back * back * 3;
      case "storm": return back > 0.55 ? 1.6 : 0.15;
      case "magnet": return 1.8; default: return 1;
    }
  });
  let sum = weights.reduce((a, b) => a + b, 0), pick = rnd() * sum;
  for (let i = 0; i < ITEMS.length; i++) { pick -= weights[i]; if (pick <= 0) return ITEMS[i]; }
  return ITEMS[0];
}

function useItem() {
  if (S.state !== "race" || !S.item || S.rouletteT > 0) return;
  const it = S.item, p = S.player;
  sfx.useItem();
  if (it.id === "turbo" || it.id === "triple") {
    S.boostT = Math.max(S.boostT, 1.5); S.boostPower = Math.max(S.boostPower, 0.32);
    sfx.boost(); say("TURBO!", 1);
    if (it.id === "triple" && --S.itemCharges > 0) return;
  } else if (it.id === "shield") { S.shield = true; p.shield = true; say("Bubble Shield up", 1.2); }
  else if (it.id === "comet") { S.starT = 6; p.starT = 6; say("COMET STAR!", 1.4); }
  else if (it.id === "magnet") { S.magnetT = 12; say("Magnet Coil: slipstream x2", 1.6); }
  else if (it.id === "slick") {
    S.slicks.push({ progress: p.progress - 500, offset: p.offset, life: 25 });
    say("Oil slick dropped", 1.2);
  } else if (it.id === "lantern") {
    const ahead = sortedRacers().filter((r) => !r.isPlayer && r.progress > p.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    S.projectiles.push({ progress: p.progress + 300, offset: p.offset, target: ahead || null, life: 6 });
    say(ahead ? `Homing Lantern → ${DRIVERS[ahead.driverIdx].name}` : "Homing Lantern away!", 1.4);
  } else if (it.id === "storm") {
    sfx.storm();
    S.racers.forEach((r) => { if (!r.isPlayer) hitRacer(r, "storm"); });
    say("STORM BELL! Rivals slowed", 1.8);
  }
  S.item = null; S.itemCharges = 0;
}

function hitRacer(r, kind) {
  if (r.starT > 0) return false;
  if (r.shield) {
    r.shield = false;
    if (r.isPlayer) { S.shield = false; say("Shield blocked it!", 1.4); }
    return false;
  }
  if (kind === "storm") r.slowT = Math.max(r.slowT, 3);
  else { r.spinT = Math.max(r.spinT, 1.6); r.speed *= 0.35; }
  if (r.isPlayer) { sfx.spin(); S.shake = 0.5; say(kind === "storm" ? "Storm Bell hits you!" : "You spun out!", 1.6); }
  return true;
}

function spendBank() {
  if (S.state !== "race" || S.bank < 25) return;
  const tier = S.bank >= 90 ? 3 : S.bank >= 55 ? 2 : 1;
  S.boostT = Math.max(S.boostT, 0.9 + tier * 0.55);
  S.boostPower = Math.max(S.boostPower, 0.10 + tier * 0.05);
  say(tier === 3 ? "DRIFTBANK JACKPOT BOOST!" : `Driftbank boost x${tier}!`, 1.4);
  sfx.boost();
  S.bank = 0;
}

// ---------- update ----------
function update(dt) {
  S.time += dt;
  if (S.messageT > 0) S.messageT -= dt;
  if (S.cornerT > 0) S.cornerT -= dt;
  if (S.shake > 0) S.shake -= dt;
  S.particles = S.particles.filter((pt) => (pt.life -= dt) > 0);
  S.particles.forEach((pt) => { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 300 * dt; });

  if (S.state === "countdown") {
    S.countdown -= dt;
    const beep = Math.ceil(S.countdown - 0.6);
    if (beep !== S.countBeep && beep >= 0 && beep <= 3) { S.countBeep = beep; sfx.beep(beep === 0); }
    if (S.countdown <= 0.6) {
      S.state = "race"; S.raceTime = 0; S.lapStart = 0;
      say("GO! Drift + slipstream to BANK boost", 2.4);
    }
    engine(0.25 + (keys["ArrowUp"] || keys["w"] ? 0.4 : 0), true);
    return;
  }
  if (S.state !== "race") {
    engine(0, false);
    // living menu backdrop: the pack cruises behind the menus
    if (["title", "drivers", "tracks", "help", "cup"].includes(S.state) && S.player && S.track) {
      for (const r of S.racers) {
        r.progress += MAX_SPEED * 0.55 * dt;
        if (r.progress > S.track.length) r.progress -= S.track.length;
      }
      S.skyScroll += dt * 26;
    }
    return;
  }

  S.raceTime += dt;
  const p = S.player, seg = playerSegment();
  const speedRatio = p.speed / MAX_SPEED;
  const steer = (keys["ArrowLeft"] || keys["a"] ? -1 : 0) + (keys["ArrowRight"] || keys["d"] ? 1 : 0);
  const accelKey = keys["ArrowUp"] || keys["w"];
  const brakeKey = keys["ArrowDown"] || keys["s"];
  const driftKey = keys["Shift"];
  const driver = DRIVERS[S.driverIdx];
  const topSpeed = MAX_SPEED * (0.94 + driver.speed * 0.02) *
    (S.boostT > 0 ? 1 + S.boostPower : 1) * (S.starT > 0 ? 1.16 : 1);
  if (S.boostT > 0) S.boostT -= dt;
  if (S.starT > 0) { S.starT -= dt; p.starT = S.starT; }
  if (S.magnetT > 0) S.magnetT -= dt;
  if (S.rouletteT > 0) {
    S.rouletteT -= dt;
    if (S.rouletteT <= 0) { S.item = grantItem(); S.itemCharges = S.item.id === "triple" ? 3 : 1; sfx.pickup(); }
  }

  // drift state
  const wasDrifting = S.driftDir !== 0;
  if (driftKey && steer !== 0 && speedRatio > 0.42 && p.spinT <= 0) {
    S.driftDir = steer;
  } else if (!driftKey || speedRatio < 0.3) {
    if (wasDrifting && S.bank >= 25) spendBank();
    S.driftDir = 0;
  }
  const drifting = S.driftDir !== 0;
  if (drifting) {
    const rate = 20 + Math.abs(seg.curve) * 4;
    const before = S.bank;
    S.bank = clamp(S.bank + rate * dt, 0, 100);
    if ((before < 25 && S.bank >= 25) || (before < 55 && S.bank >= 55) || (before < 90 && S.bank >= 90)) sfx.driftBank();
    spawnParticles(W / 2 + steer * 90, H - 60, 3, S.bank >= 90 ? "#ffe66d" : S.bank >= 55 ? "#4cc9f0" : "#ffffff");
  }

  // slipstream banking: tucked behind a rival
  let slip = false;
  for (const r of S.racers) {
    if (r.isPlayer || r.finished) continue;
    const gap = r.progress - p.progress;
    if (gap > 700 && gap < 2800 && Math.abs(r.offset - p.offset) < 0.38 && speedRatio > 0.4) { slip = true; break; }
  }
  if (slip) {
    S.slipT += dt;
    S.bank = clamp(S.bank + (S.magnetT > 0 ? 34 : 17) * dt, 0, 100);
    if (S.slipT > 0.4 && S.messageT <= 0) say("SLIPSTREAM — banking boost!", 0.9);
  } else S.slipT = 0;
  S.slipping = slip;

  // player physics
  const dx = dt * 1.45 * (0.35 + speedRatio);
  if (p.spinT > 0) {
    p.spinT -= dt;
    p.speed = Math.max(0, p.speed - MAX_SPEED * 0.55 * dt);
  } else {
    if (accelKey) p.speed += (MAX_SPEED / (4.2 - driver.accel * 0.3)) * dt * (p.speed < topSpeed ? 1 : 0);
    else p.speed -= MAX_SPEED * 0.16 * dt;
    if (brakeKey) p.speed -= MAX_SPEED * 0.85 * dt;
    if (S.boostT > 0 || S.starT > 0) p.speed += MAX_SPEED * 0.38 * dt;
  }
  const offRoad = Math.abs(p.offset) > 1;
  if (offRoad && p.speed > MAX_SPEED * 0.55 && S.starT <= 0) {
    p.speed -= MAX_SPEED * 0.5 * dt;
    spawnParticles(W / 2, H - 50, 2, S.track.def.ground);
    if (S.messageT <= 0) say("Off track!", 0.7);
  }
  p.speed = clamp(p.speed, 0, topSpeed);
  const centrifugal = 0.30 - driver.grip * 0.012;
  p.offset += steer * dx * (drifting ? 1.35 : 1);
  p.offset -= dx * speedRatio * seg.curve * centrifugal * (drifting ? 0.45 : 1);
  p.offset = clamp(p.offset, -2.4, 2.4);
  S.steerVis = lerp(S.steerVis || 0, steer, dt * 8);
  const prevProgress = p.progress;
  p.progress += p.speed * dt;
  S.skyScroll += seg.curve * speedRatio * dt * 90;

  // item boxes
  const segIdx = seg.index;
  if (seg.boxes.length && !S.item && S.rouletteT <= 0 && S.mode !== "trial") {
    for (const bx of seg.boxes) {
      if (Math.abs(p.offset - bx) < 0.34) { S.rouletteT = 0.75; sfx.pickup(); break; }
    }
  }
  // corner callout
  if (seg.corner && S.lastCorner !== seg.corner + segIdx) {
    S.lastCorner = seg.corner + segIdx;
    S.cornerMsg = seg.corner; S.cornerT = 2.4;
  }
  // laps
  const lapNow = Math.floor(Math.max(0, p.progress) / S.track.length) + 1;
  if (lapNow > p.lap && p.progress > 0) {
    const lapTime = S.raceTime - S.lapStart;
    S.lapTimes.push(lapTime);
    if (!S.bestLap || lapTime < S.bestLap) { S.bestLap = lapTime; S.ghost = S.ghostRec; }
    S.ghostRec = []; S.lapStart = S.raceTime;
    if (lapNow <= S.laps) { sfx.lap(); say(lapNow === S.laps ? "FINAL LAP!" : `Lap ${lapNow} — ${fmtTime(lapTime)}`, 2); }
  }
  p.lap = lapNow;
  // ghost recording (time trial)
  if (S.mode === "trial") {
    S.ghostT += dt;
    if (S.ghostT > 0.1) {
      S.ghostT = 0;
      S.ghostRec.push({ t: S.raceTime - S.lapStart, progress: p.progress % S.track.length, offset: p.offset });
    }
  }

  // AI racers
  for (const r of S.racers) {
    if (r.isPlayer) continue;
    const rd = DRIVERS[r.driverIdx];
    const rSeg = segmentAt(r.progress + PLAYER_Z);
    let target = MAX_SPEED * (0.85 + rd.speed * 0.02) * r.skill;
    const gapToPlayer = r.progress - p.progress;
    target *= clamp(1 - gapToPlayer / 260000, 0.93, 1.07); // rubber band
    target *= 1 - Math.min(0.34, Math.abs(rSeg.curve) * 0.045);
    if (r.slowT > 0) { r.slowT -= dt; target *= 0.55; }
    if (r.starT > 0) { r.starT -= dt; target *= 1.15; }
    if (r.spinT > 0) { r.spinT -= dt; target *= 0.25; }
    r.speed += clamp(target - r.speed, -MAX_SPEED * 0.7 * dt, MAX_SPEED * 0.32 * dt);
    r.progress += r.speed * dt;
    const line = clamp(-rSeg.curve * 0.13, -0.65, 0.65) + Math.sin(S.raceTime * 0.7 + r.phase) * 0.3;
    r.offset = lerp(r.offset, line, dt * 0.9);
    r.lap = Math.min(S.laps, Math.floor(Math.max(0, r.progress) / S.track.length) + 1);
    // AI item use
    r.itemT -= dt;
    if (r.itemT <= 0 && !r.finished) {
      r.itemT = 7 + rnd() * 9;
      const roll = rnd();
      if (roll < 0.4) r.speed = Math.min(MAX_SPEED * 1.12, r.speed + MAX_SPEED * 0.16);
      else if (roll < 0.55) r.shield = true;
      else if (roll < 0.68 && Math.abs(gapToPlayer) < 9000 && gapToPlayer > 0) {
        S.projectiles.push({ progress: r.progress + 300, offset: r.offset, target: p, life: 6, hostile: true });
      } else if (roll < 0.8) {
        S.slicks.push({ progress: r.progress - 500, offset: r.offset, life: 20 });
      }
    }
    if (!r.finished && r.progress >= S.laps * S.track.length) {
      r.finished = true; r.finishTime = S.raceTime;
    }
    // bump with player
    if (Math.abs(r.progress - p.progress) < 420 && Math.abs(r.offset - p.offset) < 0.34 && p.spinT <= 0) {
      if (S.starT > 0) { hitRacer(r, "spin"); say(`Comet Star flattened ${rd.name}!`, 1.4); }
      else {
        const push = p.offset < r.offset ? -1 : 1;
        p.offset += push * dt * 2.4;
        if (p.speed > r.speed) p.speed = Math.max(r.speed * 0.92, p.speed - MAX_SPEED * 0.3 * dt);
        S.shake = Math.max(S.shake, 0.18);
      }
    }
  }

  // projectiles + slicks
  for (const pr of S.projectiles) {
    pr.life -= dt;
    pr.progress += MAX_SPEED * 1.28 * dt;
    if (pr.target && !pr.target.finished) pr.offset = lerp(pr.offset, pr.target.offset, dt * 3.2);
    for (const r of S.racers) {
      if (r.finished || r.spinT > 0) continue;
      if (pr.hostile === !!r.isPlayer) continue;
      if (Math.abs(r.progress - pr.progress) < 380 && Math.abs(r.offset - pr.offset) < 0.36) {
        if (hitRacer(r, "spin") && !r.isPlayer) say(`Lantern hit ${DRIVERS[r.driverIdx].name}!`, 1.5);
        pr.life = 0; break;
      }
    }
  }
  S.projectiles = S.projectiles.filter((pr) => pr.life > 0);
  for (const sl of S.slicks) {
    sl.life -= dt;
    for (const r of S.racers) {
      if (r.finished || r.spinT > 0 || r.starT > 0) continue;
      if (Math.abs(r.progress - sl.progress) < 300 && Math.abs(r.offset - sl.offset) < 0.3) {
        hitRacer(r, "spin"); sl.life = 0; break;
      }
    }
  }
  S.slicks = S.slicks.filter((sl) => sl.life > 0);

  engine(speedRatio, true);
  if (S.boostT > 0) spawnParticles(W / 2 + (rnd() - 0.5) * 160, H - 40, 2, "#ff8500");

  // player finish
  if (!p.finished && p.progress >= S.laps * S.track.length) {
    p.finished = true; p.finishTime = S.raceTime; S.finishT = 1.4;
    sfx.finish();
    say(`FINISH — P${racePosition()}!`, 3);
    for (let i = 0; i < 90; i++) {
      S.particles.push({
        x: rnd() * W, y: -20 - rnd() * 160, vx: (rnd() - 0.5) * 90, vy: 90 + rnd() * 160,
        life: 2.4 + rnd(), color: ["#e63946", "#ffd166", "#4cc9f0", "#06d6a0", "#f72585"][i % 5], size: 5 + rnd() * 6,
      });
    }
  }
  if (p.finished) {
    S.finishT -= dt;
    if (S.finishT <= 0) finishRace();
  }
  void prevProgress;
}

function spawnParticles(x, y, n, color) {
  for (let i = 0; i < n; i++) {
    S.particles.push({
      x: x + (rnd() - 0.5) * 70, y, vx: (rnd() - 0.5) * 260, vy: -40 - rnd() * 130,
      life: 0.35 + rnd() * 0.4, color, size: 3 + rnd() * 5,
    });
  }
}

function finishRace() {
  engine(0, false);
  const results = S.racers.map((r) => {
    let time = r.finishTime;
    if (time == null) {
      const remain = S.laps * S.track.length - r.progress;
      time = S.raceTime + remain / (MAX_SPEED * 0.82);
    }
    return { driverIdx: r.driverIdx, isPlayer: r.isPlayer, position: 0, time, estimated: r.finishTime == null };
  }).sort((a, b) => a.time - b.time);
  results.forEach((res, i) => { res.position = i + 1; });
  S.lastResults = results;
  if (S.mode === "cup") {
    results.forEach((res) => {
      S.cupPoints[res.driverIdx] += POINTS[res.position - 1] || 0;
      if (res.position === 1) S.cupWins[res.driverIdx]++;
    });
    const mine = results.find((r) => r.isPlayer);
    if (mine && mine.position <= 3) {
      // one cup medal per cup race podium (12 total, with 48 trial = 60)
      S.cupMedalRaces[S.cupIndex] = mine.position === 1 ? "gold" : mine.position === 2 ? "silver" : "bronze";
      saveProgress();
    }
  }
  if (S.mode === "trial") {
    const key = `${S.trackIdx}-${S.reverse ? "r" : "f"}`;
    const total = S.player.finishTime;
    if (!S.bestTimes[key] || total < S.bestTimes[key]) S.bestTimes[key] = total;
    const gold = medalTarget(0), silver = medalTarget(1), bronze = medalTarget(2);
    const medal = total <= gold ? "gold" : total <= silver ? "silver" : total <= bronze ? "bronze" : null;
    const rank = { gold: 3, silver: 2, bronze: 1 };
    if (medal && (!S.medals[key] || rank[medal] > rank[S.medals[key]])) S.medals[key] = medal;
    S.trialMedal = medal;
    saveProgress();
  }
  S.state = "results";
}

function medalTarget(tier) {
  // total 3-lap time targets from track length and achievable pace
  const pace = [0.80, 0.72, 0.63][tier];
  return S.laps * S.track.length / (MAX_SPEED * pace);
}

// ---------- rendering: road ----------
function project(pt, cameraX, cameraY, cameraZ) {
  pt.camera.x = (pt.world.x || 0) - cameraX;
  pt.camera.y = pt.world.y - cameraY;
  pt.camera.z = pt.world.z - cameraZ;
  pt.screen.scale = CAM_D / Math.max(1, pt.camera.z);
  pt.screen.x = Math.round(W / 2 + pt.screen.scale * pt.camera.x * W / 2);
  pt.screen.y = Math.round(H / 2 - pt.screen.scale * pt.camera.y * H / 2);
  pt.screen.w = Math.round(pt.screen.scale * ROAD_W * W / 2);
}

function polygon(x1, y1, x2, y2, x3, y3, x4, y4, color) {
  g.fillStyle = color;
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.lineTo(x4, y4);
  g.closePath(); g.fill();
}

function renderRoad() {
  const track = S.track, def = track.def;
  const camPos = ((S.player.progress % track.length) + track.length) % track.length;
  const baseSeg = segmentAt(camPos);
  const basePct = (camPos % SEG) / SEG;
  const playerSeg = playerSegment();
  const playerPct = (((S.player.progress + PLAYER_Z) % SEG) + SEG) % SEG / SEG;
  const playerY = lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);
  const maxY = H;
  let x = 0, dx = -(baseSeg.curve * basePct);
  drawSky(g, W, H, def, S.skyScroll);
  g.fillStyle = def.ground; g.fillRect(0, H * 0.58, W, H * 0.42);

  const n = track.segments.length;
  for (let i = 0; i < DRAW_DIST; i++) {
    const seg = track.segments[(baseSeg.index + i) % n];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = Math.exp(-FOG_DENSITY * Math.pow(i / DRAW_DIST, 2) * 2.2) ;
    seg.clip = maxY;
    const camZ = camPos - (seg.looped ? track.length : 0);
    project(seg.p1, S.player.offset * ROAD_W - x, playerY + CAM_H, camZ);
    project(seg.p2, S.player.offset * ROAD_W - x - dx, playerY + CAM_H, camZ);
    x += dx; dx += seg.curve;
    seg._x = x;
    if (seg.p1.camera.z <= CAM_D || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    renderSegment(seg, def);
    seg._maxY = seg.p1.screen.y;
  }
  // sprites / boxes / karts back to front
  for (let i = DRAW_DIST - 1; i > 0; i--) {
    const seg = track.segments[(baseSeg.index + i) % n];
    if (!seg.p1.screen.scale) continue;
    const scale = seg.p1.screen.scale;
    const clipY = seg.clip;
    for (const spr of seg.sprites) {
      const sx = seg.p1.screen.x + scale * spr.offset * ROAD_W * W / 2;
      const sy = seg.p1.screen.y;
      const hgt = scale * 5200 * H / 2 * 0.16;
      if (sy > clipY + 4 || hgt < 3) continue;
      drawProp(g, spr.kind, sx, sy, Math.min(hgt, 420), spr.seed);
    }
    if (seg.boxes.length && S.mode !== "trial") {
      for (const bx of seg.boxes) {
        const sx = seg.p1.screen.x + scale * bx * ROAD_W * W / 2;
        const bw = scale * ROAD_W * W / 2 * 0.22;
        if (bw < 4 || seg.p1.screen.y > clipY + 4) continue;
        drawItemBox(g, sx, seg.p1.screen.y - bw * 0.75, bw, S.time + seg.index);
      }
    }
    // slicks + projectiles in this segment
    for (const sl of S.slicks) {
      if (segmentAt(sl.progress).index !== seg.index) continue;
      const sx = seg.p1.screen.x + scale * sl.offset * ROAD_W * W / 2;
      const wdt = scale * ROAD_W * W / 2 * 0.5;
      g.fillStyle = "rgba(20,20,30,.85)";
      g.beginPath(); g.ellipse(sx, seg.p1.screen.y, wdt / 2, wdt / 6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(140,160,255,.5)";
      g.beginPath(); g.ellipse(sx - wdt / 6, seg.p1.screen.y - 2, wdt / 6, wdt / 16, 0, 0, Math.PI * 2); g.fill();
    }
    for (const pr of S.projectiles) {
      if (segmentAt(pr.progress).index !== seg.index) continue;
      const sx = seg.p1.screen.x + scale * pr.offset * ROAD_W * W / 2;
      const r = Math.max(4, scale * ROAD_W * W / 2 * 0.16);
      const glow = g.createRadialGradient(sx, seg.p1.screen.y - r * 2, 1, sx, seg.p1.screen.y - r * 2, r * 3);
      glow.addColorStop(0, "#fff3b0"); glow.addColorStop(0.4, "#f72585"); glow.addColorStop(1, "rgba(247,37,133,0)");
      g.fillStyle = glow;
      g.beginPath(); g.arc(sx, seg.p1.screen.y - r * 2, r * 3, 0, Math.PI * 2); g.fill();
      text(g, "✦", sx, seg.p1.screen.y - r * 2, r * 1.6, "#ffffff");
    }
    for (const r of S.racers) {
      if (r.isPlayer) continue;
      const rSegIdx = segmentAt(r.progress).index;
      if (rSegIdx !== seg.index) continue;
      const pct = (((r.progress % SEG) + SEG) % SEG) / SEG;
      const scaleR = lerp(seg.p1.screen.scale, seg.p2.screen.scale, pct);
      const sx = lerp(seg.p1.screen.x, seg.p2.screen.x, pct) + scaleR * r.offset * ROAD_W * W / 2;
      const sy = lerp(seg.p1.screen.y, seg.p2.screen.y, pct);
      const kw = scaleR * ROAD_W * W / 2 * 0.34;
      if (kw < 5 || sy > clipY + kw * 0.4) continue;
      drawKart(g, DRIVERS[r.driverIdx], sx, sy, Math.min(kw, 340), {
        number: r.driverIdx + 1, shield: r.shield, star: r.starT > 0,
        spin: r.spinT > 0 ? S.time : 0, boost: r.speed > MAX_SPEED,
        name: kw > 86 ? DRIVERS[r.driverIdx].name.split(" ")[0] : null,
      });
    }
    // ghost kart (time trial best lap)
    if (S.mode === "trial" && S.ghost.length) {
      const gt = S.raceTime - S.lapStart;
      const sample = S.ghost.reduce((best, s) => Math.abs(s.t - gt) < Math.abs(best.t - gt) ? s : best, S.ghost[0]);
      if (segmentAt(sample.progress).index === seg.index) {
        const sx = seg.p1.screen.x + scale * sample.offset * ROAD_W * W / 2;
        const kw = scale * ROAD_W * W / 2 * 0.34;
        if (kw >= 5) {
          g.globalAlpha = 0.45;
          drawKart(g, DRIVERS[S.driverIdx], sx, seg.p1.screen.y, Math.min(kw, 340), { number: S.driverIdx + 1 });
          g.globalAlpha = 1;
        }
      }
    }
  }
  // start gantry when near line
  const distToLine = ((track.length - (S.player.progress % track.length)) % track.length);
  if (distToLine < DRAW_DIST * SEG && S.player.progress > -3000) {
    const seg = track.segments[0];
    if (seg.p1.screen.scale && seg.p1.screen.y < H) {
      const wHalf = seg.p1.screen.w;
      const gy = seg.p1.screen.y - wHalf * 0.72;
      if (wHalf > 30 && gy > 116) {
        g.fillStyle = "#14213d";
        g.fillRect(seg.p1.screen.x - wHalf - 8, gy, 14, seg.p1.screen.y - gy);
        g.fillRect(seg.p1.screen.x + wHalf - 6, gy, 14, seg.p1.screen.y - gy);
        g.fillStyle = "#e63946";
        rr(g, seg.p1.screen.x - wHalf - 14, gy - 34, wHalf * 2 + 28, 38, 8); g.fill();
        text(g, "DRIFTBANK GP", seg.p1.screen.x, gy - 15, clamp(wHalf * 0.16, 12, 30), "#ffffff");
        for (let i = 0; i < 12; i++) {
          g.fillStyle = i % 2 ? "#111" : "#fff";
          g.fillRect(seg.p1.screen.x - wHalf + i * (wHalf * 2 / 12), gy + 4, wHalf * 2 / 12, 9);
        }
      }
    }
  }
  renderWeather(def);
  renderPlayerKart();
}

function renderSegment(seg, def) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const r1 = p1.w * 0.14, r2 = p2.w * 0.14;
  const ground = seg.color ? def.ground : def.ground2;
  const road = seg.index < 2 ? "#f8f9fa" : seg.color ? def.road : def.road2;
  g.fillStyle = ground;
  g.fillRect(0, p2.y, W, p1.y - p2.y);
  polygon(p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, seg.color ? def.rumble : "#e63946");
  polygon(p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, seg.color ? def.rumble : "#e63946");
  polygon(p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, road);
  if (seg.color) {
    const lw1 = p1.w * 0.035, lw2 = p2.w * 0.035;
    for (const laneX of [-0.34, 0.34]) {
      polygon(p1.x + p1.w * laneX - lw1, p1.y, p1.x + p1.w * laneX + lw1, p1.y,
        p2.x + p2.w * laneX + lw2, p2.y, p2.x + p2.w * laneX - lw2, p2.y, "rgba(255,255,255,.75)");
    }
  }
  if (seg.index < 2) { // chequered start line
    const cells = 10;
    for (let i = 0; i < cells; i++) {
      const x1 = p1.x - p1.w + i * (p1.w * 2 / cells), x2 = p2.x - p2.w + i * (p2.w * 2 / cells);
      polygon(x1, p1.y, x1 + p1.w * 2 / cells, p1.y, x2 + p2.w * 2 / cells, p2.y, x2, p2.y,
        (i + seg.index) % 2 ? "#111111" : "#ffffff");
    }
  }
  const fogA = clamp(1 - seg.fog, 0, 0.82);
  if (fogA > 0.02) {
    g.fillStyle = `rgba(210,225,245,${fogA})`;
    g.fillRect(0, p2.y, W, p1.y - p2.y);
  }
}

function renderWeather(def) {
  const t = S.time;
  if (def.biome.includes("rain")) {
    g.strokeStyle = "rgba(180,210,255,.55)"; g.lineWidth = 2;
    for (let i = 0; i < 110; i++) {
      const x = ((i * 137 + t * 620) % (W + 80)) - 40;
      const y = ((i * 211 + t * 980) % H);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 7, y + 22); g.stroke();
    }
  } else if (def.biome.includes("snow") || def.biome.includes("aurora")) {
    g.fillStyle = "rgba(255,255,255,.85)";
    for (let i = 0; i < 90; i++) {
      const x = ((i * 149 + Math.sin(t + i) * 24 + t * 40) % W + W) % W;
      const y = ((i * 191 + t * 120) % H);
      g.beginPath(); g.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2); g.fill();
    }
  } else if (def.biome.includes("industrial") || def.biome.includes("vineyard")) {
    g.fillStyle = "rgba(255,170,80,.8)";
    for (let i = 0; i < 46; i++) {
      const x = ((i * 173 + t * 55) % W + W) % W;
      const y = H - ((i * 131 + t * 95) % (H * 0.75));
      g.beginPath(); g.arc(x, y, 1.8 + (i % 3) * 0.7, 0, Math.PI * 2); g.fill();
    }
  }
}

function renderPlayerKart() {
  const p = S.player;
  const speedRatio = p.speed / MAX_SPEED;
  const bounce = Math.sin(S.time * 22) * speedRatio * 3;
  const x = W / 2 + (S.steerVis || 0) * 26 + (S.shake > 0 ? (rnd() - 0.5) * 14 : 0);
  const kw = 318;
  // slipstream wind lines
  if (S.slipping) {
    g.strokeStyle = "rgba(160,230,255,.75)"; g.lineWidth = 4; g.lineCap = "round";
    for (let i = 0; i < 9; i++) {
      const lx = W / 2 + (i - 4) * 74 + Math.sin(S.time * 9 + i) * 9;
      const ly = H - 250 + ((S.time * 620 + i * 67) % 230);
      g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx, ly + 52); g.stroke();
    }
    outlinedText(g, "SLIPSTREAM +BANK", W / 2, H - 292, 27, "#a0e6ff");
  }
  drawKart(g, DRIVERS[S.driverIdx], x, H - 26 + bounce, kw, {
    number: S.driverIdx + 1, steer: S.steerVis || 0,
    drift: S.driftDir, boost: S.boostT > 0 || S.starT > 0,
    shield: S.shield, star: S.starT > 0,
    spin: p.spinT > 0 ? S.time : 0,
  });
  // particles
  for (const pt of S.particles) {
    g.globalAlpha = clamp(pt.life, 0, 1);
    g.fillStyle = pt.color;
    g.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  g.globalAlpha = 1;
}

// ---------- HUD ----------
function panel(x, y, w, h, alpha = 0.62) {
  g.fillStyle = `rgba(10,14,38,${alpha})`;
  rr(g, x, y, w, h, 14); g.fill();
  g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = 1.5;
  rr(g, x, y, w, h, 14); g.stroke();
}

function renderHUD() {
  const p = S.player, def = S.track.def;
  // position tower
  const sorted = sortedRacers();
  panel(16, 14, 218, 34 + sorted.length * 25);
  text(g, S.mode === "trial" ? "TIME TRIAL" : `POSITION ${racePosition()}/${sorted.length}`, 125, 34, 19, "#ffd166");
  sorted.forEach((r, i) => {
    const y = 62 + i * 25;
    if (r.isPlayer) { g.fillStyle = "rgba(255,209,102,.28)"; rr(g, 22, y - 11, 206, 22, 6); g.fill(); }
    g.fillStyle = DRIVERS[r.driverIdx].body;
    g.beginPath(); g.arc(40, y, 8, 0, Math.PI * 2); g.fill();
    text(g, `${i + 1}`, 62, y, 15, "#ffffff", "left");
    text(g, DRIVERS[r.driverIdx].name, 86, y, 14.5, r.isPlayer ? "#ffd166" : "#e8ecff", "left", 700);
    if (r.finished) text(g, "FIN", 222, y, 12, "#80ffdb", "right");
  });
  // lap + times top centre
  panel(W / 2 - 210, 14, 420, 76);
  outlinedText(g, `LAP ${Math.min(p.lap, S.laps)}/${S.laps}`, W / 2 - 118, 40, 30, "#ffffff");
  text(g, fmtTime(S.raceTime), W / 2 + 92, 36, 27, "#ffd166");
  text(g, `lap ${fmtTime(S.raceTime - S.lapStart)}   best ${fmtTime(S.bestLap)}`, W / 2 + 92, 66, 16, "#cdd6ff");
  text(g, layoutName(S.trackIdx, S.reverse), W / 2 - 118, 68, 15, "#a0e6ff");
  if (S.mode === "cup") text(g, `CUP RACE ${S.cupIndex + 1}/12`, W / 2, 108, 16, "#ffb703");
  if (S.mode === "trial") {
    text(g, `🥇 ${fmtTime(medalTarget(0))}   🥈 ${fmtTime(medalTarget(1))}   🥉 ${fmtTime(medalTarget(2))}`, W / 2, 108, 17, "#ffffff");
  }
  // minimap
  const mx = W - 196, my = 14, mw = 180, mh = 150;
  panel(mx, my, mw, mh);
  text(g, def.place.toUpperCase(), mx + mw / 2, my + 17, 13, "#a0e6ff");
  g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 4; g.lineJoin = "round";
  g.beginPath();
  S.track.mapPts.forEach(([px, py], i) => {
    const X = mx + 16 + px * (mw - 32), Y = my + 32 + py * (mh - 46);
    i === 0 ? g.moveTo(X, Y) : g.lineTo(X, Y);
  });
  g.closePath(); g.stroke();
  for (const r of S.racers) {
    const idx = segmentAt(r.progress).index;
    const [px, py] = S.track.mapPts[idx];
    g.fillStyle = r.isPlayer ? "#ffd166" : DRIVERS[r.driverIdx].body;
    g.beginPath(); g.arc(mx + 16 + px * (mw - 32), my + 32 + py * (mh - 46), r.isPlayer ? 6 : 4, 0, Math.PI * 2); g.fill();
    if (r.isPlayer) { g.strokeStyle = "#111"; g.lineWidth = 2; g.stroke(); }
  }
  // item slot bottom-left
  panel(16, H - 132, 150, 116);
  text(g, "ITEM  [Space]", 91, H - 112, 14, "#a0e6ff");
  if (S.rouletteT > 0) {
    const it = ITEMS[Math.floor(S.time * 14) % ITEMS.length];
    text(g, it.icon, 91, H - 72, 44, it.color);
    text(g, "rolling…", 91, H - 38, 15, "#ffffff");
  } else if (S.item) {
    text(g, S.item.icon, 91, H - 76, 42, S.item.color);
    text(g, S.item.name + (S.item.id === "triple" ? ` x${S.itemCharges}` : ""), 91, H - 42, 16, "#ffffff");
    text(g, S.item.blurb, 91, H - 27, 11, "#cdd6ff");
  } else {
    text(g, "?", 91, H - 72, 40, "rgba(255,255,255,.35)");
    text(g, S.mode === "trial" ? "no items in trial" : "hit a ? box", 91, H - 38, 14, "#cdd6ff");
  }
  if (S.shield) text(g, "◎ SHIELD", 91, H - 148, 16, "#4cc9f0");
  if (S.starT > 0) text(g, `★ STAR ${S.starT.toFixed(1)}s`, 91, H - 170, 16, "#ffe66d");
  if (S.magnetT > 0) text(g, `∩ MAGNET ${S.magnetT.toFixed(0)}s`, 91, H - 192, 15, "#06d6a0");
  // speed bottom-right
  panel(W - 196, H - 132, 180, 116);
  const kmh = Math.round(p.speed / MAX_SPEED * 168);
  outlinedText(g, String(kmh), W - 128, H - 82, 52, S.boostT > 0 ? "#ffb703" : "#ffffff");
  text(g, "km/h", W - 66, H - 64, 16, "#cdd6ff", "left");
  text(g, DRIVERS[S.driverIdx].kart, W - 106, H - 36, 15, "#a0e6ff");
  // DRIFTBANK meter bottom-centre — the signature
  const bw = 460, bx = W / 2 - bw / 2, by = H - 58;
  panel(bx - 12, by - 34, bw + 24, 76, 0.7);
  text(g, "DRIFTBANK", bx + 52, by - 17, 17, "#ffd166", "left");
  text(g, S.bank >= 25 ? "[E] SPEND BOOST" : "drift / slipstream to bank", bx + bw - 6, by - 17, 14,
    S.bank >= 25 ? "#80ffdb" : "#cdd6ff", "right");
  g.fillStyle = "rgba(255,255,255,.16)";
  rr(g, bx, by, bw, 24, 12); g.fill();
  const bankGrad = g.createLinearGradient(bx, 0, bx + bw, 0);
  bankGrad.addColorStop(0, "#4cc9f0"); bankGrad.addColorStop(0.55, "#06d6a0");
  bankGrad.addColorStop(0.9, "#ffd166"); bankGrad.addColorStop(1, "#f72585");
  g.fillStyle = bankGrad;
  if (S.bank > 1) { rr(g, bx, by, bw * S.bank / 100, 24, 12); g.fill(); }
  for (const tierAt of [25, 55, 90]) {
    const tx = bx + bw * tierAt / 100;
    g.fillStyle = S.bank >= tierAt ? "#ffffff" : "rgba(255,255,255,.45)";
    g.fillRect(tx - 1.5, by - 4, 3, 32);
  }
  text(g, `${Math.floor(S.bank)}`, bx + bw / 2, by + 12.5, 17, "#10142e");
  // messages
  if (S.cornerT > 0) {
    panel(W / 2 - 190, 128, 380, 40, 0.55);
    text(g, `⚑ ${S.cornerMsg}`, W / 2, 149, 20, "#ffffff");
  }
  if (S.messageT > 0 && S.message) outlinedText(g, S.message, W / 2, 196, 34, "#ffd166");
  if (S.state === "countdown") {
    const n = Math.ceil(S.countdown - 0.6);
    // start lights
    panel(W / 2 - 110, 216, 220, 64, 0.75);
    for (let i = 0; i < 3; i++) {
      g.fillStyle = n <= 3 - i ? "#e63946" : "rgba(255,255,255,.2)";
      g.beginPath(); g.arc(W / 2 - 62 + i * 62, 248, 22, 0, Math.PI * 2); g.fill();
    }
    outlinedText(g, n > 0 ? String(n) : "GO!", W / 2, 336, 92, n > 0 ? "#ffffff" : "#06d6a0");
    text(g, `${layoutName(S.trackIdx, S.reverse)} · ${S.track.def.biome} · ${S.laps} laps · ${S.racers.length} karts`, W / 2, 402, 20, "#ffffff");
    text(g, "↑ drive · ←→ steer · Shift drift-bank · Space item · E spend bank", W / 2, 432, 18, "#ffd166");
  }
}

// ---------- menus ----------
function button(x, y, w, h, label, action, opts = {}) {
  const hover = mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h;
  S.buttons.push({ x, y, w, h, action });
  g.fillStyle = opts.primary ? (hover ? "#ff5964" : "#e63946") : hover ? "rgba(76,201,240,.85)" : "rgba(16,22,56,.82)";
  rr(g, x, y, w, h, 14); g.fill();
  g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 2;
  rr(g, x, y, w, h, 14); g.stroke();
  text(g, label, x + w / 2, y + h / 2 + 1, opts.size || 23, "#ffffff");
  if (opts.sub) text(g, opts.sub, x + w / 2, y + h / 2 + 24, 14, "rgba(255,255,255,.85)");
  return hover;
}

function menuBackdrop(trackIdx = 0) {
  if (!S.track || S.track.trackIdx !== trackIdx) {
    const keep = S.track;
    S.track = buildTrack(trackIdx, false);
    if (!S.player) {
      S.racers = DRIVERS.map((_, i) => ({
        driverIdx: i, isPlayer: i === S.driverIdx, progress: -i * 700, offset: (i % 3 - 1) * 0.45,
        speed: 0, finished: false, finishTime: null, spinT: 0, slowT: 0, shield: false, starT: 0, lap: 1,
      }));
      S.player = S.racers[S.driverIdx];
    }
    void keep;
  }
  renderRoad();
  g.fillStyle = "rgba(8,10,34,.38)";
  g.fillRect(0, 0, W, H);
}

function renderTitle() {
  menuBackdrop(0);
  // logo
  outlinedText(g, "DRIFTBANK", W / 2, 104, 104, "#ffd166");
  outlinedText(g, "GRAND PRIX", W / 2, 182, 58, "#ffffff");
  panel(W / 2 - 430, 216, 860, 44, 0.72);
  text(g, "Drift corners + ride slipstreams to BANK boost — spend it late, spend it big.", W / 2, 239, 21, "#a0e6ff");
  const labels = [
    ["🏆  CHAMPIONSHIP CUP", "12 races · points · champion podium"],
    ["🏁  SINGLE RACE", "pick any of 16 layouts"],
    ["⏱  TIME TRIAL", "ghost + 60 medals to earn"],
    ["?  HOW TO PLAY", "controls, items, Driftbank rules"],
  ];
  labels.forEach(([label, sub], i) => {
    const y = 282 + i * 76;
    if (i === S.menuSel) {
      g.strokeStyle = "#ffd166"; g.lineWidth = 4;
      rr(g, W / 2 - 252, y - 4, 504, 68, 16); g.stroke();
    }
    button(W / 2 - 240, y, 480, 60, label, () => titleAction(i), { primary: i === 0, size: 24 });
    text(g, sub, W / 2, y + 48, 13.5, "rgba(255,255,255,.9)");
  });
  // feature strip
  panel(70, H - 64, W - 140, 48, 0.78);
  text(g, "16 layouts (8 circuits × 2 ways)  ·  48 named corners  ·  12 named karts & drivers  ·  8 items  ·  12-race cup  ·  60 medals",
    W / 2, H - 39, 19, "#ffffff");
  const d = DRIVERS[S.driverIdx];
  panel(W / 2 - 300, 594, 600, 36, 0.72);
  text(g, `Your kart: ${d.name} — ${d.kart}    ·    M sound ${isMuted() ? "off" : "on"}`, W / 2, 613, 17, "#ffffff");
}

function renderDrivers() {
  menuBackdrop(6);
  outlinedText(g, "CHOOSE YOUR KART", W / 2, 56, 46, "#ffffff");
  text(g, `${S.mode === "cup" ? "Championship Cup — 12 races" : S.mode === "trial" ? "Time Trial" : "Single Race"} · click a kart or use arrows + Enter`,
    W / 2, 94, 19, "#ffd166");
  DRIVERS.forEach((d, i) => {
    const col = i % 6, row = Math.floor(i / 6);
    const x = 46 + col * 202, y = 122 + row * 252, w = 188, h = 236;
    const sel = i === S.driverIdx;
    panel(x, y, w, h, sel ? 0.9 : 0.72);
    if (sel) { g.strokeStyle = "#ffd166"; g.lineWidth = 4; rr(g, x, y, w, h, 14); g.stroke(); }
    drawKart(g, d, x + w / 2, y + 128, 132, { number: i + 1 });
    text(g, d.name, x + w / 2, y + 150, 18, "#ffffff");
    text(g, d.kart, x + w / 2, y + 172, 15, "#a0e6ff");
    const stats = [["SPD", d.speed], ["ACC", d.accel], ["GRP", d.grip]];
    stats.forEach(([label, v], si) => {
      const sy = y + 192 + si * 15;
      text(g, label, x + 34, sy, 11, "#cdd6ff", "left");
      for (let k = 0; k < 5; k++) {
        g.fillStyle = k < v ? "#ffd166" : "rgba(255,255,255,.22)";
        g.fillRect(x + 72 + k * 19, sy - 4, 15, 8);
      }
    });
    S.buttons.push({ x, y, w, h, action: () => { S.driverIdx = i; afterDriver(); } });
  });
  button(46, H - 58, 170, 44, "← Back", () => { S.state = "title"; }, { size: 19 });
}

function renderTracks() {
  menuBackdrop(S.trackIdx);
  outlinedText(g, "CHOOSE A CIRCUIT", W / 2, 52, 44, "#ffffff");
  text(g, `${S.mode === "trial" ? "Time Trial" : "Single Race"} · ↑↓ select · R reverse · Enter race`, W / 2, 88, 19, "#ffd166");
  TRACKS.forEach((t, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 40 + col * 306, y = 112 + row * 224, w = 290, h = 208;
    const sel = i === S.trackIdx;
    panel(x, y, w, h, sel ? 0.92 : 0.74);
    if (sel) { g.strokeStyle = "#ffd166"; g.lineWidth = 4; rr(g, x, y, w, h, 14); g.stroke(); }
    // mini sky swatch + outline
    const grad = g.createLinearGradient(x, y + 12, x, y + 92);
    grad.addColorStop(0, t.sky[0]); grad.addColorStop(1, t.sky[1]);
    g.fillStyle = grad; rr(g, x + 12, y + 12, w - 24, 78, 10); g.fill();
    const bt = buildTrack(i, S.reverse);
    g.strokeStyle = "#ffffff"; g.lineWidth = 3.5; g.lineJoin = "round";
    g.beginPath();
    bt.mapPts.forEach(([px, py], k) => {
      const X = x + 52 + px * (w - 104), Y = y + 20 + py * 62;
      k === 0 ? g.moveTo(X, Y) : g.lineTo(X, Y);
    });
    g.closePath(); g.stroke();
    text(g, t.name, x + w / 2, y + 112, 19, "#ffffff");
    text(g, `${t.place} · ${t.biome}`, x + w / 2, y + 136, 15, "#a0e6ff");
    text(g, t.corners.slice(0, 2).join(" · "), x + w / 2, y + 158, 12.5, "#cdd6ff");
    const key = `${i}-${S.reverse ? "r" : "f"}`;
    const medal = S.medals[key];
    text(g, medal ? `${medal === "gold" ? "🥇" : medal === "silver" ? "🥈" : "🥉"} ${fmtTime(S.bestTimes[key])}` : "no medal yet",
      x + w / 2, y + 182, 15, medal ? "#ffd166" : "rgba(255,255,255,.55)");
    S.buttons.push({ x, y, w, h, action: () => { S.trackIdx = i; startRace(i, S.reverse); } });
  });
  button(W / 2 - 300, H - 62, 280, 48, S.reverse ? "⇄ REVERSE layout" : "⇄ FORWARD layout",
    () => { S.reverse = !S.reverse; }, { size: 20 });
  button(W / 2 + 20, H - 62, 280, 48, "🏁 RACE",
    () => startRace(S.trackIdx, S.reverse), { primary: true, size: 21 });
  button(40, H - 62, 150, 48, "← Back", () => { S.state = "drivers"; }, { size: 19 });
}

function renderHelp() {
  menuBackdrop(3);
  panel(W / 2 - 470, 54, 940, 612, 0.88);
  outlinedText(g, "HOW TO PLAY", W / 2, 102, 44, "#ffd166");
  const lines = [
    ["↑ / W", "Accelerate        ↓ / S  brake        ← → / A D  steer"],
    ["Shift + steer", "DRIFT: slide the corner and BANK boost in the meter"],
    ["Slipstream", "Tuck behind a rival — the wind lines mean you are banking"],
    ["E / release drift", "SPEND the bank: tiers at 25 / 55 / 90, jackpot at 90+"],
    ["Space / click", "Use the item from a ? box (8 items, better ones when behind)"],
    ["Esc / P", "Pause        M  mute        Mouse works on every menu"],
    ["", ""],
    ["🏆 Cup", "12 races across all 8 circuits (both directions), points 15→0,"],
    ["", "grid seeded by standings, champion podium at the end."],
    ["⏱ Trial", "Solo vs your best-lap ghost. Gold/silver/bronze on all 16"],
    ["", "layouts + 12 cup medals = 60 medals."],
    ["Items", ITEMS.map((i) => `${i.icon} ${i.name}`).join("   ")],
  ];
  lines.forEach(([a, b], i) => {
    const y = 156 + i * 36;
    if (a) text(g, a, W / 2 - 420, y, 20, "#ffd166", "left");
    text(g, b, W / 2 - 190, y, 19, "#ffffff", "left", 600);
  });
  button(W / 2 - 130, H - 118, 260, 52, "← Back", () => { S.state = "title"; }, { primary: true });
}

function standingsTable(rows, x, y, w, rowH, showPoints) {
  rows.forEach((res, i) => {
    const ry = y + i * rowH;
    if (res.isPlayer) { g.fillStyle = "rgba(255,209,102,.3)"; rr(g, x, ry - rowH / 2 + 2, w, rowH - 3, 8); g.fill(); }
    const d = DRIVERS[res.driverIdx];
    text(g, `${res.position}`, x + 30, ry, 21, res.position <= 3 ? "#ffd166" : "#ffffff");
    drawKart(g, d, x + 92, ry + rowH * 0.34, 44, { number: res.driverIdx + 1 });
    text(g, d.name, x + 140, ry, 20, res.isPlayer ? "#ffd166" : "#ffffff", "left");
    text(g, d.kart, x + 330, ry, 16, "#a0e6ff", "left");
    if (res.time != null) {
      const gap = i === 0 ? fmtTime(res.time) : `+${(res.time - rows[0].time).toFixed(3)}`;
      text(g, gap, x + w - (showPoints ? 150 : 24), ry, 19, "#e8ecff", "right");
    }
    if (showPoints) {
      text(g, `+${POINTS[res.position - 1] || 0} pts`, x + w - 24, ry, 18, "#80ffdb", "right");
    }
    if (res.total != null) text(g, `${res.total} pts`, x + w - 24, ry, 20, "#ffd166", "right");
  });
}

function renderResults() {
  renderRoad();
  g.fillStyle = "rgba(8,10,34,.55)"; g.fillRect(0, 0, W, H);
  const mine = S.lastResults.find((r) => r.isPlayer);
  panel(W / 2 - 430, 36, 860, 560, 0.9);
  if (S.mode === "trial") {
    outlinedText(g, "TIME TRIAL COMPLETE", W / 2, 84, 42, "#ffffff");
    text(g, `${layoutName(S.trackIdx, S.reverse)} · total ${fmtTime(S.player.finishTime)} · best lap ${fmtTime(S.bestLap)}`,
      W / 2, 126, 21, "#a0e6ff");
    const medal = S.trialMedal;
    outlinedText(g, medal ? `${medal === "gold" ? "🥇 GOLD" : medal === "silver" ? "🥈 SILVER" : "🥉 BRONZE"} MEDAL!` : "No medal — chase the ghost!",
      W / 2, 196, 52, medal ? "#ffd166" : "#ffffff");
    text(g, `🥇 ${fmtTime(medalTarget(0))}    🥈 ${fmtTime(medalTarget(1))}    🥉 ${fmtTime(medalTarget(2))}`, W / 2, 252, 24, "#ffffff");
    S.lapTimes.forEach((lt, i) => text(g, `Lap ${i + 1}   ${fmtTime(lt)}`, W / 2, 312 + i * 38, 23, "#e8ecff"));
    text(g, `Medals earned: ${medalCount()} of 60 (48 time-trial + 12 cup)`, W / 2, 452, 20, "#80ffdb");
    drawKart(g, DRIVERS[S.driverIdx], W / 2, 566, 170, { number: S.driverIdx + 1, boost: true });
  } else {
    outlinedText(g, mine && mine.position === 1 ? "🏆 YOU WIN!" : `FINISHED P${mine ? mine.position : "-"}`,
      W / 2, 80, 48, mine && mine.position === 1 ? "#ffd166" : "#ffffff");
    text(g, `${layoutName(S.trackIdx, S.reverse)}${S.mode === "cup" ? ` · Cup race ${S.cupIndex + 1} of 12` : ""} · best lap ${fmtTime(S.bestLap)}`,
      W / 2, 120, 20, "#a0e6ff");
    standingsTable(S.lastResults, W / 2 - 400, 158, 800, 36, S.mode === "cup");
  }
  if (S.mode === "cup") {
    const last = S.cupIndex >= 11;
    button(W / 2 - 330, H - 96, 320, 56, last ? "🏆 Final standings" : "Cup standings →",
      () => { S.state = "cup"; }, { primary: true, size: 22 });
    button(W / 2 + 10, H - 96, 320, 56, "Main menu", () => { S.state = "title"; }, { size: 22 });
  } else {
    button(W / 2 - 330, H - 96, 320, 56, "↻ Race again",
      () => startRace(S.trackIdx, S.reverse), { primary: true, size: 22 });
    button(W / 2 + 10, H - 96, 320, 56, "Main menu", () => { S.state = "title"; }, { size: 22 });
  }
  drawParticlesOnly();
}

function cupStandings() {
  return DRIVERS.map((_, i) => ({
    driverIdx: i, isPlayer: i === S.driverIdx, total: S.cupPoints[i], wins: S.cupWins[i],
  })).sort((a, b) => b.total - a.total || b.wins - a.wins)
    .map((r, i) => ({ ...r, position: i + 1 }));
}

function renderCup() {
  menuBackdrop(CUP[Math.min(S.cupIndex, 11)].track);
  const rows = cupStandings();
  const done = S.cupIndex >= 11;
  panel(W / 2 - 450, 30, 900, 578, 0.9);
  outlinedText(g, done ? "🏆 CUP CHAMPION" : `CUP STANDINGS — after race ${S.cupIndex + 1}/12`,
    W / 2, 74, 40, "#ffd166");
  if (done) {
    // podium top 3
    const order = [rows[1], rows[0], rows[2]];
    const heights = [86, 128, 64];
    order.forEach((res, i) => {
      if (!res) return;
      const x = W / 2 + (i - 1) * 240, baseY = 330;
      g.fillStyle = ["#c0c0c0", "#ffd166", "#cd7f32"][i];
      rr(g, x - 92, baseY - heights[i], 184, heights[i], 8); g.fill();
      outlinedText(g, String(res.position), x, baseY - heights[i] / 2, 44, "#14213d");
      drawKart(g, DRIVERS[res.driverIdx], x, baseY - heights[i] - 6, 168, { number: res.driverIdx + 1, boost: i === 1 });
      text(g, DRIVERS[res.driverIdx].name, x, baseY + 24, 20, "#ffffff");
      text(g, `${res.total} pts · ${res.wins} wins`, x, baseY + 50, 16, "#a0e6ff");
    });
    standingsTable(rows.slice(3), W / 2 - 400, 428, 800, 21.5, false);
  } else {
    standingsTable(rows, W / 2 - 400, 128, 800, 37, false);
    const next = CUP[S.cupIndex + 1];
    text(g, `Next: race ${S.cupIndex + 2}/12 — ${layoutName(next.track, next.reverse)} (${TRACKS[next.track].biome})`,
      W / 2, 592, 20, "#80ffdb");
  }
  if (done) {
    button(W / 2 - 330, H - 92, 320, 56, "🏆 New cup", () => { S.mode = "cup"; S.state = "drivers"; }, { primary: true, size: 22 });
    button(W / 2 + 10, H - 92, 320, 56, "Main menu", () => { S.state = "title"; }, { size: 22 });
  } else {
    button(W / 2 - 330, H - 92, 320, 56, `🏁 Race ${S.cupIndex + 2} →`, () => {
      S.cupIndex++;
      const leg = CUP[S.cupIndex];
      startRace(leg.track, leg.reverse);
    }, { primary: true, size: 22 });
    button(W / 2 + 10, H - 92, 320, 56, "Abandon cup", () => { S.state = "title"; }, { size: 22 });
  }
}

function drawParticlesOnly() {
  for (const pt of S.particles) {
    g.globalAlpha = clamp(pt.life, 0, 1);
    g.fillStyle = pt.color;
    g.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  g.globalAlpha = 1;
}

function renderPause() {
  renderRoad(); renderHUD();
  g.fillStyle = "rgba(8,10,34,.62)"; g.fillRect(0, 0, W, H);
  panel(W / 2 - 260, 190, 520, 330, 0.92);
  outlinedText(g, "PAUSED", W / 2, 248, 52, "#ffffff");
  text(g, layoutName(S.trackIdx, S.reverse), W / 2, 296, 20, "#a0e6ff");
  button(W / 2 - 180, 330, 360, 54, "▶ Resume", () => { S.state = S.pausedFrom || "race"; }, { primary: true });
  button(W / 2 - 180, 398, 360, 54, "↻ Restart race", () => startRace(S.trackIdx, S.reverse));
  button(W / 2 - 180, 466, 360, 54, "Main menu", () => { S.state = "title"; engine(0, false); });
}

// ---------- screenshot staging (real game states, frozen) ----------
function stageShot(name) {
  S.mode = "cup";
  if (name === "cover") {
    S.state = "title"; S.menuSel = 0;
    S.track = buildTrack(0, false);
    S.racers = DRIVERS.map((_, i) => ({
      driverIdx: i, isPlayer: i === 0, progress: 2600 - i * 780, offset: (i % 3 - 1) * 0.48,
      speed: MAX_SPEED * 0.8, finished: false, finishTime: null, spinT: 0, slowT: 0,
      shield: i === 3, starT: 0, lap: 1,
    }));
    S.player = S.racers[0]; S.player.progress = -300; S.player.offset = 0.1; S.player.speed = MAX_SPEED * 0.8;
    S.skyScroll = 40;
  } else if (name === "grid") {
    startRace(0, false);
    S.state = "countdown"; S.countdown = 2.6; S.countBeep = 3;
    S.message = ""; S.messageT = 0;
  } else if (name === "race") {
    startRace(3, false);
    S.state = "race"; S.cupIndex = 3; S.raceTime = 38.42; S.lapStart = 18.1;
    S.bestLap = 19.318; S.bank = 72; S.driftDir = 1; S.steerVis = 1;
    S.item = ITEMS[3]; S.itemCharges = 1; S.shield = true; S.player.shield = true;
    S.slipping = true;
    S.player.progress = S.track.length * 1.42; S.player.offset = 0.22;
    S.player.speed = MAX_SPEED * 0.93; S.player.lap = 2;
    const gaps = [5200, 2600, -900, -2400, -4600, -7200, -10100, -13800, -17900, -22400, -27500];
    let gi = 0;
    S.racers.forEach((r) => {
      if (r.isPlayer) return;
      r.progress = S.player.progress + gaps[gi];
      r.offset = [ -0.35, 0.28, -0.5, 0.45, -0.2, 0.55, -0.45, 0.15, -0.3, 0.4, -0.55 ][gi];
      r.speed = MAX_SPEED * 0.9; r.lap = 2;
      if (gi === 1) r.shield = true;
      gi++;
    });
    S.cornerMsg = "Spice Market Esses"; S.cornerT = 2;
    S.message = "DRIFTBANK x2 READY — [E]"; S.messageT = 2;
    for (let i = 0; i < 26; i++) spawnParticles(W / 2 + 120, H - 56, 1, i % 2 ? "#4cc9f0" : "#ffffff");
    S.particles.forEach((pt) => { pt.life = 0.8; });
  } else if (name === "cup") {
    S.cupIndex = 5;
    S.cupPoints = [58, 64, 41, 33, 52, 28, 47, 38, 24, 44, 19, 30];
    S.cupWins = [1, 2, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0];
    S.track = buildTrack(5, false);
    S.racers = DRIVERS.map((_, i) => ({
      driverIdx: i, isPlayer: i === 0, progress: 2000 - i * 800, offset: (i % 3 - 1) * 0.45,
      speed: MAX_SPEED * 0.8, finished: false, finishTime: null, spinT: 0, slowT: 0, shield: false, starT: 0, lap: 1,
    }));
    S.player = S.racers[0]; S.player.progress = -300; S.player.speed = MAX_SPEED * 0.8;
    S.state = "cup";
  }
  S.time = 12.34;
}

// ---------- main loop ----------
let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  if (!SHOT) update(dt);
  S.buttons = [];
  g.save();
  if (S.shake > 0 && !SHOT) g.translate((rnd() - 0.5) * 8, (rnd() - 0.5) * 6);
  switch (S.state) {
    case "title": renderTitle(); break;
    case "drivers": renderDrivers(); break;
    case "tracks": renderTracks(); break;
    case "help": renderHelp(); break;
    case "countdown": case "race": renderRoad(); renderHUD(); break;
    case "pause": renderPause(); break;
    case "results": renderResults(); break;
    case "cup": renderCup(); break;
    default: renderTitle();
  }
  g.restore();
  window.__game = {
    state: S.state, mode: S.mode,
    position: S.player ? racePosition() : null,
    speed: S.player ? Math.round(S.player.speed) : 0,
    progress: S.player ? Math.round(S.player.progress) : 0,
    lap: S.player ? S.player.lap : 0, bank: Math.round(S.bank),
    item: S.item ? S.item.id : null, raceTime: +S.raceTime.toFixed(2),
    offset: S.player ? +S.player.offset.toFixed(2) : 0,
    track: S.track ? layoutName(S.trackIdx, S.reverse) : null,
  };
  requestAnimationFrame(frame);
}

if (SHOT) stageShot(SHOT);
else {
  S.track = buildTrack(0, false);
  S.racers = DRIVERS.map((_, i) => ({
    driverIdx: i, isPlayer: i === 0, progress: 2600 - i * 780, offset: (i % 3 - 1) * 0.48,
    speed: MAX_SPEED * 0.8, finished: false, finishTime: null, spinT: 0, slowT: 0, shield: false, starT: 0, lap: 1,
  }));
  S.player = S.racers[0]; S.player.progress = -300; S.player.speed = MAX_SPEED * 0.8;
}
requestAnimationFrame(frame);
