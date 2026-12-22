// DRIFTBANK GP — every pixel is canvas paths: karts with named drivers,
// roadside props per biome, sky/mountains/aurora, item boxes and effects.
// No images, no fonts beyond system sans, no network.

function clampLabel(w) { return Math.max(11, Math.min(20, w * 0.11)); }

export function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function text(g, s, x, y, size, color, align = "center", weight = 800) {
  g.font = `${weight} ${size}px system-ui, sans-serif`;
  g.textAlign = align; g.textBaseline = "middle";
  g.fillStyle = color; g.fillText(s, x, y);
}

export function outlinedText(g, s, x, y, size, color, align = "center") {
  g.font = `900 ${size}px system-ui, sans-serif`;
  g.textAlign = align; g.textBaseline = "middle";
  g.lineWidth = Math.max(3, size / 7); g.strokeStyle = "rgba(10,12,40,.85)";
  g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y);
}

// Rear three-quarter kart: fat rear tyres, spoiler, seat, driver with
// helmet/hair, exhausts. `w` is kart width in px; drawn centred at (x,y)
// with y at the tyre contact patch. steer/drift lean the whole kart.
export function drawKart(g, driver, x, y, w, opts = {}) {
  const { steer = 0, drift = 0, boost = false, shield = false, star = false, spin = 0, name = null } = opts;
  const h = w * 0.62;
  g.save();
  g.translate(x, y);
  if (spin) g.rotate(Math.sin(spin * 18) * 0.35);
  g.rotate(steer * 0.05 + drift * 0.16);
  // shadow
  g.fillStyle = "rgba(0,0,0,.35)";
  g.beginPath(); g.ellipse(0, -h * 0.02, w * 0.52, h * 0.09, 0, 0, Math.PI * 2); g.fill();
  // boost flames
  if (boost) {
    for (const s of [-1, 1]) {
      const fl = w * (0.34 + Math.random() * 0.22);
      const grad = g.createLinearGradient(s * w * 0.16, -h * 0.18, s * w * 0.16, -h * 0.18 + fl);
      grad.addColorStop(0, "#fff3b0"); grad.addColorStop(0.4, "#ff8500"); grad.addColorStop(1, "rgba(230,57,70,0)");
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(s * w * 0.16 - w * 0.07, -h * 0.2);
      g.lineTo(s * w * 0.16 + w * 0.07, -h * 0.2);
      g.lineTo(s * w * 0.16, -h * 0.2 + fl);
      g.closePath(); g.fill();
    }
  }
  // rear tyres
  for (const s of [-1, 1]) {
    g.fillStyle = "#191919";
    rr(g, s * w * 0.5 - w * 0.13, -h * 0.42, w * 0.26, h * 0.42, w * 0.07); g.fill();
    g.fillStyle = "#3a3a3a";
    rr(g, s * w * 0.5 - w * 0.09, -h * 0.36, w * 0.18, h * 0.3, w * 0.05); g.fill();
    g.fillStyle = driver.trim;
    g.beginPath(); g.arc(s * w * 0.5, -h * 0.2, w * 0.055, 0, Math.PI * 2); g.fill();
  }
  // body shell
  const bodyGrad = g.createLinearGradient(0, -h, 0, 0);
  bodyGrad.addColorStop(0, driver.body); bodyGrad.addColorStop(1, shade(driver.body, -45));
  g.fillStyle = bodyGrad;
  g.beginPath();
  g.moveTo(-w * 0.42, -h * 0.12);
  g.quadraticCurveTo(-w * 0.46, -h * 0.55, -w * 0.26, -h * 0.62);
  g.lineTo(w * 0.26, -h * 0.62);
  g.quadraticCurveTo(w * 0.46, -h * 0.55, w * 0.42, -h * 0.12);
  g.quadraticCurveTo(0, h * 0.02, -w * 0.42, -h * 0.12);
  g.fill();
  // nose stripe + number roundel
  g.fillStyle = driver.trim;
  g.beginPath();
  g.moveTo(-w * 0.09, -h * 0.62); g.lineTo(w * 0.09, -h * 0.62);
  g.lineTo(w * 0.13, -h * 0.14); g.lineTo(-w * 0.13, -h * 0.14);
  g.closePath(); g.fill();
  g.fillStyle = "#ffffff";
  g.beginPath(); g.arc(0, -h * 0.34, w * 0.1, 0, Math.PI * 2); g.fill();
  text(g, String(opts.number ?? ""), 0, -h * 0.335, w * 0.13, "#14213d");
  // exhausts
  for (const s of [-1, 1]) {
    g.fillStyle = "#9aa5b1";
    rr(g, s * w * 0.16 - w * 0.045, -h * 0.24, w * 0.09, h * 0.12, w * 0.03); g.fill();
    g.fillStyle = "#222";
    g.beginPath(); g.ellipse(s * w * 0.16, -h * 0.13, w * 0.035, h * 0.03, 0, 0, Math.PI * 2); g.fill();
  }
  // spoiler
  g.fillStyle = shade(driver.body, -25);
  rr(g, -w * 0.05, -h * 0.86, w * 0.1, h * 0.26, w * 0.02); g.fill();
  g.fillStyle = driver.trim;
  rr(g, -w * 0.36, -h * 0.98, w * 0.72, h * 0.11, w * 0.04); g.fill();
  g.fillStyle = shade(driver.trim, -30);
  rr(g, -w * 0.36, -h * 0.9, w * 0.72, h * 0.045, w * 0.02); g.fill();
  // seat + driver torso
  g.fillStyle = "#22223b";
  rr(g, -w * 0.2, -h * 0.78, w * 0.4, h * 0.3, w * 0.08); g.fill();
  g.fillStyle = driver.body;
  rr(g, -w * 0.16, -h * 0.92, w * 0.32, h * 0.34, w * 0.1); g.fill();
  g.fillStyle = driver.trim;
  rr(g, -w * 0.16, -h * 0.78, w * 0.32, h * 0.07, w * 0.03); g.fill();
  // arms to wheel
  g.strokeStyle = driver.skin; g.lineWidth = w * 0.07; g.lineCap = "round";
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(s * w * 0.15, -h * 0.84);
    g.quadraticCurveTo(s * w * 0.3, -h * 0.72, s * w * 0.17, -h * 0.64); g.stroke();
  }
  // head + helmet
  g.fillStyle = driver.skin;
  g.beginPath(); g.arc(0, -h * 1.04, w * 0.145, 0, Math.PI * 2); g.fill();
  g.fillStyle = driver.body;
  g.beginPath(); g.arc(0, -h * 1.07, w * 0.16, Math.PI * 1.02, Math.PI * 1.98); g.fill();
  g.fillStyle = driver.trim;
  rr(g, -w * 0.045, -h * 1.24, w * 0.09, h * 0.16, w * 0.04); g.fill();
  g.fillStyle = driver.hair;
  g.beginPath(); g.arc(0, -h * 0.97, w * 0.13, Math.PI * 0.15, Math.PI * 0.85); g.fill();
  // shield bubble / comet star aura
  if (shield || star) {
    g.strokeStyle = star ? "rgba(255,230,109,.9)" : "rgba(76,201,240,.85)";
    g.lineWidth = Math.max(2, w * 0.02);
    g.fillStyle = star ? "rgba(255,230,109,.14)" : "rgba(76,201,240,.12)";
    g.beginPath(); g.ellipse(0, -h * 0.55, w * 0.62, h * 0.72, 0, 0, Math.PI * 2);
    g.fill(); g.stroke();
  }
  g.restore();
  if (name) {
    const labelY = y - h * 1.42;
    g.font = `800 ${clampLabel(w)}px system-ui, sans-serif`;
    const tw = g.measureText(name).width + 14;
    g.fillStyle = "rgba(10,12,40,.72)";
    rr(g, x - tw / 2, labelY - clampLabel(w) * 0.72, tw, clampLabel(w) * 1.45, 8); g.fill();
    text(g, name, x, labelY, clampLabel(w), "#ffffff");
  }
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const gg = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${gg},${b})`;
}

// Roadside props, drawn with base at (x,y), height h px.
export function drawProp(g, kind, x, y, h, seed = 0) {
  g.save(); g.translate(x, y);
  const u = h / 100;
  if (kind === "pine") {
    g.fillStyle = "#5b3418"; g.fillRect(-4 * u, -22 * u, 8 * u, 22 * u);
    g.fillStyle = "#1b6a43";
    for (let i = 0; i < 3; i++) {
      const wdt = (46 - i * 11) * u, top = -(96 - i * 26) * u, bot = -(30 + i * 24) * u;
      g.beginPath(); g.moveTo(-wdt / 2, bot); g.lineTo(0, top); g.lineTo(wdt / 2, bot); g.closePath(); g.fill();
    }
    g.fillStyle = "rgba(255,255,255,.75)";
    g.beginPath(); g.moveTo(-9 * u, -84 * u); g.lineTo(0, -96 * u); g.lineTo(9 * u, -84 * u); g.closePath(); g.fill();
  } else if (kind === "palm") {
    g.strokeStyle = "#7f5539"; g.lineWidth = 7 * u; g.lineCap = "round";
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(10 * u, -55 * u, 22 * u, -88 * u); g.stroke();
    g.strokeStyle = "#2a9d5c"; g.lineWidth = 5 * u;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 1.5 - 0.4;
      g.beginPath(); g.moveTo(22 * u, -88 * u);
      g.quadraticCurveTo(22 * u + Math.cos(a) * 34 * u, -88 * u + Math.sin(a) * 20 * u - 14 * u,
        22 * u + Math.cos(a) * 52 * u, -88 * u + Math.sin(a) * 34 * u + 8 * u);
      g.stroke();
    }
  } else if (kind === "cactus") {
    g.fillStyle = "#2a9d5c";
    rr(g, -8 * u, -78 * u, 16 * u, 78 * u, 8 * u); g.fill();
    rr(g, -26 * u, -58 * u, 10 * u, 30 * u, 5 * u); g.fill();
    rr(g, -26 * u, -34 * u, 20 * u, 9 * u, 4 * u); g.fill();
    rr(g, 16 * u, -66 * u, 10 * u, 34 * u, 5 * u); g.fill();
    rr(g, 6 * u, -40 * u, 20 * u, 9 * u, 4 * u); g.fill();
    g.fillStyle = "#f72585"; g.beginPath(); g.arc(0, -80 * u, 5 * u, 0, Math.PI * 2); g.fill();
  } else if (kind === "lamp") {
    g.fillStyle = "#22223b"; g.fillRect(-3 * u, -92 * u, 6 * u, 92 * u);
    const glow = g.createRadialGradient(0, -96 * u, 2, 0, -96 * u, 34 * u);
    glow.addColorStop(0, "rgba(255,230,150,.95)"); glow.addColorStop(1, "rgba(255,230,150,0)");
    g.fillStyle = glow; g.beginPath(); g.arc(0, -96 * u, 34 * u, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ffe66d"; g.beginPath(); g.arc(0, -96 * u, 8 * u, 0, Math.PI * 2); g.fill();
  } else if (kind === "sign") {
    g.fillStyle = "#6c757d"; g.fillRect(-3 * u, -70 * u, 6 * u, 70 * u);
    g.fillStyle = seed % 2 ? "#e63946" : "#1d7fd1";
    rr(g, -30 * u, -98 * u, 60 * u, 30 * u, 5 * u); g.fill();
    g.fillStyle = "#fff";
    g.beginPath();
    const d = seed % 2 ? 1 : -1;
    g.moveTo(-16 * u * d, -83 * u); g.lineTo(6 * u * d, -94 * u); g.lineTo(6 * u * d, -72 * u);
    g.closePath(); g.fill();
  } else if (kind === "crate" || kind === "barrel" || kind === "stall") {
    if (kind === "barrel") {
      g.fillStyle = "#7f5539"; rr(g, -18 * u, -52 * u, 36 * u, 52 * u, 8 * u); g.fill();
      g.fillStyle = "#5b3418"; g.fillRect(-18 * u, -40 * u, 36 * u, 5 * u); g.fillRect(-18 * u, -18 * u, 36 * u, 5 * u);
    } else if (kind === "stall") {
      g.fillStyle = "#9d4edd"; rr(g, -34 * u, -86 * u, 68 * u, 14 * u, 4 * u); g.fill();
      g.fillStyle = "#ffffff";
      for (let i = 0; i < 4; i++) g.fillRect((-34 + i * 17) * u, -86 * u, 8 * u, 14 * u);
      g.fillStyle = "#7f5539"; g.fillRect(-30 * u, -72 * u, 6 * u, 72 * u); g.fillRect(24 * u, -72 * u, 6 * u, 72 * u);
      g.fillStyle = "#f4841f"; rr(g, -30 * u, -44 * u, 60 * u, 26 * u, 3 * u); g.fill();
      g.fillStyle = "#ffd166";
      for (let i = 0; i < 5; i++) { g.beginPath(); g.arc((-20 + i * 10) * u, -50 * u, 5 * u, 0, Math.PI * 2); g.fill(); }
    } else {
      g.fillStyle = "#b08968"; rr(g, -26 * u, -50 * u, 52 * u, 50 * u, 3 * u); g.fill();
      g.strokeStyle = "#7f5539"; g.lineWidth = 4 * u;
      g.strokeRect(-26 * u, -50 * u, 52 * u, 50 * u);
      g.beginPath(); g.moveTo(-26 * u, -50 * u); g.lineTo(26 * u, 0); g.moveTo(26 * u, -50 * u); g.lineTo(-26 * u, 0); g.stroke();
    }
  } else if (kind === "rock" || kind === "ice" || kind === "bones") {
    if (kind === "bones") {
      g.strokeStyle = "#f4f1de"; g.lineWidth = 6 * u; g.lineCap = "round";
      for (let i = 0; i < 4; i++) {
        g.beginPath(); g.moveTo((-24 + i * 13) * u, 0);
        g.quadraticCurveTo((-24 + i * 13) * u, -34 * u, (-12 + i * 13) * u, -42 * u); g.stroke();
      }
    } else {
      g.fillStyle = kind === "ice" ? "#a9d6e5" : "#8d99ae";
      g.beginPath();
      g.moveTo(-34 * u, 0); g.lineTo(-18 * u, -44 * u); g.lineTo(2 * u, -72 * u);
      g.lineTo(20 * u, -40 * u); g.lineTo(34 * u, 0); g.closePath(); g.fill();
      g.fillStyle = kind === "ice" ? "#e0fbfc" : "#b8c0cc";
      g.beginPath(); g.moveTo(-18 * u, -44 * u); g.lineTo(2 * u, -72 * u); g.lineTo(10 * u, -38 * u); g.closePath(); g.fill();
    }
  } else if (kind === "boat") {
    g.fillStyle = "#e63946";
    g.beginPath(); g.moveTo(-40 * u, -16 * u); g.lineTo(40 * u, -16 * u); g.lineTo(28 * u, 0); g.lineTo(-28 * u, 0); g.closePath(); g.fill();
    g.fillStyle = "#5b3418"; g.fillRect(-2 * u, -78 * u, 4 * u, 62 * u);
    g.fillStyle = "#ffffff";
    g.beginPath(); g.moveTo(3 * u, -78 * u); g.lineTo(3 * u, -24 * u); g.lineTo(34 * u, -24 * u); g.closePath(); g.fill();
  } else if (kind === "gear") {
    g.fillStyle = "#ffb703";
    g.save(); g.translate(0, -48 * u); g.rotate(seed * 0.7);
    for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.fillRect(-6 * u, -48 * u, 12 * u, 18 * u); }
    g.beginPath(); g.arc(0, 0, 36 * u, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#2b2d42"; g.beginPath(); g.arc(0, 0, 15 * u, 0, Math.PI * 2); g.fill();
    g.restore();
  } else if (kind === "vine") {
    g.strokeStyle = "#5b3418"; g.lineWidth = 5 * u;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -70 * u); g.stroke();
    g.fillStyle = "#606c38";
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.ellipse(((i % 3) - 1) * 20 * u, -(46 + (i % 3) * 16) * u, 20 * u, 13 * u, i, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "#7209b7";
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc((-12 + i * 6) * u, -(34 + (i % 2) * 8) * u, 4.5 * u, 0, Math.PI * 2); g.fill(); }
  } else if (kind === "snowman") {
    g.fillStyle = "#ffffff";
    g.beginPath(); g.arc(0, -18 * u, 20 * u, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(0, -50 * u, 14 * u, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#f4841f";
    g.beginPath(); g.moveTo(0, -50 * u); g.lineTo(20 * u, -46 * u); g.lineTo(0, -44 * u); g.closePath(); g.fill();
    g.fillStyle = "#e63946"; g.fillRect(-12 * u, -42 * u, 24 * u, 6 * u);
  }
  g.restore();
}

export function drawItemBox(g, x, y, w, t) {
  const bob = Math.sin(t * 3 + x * 0.01) * w * 0.08;
  g.save(); g.translate(x, y + bob); g.rotate(Math.sin(t * 2) * 0.12);
  const grad = g.createLinearGradient(-w / 2, -w / 2, w / 2, w / 2);
  grad.addColorStop(0, "#80ffdb"); grad.addColorStop(0.5, "#4cc9f0"); grad.addColorStop(1, "#7209b7");
  g.fillStyle = grad;
  rr(g, -w / 2, -w / 2, w, w, w * 0.18); g.fill();
  g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = Math.max(1.5, w * 0.05);
  rr(g, -w / 2, -w / 2, w, w, w * 0.18); g.stroke();
  text(g, "?", 0, w * 0.03, w * 0.62, "#ffffff");
  g.restore();
}

// Sky gradient, sun/moon, far silhouette ridge, stars/aurora by biome.
export function drawSky(g, W, H, trackDef, scroll) {
  const grad = g.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, trackDef.sky[0]); grad.addColorStop(1, trackDef.sky[1]);
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  const night = trackDef.biome.includes("night") || trackDef.biome.includes("dusk");
  if (night) {
    g.fillStyle = "rgba(255,255,255,.85)";
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 173.3 - scroll * 0.4) % W + W) % W;
      const sy = (i * 97.7) % (H * 0.42);
      g.fillRect(sx, sy, i % 5 === 0 ? 2.4 : 1.4, i % 5 === 0 ? 2.4 : 1.4);
    }
    g.fillStyle = "#fefae0";
    g.beginPath(); g.arc(W * 0.84, H * 0.13, 30, 0, Math.PI * 2); g.fill();
    g.fillStyle = trackDef.sky[0];
    g.beginPath(); g.arc(W * 0.84 + 14, H * 0.11, 26, 0, Math.PI * 2); g.fill();
  } else {
    const sun = g.createRadialGradient(W * 0.82, H * 0.14, 8, W * 0.82, H * 0.14, 130);
    sun.addColorStop(0, "rgba(255,244,180,1)"); sun.addColorStop(0.25, "rgba(255,230,150,.85)");
    sun.addColorStop(1, "rgba(255,230,150,0)");
    g.fillStyle = sun; g.fillRect(W * 0.55, 0, W * 0.45, H * 0.45);
    g.fillStyle = "rgba(255,255,255,.8)";
    for (let i = 0; i < 7; i++) {
      const cx = ((i * 311 - scroll * (0.6 + i * 0.08)) % (W + 260) + W + 260) % (W + 260) - 130;
      const cy = 44 + (i * 53) % 120;
      for (const [dx, dy, r] of [[0, 0, 30], [34, 6, 24], [-34, 8, 22], [8, -14, 24]]) {
        g.beginPath(); g.ellipse(cx + dx, cy + dy, r * 1.5, r * 0.55, 0, 0, Math.PI * 2); g.fill();
      }
    }
  }
  if (trackDef.biome.includes("aurora")) {
    for (let band = 0; band < 3; band++) {
      g.beginPath();
      for (let x = 0; x <= W; x += 16) {
        const y = 60 + band * 34 + Math.sin(x * 0.008 + band * 2 + scroll * 0.002) * 26;
        x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.strokeStyle = ["rgba(128,255,219,.5)", "rgba(76,201,240,.4)", "rgba(247,37,133,.3)"][band];
      g.lineWidth = 16 - band * 4; g.stroke();
    }
  }
  // far ridge silhouette (two parallax layers)
  for (const [par, alpha, base, amp] of [[0.25, 0.45, H * 0.5, 90], [0.55, 0.75, H * 0.56, 64]]) {
    g.fillStyle = trackDef.far; g.globalAlpha = alpha;
    g.beginPath(); g.moveTo(0, H * 0.62);
    for (let x = 0; x <= W; x += 24) {
      const n = Math.sin((x + scroll * par) * 0.011) + Math.sin((x + scroll * par) * 0.004 + 2) * 1.6;
      g.lineTo(x, base - Math.abs(n) * amp * 0.5);
    }
    g.lineTo(W, H * 0.62); g.closePath(); g.fill();
    g.globalAlpha = 1;
  }
}
