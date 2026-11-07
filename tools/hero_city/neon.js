// Yunsan landing background v4 "Neon Rain": the gold city lights, rebuilt as a rainy cyberpunk night (replaces city.js on the site).
// needs @napi-rs/canvas (npm i --no-save @napi-rs/canvas) and flow-paths.txt (the cat logo paths) beside it. The site files were made with:
//   node tools/hero_city/neon.js 1920 1080 24 0 24 > master (crf 16), then scale=1600:900 crf 29 -> assets/hero-city-lights.mp4,
//   scale=960:540 crf 27 -> assets/hero-city-lights-540.mp4 (libx264 veryslow, yuv420p, +faststart, both scaled from the master).
//   Poster: STILL=6 OUT=poster.png node tools/hero_city/neon.js 1920 1080 24 0 1, then 1600 wide webp q72.
// Corporate files (assets/hero-city-lights-corp*.mp4, -corp-poster.webp): CALM=1 (a third of the rain, no glass drops, no lightning),
//   then ffmpeg format=rgb24,negate,colorchannelmixer=rr=-0.574:rg=1.43:rb=0.144:gr=0.426:gg=0.43:gb=0.144:br=0.426:bg=1.43:bb=-0.856
//   (= CSS hue-rotate(180deg)),lutrgb=r=val*0.45+136:g=val*0.45+135:b=val*0.45+134 (= 45% over paper #f7f6f3); 1600 crf 28, 540 crf 27.
// Drawn in code (original, no stock). usage: node neon.js <W> <H> <fps> <startSec> <durSec> -> raw RGBA on stdout
// Every motion runs a whole number of cycles per LOOP seconds, so the clip loops seamlessly.
const { createCanvas, Path2D } = require('@napi-rs/canvas');
const fs = require('fs');
const [W, H, FPS, START, DUR] = process.argv.slice(2).map(Number);
const LOOP = 24, TAU = Math.PI * 2, s = H / 1080;
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const R = (a, b) => a + (b - a) * rnd();
const pick = a => a[Math.floor(rnd() * a.length)];
const mk = (w, h) => { const c = createCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h))); return [c, c.getContext('2d')]; };
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const frac = x => ((x % 1) + 1) % 1;
const CALM = !!process.env.CALM; // Corporate bake: a third of the rain, no drops on the glass, no lightning

// gold first (the lights Valkyrie liked), neon from the site palette as accents
const AMBER = [240, 165, 58], WARM = [255, 196, 120], CREAM = [236, 231, 223], GOLD = [255, 214, 150];
const TEAL = [60, 205, 190], ROSE = [255, 111, 147], VIOLET = [176, 126, 230], AZURE = [91, 155, 255], RED = [235, 70, 70];
const NEONS = { teal: TEAL, rose: ROSE, violet: VIOLET, azure: AZURE, amber: AMBER };

function glow(c, size = 64, core = 0.18) {
  const [cv, g] = mk(size, size), r = size / 2;
  const gr = g.createRadialGradient(r, r, 0, r, r, r);
  gr.addColorStop(0, rgba([255, 250, 240], 1)); gr.addColorStop(core, rgba(c, 0.9));
  gr.addColorStop(0.45, rgba(c, 0.22)); gr.addColorStop(1, rgba(c, 0));
  g.fillStyle = gr; g.fillRect(0, 0, size, size); return cv;
}
function disc(c, size = 128) {
  const [cv, g] = mk(size, size), r = size / 2;
  const gr = g.createRadialGradient(r, r, 0, r, r, r);
  gr.addColorStop(0, rgba(c, 0.3)); gr.addColorStop(0.78, rgba(c, 0.4)); gr.addColorStop(0.9, rgba(c, 0.6));
  gr.addColorStop(0.97, rgba(c, 0.15)); gr.addColorStop(1, rgba(c, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(r, r, r, 0, TAU); g.fill(); return cv;
}
const G = {}, D = {};
for (const [k, c] of Object.entries({ amber: AMBER, warm: WARM, cream: CREAM, gold: GOLD, teal: TEAL, rose: ROSE, violet: VIOLET, azure: AZURE, red: RED })) { G[k] = glow(c); D[k] = disc(c); }

// ---------- sky: ink at the top, a violet smog band, warm city glow at the horizon ----------
const HZ = 0.80; // waterline
const [sky, sg] = mk(W, H);
{
  const gr = sg.createLinearGradient(0, 0, 0, H * HZ);
  gr.addColorStop(0, '#060609'); gr.addColorStop(0.35, '#0b0a11'); gr.addColorStop(0.62, '#161120');
  gr.addColorStop(0.82, '#2a1c18'); gr.addColorStop(1, '#3a2615');
  sg.fillStyle = gr; sg.fillRect(0, 0, W, H);
}
// smog: two tiling bands lit from below, scrolling one tile per loop (opposite ways)
function smog(tint, n, y0, y1, a) {
  const CW = W * 1.5, [cv, g] = mk(CW, H);
  for (let i = 0; i < n; i++) {
    const x = R(0, CW), y = R(y0, y1) * H, rx = R(140, 460) * s, ry = rx * R(0.1, 0.26), al = R(a * 0.4, a);
    for (const dx of [-CW, 0, CW]) {
      const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, rx);
      gr.addColorStop(0, rgba(tint, al)); gr.addColorStop(1, rgba(tint, 0));
      g.save(); g.translate(x + dx, y); g.scale(1, ry / rx); g.translate(-(x + dx), -y);
      g.fillStyle = gr; g.fillRect(x + dx - rx, y - rx, rx * 2, rx * 2); g.restore();
    }
  }
  return { cv, CW };
}
const smogHi = smog([70, 52, 92], 60, 0.08, 0.42, 0.10);
const smogLo = smog([120, 78, 44], 50, 0.40, 0.70, 0.10);

// ---------- skyline layers ----------
const crowns = [];
function layer({ base, top, minW, maxW, cell, lit, haze, fill, depth, crownP, beaconP, screenP, neonP, dataP, mega }) {
  const LW = W + 260 * s;
  const [cv, g] = mk(LW, H);
  let x = -20 * s;
  const L = { cv, depth, flick: [], beacons: [], screens: [], edges: [], data: [] };
  while (x < LW) {
    let bw = R(minW, maxW) * s, bh = R(top[0], top[1]) * H;
    const isMega = mega && rnd() < 0.06; if (isMega) { bw *= 1.9; bh = H * R(0.55, 0.68); }
    const y0 = base * H - bh;
    const gr = g.createLinearGradient(0, y0, 0, base * H);
    gr.addColorStop(0, fill[0]); gr.addColorStop(1, fill[1]);
    g.fillStyle = gr; g.fillRect(x, y0, bw, bh + H);
    g.fillStyle = rgba(AMBER, 0.06 * (1 - haze)); g.fillRect(x + bw - 2 * s, y0, 2 * s, bh);
    if (isMega) { for (let k = 1; k <= 3; k++) { const sw = bw * (1 - k * 0.22), sh = H * 0.035 * k; g.fillStyle = fill[0]; g.fillRect(x + (bw - sw) / 2, y0 - sh, sw, sh + 1); } g.fillRect(x + bw / 2 - s, y0 - H * 0.16, 2 * s, H * 0.06); L.beacons.push({ x: x + bw / 2, y: y0 - H * 0.16, ph: rnd() }); }
    if (rnd() < 0.35) { const sw = bw * R(0.3, 0.6), sh = R(20, 80) * s * (1 - haze * 0.5); g.fillStyle = fill[0]; g.fillRect(x + (bw - sw) / 2, y0 - sh, sw, sh + 1); }
    if (rnd() < 0.3) { g.fillStyle = fill[0]; g.fillRect(x + bw / 2 - s, y0 - R(30, 110) * s, 2 * s, 120 * s); }
    // windows: mostly gold and cream, a few neon-tinted panes
    const cw = cell * s, ch = cell * s * R(1.2, 1.7), gap = Math.max(1, cw * 0.38);
    const dens = R(lit[0], lit[1]), tone = rnd(), cols = Math.floor((bw - gap * 2) / cw), rows = Math.floor((bh - gap * 3) / ch);
    const office = rnd() < 0.3, tintN = rnd() < 0.22 ? pick([TEAL, ROSE, VIOLET, AZURE]) : null;
    for (let r = 0; r < rows; r++) {
      const floorOn = office && rnd() < 0.35;
      for (let c = 0; c < cols; c++) {
        const wx = x + gap + c * cw, wy = y0 + gap * 2 + r * ch;
        const on = floorOn ? rnd() < 0.9 : rnd() < dens;
        let col = tone < 0.6 ? (rnd() < 0.8 ? WARM : CREAM) : tone < 0.85 ? (rnd() < 0.6 ? GOLD : CREAM) : (rnd() < 0.6 ? AMBER : WARM);
        if (tintN && rnd() < 0.45) col = tintN;
        const a = R(0.35, 0.95) * (1 - haze * 0.55);
        if (rnd() < 0.05) { L.flick.push({ x: wx, y: wy, w: cw - gap, h: ch - gap, col, a, ph: rnd(), n: 1 + Math.floor(rnd() * 4), duty: R(0.3, 0.8) }); continue; }
        if (on) { g.fillStyle = rgba(col, a); g.fillRect(wx, wy, cw - gap, ch - gap); if (rnd() < 0.3) { g.fillStyle = 'rgba(10,9,12,0.55)'; g.fillRect(wx, wy, cw - gap, (ch - gap) * R(0.2, 0.7)); } }
        else if (rnd() < 0.25) { g.fillStyle = rgba(CREAM, 0.04); g.fillRect(wx, wy, cw - gap, ch - gap); }
      }
    }
    if (rnd() < crownP) crowns.push({ L, x, y: y0, w: bw, ph: rnd(), col: rnd() < 0.6 ? AMBER : pick([TEAL, ROSE, VIOLET]) });
    if (rnd() < beaconP) L.beacons.push({ x: x + bw / 2, y: y0 - 6 * s, ph: rnd() });
    if (rnd() < screenP && bw > 70 * s && bh > 200 * s) L.screens.push({ x: x + bw * 0.12, y: y0 + bh * R(0.15, 0.35), w: bw * 0.76, h: bw * 0.76 * 0.5625, ph: Math.floor(rnd() * 12) });
    // neon edge tubes up the corners of some towers
    if (rnd() < neonP) L.edges.push({ x: rnd() < 0.5 ? x : x + bw - 2 * s, y: y0, h: bh * R(0.4, 0.9), col: pick(['teal', 'rose', 'violet', 'amber', 'teal']), ph: rnd(), n: pick([1, 2, 3]) });
    // data uplinks: pulses running up a thin line
    if (rnd() < dataP) L.data.push({ x: x + bw * R(0.2, 0.8), y: y0, h: bh * R(0.5, 1), col: pick(['gold', 'teal', 'amber']), ph: rnd(), n: pick([2, 3, 4]) });
    x += bw + R(0, 14) * s;
  }
  const hz = g.createLinearGradient(0, H * (base - 0.35), 0, H * base);
  hz.addColorStop(0, rgba([40, 30, 34], 0)); hz.addColorStop(1, rgba([96, 64, 40], 0.35 * haze + 0.08));
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = hz; g.fillRect(0, 0, LW, H); g.globalCompositeOperation = 'source-over';
  return L;
}
const far = layer({ base: 0.70, top: [0.08, 0.32], minW: 18, maxW: 60, cell: 3, lit: [0.2, 0.55], haze: 0.75, fill: ['#141320', '#221c1a'], depth: 0.25, crownP: 0.05, beaconP: 0.15, screenP: 0, neonP: 0.04, dataP: 0, mega: true });
const mid = layer({ base: 0.76, top: [0.16, 0.50], minW: 50, maxW: 130, cell: 5, lit: [0.14, 0.5], haze: 0.35, fill: ['#0e0e14', '#17140f'], depth: 0.55, crownP: 0.14, beaconP: 0.2, screenP: 0.28, neonP: 0.16, dataP: 0.12 });
const near = layer({ base: HZ + 0.005, top: [0.34, 0.82], minW: 120, maxW: 250, cell: 9, lit: [0.06, 0.3], haze: 0.0, fill: ['#09090c', '#0d0c0c'], depth: 1.0, crownP: 0.1, beaconP: 0.15, screenP: 0.2, neonP: 0.3, dataP: 0.1 });
function soften(L, px) { const [c2, g2] = mk(L.cv.width, L.cv.height); g2.filter = `blur(${px}px)`; g2.drawImage(L.cv, 0, 0); g2.filter = 'none'; g2.globalAlpha = 0.5; g2.drawImage(L.cv, 0, 0); L.cv = c2; }
soften(far, 1.6 * s); soften(mid, 0.6 * s);
// near layer only at the edges, so the middle opens onto the city
const NL = near.cv.width, edgeOK = x => x < NL * 0.22 || x > NL * 0.78;
{
  const g = near.cv.getContext('2d');
  g.globalCompositeOperation = 'destination-out';
  const gr = g.createLinearGradient(0, 0, NL, 0);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.2, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, 'rgba(0,0,0,1)');
  gr.addColorStop(0.7, 'rgba(0,0,0,1)'); gr.addColorStop(0.8, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, NL, H * HZ); g.globalCompositeOperation = 'source-over';
  for (const k of ['flick', 'beacons', 'edges', 'data']) near[k] = near[k].filter(f => edgeOK(f.x));
  near.screens = near.screens.filter(f => f.x < NL * 0.2 || f.x > NL * 0.75);
}

// ---------- vertical neon blade signs on the near towers ----------
function blade(text, col, font, vertical = true) {
  const fz = 40 * s, pad = 14 * s;
  const chars = vertical ? [...text] : [text];
  const [m] = mk(10, 10); const mg = m.getContext('2d'); mg.font = `900 ${fz}px "${font}"`;
  const cw = Math.max(...chars.map(c => mg.measureText(c).width));
  const w = (vertical ? fz * 1.05 : cw) + pad * 2, h = (vertical ? chars.length * fz * 1.08 : fz * 1.1) + pad * 2;
  const states = [0, 1].map(on => {
    const [cv, g] = mk(w, h);
    g.fillStyle = 'rgba(8,8,11,0.92)'; g.fillRect(0, 0, w, h);
    g.lineWidth = 2.2 * s; g.strokeStyle = rgba(col, on ? 0.95 : 0.18); g.strokeRect(4 * s, 4 * s, w - 8 * s, h - 8 * s);
    g.font = `900 ${fz}px "${font}"`; g.textAlign = 'center'; g.textBaseline = 'middle';
    chars.forEach((c, i) => {
      const cx = w / 2, cy = vertical ? pad + fz * 0.56 + i * fz * 1.08 : h / 2;
      if (on) { g.fillStyle = rgba(col, 0.35); for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) g.fillText(c, cx + dx * s, cy + dy * s); }
      g.fillStyle = on ? rgba(col.map(v => Math.round(v * 0.45 + 255 * 0.55)), 0.97) : rgba(col, 0.14); g.fillText(c, cx, cy);
      if (on) { g.globalCompositeOperation = 'source-atop'; g.globalCompositeOperation = 'source-over'; }
    });
    return cv;
  });
  return { states, w, h, col };
}
// placed on near towers at the frame edges (positions in near-layer coords)
const signs = [
  { b: blade('YUNSAN', AMBER, 'Inter Display'), x: 0.085, y: 0.20, ph: 0.1, flick: 1 },
  { b: blade('EDIT', TEAL, 'Inter Display'), x: 0.165, y: 0.40, ph: 0.6, flick: 3 },
  { b: blade('24FPS', ROSE, 'JetBrains Mono', false), x: 0.12, y: 0.66, ph: 0.3, flick: 0 },
  { b: blade('STUDIO', VIOLET, 'Inter Display'), x: 0.835, y: 0.20, ph: 0.8, flick: 2 },
  { b: blade('REC', ROSE, 'Inter Display'), x: 0.775, y: 0.50, ph: 0.4, flick: 0, dot: true },
  { b: blade('CUT', TEAL, 'Inter Display', false), x: 0.86, y: 0.64, ph: 0.2, flick: 4 },
];

// ---------- the cat logo as a hologram over the city ----------
const src = fs.readFileSync(__dirname + '/flow-paths.txt', 'utf8').split('\n');
const FACE = new Path2D(src[0]), WHISK = new Path2D(src[1]);
const EARS = new Path2D('M10.5 30 L8.5 5.5 L26 20.5 Z M53.5 30 L55.5 5.5 L38 20.5 Z');
const HOLO = (() => {
  const S = Math.round(300 * s), [cv, g] = mk(S, S), k = S / 64;
  g.scale(k, k);
  g.fillStyle = rgba(AMBER, 0.28); g.fill(EARS); g.fill(FACE);
  g.fillStyle = rgba([200, 255, 245], 0.7); g.fill(WHISK);
  g.lineWidth = 0.9; g.strokeStyle = rgba(TEAL, 0.9); g.stroke(EARS); g.stroke(FACE);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,0.6)';
  for (let y = 0; y < S; y += 3 * s) g.fillRect(0, y, S, 1.2 * s);
  return { cv, S };
})();
const holo = { x: 0.64, y: 0.27, base: 0.64 };

// ---------- street lights below the skyline ----------
const [street, stg] = mk(W + 260 * s, H);
for (let i = 0; i < 1800; i++) {
  const y = R(0.70, HZ) * H, d = (y / H - 0.70) / (HZ - 0.70);
  stg.fillStyle = rgba(pick([WARM, WARM, AMBER, CREAM, GOLD, TEAL, ROSE]), R(0.15, 0.6) * (0.4 + d));
  const z = (0.8 + d * 1.6) * s; stg.fillRect(R(0, street.width), y, z, z);
}

// ---------- traffic: elevated road + waterfront road (gold heads, red tails) ----------
const lanes = [
  { y: 0.742, dir: 1, size: 4, n: 30, laps: 1, col: 'warm', z: 'far' },
  { y: 0.746, dir: -1, size: 4, n: 30, laps: 1, col: 'red', z: 'far' },
  { y: 0.776, dir: 1, size: 7, n: 26, laps: 2, col: 'warm', z: 'mid' },
  { y: 0.783, dir: -1, size: 7, n: 28, laps: 2, col: 'red', z: 'mid' },
  { y: 0.793, dir: 1, size: 10, n: 14, laps: 3, col: 'gold', z: 'near' },
  { y: 0.798, dir: -1, size: 10, n: 16, laps: 3, col: 'red', z: 'near' },
];
for (const l of lanes) l.cars = Array.from({ length: l.n }, () => ({ u: rnd(), lap: l.laps * (rnd() < 0.3 ? 2 : 1), b: R(0.6, 1) }));

// ---------- flying traffic in the sky lanes ----------
const sky_lanes = [
  { y: 0.30, slope: -0.02, dir: 1, size: 3, n: 7, laps: 1, d: 0.3 },
  { y: 0.38, slope: 0.015, dir: -1, size: 4, n: 6, laps: 1, d: 0.45 },
  { y: 0.47, slope: -0.01, dir: 1, size: 6, n: 4, laps: 2, d: 0.7 },
  { y: 0.20, slope: 0.03, dir: -1, size: 9, n: 2, laps: 1, d: 1.1 },
];
for (const l of sky_lanes) l.cars = Array.from({ length: l.n }, (_, i) => ({ u: (i + R(0, 0.6)) / l.n, bob: rnd(), col: pick(['rose', 'red', 'teal', 'rose']) }));

// ---------- monorail: a lit train on a high track, passes twice per loop ----------
const rail = { y: 0.60, cars: 7, laps: 2 };

// ---------- searchlights (gold, one teal) ----------
const beams = [
  { x: 0.18, col: AMBER, a: 0.07, sw: 0.35, ph: 0.0, n: 1 },
  { x: 0.46, col: TEAL, a: 0.05, sw: 0.28, ph: 0.35, n: 2 },
  { x: 0.78, col: GOLD, a: 0.07, sw: 0.32, ph: 0.6, n: 1 },
];

// ---------- rain ----------
const rainFar = Array.from({ length: 1400 }, () => ({ x: rnd(), y: rnd(), a: R(0.05, 0.14) }));
const rainNear = Array.from({ length: 260 }, () => ({ x: rnd(), y: rnd(), a: R(0.08, 0.2) }));
const ripples = Array.from({ length: 110 }, () => ({ x: rnd(), y: R(HZ + 0.02, 1.0), ph: rnd(), n: pick([1, 2, 3]) }));

// ---------- traffic signals on the waterfront (red / amber / green, whole cycles per loop) ----------
// each cycle: green 45%, amber 10%, red 45%; walk signal counts down while cars have red
const signals = [
  { x: 0.31, h: 0.30, arm: 1, ph: 0.0, n: 2, k: 1.8 },
  { x: 0.73, h: 0.26, arm: -1, ph: 0.5, n: 2, k: 1.5 },
];
// ---------- raindrops on the glass: still drops + runners that slide down ----------
const drops = Array.from({ length: 45 }, () => ({ x: rnd(), y: rnd(), r: R(6, 18), ph: rnd() }));
const runners = Array.from({ length: 9 }, () => ({ x: rnd(), r: R(9, 16), ph: rnd(), n: pick([1, 2]), wob: rnd() }));
// ---------- splashes on the road decks ----------
const splashes = Array.from({ length: 90 }, () => ({ x: rnd(), y: pick([0.742, 0.776, 0.793]) + R(-0.004, 0.006), ph: rnd(), n: pick([6, 8, 12]) }));
// ---------- lightning: one strike per loop, far behind the towers ----------
const bolt = (() => { const pts = [[0, 0]]; let x = 0; for (let y = 0.02; y <= 0.42; y += 0.02) { x += R(-0.012, 0.012); pts.push([x, y]); } return pts; })();
const STRIKE = 15.2 / LOOP, flash = p => { if (CALM) return 0; const d = (p - STRIKE) * LOOP; if (d < 0 || d > 0.9) return 0; return Math.max(Math.exp(-d * 14), d > 0.18 ? 0.7 * Math.exp(-(d - 0.18) * 9) : 0); };

// ---------- bokeh ----------
const bokeh = Array.from({ length: 44 }, () => ({ x: rnd(), y: R(0.2, 1.05), r: R(18, 90), k: pick(['amber', 'warm', 'gold', 'cream', 'amber', 'warm', 'teal', 'rose']), a: R(0.06, 0.2), ph: rnd(), dx: pick([-1, 1]) }));

// ---------- frame buffers ----------
const [cv, g] = mk(W, H);
const RH = H * (1 - HZ);
const [refl, rg] = mk(W, RH), [reflS, rsg] = mk(W, RH / 10);
const [b4, bg4] = mk(W / 4, H / 4), [b16, bg16] = mk(W / 12, H / 12);
const blink = (t, ph, rate, on) => frac(t / LOOP * rate + ph) < on;

function draw(t) {
  const p = t / LOOP, cam = Math.sin(TAU * p) * 80 * s, camY = Math.sin(TAU * p * 2) * 5 * s;
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.filter = 'none';
  g.drawImage(sky, 0, 0);
  const fl = flash(p);
  if (fl > 0) {
    g.globalCompositeOperation = 'lighter';
    let lg = g.createRadialGradient(W * 0.38, H * 0.2, 0, W * 0.38, H * 0.2, H * 0.9);
    lg.addColorStop(0, `rgba(170,160,230,${0.35 * fl})`); lg.addColorStop(1, 'rgba(120,110,200,0)');
    g.fillStyle = lg; g.fillRect(0, 0, W, H * HZ);
    if (fl > 0.25) { g.strokeStyle = `rgba(235,230,255,${fl})`; g.lineWidth = 2 * s; g.beginPath(); bolt.forEach(([bx, by], k) => (k ? g.lineTo : g.moveTo).call(g, W * (0.38 + bx), H * by)); g.stroke(); }
    g.globalCompositeOperation = 'source-over';
  }
  for (const [sm, dir, yo] of [[smogHi, 1, 0], [smogLo, -1, 0]]) {
    const cx = -frac(p * dir) * sm.CW;
    g.drawImage(sm.cv, cx, yo); g.drawImage(sm.cv, cx + sm.CW, yo);
  }
  // searchlights
  g.globalCompositeOperation = 'lighter';
  for (const b of beams) {
    const ang = -Math.PI / 2 + Math.sin(TAU * (p * b.n + b.ph)) * b.sw, bx = b.x * W + cam * 0.3, by = H * 0.72, len = H * 1.1;
    g.save(); g.translate(bx, by); g.rotate(ang + Math.PI / 2);
    const gr = g.createLinearGradient(0, 0, 0, -len);
    gr.addColorStop(0, rgba(b.col, b.a * 2)); gr.addColorStop(1, rgba(b.col, 0));
    g.fillStyle = gr; g.beginPath(); g.moveTo(-6 * s, 0); g.lineTo(-90 * s, -len); g.lineTo(90 * s, -len); g.lineTo(6 * s, 0); g.fill(); g.restore();
  }
  g.globalCompositeOperation = 'source-over';
  drawSkyTraffic(t, cam, 0.0, 0.5);
  for (const L of [far, mid, near]) {
    const ox = -130 * s + cam * L.depth, oy = camY * L.depth;
    if (L === mid) { drawTraffic(t, 'far', cam, camY); drawSkyTraffic(t, cam, 0.5, 0.8); drawHolo(t, cam, camY); }
    if (L === near) { drawRail(t, cam, camY); drawTraffic(t, 'mid', cam, camY); drawSkyTraffic(t, cam, 0.8, 9); }
    g.drawImage(L.cv, ox, oy);
    for (const f of L.flick) if (blink(t, f.ph, f.n, f.duty)) { g.fillStyle = rgba(f.col, f.a); g.fillRect(f.x + ox, f.y + oy, f.w, f.h); }
    for (const sc of L.screens) drawScreen(sc, ox, oy, t);
    g.globalCompositeOperation = 'lighter';
    for (const c of crowns) if (c.L === L) {
      const a = 0.25 + 0.25 * Math.sin(TAU * (p * 2 + c.ph));
      g.fillStyle = rgba(c.col, a * (L.depth + 0.3)); g.fillRect(c.x + ox, c.y + oy, c.w, 2 * s * (0.5 + L.depth));
    }
    for (const e of L.edges) {
      const on = 0.55 + 0.45 * Math.sin(TAU * (p * e.n + e.ph)), w = 2 * s * (0.4 + L.depth);
      g.fillStyle = rgba(NEONS[e.col], 0.7 * on); g.fillRect(e.x + ox, e.y + oy, w, e.h);
      g.globalAlpha = 0.35 * on; g.drawImage(G[e.col], e.x + ox - 10 * s, e.y + oy - 10 * s, 20 * s + w, e.h * 0.25);
      g.globalAlpha = 1;
    }
    for (const d of L.data) {
      g.fillStyle = rgba(NEONS[d.col] || GOLD, 0.12); g.fillRect(d.x + ox, d.y + oy, 1.2 * s, d.h);
      for (let k = 0; k < 2; k++) {
        const u = frac(p * d.n + d.ph + k * 0.5), yy = d.y + oy + d.h * (1 - u), z = (6 + 6 * L.depth) * s;
        g.globalAlpha = Math.sin(Math.PI * u); g.drawImage(G[d.col], d.x + ox - z / 2, yy - z, z, z * 2.4); g.globalAlpha = 1;
      }
    }
    for (const b of L.beacons) if (blink(t, b.ph, 12, 0.18)) { const z = (8 + 10 * L.depth) * s; g.drawImage(G.red, b.x + ox - z / 2, b.y + oy - z / 2, z, z); }
    g.globalCompositeOperation = 'source-over';
    if (L === mid) g.drawImage(street, -130 * s + cam * 0.8, camY * 0.8);
    if (L === near) for (const sg2 of signs) drawSign(sg2, ox, oy, t);
  }
  drawTraffic(t, 'near', cam, camY);
  drawSplashes(t, cam, camY);
  drawSignals(t, cam, camY);
  // warm haze toward the water
  let gr = g.createLinearGradient(0, H * 0.55, 0, H * HZ);
  gr.addColorStop(0, 'rgba(70,46,30,0)'); gr.addColorStop(1, 'rgba(80,52,32,0.28)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H * HZ);

  // ---- wet reflection: mirror the city into the water, smear it down, ripple it ----
  rg.globalCompositeOperation = 'copy'; rg.save(); rg.translate(0, RH); rg.scale(1, -1);
  rg.drawImage(cv, 0, H * HZ - RH, W, RH, 0, 0, W, RH); rg.restore();
  rsg.globalCompositeOperation = 'copy'; rsg.filter = `blur(${1.2 * s}px) brightness(1.5)`; rsg.drawImage(refl, 0, 0, W, RH / 10); rsg.filter = 'none';
  g.fillStyle = '#07070a'; g.fillRect(0, H * HZ, W, RH);
  const strip = 3 * s;
  for (let y = 0; y < RH; y += strip) {
    const d = y / RH, off = Math.sin(y * 0.05 / s + TAU * p * 6) * (0.8 + 3.5 * d) * s + Math.sin(y * 0.017 / s - TAU * p * 3) * 2.5 * d * s;
    g.globalAlpha = 0.9 * (1 - d * 0.6);
    g.drawImage(reflS, 0, (y / RH) * (RH / 10), W, strip / 10, off, H * HZ + y, W, strip + 0.5);
    g.globalAlpha = 0.3 * (1 - d);
    g.drawImage(refl, 0, y, W, strip, off * 0.6, H * HZ + y, W, strip + 0.5);
  }
  g.globalAlpha = 1;
  g.fillStyle = rgba(GOLD, 0.22); g.fillRect(0, H * HZ, W, 1.2 * s);
  // rain rings on the water
  g.strokeStyle = rgba(CREAM, 0.18); g.lineWidth = 1 * s;
  for (const r of ripples) {
    const u = frac(p * 12 * r.n / 2 + r.ph); if (u > 0.6) continue;
    const k = u / 0.6, d = (r.y - HZ) / (1 - HZ), rx = (4 + 22 * k) * s * (0.5 + d);
    g.globalAlpha = (1 - k) * 0.8; g.beginPath(); g.ellipse(r.x * W, r.y * H, rx, rx * 0.22, 0, 0, TAU); g.stroke();
  }
  g.globalAlpha = 1;
  gr = g.createLinearGradient(0, H * HZ, 0, H);
  gr.addColorStop(0, 'rgba(6,6,9,0)'); gr.addColorStop(1, 'rgba(6,6,9,0.55)');
  g.fillStyle = gr; g.fillRect(0, H * HZ, W, RH);

  // ---- rain ----
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  const slant = 0.18;
  for (const [drops, len, laps, lw] of [[rainFar, 16, 24, 0.8], [rainNear, 46, 36, 1.3]]) {
    g.lineWidth = lw * s;
    for (let ri = 0; ri < drops.length; ri++) {
      const r = drops[ri]; if (CALM && ri % 3) continue;
      const y = frac(r.y + p * laps) * (H + len * s * 2) - len * s, x = frac(r.x + p * Math.round(laps * slant * (H / W))) * W;
      g.strokeStyle = rgba([210, 214, 230], r.a);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - len * s * slant, y - len * s); g.stroke();
    }
  }
  // bokeh
  for (const b of bokeh) {
    const x = frac(b.x + p * b.dx) * (W + 200 * s) - 100 * s + cam * 1.6, y = b.y * H + Math.sin(TAU * (p + b.ph)) * 12 * s;
    const a = b.a * (0.6 + 0.4 * Math.sin(TAU * (p * 2 + b.ph))), r = b.r * s;
    g.globalAlpha = a; g.drawImage(D[b.k], x - r, y - r, r * 2, r * 2);
  }
  g.globalAlpha = 1;
  // bloom
  bg4.globalCompositeOperation = 'copy'; bg4.filter = `contrast(2.4) brightness(0.9) blur(${3 * s}px)`; bg4.drawImage(cv, 0, 0, W / 4, H / 4); bg4.filter = 'none';
  bg16.globalCompositeOperation = 'copy'; bg16.filter = `contrast(2) blur(${4 * s}px)`; bg16.drawImage(cv, 0, 0, W / 12, H / 12); bg16.filter = 'none';
  g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.55; g.drawImage(b4, 0, 0, W, H); g.globalAlpha = 0.6; g.drawImage(b16, 0, 0, W, H); g.globalAlpha = 1;
  drawDrops(t);
  if (fl > 0) { g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(140,135,200,${0.08 * fl})`; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
  // vignette
  g.globalCompositeOperation = 'source-over';
  gr = g.createRadialGradient(W * 0.5, H * 0.5, H * 0.3, W * 0.5, H * 0.5, H * 1.05);
  gr.addColorStop(0, 'rgba(7,7,10,0)'); gr.addColorStop(1, 'rgba(7,7,10,0.75)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}

function drawSignals(t, cam, camY) {
  const p = t / LOOP, depth = 1.15, base = H * HZ + camY * depth;
  for (const sg of signals) {
    const x = sg.x * W + cam * depth * 0.6, top = base - sg.h * H, u = frac(p * sg.n + sg.ph), q = sg.k * s;
    const state = u < 0.45 ? 2 : u < 0.55 ? 1 : 0; // 2 green, 1 amber, 0 red
    g.fillStyle = '#060608'; g.fillRect(x - 3 * q, top, 6 * q, base - top);
    const ax = x + sg.arm * 70 * q; g.fillRect(Math.min(x, ax), top, 70 * q, 5 * q);
    // signal head hanging from the arm
    const hx = ax - 11 * q, hy = top + 4 * q, hw = 22 * q, hh = 58 * q;
    g.fillStyle = '#0b0b0e'; g.fillRect(hx, hy, hw, hh);
    g.strokeStyle = rgba(AMBER, 0.35); g.lineWidth = 1 * q; g.strokeRect(hx, hy, hw, hh);
    g.fillStyle = rgba(AMBER, 0.22); g.fillRect(x + 2 * q, top, 1 * q, base - top);
    const cols = [RED, AMBER, [80, 230, 150]];
    for (let k = 0; k < 3; k++) {
      const ly = hy + 10 * q + k * 18 * q, on = (2 - k) === state ? 0 : 1; // top red, mid amber, bottom green
      const lit = (k === 0 && state === 0) || (k === 1 && state === 1) || (k === 2 && state === 2);
      g.fillStyle = lit ? rgba(cols[k], 1) : rgba(cols[k], 0.12);
      g.beginPath(); g.arc(hx + hw / 2, ly, 6 * q, 0, TAU); g.fill();
      if (lit) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8; const z = 70 * q, gk = k === 0 ? 'red' : k === 1 ? 'amber' : 'teal'; g.drawImage(G[gk], hx + hw / 2 - z / 2, ly - z / 2, z, z); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    }
    // pedestrian box on the pole: walking figure (green) or hand (red) with a countdown
    const py = base - 0.11 * H, pw = 26 * q, ph = 30 * q, px = x - pw / 2;
    g.fillStyle = '#0b0b0e'; g.fillRect(px, py, pw, ph);
    const walk = state === 0, left = Math.ceil((walk ? (1 - u) : (0.45 - u + (u > 0.45 ? 1 : 0))) * LOOP / sg.n);
    g.fillStyle = walk ? rgba(CREAM, 0.95) : rgba(AMBER, 0.95);
    g.font = `700 ${13 * q}px "JetBrains Mono"`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (walk) g.fillText(String(left).padStart(2, '0'), px + pw / 2, py + ph / 2); else g.fillRect(px + pw * 0.3, py + ph * 0.25, pw * 0.4, ph * 0.5);
    if (walk) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5; g.drawImage(G.cream, px - 10 * q, py - 10 * q, pw + 20 * q, ph + 20 * q); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  }
}
function drawSplashes(t, cam, camY) {
  const p = t / LOOP; g.globalCompositeOperation = 'lighter'; g.fillStyle = rgba(CREAM, 0.5);
  for (const sp of splashes) {
    const u = frac(p * sp.n + sp.ph); if (u > 0.25) continue;
    const k = u / 0.25, x = frac(sp.x) * W, y = sp.y * H + camY - k * 5 * s, a = (1 - k);
    g.globalAlpha = a * 0.6; g.fillRect(x - 3 * s * k, y, 1.2 * s, 1.2 * s); g.fillRect(x + 3 * s * k, y, 1.2 * s, 1.2 * s); g.fillRect(x, y - 2 * s * k, 1 * s, 1 * s);
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
// raindrops on the glass: each drop is a tiny upside-down lens of the city behind it
const [snap, snapg] = mk(W, H);
function lens(x, y, r) {
  g.save(); g.beginPath(); g.ellipse(x, y, r, r * 1.08, 0, 0, TAU); g.clip();
  g.translate(x, y); g.scale(-1, -1); g.globalAlpha = 0.9;
  g.drawImage(snap, x - r * 3, y - r * 3, r * 6, r * 6, -r * 1.1, -r * 1.1, r * 2.2, r * 2.2);
  g.restore();
  g.globalAlpha = 1;
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x, y, r * 1.08);
  gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(0.18, 'rgba(255,255,255,0)'); gr.addColorStop(0.8, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.45)');
  g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 1.08, 0, 0, TAU); g.fill();
}
function drawDrops(t) {
  if (CALM) return;
  const p = t / LOOP;
  snapg.globalCompositeOperation = 'copy'; snapg.drawImage(cv, 0, 0);
  for (const d of drops) {
    // drops fade in, sit, and fade (once per loop each), so the glass never looks frozen
    const u = frac(p + d.ph); const a = Math.min(1, u * 8, (1 - u) * 8); if (a <= 0.02) continue;
    g.globalAlpha = a; lens(d.x * W, d.y * H, d.r * s);
  }
  for (const rn of runners) {
    const u = frac(p * rn.n + rn.ph), y = (u * 1.3 - 0.15) * H, x = rn.x * W + Math.sin(u * 9 + rn.wob * 6) * 6 * s, r = rn.r * s;
    // wet trail left behind
    const tr = g.createLinearGradient(0, y - H * 0.25, 0, y);
    tr.addColorStop(0, 'rgba(200,205,220,0)'); tr.addColorStop(1, 'rgba(200,205,220,0.10)');
    g.fillStyle = tr; g.fillRect(x - r * 0.35, y - H * 0.25, r * 0.7, H * 0.25);
    lens(x, y, r);
  }
  g.globalAlpha = 1;
}

function drawSign(sn, ox, oy, t) {
  const p = t / LOOP, b = sn.b, x = sn.x * NL + ox, y = sn.y * H + oy;
  // flicker: a sign with flick>0 drops out briefly a few times per loop
  let on = 1;
  if (sn.flick) { const u = frac(p * sn.flick + sn.ph); if (u < 0.035 || (u > 0.06 && u < 0.075)) on = 0; }
  g.drawImage(b.states[on], x, y);
  if (on) {
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.22;
    g.drawImage(G[Object.keys(NEONS).find(k => NEONS[k] === b.col)], x - b.w * 0.5, y - b.h * 0.15, b.w * 2, b.h * 1.3);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  if (sn.dot && blink(t, 0, 24, 0.5)) { const z = 26 * s; g.globalCompositeOperation = 'lighter'; g.drawImage(G.red, x + b.w / 2 - z / 2, y + b.h + 6 * s, z, z); g.globalCompositeOperation = 'source-over'; }
}

function drawHolo(t, cam, camY) {
  const p = t / LOOP, cx = holo.x * W + cam * 0.55, cy = holo.y * H + camY * 0.55 + Math.sin(TAU * p * 2) * 6 * s;
  const S = HOLO.S * 0.66, spin = Math.cos(TAU * p * 2), sx = Math.max(0.06, Math.abs(spin));
  const glitch = frac(p * 4 + 0.13) < 0.03; // a short glitch every 6 s
  // projection cone from the emitter on the roof below
  g.globalCompositeOperation = 'lighter';
  const ey = holo.base * H + camY * 0.55, gr = g.createLinearGradient(0, ey, 0, cy);
  gr.addColorStop(0, rgba(TEAL, 0.16)); gr.addColorStop(1, rgba(TEAL, 0.02));
  g.fillStyle = gr; g.beginPath(); g.moveTo(cx - 4 * s, ey); g.lineTo(cx - S * 0.5 * sx, cy + S * 0.3); g.lineTo(cx + S * 0.5 * sx, cy + S * 0.3); g.lineTo(cx + 4 * s, ey); g.fill();
  g.globalAlpha = 0.5; g.drawImage(G.teal, cx - 14 * s, ey - 8 * s, 28 * s, 16 * s);
  const a = (0.5 + 0.12 * Math.sin(TAU * p * 24) + (frac(p * 24 * 3) < 0.08 ? -0.15 : 0)) * (glitch ? 0.6 : 1);
  g.globalAlpha = a;
  g.save(); g.translate(cx, cy); g.scale(sx, 1);
  if (glitch) {
    for (let k = 0; k < 6; k++) { const y0 = (k / 6) * S, dx = (Math.sin(k * 7.3 + t * 40) * 16) * s; g.drawImage(HOLO.cv, 0, (k / 6) * HOLO.S, HOLO.S, HOLO.S / 6, -S / 2 + dx, -S / 2 + y0, S, S / 6); }
  } else g.drawImage(HOLO.cv, -S / 2, -S / 2, S, S);
  g.restore();
  { const u = frac(p * 6), by = cy - S / 2 + u * S; g.globalAlpha = 0.35 * Math.sin(Math.PI * u); g.fillStyle = rgba(TEAL, 1); g.fillRect(cx - S * 0.5 * sx, by, S * sx, 2 * s); }
  g.globalAlpha = 0.14; g.drawImage(G.teal, cx - S * 0.7, cy - S * 0.7, S * 1.4, S * 1.4);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}

function drawRail(t, cam, camY) {
  const p = t / LOOP, depth = 0.8, y = rail.y * H + camY * depth;
  // the track: a thin beam with pylons
  g.fillStyle = '#0b0a0d'; g.fillRect(0, y + 9 * s, W, 5 * s);
  g.fillStyle = rgba(AMBER, 0.18); g.fillRect(0, y + 9 * s, W, 1 * s);
  const step = 420 * s, o = frac((cam * depth) / step) * step;
  for (let x = o - step; x < W + step; x += step) { g.fillStyle = '#0a090c'; g.fillRect(x, y + 14 * s, 5 * s, H * 0.2); }
  const carW = 120 * s, carH = 20 * s, trainW = rail.cars * (carW + 4 * s), span = W + trainW + W * 0.6;
  const head = frac(p * rail.laps) * span - trainW + cam * depth * 0.6;
  for (let c = 0; c < rail.cars; c++) {
    const x = head + c * (carW + 4 * s); if (x > W || x + carW < 0) continue;
    g.fillStyle = '#121117'; g.fillRect(x, y - carH + 8 * s, carW, carH);
    g.fillStyle = rgba(GOLD, 0.85); for (let wx = x + 8 * s; wx < x + carW - 12 * s; wx += 14 * s) g.fillRect(wx, y - carH + 12 * s, 9 * s, 6 * s);
    g.fillStyle = rgba(TEAL, 0.8); g.fillRect(x, y + 6 * s, carW, 1.5 * s);
  }
  g.globalCompositeOperation = 'lighter';
  const hx = head + trainW; if (hx > -50 * s && hx < W + 200 * s) { g.drawImage(G.cream, hx - 10 * s, y - 16 * s, 40 * s, 20 * s); g.globalAlpha = 0.25; g.drawImage(G.gold, hx - 40 * s, y - 60 * s, 260 * s, 100 * s); g.globalAlpha = 1; }
  g.globalCompositeOperation = 'source-over';
}

function drawSkyTraffic(t, cam, dMin, dMax) {
  const p = t / LOOP;
  g.globalCompositeOperation = 'lighter';
  for (const l of sky_lanes) if (l.d >= dMin && l.d < dMax) {
    const span = W + 600 * s;
    for (const c of l.cars) {
      const u = frac(c.u + l.dir * p * l.laps), x = u * span - 300 * s + cam * l.d * 0.8, y = (l.y + l.slope * (u - 0.5)) * H + Math.sin(TAU * (p * 3 + c.bob)) * 3 * s;
      const sz = l.size * s, len = sz * 18;
      // light trail behind the car
      const tx = x - l.dir * len, gr = g.createLinearGradient(tx, 0, x, 0);
      gr.addColorStop(l.dir > 0 ? 0 : 1, rgba(NEONS[c.col] || RED, 0)); gr.addColorStop(l.dir > 0 ? 1 : 0, rgba(NEONS[c.col] || RED, 0.35));
      g.fillStyle = gr; g.fillRect(Math.min(tx, x), y - sz * 0.25, len, sz * 0.5);
      g.globalAlpha = 0.95; g.drawImage(G.cream, x - sz * 1.2, y - sz * 1.2, sz * 2.4, sz * 2.4);
      g.drawImage(G[c.col], x - l.dir * sz * 2 - sz * 0.8, y - sz * 0.8, sz * 1.6, sz * 1.6);
      if (blink(t, c.u, 48, 0.2)) g.drawImage(G.red, x - sz * 0.6, y - sz * 2.2, sz * 1.2, sz * 1.2);
      g.globalAlpha = 1;
    }
  }
  g.globalCompositeOperation = 'source-over';
}

function drawTraffic(t, z, cam, camY) {
  const p = t / LOOP;
  const depth = z === 'far' ? 0.4 : z === 'mid' ? 0.75 : 1.0;
  if (z !== 'far') {
    const ys = lanes.filter(l => l.z === z).map(l => l.y);
    const y0 = Math.min(...ys) * H - 7 * s * depth, y1 = Math.max(...ys) * H + 8 * s * depth;
    g.fillStyle = '#0a090b'; g.fillRect(0, y0 + camY * depth, W, Math.min(y1 - y0 + 10 * s, H * HZ - y0));
    g.fillStyle = rgba(AMBER, 0.14); g.fillRect(0, y0 + camY * depth, W, 1.5 * s * depth);
    g.globalCompositeOperation = 'lighter';
    const st = 60 * s * depth;
    for (let x = frac(cam * depth / st) * st - st; x < W + st; x += st) g.drawImage(G.amber, x - 5 * s * depth, y0 - 14 * s * depth + camY * depth, 10 * s * depth, 10 * s * depth);
    g.globalCompositeOperation = 'source-over';
  }
  g.globalCompositeOperation = 'lighter';
  for (const l of lanes) if (l.z === z) {
    const span = W + 400 * s;
    for (const c of l.cars) {
      const u = frac(c.u + l.dir * p * c.lap), x = u * span - 200 * s + cam * depth * 0.6, y = l.y * H + camY * depth;
      const sz = l.size * s * c.b, len = sz * (z === 'far' ? 3 : 7);
      g.globalAlpha = 0.85 * c.b; g.drawImage(G[l.col], x - len / 2, y - sz / 2, len, sz);
      g.globalAlpha = 0.9; g.drawImage(G[l.col], x + (l.dir > 0 ? len * 0.3 : -len * 0.3) - sz * 0.6, y - sz * 0.6, sz * 1.2, sz * 1.2);
    }
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}

// LED billboards: abstract cuts every second, neon + gold, scanlines
function drawScreen(sc, ox, oy, t) {
  const p = t / LOOP, shot = (Math.floor(p * 24) + sc.ph) % 12;
  const pal = [[AMBER, VIOLET], [TEAL, GOLD], [ROSE, AMBER], [CREAM, TEAL], [VIOLET, ROSE], [GOLD, AZURE]][shot % 6];
  const x = sc.x + ox, y = sc.y + oy, k = frac(p * 24);
  const gr = g.createLinearGradient(x, y, x + sc.w, y + sc.h);
  gr.addColorStop(0, rgba(pal[0], 0.55)); gr.addColorStop(1, rgba(pal[1], 0.4));
  g.fillStyle = gr; g.fillRect(x, y, sc.w, sc.h);
  g.fillStyle = rgba(CREAM, 0.4);
  if (shot % 3 === 0) { const r = sc.h * (0.18 + 0.1 * Math.sin(k * Math.PI)); g.beginPath(); g.arc(x + sc.w * (0.2 + 0.6 * k), y + sc.h * 0.55, r, 0, TAU); g.fill(); }
  else if (shot % 3 === 1) { for (let q = 0; q < 14; q++) { const a = Math.abs(Math.sin(q * 1.7 + k * 6)) * sc.h * 0.35; g.fillRect(x + sc.w * (0.1 + q * 0.058), y + sc.h / 2 - a, sc.w * 0.035, a * 2); } }
  else { g.save(); g.translate(x + sc.w / 2, y + sc.h / 2); const kk = sc.h / 80; g.scale(kk, kk); g.translate(-32, -34); g.fill(EARS); g.fill(FACE); g.restore(); }
  g.fillStyle = 'rgba(10,10,12,0.5)'; for (let q = 0; q < sc.h; q += 3 * s) g.fillRect(x, y + q, sc.w, 1);
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25;
  g.drawImage(G[shot % 2 ? 'amber' : 'teal'], x - sc.w * 0.3, y - sc.h * 0.5, sc.w * 1.6, sc.h * 2);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}

if (process.env.STILL) { // STILL=<sec> writes one PNG for checking
  draw(Number(process.env.STILL)); fs.writeFileSync(process.env.OUT || 'still.png', cv.toBuffer('image/png')); process.exit(0);
}
const total = Math.round(DUR * FPS);
let i = 0;
(function next() {
  while (i < total) {
    draw(START + i / FPS); i++;
    const buf = Buffer.from(g.getImageData(0, 0, W, H).data.buffer);
    if (!process.stdout.write(buf)) { process.stdout.once('drain', next); return; }
  }
})();
