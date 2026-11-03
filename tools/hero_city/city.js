// Yunsan landing background: a night city seen from an edit suite window, drawn in code (original, no stock).
// usage: node city.js <W> <H> <fps> <startSec> <durSec>  -> raw RGBA frames on stdout
// needs @napi-rs/canvas (npm i --no-save @napi-rs/canvas). The site files were made with:
//   node tools/hero_city/city.js 1920 1080 24 0 24 | ffmpeg -f rawvideo -pix_fmt rgba -s 1920x1080 -r 24 -i - \
//     -filter_complex "[0]split=2[a][b];[a]scale=1600:900:flags=lanczos,noise=alls=2:allf=t[w];[b]scale=960:540:flags=lanczos[p]" \
//     -map "[w]" -c:v libx264 -preset veryslow -crf 27 -pix_fmt yuv420p -movflags +faststart -an assets/hero-city-lights.mp4 \
//     -map "[p]" -c:v libx264 -preset veryslow -crf 27 -pix_fmt yuv420p -movflags +faststart -an assets/hero-city-lights-540.mp4
// everything moves in whole cycles per LOOP seconds, so the clip loops seamlessly
const { createCanvas } = require('@napi-rs/canvas');
const [W, H, FPS, START, DUR] = process.argv.slice(2).map(Number);
const LOOP = 24, TAU = Math.PI * 2, s = H / 1080;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const R = (a, b) => a + (b - a) * rnd();
const pick = a => a[Math.floor(rnd() * a.length)];
const mk = (w, h) => { const c = createCanvas(Math.ceil(w), Math.ceil(h)); return [c, c.getContext('2d')]; };

// ink & amber, plus three cool accents (teal, azure, rose) so the city reads in more than one colour
const AMBER = [240, 165, 58], CREAM = [236, 231, 223], SLATE = [126, 142, 163], WARM = [255, 196, 120], RED = [226, 92, 62];
const TEAL = [52, 205, 190], AZURE = [84, 150, 255], ROSE = [255, 98, 140], VIOLET = [150, 90, 230], LAV = [190, 130, 225];
const NEON = [AMBER, TEAL, AZURE, ROSE, VIOLET, VIOLET];
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

// soft glow sprite
function glow(c, size = 64, core = 0.18) {
  const [cv, g] = mk(size, size), r = size / 2;
  const gr = g.createRadialGradient(r, r, 0, r, r, r);
  gr.addColorStop(0, rgba([255, 250, 240], 1)); gr.addColorStop(core, rgba(c, 0.9));
  gr.addColorStop(0.45, rgba(c, 0.22)); gr.addColorStop(1, rgba(c, 0));
  g.fillStyle = gr; g.fillRect(0, 0, size, size); return cv;
}
// lens bokeh disc: flat body, brighter rim
function disc(c, size = 128) {
  const [cv, g] = mk(size, size), r = size / 2;
  const gr = g.createRadialGradient(r, r, 0, r, r, r);
  gr.addColorStop(0, rgba(c, 0.32)); gr.addColorStop(0.78, rgba(c, 0.42)); gr.addColorStop(0.9, rgba(c, 0.6));
  gr.addColorStop(0.97, rgba(c, 0.15)); gr.addColorStop(1, rgba(c, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(r, r, r, 0, TAU); g.fill(); return cv;
}
const G = { amber: glow(AMBER), cream: glow(CREAM), slate: glow(SLATE), warm: glow(WARM), red: glow(RED), teal: glow(TEAL), azure: glow(AZURE), rose: glow(ROSE), violet: glow(VIOLET), lav: glow(LAV) };
const D = { amber: disc(AMBER), cream: disc(CREAM), slate: disc(SLATE), warm: disc(WARM), teal: disc(TEAL), azure: disc(AZURE), rose: disc(ROSE), violet: disc(VIOLET), lav: disc(LAV) };
const NK = ['amber', 'teal', 'violet', 'azure', 'rose', 'lav'];

// ---------- sky ----------
const [sky, sg] = mk(W, H);
{
  const gr = sg.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#07081a'); gr.addColorStop(0.28, '#0d1228'); gr.addColorStop(0.48, '#1b0f33'); gr.addColorStop(0.62, '#2e1838'); gr.addColorStop(0.72, '#3a2418'); gr.addColorStop(1, '#0d0c10');
  sg.fillStyle = gr; sg.fillRect(0, 0, W, H);
  // a few faint stars / far haze specks
  for (let i = 0; i < 160; i++) { sg.fillStyle = rgba(CREAM, R(0.04, 0.18)); sg.fillRect(R(0, W), R(0, H * 0.4), s * R(0.8, 1.6), s * R(0.8, 1.6)); }
}
// slow cloud band (tiles horizontally, scrolls one tile per loop)
const CW = W * 1.5;
const [cloud, cg] = mk(CW, H * 0.55);
for (let i = 0; i < 70; i++) {
  const x = R(0, CW), y = R(H * 0.12, H * 0.5), rx = R(120, 420) * s, ry = rx * R(0.12, 0.3);
  for (const dx of [-CW, 0, CW]) {
    const gr = cg.createRadialGradient(x + dx, y, 0, x + dx, y, rx);
    const cc = y > H * 0.36 ? (rnd() < 0.5 ? [96, 52, 78] : [92, 64, 46]) : (rnd() < 0.6 ? [40, 66, 96] : [44, 84, 90]);
    gr.addColorStop(0, rgba(cc, R(0.06, 0.14))); gr.addColorStop(1, rgba(cc, 0));
    cg.save(); cg.translate(x + dx, y); cg.scale(1, ry / rx); cg.translate(-(x + dx), -y);
    cg.fillStyle = gr; cg.fillRect(x + dx - rx, y - rx, rx * 2, rx * 2); cg.restore();
  }
}

// ---------- skyline layers ----------
// each layer: a static canvas (lit windows baked in) + a list of windows that switch on/off during the loop
const flickers = [], blinkers = [], screens = [], crowns = [];
function layer({ base, top, minW, maxW, cell, lit, haze, fill, depth, crownP, beaconP, screenP }) {
  const LW = W + 220 * s; // margin for the parallax drift
  const [cv, g] = mk(LW, H);
  let x = -20 * s;
  const L = { cv, depth, flick: [] };
  while (x < LW) {
    const bw = R(minW, maxW) * s, bh = R(top[0], top[1]) * H, y0 = base * H - bh;
    // body, with a faint lit edge on one side
    const gr = g.createLinearGradient(0, y0, 0, base * H);
    gr.addColorStop(0, fill[0]); gr.addColorStop(1, fill[1]);
    g.fillStyle = gr; g.fillRect(x, y0, bw, bh + H);
    g.fillStyle = rgba(AMBER, 0.05 * (1 - haze)); g.fillRect(x + bw - 2 * s, y0, 2 * s, bh);
    // setback / spire
    if (rnd() < 0.35) { const sw = bw * R(0.3, 0.6), sh = R(20, 70) * s * (1 - haze * 0.5); g.fillStyle = fill[0]; g.fillRect(x + (bw - sw) / 2, y0 - sh, sw, sh + 1); }
    if (rnd() < 0.25) { g.fillStyle = fill[0]; g.fillRect(x + bw / 2 - s, y0 - R(30, 90) * s, 2 * s, 100 * s); }
    // windows
    const cw = cell * s, ch = cell * s * R(1.2, 1.7), gap = Math.max(1, cw * 0.38);
    const dens = R(lit[0], lit[1]), tone = rnd(), cols = Math.floor((bw - gap * 2) / cw), rows = Math.floor((bh - gap * 3) / ch);
    const office = rnd() < 0.3; // whole lit floors (offices / studios)
    for (let r = 0; r < rows; r++) {
      const floorOn = office && rnd() < 0.35;
      for (let c = 0; c < cols; c++) {
        const wx = x + gap + c * cw, wy = y0 + gap * 2 + r * ch;
        let on = floorOn ? rnd() < 0.9 : rnd() < dens;
        const col = tone < 0.42 ? (rnd() < 0.8 ? WARM : CREAM) : tone < 0.6 ? (rnd() < 0.6 ? CREAM : AZURE) : tone < 0.72 ? (rnd() < 0.55 ? TEAL : CREAM) : tone < 0.8 ? (rnd() < 0.6 ? LAV : CREAM) : tone < 0.9 ? (rnd() < 0.5 ? AMBER : SLATE) : (rnd() < 0.5 ? ROSE : VIOLET);
        const a = R(0.35, 0.95) * (1 - haze * 0.55);
        const flick = rnd() < 0.13;
        if (flick) { L.flick.push({ x: wx, y: wy, w: cw - gap, h: ch - gap, col, a, ph: rnd(), n: 1 + Math.floor(rnd() * 6), duty: R(0.3, 0.8) }); continue; }
        if (on) { g.fillStyle = rgba(col, a); g.fillRect(wx, wy, cw - gap, ch - gap); if (rnd() < 0.3) { g.fillStyle = 'rgba(12,11,12,0.55)'; g.fillRect(wx, wy, cw - gap, (ch - gap) * R(0.2, 0.7)); } }
        else if (rnd() < 0.25) { g.fillStyle = rgba(SLATE, 0.05); g.fillRect(wx, wy, cw - gap, ch - gap); }
      }
    }
    if (rnd() < crownP) crowns.push({ L, x: x, y: y0, w: bw, ph: rnd(), c: pick(NEON) });
    if (rnd() < beaconP) L.beacons = (L.beacons || []).concat({ x: x + bw / 2, y: y0 - 6 * s, ph: rnd() });
    if (rnd() < screenP && bw > 70 * s && bh > 200 * s) (L.screens = L.screens || []).push({ x: x + bw * 0.12, y: y0 + bh * 0.22, w: bw * 0.76, h: bw * 0.76 * 0.5625, ph: Math.floor(rnd() * 12) });
    x += bw + R(0, 14) * s;
  }
  // haze (city glow from below) over the layer
  const hz = g.createLinearGradient(0, H * (base - 0.35), 0, H * base);
  hz.addColorStop(0, rgba([40, 32, 48], 0)); hz.addColorStop(1, rgba([96, 62, 58], 0.35 * haze + 0.08));
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = hz; g.fillRect(0, 0, LW, H); g.globalCompositeOperation = 'source-over';
  return L;
}
const far = layer({ base: 0.70, top: [0.08, 0.30], minW: 18, maxW: 60, cell: 3, lit: [0.2, 0.55], haze: 0.75, fill: ['#17161a', '#221d19'], depth: 0.25, crownP: 0.04, beaconP: 0.15, screenP: 0 });
const mid = layer({ base: 0.76, top: [0.16, 0.48], minW: 50, maxW: 130, cell: 5, lit: [0.12, 0.45], haze: 0.35, fill: ['#0f0f12', '#17140f'], depth: 0.55, crownP: 0.12, beaconP: 0.2, screenP: 0.3 });
const near = layer({ base: 0.84, top: [0.30, 0.78], minW: 120, maxW: 260, cell: 9, lit: [0.06, 0.3], haze: 0.0, fill: ['#0a0a0c', '#0e0d0c'], depth: 1.0, crownP: 0.1, beaconP: 0.15, screenP: 0.25 });
function soften(L, px) { const [c2, g2] = mk(L.cv.width, L.cv.height); g2.filter = `blur(${px}px)`; g2.drawImage(L.cv, 0, 0); g2.filter = 'none'; g2.globalAlpha = 0.5; g2.drawImage(L.cv, 0, 0); L.cv = c2; }
soften(far, 1.6 * s); soften(mid, 0.7 * s);
// keep the near layer only at the edges, so the middle opens onto the city
{
  const g = near.cv.getContext('2d');
  g.globalCompositeOperation = 'destination-out';
  const LW = near.cv.width, gr = g.createLinearGradient(0, 0, LW, 0);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.2, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, 'rgba(0,0,0,1)');
  gr.addColorStop(0.7, 'rgba(0,0,0,1)'); gr.addColorStop(0.8, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, LW, H * 0.8); g.globalCompositeOperation = 'source-over';
  near.flick = near.flick.filter(f => f.x < LW * 0.22 || f.x > LW * 0.78);
  if (near.beacons) near.beacons = near.beacons.filter(f => f.x < LW * 0.22 || f.x > LW * 0.78);
  if (near.screens) near.screens = near.screens.filter(f => f.x < LW * 0.2 || f.x > LW * 0.75);
}

// ---------- street grid below the skyline: thousands of tiny lights ----------
const [street, stg] = mk(W + 220 * s, H);
for (let i = 0; i < 2600; i++) {
  const y = R(0.72, 1.0) * H, d = (y / H - 0.72) / 0.28;
  stg.fillStyle = rgba(pick([WARM, WARM, AMBER, CREAM, SLATE, TEAL, AZURE, ROSE]), R(0.15, 0.6) * (0.4 + d));
  const z = (0.8 + d * 2.2) * s; stg.fillRect(R(0, street.width), y, z, z);
}
for (let i = 0; i < 26; i++) { // street-lamp rows (perspective lines of dots)
  const y = R(0.74, 0.98) * H, d = (y / H - 0.72) / 0.28, step = (10 + d * 40) * s;
  for (let x = R(0, step); x < street.width; x += step * R(0.8, 1.2)) { stg.globalCompositeOperation = 'lighter'; stg.drawImage(G.warm, x - 4 * s * (1 + d), y - 4 * s * (1 + d), 8 * s * (1 + d), 8 * s * (1 + d)); }
}
stg.globalCompositeOperation = 'source-over';

// ---------- traffic: elevated road + two streets, cars loop a whole number of times per LOOP ----------
const lanes = [
  { y: 0.795, dir: 1, size: 7, n: 34, laps: 3, col: 'warm', z: 'mid' },
  { y: 0.803, dir: -1, size: 7, n: 38, laps: 3, col: 'red', z: 'mid' },
  { y: 0.870, dir: 1, size: 12, n: 24, laps: 5, col: 'cream', z: 'near' },
  { y: 0.882, dir: -1, size: 12, n: 26, laps: 5, col: 'red', z: 'near' },
  { y: 0.742, dir: 1, size: 4, n: 50, laps: 2, col: 'warm', z: 'far' },
  { y: 0.746, dir: -1, size: 4, n: 50, laps: 2, col: 'red', z: 'far' },
];
for (const l of lanes) l.cars = Array.from({ length: l.n }, () => ({ u: rnd(), lap: l.laps * (rnd() < 0.3 ? 2 : 1), b: R(0.6, 1) }));

// ---------- bokeh (out-of-focus lights in front of the lens) ----------
const bokeh = Array.from({ length: 46 }, () => ({ x: rnd(), y: R(0.25, 1.05), r: R(18, 90), k: pick(['amber', 'warm', 'teal', 'azure', 'rose', 'violet', 'lav', 'violet']), a: R(0.07, 0.24), ph: rnd(), dx: pick([-1, 0, 0, 1]) }));

// ---------- elevators: lit cabins sliding up and down glass shafts ----------
const lifts = [];
for (const L of [mid, near]) for (let i = 0; i < (L === mid ? 14 : 6); i++) {
  const x = R(0, L.cv.width); if (L === near && x > L.cv.width * 0.22 && x < L.cv.width * 0.78) continue;
  lifts.push({ L, x, top: R(0.3, 0.55) * H, bot: (L === mid ? 0.74 : 0.8) * H, n: 1 + Math.floor(rnd() * 3), ph: rnd(), w: (L === mid ? 4 : 7) * s, k: pick(['warm', 'teal', 'azure', 'warm']) });
}
// ---------- searchlights sweeping the clouds ----------
const beams = [{ x: 0.22, ph: 0, n: 1, c: TEAL }, { x: 0.71, ph: 0.4, n: 2, c: VIOLET }, { x: 0.48, ph: 0.75, n: 1, c: AZURE }];
// ---------- planes crossing once per loop ----------
const planes = [{ y: 0.16, t0: 0.05, t1: 0.95, d: 1 }, { y: 0.09, t0: 0.3, t1: 0.9, d: -1 }];

// ---------- glass reflection: a timeline from the edit desk behind the camera ----------
const TL = (() => {
  const tw = W * 0.62, th = H * 0.18, [cv, g] = mk(tw, th);
  const tracks = 5, tH = th / (tracks + 1.2);
  for (let t = 0; t < tracks; t++) {
    let x = 0; const y = tH * 0.6 + t * tH;
    while (x < tw) {
      const w = R(30, 170) * s; const col = t < 3 ? pick([AMBER, CREAM, SLATE]) : t === 3 ? SLATE : AMBER;
      g.fillStyle = rgba(col, t < 3 ? 0.5 : 0.35); g.fillRect(x + 2 * s, y + 2 * s, w - 4 * s, tH - 5 * s);
      if (t >= 3) { // audio waveform
        g.fillStyle = rgba(CREAM, 0.5);
        for (let q = x + 3 * s; q < x + w - 3 * s; q += 2 * s) { const a = Math.abs(Math.sin(q * 0.05) * Math.sin(q * 0.013 + t)) * (tH * 0.38); g.fillRect(q, y + tH / 2 - a, 1 * s, a * 2); }
      }
      x += w;
    }
  }
  g.fillStyle = rgba(CREAM, 0.35); for (let x = 0; x < tw; x += 40 * s) g.fillRect(x, 0, 1, tH * 0.35);
  return { cv, tw, th };
})();

// ---------- frame ----------
const [cv, g] = mk(W, H);
const [b4, bg4] = mk(W / 4, H / 4), [b16, bg16] = mk(W / 12, H / 12);
const blink = (t, ph, rate, on) => ((t / LOOP * rate + ph) % 1) < on;

function draw(t) {
  const p = t / LOOP, cam = Math.sin(TAU * p) * 130 * s, camY = Math.sin(TAU * p * 2) * 10 * s;
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.drawImage(sky, 0, 0);
  // clouds scroll one tile per loop
  const cx = -((p * CW) % CW);
  g.globalAlpha = 1; g.drawImage(cloud, cx, H * 0.05); g.drawImage(cloud, cx + CW, H * 0.05);
  // searchlights
  g.globalCompositeOperation = 'lighter';
  for (const bm of beams) {
    const ang = -Math.PI / 2 + Math.sin(TAU * (p * bm.n + bm.ph)) * 0.5, bx = bm.x * W + cam * 0.3, by = H * 0.72, len = H * 0.95;
    g.save(); g.filter = `blur(${12 * s}px)`; g.translate(bx, by); g.rotate(ang + Math.PI / 2);
    const gr = g.createLinearGradient(0, 0, 0, -len); gr.addColorStop(0, rgba(bm.c, 0.13)); gr.addColorStop(0.6, rgba(bm.c, 0.05)); gr.addColorStop(1, rgba(bm.c, 0));
    g.fillStyle = gr; g.beginPath(); g.moveTo(-6 * s, 0); g.lineTo(-70 * s, -len); g.lineTo(70 * s, -len); g.lineTo(6 * s, 0); g.fill(); g.filter = 'none'; g.restore();
  }
  g.globalCompositeOperation = 'source-over';
  // planes
  for (const pl of planes) {
    const pp = (p - pl.t0) / (pl.t1 - pl.t0);
    if (pp <= 0 || pp >= 1) continue;
    const q = pl.d > 0 ? pp : 1 - pp, px = W * (1.05 - q * 1.1), py = H * pl.y + Math.sin(pp * 3) * 8 * s;
    g.globalCompositeOperation = 'lighter';
    if (blink(t, 0, LOOP, 0.15)) g.drawImage(G.red, px - 8 * s, py - 8 * s, 16 * s, 16 * s);
    if (blink(t, 0.5, LOOP * 0.7, 0.12)) g.drawImage(G.cream, px + 14 * s, py - 6 * s, 12 * s, 12 * s);
    g.globalCompositeOperation = 'source-over';
  }
  for (const L of [far, mid, near]) {
    const ox = -110 * s + cam * L.depth, oy = camY * L.depth;
    if (L === near) drawTraffic(t, 'mid', cam, camY);
    if (L === mid) drawTraffic(t, 'far', cam, camY);
    g.drawImage(L.cv, ox, oy);
    // flickering windows
    for (const f of L.flick) if (blink(t, f.ph, f.n, f.duty)) { g.fillStyle = rgba(f.col, f.a); g.fillRect(f.x + ox, f.y + oy, f.w, f.h); }
    // elevators
    g.globalCompositeOperation = 'lighter';
    for (const e of lifts) if (e.L === L) {
      const u = 0.5 - 0.5 * Math.cos(TAU * (p * e.n + e.ph)), y = e.bot - (e.bot - e.top) * u;
      g.fillStyle = rgba(CREAM, 0.08); g.fillRect(e.x + ox, e.top + oy, e.w, e.bot - e.top);
      g.globalAlpha = 0.9; g.drawImage(G[e.k], e.x + ox - e.w * 1.5, y + oy - e.w * 2, e.w * 4, e.w * 4); g.globalAlpha = 1;
    }
    g.globalCompositeOperation = 'source-over';
    // a big LED screen on a building, playing abstract cuts (a video studio's city)
    for (const sc of L.screens || []) drawScreen(sc, ox, oy, t, L.depth);
    // crowns: LED strips along the roof line that pulse
    g.globalCompositeOperation = 'lighter';
    for (const c of crowns) if (c.L === L) {
      const a = 0.25 + 0.25 * Math.sin(TAU * (p * 6 + c.ph));
      g.fillStyle = rgba(c.c, a * (L.depth + 0.3) * 1.4); g.fillRect(c.x + ox, c.y + oy, c.w, 2.4 * s * (0.5 + L.depth));
    }
    for (const b of L.beacons || []) if (blink(t, b.ph, 12, 0.18)) { const z = (8 + 10 * L.depth) * s; g.drawImage(G.red, b.x + ox - z / 2, b.y + oy - z / 2, z, z); }
    g.globalCompositeOperation = 'source-over';
    if (L === mid) { g.globalAlpha = 1; g.drawImage(street, -110 * s + cam * 0.8, camY * 0.8); }
  }
  drawTraffic(t, 'near', cam, camY);
  // warm haze over the bottom
  let gr = g.createLinearGradient(0, H * 0.6, 0, H);
  gr.addColorStop(0, 'rgba(60,40,44,0)'); gr.addColorStop(1, 'rgba(60,40,44,0.32)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // colour washes: a teal glow on one side of the skyline and a rose one on the other, trading strength twice a loop
  g.globalCompositeOperation = 'lighter';
  for (const [c, cx0, ph] of [[TEAL, 0.18, 0], [VIOLET, 0.82, 0.5], [ROSE, 0.5, 0.25]]) {
    const k = 0.5 + 0.5 * Math.sin(TAU * (p * 2 + ph)), gx = cx0 * W + cam * 0.4, gy = H * 0.6, rr = H * 0.75;
    const wg = g.createRadialGradient(gx, gy, 0, gx, gy, rr);
    wg.addColorStop(0, rgba(c, 0.07 + 0.07 * k)); wg.addColorStop(1, rgba(c, 0));
    g.fillStyle = wg; g.fillRect(0, 0, W, H);
  }
  // bokeh
  g.globalCompositeOperation = 'lighter';
  for (const b of bokeh) {
    const x = ((b.x + p * b.dx + 2) % 1) * (W + 200 * s) - 100 * s + cam * 1.6, y = b.y * H + Math.sin(TAU * (p * 2 + b.ph)) * 22 * s;
    const a = b.a * (0.55 + 0.45 * Math.sin(TAU * (p * 4 + b.ph))), r = b.r * s;
    g.globalAlpha = a; g.drawImage(D[b.k], x - r, y - r, r * 2, r * 2);
  }
  g.globalAlpha = 1;
  // bloom: the bright lights bleed into the haze
  bg4.globalCompositeOperation = 'copy'; bg4.filter = `contrast(2.4) brightness(0.9) blur(${3 * s}px)`; bg4.drawImage(cv, 0, 0, W / 4, H / 4); bg4.filter = 'none';
  bg16.globalCompositeOperation = 'copy'; bg16.filter = `contrast(2) blur(${4 * s}px)`; bg16.drawImage(cv, 0, 0, W / 12, H / 12); bg16.filter = 'none';
  g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.55; g.drawImage(b4, 0, 0, W, H); g.globalAlpha = 0.6; g.drawImage(b16, 0, 0, W, H); g.globalAlpha = 1;
  // monitor spill from below + vignette
  g.globalCompositeOperation = 'source-over';
  gr = g.createRadialGradient(W * 0.5, H * 0.55, H * 0.3, W * 0.5, H * 0.55, H * 1.05);
  gr.addColorStop(0, 'rgba(8,8,10,0)'); gr.addColorStop(1, 'rgba(8,8,10,0.75)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}

function drawTraffic(t, z, cam, camY) {
  const p = t / LOOP;
  const depth = z === 'far' ? 0.4 : z === 'mid' ? 0.75 : 1.2;
  if (z !== 'far') { // the road deck
    const ys = lanes.filter(l => l.z === z).map(l => l.y);
    const y0 = Math.min(...ys) * H - 8 * s * depth, y1 = Math.max(...ys) * H + 10 * s * depth;
    g.fillStyle = '#0b0a0a'; g.fillRect(0, y0 + camY * depth, W, y1 - y0 + 30 * s * depth);
    g.fillStyle = rgba(z === 'near' ? TEAL : AMBER, 0.16); g.fillRect(0, y0 + camY * depth, W, 1.5 * s * depth);
    g.globalCompositeOperation = 'lighter';
    for (let x = ((cam * depth) % (60 * s * depth)); x < W; x += 60 * s * depth) g.drawImage(G.amber, x - 5 * s * depth, y0 - 14 * s * depth + camY * depth, 10 * s * depth, 10 * s * depth);
    g.globalCompositeOperation = 'source-over';
  }
  g.globalCompositeOperation = 'lighter';
  for (const l of lanes) if (l.z === z) {
    const span = W + 400 * s;
    for (const c of l.cars) {
      const u = (c.u + l.dir * p * c.lap + 10) % 1, x = u * span - 200 * s + cam * depth * 0.6, y = l.y * H + camY * depth;
      const sz = l.size * s * c.b, len = sz * (z === 'far' ? 5 : 11);
      g.globalAlpha = 0.85 * c.b;
      g.drawImage(G[l.col], x - len / 2, y - sz / 2, len, sz);
      g.globalAlpha = 0.9; g.drawImage(G[l.col], x + (l.dir > 0 ? len * 0.3 : -len * 0.3) - sz * 0.6, y - sz * 0.6, sz * 1.2, sz * 1.2);
    }
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}

function drawScreen(sc, ox, oy, t, depth) {
  const p = t / LOOP, shot = (Math.floor(p * 24) + sc.ph) % 12; // a cut every second
  const pal = [[AMBER, AZURE], [TEAL, CREAM], [ROSE, AMBER], [AZURE, TEAL], [CREAM, ROSE], [VIOLET, LAV], [WARM, [40, 60, 90]]][shot % 7];
  const x = sc.x + ox, y = sc.y + oy, k = (p * 24) % 1;
  const gr = g.createLinearGradient(x, y, x + sc.w, y + sc.h);
  gr.addColorStop(0, rgba(pal[0], 0.55)); gr.addColorStop(1, rgba(pal[1], 0.35));
  g.fillStyle = gr; g.fillRect(x, y, sc.w, sc.h);
  // a moving shape inside each shot
  g.fillStyle = rgba(CREAM, 0.35);
  const r = sc.h * (0.18 + 0.1 * Math.sin(k * Math.PI));
  g.beginPath(); g.arc(x + sc.w * (0.2 + 0.6 * k), y + sc.h * (0.55 - 0.1 * ((shot % 3) - 1)), r, 0, TAU); g.fill();
  g.fillStyle = 'rgba(10,10,12,0.5)'; for (let q = 0; q < sc.h; q += 3 * s) g.fillRect(x, y + q, sc.w, 1);
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25;
  g.drawImage(G[NK[shot % 6]], x - sc.w * 0.3, y - sc.h * 0.5, sc.w * 1.6, sc.h * 2);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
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
