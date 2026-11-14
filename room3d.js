/* Yunsan Studio — our edit studio, in the Studio frame.
   A small low-poly editing studio built right here in code (no model file to download): a long desk with an
   ultrawide cutting a timeline, a scopes screen and a vertical screen playing a short, a mic, a sofa with the studio
   cat asleep on it, a pinboard of storyboards, a camera on a tripod, a neon sign, a floor lamp, fairy lights and a
   window onto the city. The light runs through a day every 36 seconds: first coffee, full sun, golden hour, then
   the neon, the lamp, the screens and the city windows take over at night.

   The play is meant to be found, so it shows itself:
   - when the room opens the day runs as a quick time-lapse, morning to night
   - a sun/moon switch and a day timeline you can scrub sit in the frame's bottom bar
   - glowing dots sit on the things you can poke: the window skips ahead, the lamp and the neon switch, the screens
     export (confetti), the cat wakes up, the camera flashes

   Kept light on purpose:
   - the poster (assets/room-poster.webp, the same room held still) shows first; three.js only loads when the
     visitor presses "Step inside" on it (warmed up when they point at the frame)
   - about 140 boxes and cylinders sharing a handful of flat materials, no shadows, one small canvas atlas for the
     three screens (redrawn 6×/s) and two tiny ones for the neon and the city
   - draws at most ~30fps (20 on phones), only while the Studio section is the one on screen, never while the page
     glides between sections; the dots move with transforms only, from sizes cached by a ResizeObserver
   - ?poster renders one fixed frame for making the poster */

const canvasEl = document.getElementById('room');
const root = document.documentElement;
const lite = () => root.classList.contains('lite');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const conn = navigator.connection;
const slowNet = !!(conn && (conn.saveData || /2g/.test(conn.effectiveType || '')));
const posterMode = /[?&]poster\b/.test(location.search);
const posterDay = /[?&]poster=day\b/.test(location.search);
const corp = () => root.getAttribute('data-theme') === 'corporate';
// Corporate gets the room by day (a lit poster, and the first time-lapse stops at golden hour) instead of a dark night scene
const posterImg = canvasEl && canvasEl.parentElement.querySelector('.fallback');
function syncPoster() {
  if (!posterImg) return;
  const want = corp() ? './assets/room-poster-day.webp' : './assets/room-poster.webp';
  if (posterImg.getAttribute('src') !== want) posterImg.setAttribute('src', want);
  posterImg.alt = corp() ? 'Our cosy edit studio on a sunny afternoon' : 'Our cosy edit studio at night, the neon sign and the lamp on';
}
syncPoster();
document.addEventListener('ys:theme', syncPoster);

// The live room starts when a visitor asks for it (2026-11-13). Running it as soon as Studio came on screen made
// that screen one of the slowest on weaker computers (three.js, a WebGL canvas and a 30 fps loop), so the poster,
// the same room held still, now shows first with a "Step inside" button on it. ?poster still renders straight away.
if (canvasEl && posterMode) {
  try { await build(); } catch (err) { console.warn('The 3D studio could not start; keeping the poster.', err); }
} else if (canvasEl && 'WebGLRenderingContext' in window) {
  const go = document.createElement('button');
  go.type = 'button';
  go.className = 'rf-go mono';
  go.innerHTML = '<span class="rf-go-i" aria-hidden="true"></span><span class="rf-go-t">Step inside</span>';
  go.setAttribute('aria-label', 'Step inside: start the live 3D studio');
  canvasEl.parentElement.appendChild(go);
  let tries = 0;
  const start = async () => {
    if (go.disabled) return;
    go.disabled = true; go.classList.add('is-loading');
    go.querySelector('.rf-go-t').textContent = 'Opening the studio';
    try { await build(true); go.remove(); }
    catch (err) {
      console.warn('The 3D studio could not start; keeping the poster.', err);
      go.classList.remove('is-loading'); go.disabled = ++tries >= 2;
      go.querySelector('.rf-go-t').textContent = tries >= 2 ? '3D not available here' : 'Try again';
    }
  };
  go.addEventListener('click', start);
  // (warm the download up when the visitor points at the frame, so the room opens quicker on the click)
  canvasEl.parentElement.addEventListener('pointerenter', () => { if (!slowNet) import('./room3d-three.js').catch(() => {}); }, { once: true });
}

async function build(asked = false) {
  const THREE = await import('./room3d-three.js');
  const gl = canvasEl;
  const frameEl = gl.closest('.room-frame');
  const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: !coarse, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: posterMode });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

  /* ---------- helpers ---------- */
  const mats = {};
  const mat = (hex) => mats[hex] || (mats[hex] = new THREE.MeshLambertMaterial({ color: hex, flatShading: true }));
  const glow = (hex) => new THREE.MeshBasicMaterial({ color: hex, toneMapped: false });
  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const room = new THREE.Group();
  scene.add(room);
  // a box by its bottom-centre (x, y, z) and size (w, h, d)
  function box(w, h, d, x, y, z, m, parent = room) {
    const mesh = new THREE.Mesh(BOX, typeof m === 'number' ? mat(m) : m);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y + h / 2, z);
    parent.add(mesh);
    return mesh;
  }
  function cyl(rt, rb, h, x, y, z, m, seg = 8, parent = room) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof m === 'number' ? mat(m) : m);
    mesh.position.set(x, y + h / 2, z);
    parent.add(mesh);
    return mesh;
  }
  function blob(r, x, y, z, m, parent = room, detail = 0) {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), typeof m === 'number' ? mat(m) : m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  // a soft round dot, for steam, stars and confetti glints
  const dotTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  })();

  const WALL = 0xe2b48c, WALL2 = 0xd7a47b, TRIM = 0x8a5a3c, WOOD = 0xb87a4b, WOOD2 = 0xa86c40, DARK = 0x3a2a22, INK = 0x1d1714;
  const CREAM = 0xf3e6d3, AMBER = 0xe8913a, RUST = 0xc75b3a, SAGE = 0x8fa37a, LEAF = 0x5f8f4e;

  /* ---------- the shell: floor, two walls, a window ---------- */
  box(4.3, 0.2, 4.3, 0.05, -0.22, 0.05, 0x6b4630);
  for (let i = 0; i < 7; i++) box(0.6, 0.02, 4.2, -1.8 + i * 0.6, -0.02, 0.05, i % 2 ? WOOD : WOOD2);
  box(4.3, 2.8, 0.16, 0.05, 0, -2.08, WALL);
  // left wall (x = -2) with a window hole: z -1.1..0.3, y 0.95..2.15
  box(0.16, 0.95, 4.16, -2.08, 0, 0.12, WALL2);
  box(0.16, 0.65, 4.16, -2.08, 2.15, 0.12, WALL2);
  box(0.16, 1.2, 0.84, -2.08, 0.95, -1.58, WALL2);
  box(0.16, 1.2, 1.9, -2.08, 0.95, 1.25, WALL2);
  box(4.1, 0.1, 0.03, 0.05, 0, -1.99, TRIM);
  box(0.03, 0.1, 4.0, -1.99, 0, 0.1, TRIM);

  // outside: the sky, stars, a sun/moon that crosses it, and the city, whose windows light up at night
  const skyMat = glow(0xbfe3ff);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), skyMat);
  sky.position.set(-2.7, 1.55, -0.4); sky.rotation.y = Math.PI / 2;
  room.add(sky);
  const starGeo = new THREE.BufferGeometry();
  const starPts = [];
  for (let i = 0; i < 26; i++) starPts.push(-2.66, 1.45 + ((i * 53) % 37) / 50, -1.25 + ((i * 71) % 97) / 56);
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPts, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xfff6e0, size: 0.035, map: dotTex, transparent: true, depthWrite: false, opacity: 0, toneMapped: false });
  room.add(new THREE.Points(starGeo, starMat));
  const orbMat = glow(0xfff4d6);
  const orb = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), orbMat);
  orb.rotation.y = Math.PI / 2;
  room.add(orb);
  // the city: a strip of towers (tinted by the light) and a second strip of lit windows that fades in after dusk
  const city = document.createElement('canvas'); city.width = 256; city.height = 64;
  const lights = document.createElement('canvas'); lights.width = 256; lights.height = 64;
  {
    const cg = city.getContext('2d'), lg = lights.getContext('2d');
    let x = 0, n = 0;
    while (x < 256) {
      const w = 14 + ((n * 37) % 18), h = 18 + ((n * 53) % 40);
      cg.fillStyle = n % 2 ? '#fff' : '#e8e8e8'; cg.fillRect(x, 64 - h, w - 2, h);
      for (let yy = 64 - h + 4; yy < 62; yy += 6) for (let xx = x + 3; xx < x + w - 5; xx += 5) {
        if ((xx * 7 + yy * 13 + n) % 5 < 2) { lg.fillStyle = (xx + yy) % 3 ? '#ffd27a' : '#ffefc4'; lg.fillRect(xx, yy, 2, 3); }
      }
      x += w; n++;
    }
  }
  const cityTex = new THREE.CanvasTexture(city), lightsTex = new THREE.CanvasTexture(lights);
  cityTex.colorSpace = lightsTex.colorSpace = THREE.SRGBColorSpace;
  const cityMat = new THREE.MeshBasicMaterial({ map: cityTex, transparent: true, toneMapped: false, color: 0x7d8fa6 });
  const cityLightsMat = new THREE.MeshBasicMaterial({ map: lightsTex, transparent: true, toneMapped: false, opacity: 0, depthWrite: false });
  [[cityMat, -2.6], [cityLightsMat, -2.59]].forEach(([m, x]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), m);
    p.position.set(x, 1.24, -0.4); p.rotation.y = Math.PI / 2; room.add(p);
  });
  box(0.02, 0.3, 2.4, -2.58, 0.92, -0.4, 0x3b3442);                       // the street below, always in shade
  box(0.06, 0.06, 1.48, -2.0, 0.92, -0.4, CREAM);
  box(0.06, 0.06, 1.48, -2.0, 2.12, -0.4, CREAM);
  box(0.06, 1.26, 0.06, -2.0, 0.92, -1.12, CREAM);
  box(0.06, 1.26, 0.06, -2.0, 0.92, 0.32, CREAM);
  box(0.04, 1.2, 0.04, -2.0, 0.95, -0.4, CREAM);
  box(0.22, 0.05, 1.6, -1.93, 0.88, -0.4, CREAM);
  // blinds pulled half up, and a cactus on the sill
  for (let i = 0; i < 5; i++) box(0.05, 0.035, 1.4, -1.96, 1.82 + i * 0.065, -0.4, 0xf6efe4);
  box(0.08, 0.04, 1.56, -1.95, 2.14, -0.4, DARK);
  cyl(0.07, 0.09, 0.12, -1.93, 0.93, -0.95, 0xc2673d, 7);
  cyl(0.04, 0.05, 0.16, -1.93, 1.05, -0.95, 0x6f9a5a, 6);

  /* ---------- the edit desk along the back wall ---------- */
  box(2.45, 0.06, 0.7, -0.68, 0.74, -1.63, WOOD);
  [[-1.86, -1.92], [0.5, -1.92], [-1.86, -1.34], [0.5, -1.34]].forEach(([x, z]) => box(0.06, 0.74, 0.06, x, 0, z, DARK));
  box(0.46, 0.58, 0.62, 0.22, 0.14, -1.63, WOOD2);                         // drawers
  box(0.42, 0.02, 0.01, 0.22, 0.52, -1.31, TRIM);
  box(0.42, 0.02, 0.01, 0.22, 0.3, -1.31, TRIM);
  // the screens: one 256×144 canvas atlas, redrawn a few times a second
  const atlas = document.createElement('canvas'); atlas.width = 256; atlas.height = 144;
  const ag = atlas.getContext('2d');
  const screenTex = new THREE.CanvasTexture(atlas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.minFilter = THREE.LinearFilter; screenTex.generateMipmaps = false;
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
  // a plane that shows one region (x, y, w, h in atlas pixels) of the atlas
  function screenPlane(w, h, rx, ry, rw, rh) {
    const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv;
    const u0 = rx / 256, u1 = (rx + rw) / 256, v0 = 1 - (ry + rh) / 144, v1 = 1 - ry / 144;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
    return new THREE.Mesh(geo, screenMat);
  }
  const CLIPS = [['#e8913a', 0, 40, 0], ['#d9534f', 42, 26, 0], ['#5aa6d6', 70, 46, 0], ['#e8913a', 118, 30, 0], ['#f2c14e', 150, 26, 0],
    ['#8fbf6a', 6, 58, 1], ['#b07fd6', 68, 36, 1], ['#8fbf6a', 108, 52, 1], ['#f2c14e', 12, 80, 2], ['#f2c14e', 98, 62, 2]];
  let exportAt = -1;                                           // when the screens started an export (t), or -1
  function drawScreens(t) {
    // the ultrawide: preview on top, a timeline under it, at 0,0 176×80
    ag.fillStyle = '#16110f'; ag.fillRect(0, 0, 176, 80);
    const hue = (t * 12) % 360;
    const g = ag.createLinearGradient(0, 0, 176, 40);
    g.addColorStop(0, `hsl(${hue}, 55%, 42%)`); g.addColorStop(1, `hsl(${(hue + 60) % 360}, 60%, 28%)`);
    ag.fillStyle = g; ag.fillRect(48, 3, 80, 38);
    ag.fillStyle = 'rgba(255,240,220,.85)'; ag.beginPath(); ag.arc(88 + Math.sin(t * 0.7) * 20, 22, 6, 0, 7); ag.fill();
    ag.fillStyle = '#2a201b'; ag.fillRect(4, 6, 38, 30); ag.fillRect(134, 6, 38, 30);
    ag.fillStyle = '#231a16'; ag.fillRect(0, 44, 176, 36);
    CLIPS.forEach(([c, x, w, row]) => { ag.fillStyle = c; ag.fillRect(x, 47 + row * 10, w, 8); });
    const ph = (t * 16) % 176;
    ag.fillStyle = '#fff'; ag.fillRect(ph, 44, 1.5, 36);
    // an export: a progress bar, then a big tick
    if (exportAt >= 0) {
      const k = (t - exportAt) / 1.6;
      ag.fillStyle = 'rgba(12,10,9,.82)'; ag.fillRect(0, 0, 176, 80);
      ag.font = 'bold 13px system-ui, sans-serif'; ag.textAlign = 'center';
      if (k < 1) {
        ag.fillStyle = '#f3e6d3'; ag.fillText('EXPORTING ' + Math.floor(k * 100) + '%', 88, 34);
        ag.fillStyle = '#3a2a22'; ag.fillRect(28, 44, 120, 8);
        ag.fillStyle = '#e8913a'; ag.fillRect(28, 44, 120 * k, 8);
      } else {
        ag.fillStyle = '#8fdc6a'; ag.font = 'bold 15px system-ui, sans-serif'; ag.fillText('EXPORTED ✓', 88, 44);
      }
    }
    // the vertical screen: a short, at 180,0 44×80
    ag.fillStyle = '#0f0c0b'; ag.fillRect(180, 0, 44, 80);
    const sg = ag.createLinearGradient(0, 0, 0, 80);
    sg.addColorStop(0, `hsl(${(hue + 180) % 360}, 50%, 45%)`); sg.addColorStop(1, `hsl(${(hue + 230) % 360}, 55%, 25%)`);
    ag.fillStyle = sg; ag.fillRect(182, 4, 40, 64);
    ag.fillStyle = '#ffe9c7'; ag.fillRect(186, 52, 26, 3); ag.fillRect(186, 58, 18, 3);
    ag.fillStyle = '#e8913a'; ag.fillRect(182, 72, 40 * ((t * 0.25) % 1), 3);
    // the left screen: scopes, at 0,84 96×54
    ag.fillStyle = '#100d0c'; ag.fillRect(0, 84, 96, 54);
    ['#d9534f', '#8fbf6a', '#5aa6d6'].forEach((c, i) => {
      ag.strokeStyle = c; ag.lineWidth = 1.2; ag.beginPath();
      for (let x = 0; x <= 44; x += 4) { const y = 128 - (14 + 10 * Math.sin(x * 0.2 + t * (1 + i * 0.3) + i)) - i * 3; x ? ag.lineTo(4 + x, y) : ag.moveTo(4 + x, y); }
      ag.stroke();
    });
    ag.strokeStyle = 'rgba(243,230,211,.35)'; ag.beginPath(); ag.arc(72, 111, 18, 0, 7); ag.stroke();
    ag.fillStyle = '#e8913a'; ag.beginPath(); ag.arc(72 + Math.cos(t * 0.6) * 7, 111 + Math.sin(t * 0.6) * 5, 2.5, 0, 7); ag.fill();
    screenTex.needsUpdate = true;
  }
  drawScreens(0);
  function monitor(x, z, ry, w, h, region, standH = 0.16) {
    const g = new THREE.Group(); g.position.set(x, 0.8, z); g.rotation.y = ry; room.add(g);
    box(0.05, standH, 0.05, 0, 0, -0.03, DARK, g);
    box(0.22, 0.015, 0.15, 0, 0, -0.02, DARK, g);
    box(w + 0.04, h + 0.04, 0.035, 0, standH - 0.02, -0.05, INK, g);
    const scr = screenPlane(w, h, ...region);
    scr.position.set(0, standH + h / 2, -0.03); g.add(scr);
    return g;
  }
  const mainMon = monitor(-0.85, -1.8, 0.04, 0.84, 0.38, [0, 0, 176, 80]);
  monitor(-1.62, -1.72, 0.5, 0.42, 0.24, [0, 84, 96, 54]);
  monitor(-0.02, -1.74, -0.35, 0.21, 0.38, [180, 0, 44, 80], 0.12);
  // speakers, keyboard, mouse, a jog wheel, a mug, a mic on a boom arm, headphones on a stand
  [-1.36, -0.3].forEach((x) => { box(0.12, 0.2, 0.13, x, 0.8, -1.74, INK); cyl(0.035, 0.035, 0.01, x, 0.9, -1.67, 0x5a4a3a, 10).rotation.x = Math.PI / 2; });
  box(0.48, 0.025, 0.15, -0.88, 0.8, -1.42, 0x2b211c);
  box(0.06, 0.025, 0.09, -0.52, 0.8, -1.42, 0x2b211c);
  cyl(0.06, 0.06, 0.03, -1.25, 0.8, -1.44, 0x2b211c, 10);
  cyl(0.035, 0.035, 0.012, -1.25, 0.83, -1.44, AMBER, 10);
  const mug = new THREE.Group(); mug.position.set(-0.32, 0.8, -1.42); room.add(mug);
  cyl(0.045, 0.04, 0.1, 0, 0, 0, CREAM, 10, mug);
  cyl(0.04, 0.04, 0.005, 0, 0.098, 0, 0x4a2a1a, 10, mug);
  const steam = [];
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0 }));
    s.scale.setScalar(0.06); mug.add(s); steam.push(s);
  }
  // the mic: a clamp, two arm pieces and the mic, leaning in over the keyboard
  box(0.05, 0.08, 0.05, 0.42, 0.8, -1.9, DARK);
  const arm1 = box(0.025, 0.42, 0.025, 0.42, 0.86, -1.9, DARK); arm1.rotation.z = 0.5; arm1.position.set(0.32, 1.04, -1.9);
  const arm2 = box(0.025, 0.36, 0.025, 0.2, 1.2, -1.72, DARK); arm2.rotation.x = 0.9; arm2.position.set(0.2, 1.17, -1.75);
  cyl(0.035, 0.035, 0.13, 0.2, 1.0, -1.58, 0x2b211c, 10).rotation.x = 0.35;
  // headphones on a stand
  cyl(0.05, 0.06, 0.01, -1.85, 0.8, -1.4, DARK, 8).position.x = -1.75;
  box(0.02, 0.24, 0.02, -1.75, 0.81, -1.4, DARK);
  const hp = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.014, 4, 12, Math.PI), mat(RUST));
  hp.position.set(-1.75, 1.0, -1.4); hp.rotation.y = Math.PI / 2; room.add(hp);
  [-1, 1].forEach((s) => box(0.05, 0.08, 0.04, -1.75, 0.94, -1.4 + s * 0.08, INK));
  // the chair, its back to us
  const chair = new THREE.Group(); chair.position.set(-0.85, 0, -0.92); chair.rotation.y = 0.12; room.add(chair);
  for (let i = 0; i < 5; i++) { const leg = box(0.26, 0.03, 0.04, 0, 0.03, 0, DARK, chair); leg.rotation.y = (i / 5) * Math.PI * 2; leg.position.set(Math.cos(i * 1.257) * 0.12, 0.045, -Math.sin(i * 1.257) * 0.12); }
  cyl(0.03, 0.03, 0.4, 0, 0.05, 0, DARK, 6, chair);
  box(0.5, 0.08, 0.48, 0, 0.44, 0, RUST, chair);
  box(0.48, 0.62, 0.07, 0, 0.55, 0.24, RUST, chair).rotation.x = -0.1;
  box(0.3, 0.12, 0.08, 0, 1.08, 0.26, RUST, chair).rotation.x = -0.1;

  // the neon sign above the desk: our name in amber, which buzzes on at dusk (or with a tap)
  const neonC = document.createElement('canvas'); neonC.width = 512; neonC.height = 128;
  const neonTex = new THREE.CanvasTexture(neonC); neonTex.colorSpace = THREE.SRGBColorSpace;
  function drawNeon() {
    const g = neonC.getContext('2d');
    g.clearRect(0, 0, 512, 128);
    const font = document.fonts && document.fonts.check('100px Borg') ? '100px Borg' : 'bold 92px system-ui, sans-serif';
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#ff9a3a'; g.shadowBlur = 30; g.fillStyle = '#ffd59a';
    g.fillText('YUNSAN', 256, 68); g.shadowBlur = 8; g.fillText('YUNSAN', 256, 68);
    neonTex.needsUpdate = true;
  }
  drawNeon();
  if (document.fonts) document.fonts.load('100px Borg').then(drawNeon, () => {});
  const neonMat = new THREE.MeshBasicMaterial({ map: neonTex, transparent: true, toneMapped: false, depthWrite: false, color: 0x3a2a22 });
  const neon = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.34), neonMat);
  neon.position.set(-0.85, 1.72, -1.97); room.add(neon);
  box(1.24, 0.3, 0.02, -0.85, 1.57, -1.995, 0x2b211c);                    // its backboard
  const neonLight = new THREE.PointLight(0xff8a3a, 0, 3.2, 1.6);
  neonLight.position.set(-0.85, 1.7, -1.6); room.add(neonLight);

  /* ---------- the sofa corner, with the studio cat ---------- */
  const SOFA = 0x7a8f6a, SOFA2 = 0x6b7f5c;
  box(1.35, 0.26, 0.72, 1.36, 0.06, -1.6, SOFA2);
  box(1.35, 0.52, 0.2, 1.36, 0.06, -1.92, SOFA);
  [0.74, 1.98].forEach((x) => box(0.16, 0.42, 0.72, x, 0.06, -1.6, SOFA));
  box(0.56, 0.1, 0.56, 1.08, 0.32, -1.56, 0x86a075); box(0.56, 0.1, 0.56, 1.66, 0.32, -1.56, 0x86a075);
  [[0.86, -0.93], [1.86, -0.93], [0.86, -1.94], [1.86, -1.94]].forEach(([x, z]) => box(0.05, 0.06, 0.05, x, 0, z, DARK));
  box(0.36, 0.3, 0.12, 1.78, 0.42, -1.76, AMBER).rotation.z = -0.15;      // cushions
  box(0.32, 0.28, 0.11, 0.98, 0.42, -1.78, CREAM).rotation.z = 0.12;
  box(0.5, 0.03, 0.58, 1.66, 0.42, -1.5, 0xe0a878).rotation.y = 0.1;       // a throw

  // the cat, curled up asleep; a tap wakes it for a few seconds
  const cat = new THREE.Group(); cat.position.set(1.35, 0.44, -1.48); cat.rotation.y = -0.85; cat.scale.setScalar(1.35); room.add(cat);
  const FUR = AMBER, BELLY = 0xfbe1bf;
  const catBody = blob(0.16, 0, 0.07, 0, FUR, cat, 1); catBody.scale.set(1.35, 0.62, 1.05);
  const catHead = new THREE.Group(); catHead.position.set(0.17, 0.08, 0.06); cat.add(catHead);
  blob(0.095, 0, 0, 0, FUR, catHead, 1);
  blob(0.05, 0.06, -0.03, 0, BELLY, catHead).scale.set(0.9, 0.7, 1.2);
  [-1, 1].forEach((s) => { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 4), mat(FUR)); ear.position.set(0.0, 0.085, s * 0.05); ear.rotation.x = s * 0.25; catHead.add(ear); });
  const eyeShut = new THREE.MeshBasicMaterial({ color: 0x2b1a12 });
  const eyeOpen = new THREE.MeshBasicMaterial({ color: 0xffc04a, toneMapped: false });
  const eyes = [-1, 1].map((s) => { const e = box(0.012, 0.008, 0.03, 0.088, 0.008, s * 0.035, eyeShut, catHead); return e; });
  const tailC = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 4, 10, Math.PI * 1.1), mat(FUR));
  tailC.rotation.x = Math.PI / 2; tailC.rotation.z = 1.2; tailC.position.set(-0.02, 0.03, 0); cat.add(tailC);
  // Zzz while it sleeps
  const zC = document.createElement('canvas'); zC.width = zC.height = 64;
  { const g = zC.getContext('2d'); g.font = 'bold 54px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff3dc'; g.strokeStyle = '#3a2a22'; g.lineWidth = 6; g.strokeText('z', 32, 34); g.fillText('z', 32, 34); }
  const zTex = new THREE.CanvasTexture(zC); zTex.colorSpace = THREE.SRGBColorSpace;
  const zzz = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex, transparent: true, depthWrite: false, toneMapped: false })); room.add(s); return s; });
  // and a little 'mrrp!' when it's woken
  const bC = document.createElement('canvas'); bC.width = 128; bC.height = 64;
  { const g = bC.getContext('2d'); g.fillStyle = '#fff3dc'; g.beginPath(); if (g.roundRect) g.roundRect(4, 4, 120, 44, 20); else g.rect(4, 4, 120, 44); g.fill(); g.beginPath(); g.moveTo(30, 46); g.lineTo(22, 62); g.lineTo(46, 46); g.fill();
    g.fillStyle = '#3a2a22'; g.font = 'bold 28px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('mrrp!', 64, 27); }
  const bTex = new THREE.CanvasTexture(bC); bTex.colorSpace = THREE.SRGBColorSpace;
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bTex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, opacity: 0 }));
  bubble.center.set(0.15, 0); room.add(bubble);
  const catHome = cat.position.clone();
  let catAwakeAt = -1;

  // the pinboard of storyboard cards above the sofa, and a shelf with a clapper, an award and a camera
  box(1.1, 0.68, 0.03, 1.36, 1.0, -1.985, 0xc69a6a);
  box(1.16, 0.74, 0.02, 1.36, 0.97, -1.995, TRIM);
  const CARDS = [CREAM, 0xfbe1bf, CREAM, 0xf6c27a, CREAM, 0xfbe1bf, CREAM, 0xe0a878];
  CARDS.forEach((c, i) => {
    const x = 0.98 + (i % 4) * 0.25, y = 1.39 - Math.floor(i / 4) * 0.3;
    const card = box(0.2, 0.14, 0.01, x, y - 0.07, -1.965, c); card.rotation.z = ((i * 37) % 7 - 3) * 0.02;
    box(0.14, 0.06, 0.004, x, y - 0.06, -1.958, [0x5aa6d6, AMBER, 0x8fbf6a, RUST][i % 4]);
    cyl(0.012, 0.012, 0.01, x, y + 0.04, -1.95, 0xd9534f, 6).rotation.x = Math.PI / 2;
  });
  box(1.1, 0.04, 0.24, 1.36, 1.86, -1.88, WOOD2);
  // clapper
  box(0.2, 0.14, 0.03, 0.98, 1.9, -1.86, INK);
  box(0.21, 0.035, 0.03, 0.98, 2.04, -1.86, CREAM).rotation.z = 0.25;
  // award
  cyl(0.05, 0.06, 0.03, 1.3, 1.9, -1.86, 0x5a4a3a, 8);
  cyl(0.012, 0.012, 0.1, 1.3, 1.93, -1.86, 0xf2c14e, 6);
  blob(0.045, 1.3, 2.06, -1.86, 0xf2c14e);
  // books
  let bx = 1.5;
  [RUST, 0x5a7d9a, 0xf2c14e, SAGE, 0x6b4a8a].forEach((c, i) => { const h = 0.18 + ((i * 37) % 9) / 60, w = 0.055 + (i % 3) * 0.012; box(w, h, 0.16, bx + w / 2, 1.9, -1.88, c); bx += w + 0.01; });

  // the floor lamp beside the sofa (it comes on at dusk, or with a tap)
  cyl(0.13, 0.15, 0.03, 2.06, 0, -0.78, DARK, 10);
  cyl(0.018, 0.018, 1.45, 2.06, 0.03, -0.78, DARK, 6);
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.24, 10, 1, true), new THREE.MeshLambertMaterial({ color: 0xf6c27a, flatShading: true, side: THREE.DoubleSide }));
  lampShade.position.set(2.06, 1.56, -0.78); room.add(lampShade);
  const bulbMat = glow(0x5a4a3a);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), bulbMat);
  bulb.position.set(2.06, 1.5, -0.78); room.add(bulb);
  const lampLight = new THREE.PointLight(0xffb066, 0, 5, 1.5);
  lampLight.position.set(1.9, 1.45, -0.85); room.add(lampLight);

  // a side table with a plant, a big plant in the front-left corner, and a rug
  cyl(0.18, 0.18, 0.03, 0.38, 0.42, -0.95, WOOD, 12);
  cyl(0.02, 0.02, 0.42, 0.38, 0, -0.95, DARK, 6);
  cyl(0.06, 0.05, 0.09, 0.38, 0.45, -0.95, 0xc2673d, 7);
  blob(0.08, 0.38, 0.6, -0.95, LEAF);
  cyl(0.2, 0.15, 0.36, -1.62, 0, 1.55, 0xc2673d, 8);
  [[0, 0.62, 0, 0.26], [0.12, 0.85, 0.06, 0.2], [-0.1, 0.8, -0.05, 0.18], [0.02, 1.02, 0, 0.14]].forEach(([dx, y, dz, r]) => blob(r, -1.62 + dx, y, 1.55 + dz, LEAF));
  cyl(1.05, 1.05, 0.02, 0.35, 0, 0.1, 0xd99a8b, 16).scale.z = 0.72;
  cyl(0.76, 0.76, 0.022, 0.35, 0, 0.1, 0xf0c3a8, 16).scale.z = 0.72;

  // the camera on a tripod, pointed at the sofa (a tap fires its flash)
  const tri = new THREE.Group(); tri.position.set(-0.75, 0, 1.15); tri.rotation.y = 0.5; room.add(tri);
  [0, 2.1, 4.2].forEach((a) => { const leg = box(0.022, 0.92, 0.022, Math.sin(a) * 0.15, 0, Math.cos(a) * 0.15, DARK, tri); leg.rotation.set(Math.cos(a) * -0.17, 0, Math.sin(a) * 0.17); });
  box(0.12, 0.05, 0.12, 0, 0.88, 0, DARK, tri);
  const camBody = box(0.24, 0.16, 0.14, 0, 0.93, 0, INK, tri);
  const lens = cyl(0.055, 0.06, 0.12, 0, 0.96, 0, 0x2b211c, 10, tri); lens.rotation.x = Math.PI / 2; lens.position.set(0, 1.01, -0.12);
  const flashMat = glow(0x5a4a3a);
  box(0.06, 0.04, 0.03, 0.07, 1.09, -0.05, flashMat, tri);
  const recMat = glow(0xd9534f);
  blob(0.014, -0.09, 1.07, -0.075, recMat, tri);
  const camHit = box(0.34, 1.16, 0.34, 0, 0, 0, glow(0), tri); camHit.visible = false;   // an easy target for a click
  const flashLight = new THREE.PointLight(0xfff6e8, 0, 6, 1.2);
  flashLight.position.set(-0.4, 1.3, 0.6); room.add(flashLight);
  let flashAt = -1;

  // fairy lights along the top of both walls
  const N = 24, pts = [];
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    if (u < 0.42) { const k = u / 0.42; pts.push([-1.97, 2.5 - Math.sin(k * Math.PI) * 0.14, 1.7 - k * 3.62]); }
    else { const k = (u - 0.42) / 0.58; pts.push([-1.92 + k * 3.84, 2.5 - Math.sin(k * Math.PI * 2) * 0.1, -1.97]); }
  }
  const fairy = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({ toneMapped: false }), N);
  const FAIRY = [0xffcf7a, 0xff9a5a, 0xfff1c8, 0xff7a9a];
  const m4 = new THREE.Matrix4(), fc = new THREE.Color();
  pts.forEach((p, i) => { m4.makeTranslation(p[0], p[1], p[2]); fairy.setMatrixAt(i, m4); fairy.setColorAt(i, fc.setHex(FAIRY[i % 4])); });
  room.add(fairy);
  room.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(p[0], p[1] + 0.02, p[2]))), new THREE.LineBasicMaterial({ color: 0x3a2a22 })));
  const fairyLight = new THREE.PointLight(0xffb36b, 0, 4.5, 1.4);
  fairyLight.position.set(0.4, 2.2, -1.4); room.add(fairyLight);

  // confetti for a finished export: one instanced mesh, parked out of sight until it's needed
  const CN = 64;
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.085), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), CN);
  const CC = [0xe8913a, 0xf2c14e, 0xd9534f, 0x8fbf6a, 0x5aa6d6, 0xfff1c8];
  const conf = [];
  for (let i = 0; i < CN; i++) { confetti.setColorAt(i, fc.setHex(CC[i % CC.length])); conf.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: Math.random() * 6 }); }
  confetti.visible = false; confetti.frustumCulled = false; room.add(confetti);
  let confAt = -1;
  const q = new THREE.Quaternion(), e3 = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  function burst() {
    const o = new THREE.Vector3(); mainMon.getWorldPosition(o); o.y += 0.35; o.z += 0.12;
    conf.forEach((c) => { c.p.copy(o); c.v.set((Math.random() - 0.5) * 3, 2 + Math.random() * 1.8, 0.6 + Math.random() * 1.6); });
    confAt = t; confetti.visible = true;
  }

  /* ---------- fewer draw calls: everything that never moves is merged, one mesh per colour ---------- */
  {
    const shared = new Set(Object.values(mats)), skip = new Set(), byMat = new Map(), v = new THREE.Vector3();
    cat.traverse((o) => skip.add(o));
    room.updateMatrixWorld(true);
    room.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !skip.has(o) && shared.has(o.material)) { if (!byMat.has(o.material)) byMat.set(o.material, []); byMat.get(o.material).push(o); } });
    byMat.forEach((list, m) => {
      if (list.length < 2) return;
      const pos = [], idx = [];
      let base = 0;
      list.forEach((o) => {
        const g = o.geometry, pa = g.attributes.position;
        for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); }
        if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + base);
        else for (let i = 0; i < pa.count; i++) idx.push(i + base);
        base += pa.count;
        o.parent.remove(o);
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx); geo.computeVertexNormals();
      room.add(new THREE.Mesh(geo, m));
    });
  }

  /* ---------- light through the day ---------- */
  const hemi = new THREE.HemisphereLight(0xffffff, 0x5a3a2a, 1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.target.position.set(0.3, 0, -0.6);
  scene.add(sun, sun.target);
  const screenLight = new THREE.PointLight(0x9ac8ff, 0, 3, 1.5);
  screenLight.position.set(-0.85, 1.15, -1.2); room.add(screenLight);

  // hour, sky, sun colour, sun strength, sun height, room fill (sky / ground / strength), lights on (lamp & neon),
  // fairy lights, screens, city (0 dusk-lit … 1 night), stars
  const KEYS = [
    [0,  0x0b1230, 0x8fa8ff, 0.12, -0.3, 0x3e4878, 0x22170f, 0.3, 1, 1, 1, 1, 1],
    [5,  0x1b2347, 0x9fb0ff, 0.18, -0.1, 0x4c5788, 0x22170f, 0.34, 1, 0.8, 1, 0.8, 0.7],
    [6.5, 0xf2a37a, 0xffc59a, 1.0, 0.15, 0xffd2b0, 0x4a3426, 0.8, 0.4, 0.2, 0.6, 0.2, 0],
    [9,  0xa8d8ff, 0xfff1dc, 2.3, 0.55, 0xfff3e2, 0x6b4a36, 1.3, 0, 0, 0.35, 0, 0],
    [13, 0x8ccaff, 0xffffff, 2.7, 0.9, 0xffffff, 0x6b4a36, 1.45, 0, 0, 0.3, 0, 0],
    [16.5, 0xffc785, 0xffcf8a, 2.5, 0.45, 0xffe6c8, 0x6b4430, 1.2, 0, 0, 0.35, 0, 0],
    [18.5, 0xff7a3e, 0xff8d4a, 1.9, 0.12, 0xffb48a, 0x5a3424, 0.85, 0.5, 0.4, 0.6, 0.3, 0],
    [20, 0x553468, 0xc89cff, 0.35, -0.05, 0x7a5a95, 0x2e1d14, 0.45, 1, 1, 1, 0.8, 0.3],
    [22, 0x121a3a, 0x8fa8ff, 0.16, -0.25, 0x444e80, 0x22170f, 0.32, 1, 1, 1, 1, 1],
    [24, 0x0b1230, 0x8fa8ff, 0.12, -0.3, 0x3e4878, 0x22170f, 0.3, 1, 1, 1, 1, 1],
  ];
  const ca = new THREE.Color(), cb = new THREE.Color();
  function mix(i, a, b, k, out) { return out.copy(ca.setHex(a[i])).lerp(cb.setHex(b[i]), k); }
  const PHASES = [[5, 'Late night'], [8, 'First coffee'], [12, 'Morning'], [16, 'Afternoon'], [19, 'Golden hour'], [21, 'Dusk'], [24, 'Late night']];
  const isDay = (h) => h >= 6.5 && h < 19.5;
  let lampManual = null, neonManual = null, lightsAuto = false, lampLevel = 0, neonLevel = 0, nightK = 1;
  function setHour(h, dt, t) {
    let i = 0; while (KEYS[i + 1][0] <= h) i++;
    const a = KEYS[i], b = KEYS[i + 1], k = (h - a[0]) / (b[0] - a[0]), lerp = (n) => a[n] + (b[n] - a[n]) * k;
    mix(1, a, b, k, skyMat.color);
    mix(2, a, b, k, sun.color); sun.intensity = lerp(3);
    const day = (h - 6) / 13, el = lerp(4);
    sun.position.set(-6, 1.6 + el * 4, -0.4 + (day - 0.5) * 3);
    const up = h >= 6 && h < 19.5, p = up ? (h - 6) / 13.5 : ((h - 19.5 + 24) % 24) / 10.5;
    orb.position.set(-2.62, 1.3 + Math.sin(p * Math.PI) * 0.85, -1.05 + p * 1.3);
    orbMat.color.setHex(up ? 0xfff4d6 : 0xe6ecff);
    mix(5, a, b, k, hemi.color); mix(6, a, b, k, hemi.groundColor); hemi.intensity = lerp(7);
    // the lamp and the neon follow the light outside, unless someone flipped them; they ease on and off
    const auto = lerp(8) > 0.5;
    if (auto !== lightsAuto) { lightsAuto = auto; lampManual = null; neonManual = null; }
    const ease = Math.min(1, dt * 6);
    lampLevel += (((lampManual === null ? auto : lampManual) ? 1 : 0) - lampLevel) * ease;
    lampLight.intensity = lampLevel * 3;
    bulbMat.color.setHex(0x5a4a3a).lerp(cb.setHex(0xfff0c8), lampLevel);
    lampShade.material.emissive.setHex(0xff9a3a).multiplyScalar(lampLevel * 0.55);
    // the neon buzzes as it comes on
    const neonWant = (neonManual === null ? auto : neonManual) ? 1 : 0;
    neonLevel += (neonWant - neonLevel) * Math.min(1, dt * 4);
    const buzz = neonWant && neonLevel < 0.9 && !reduced ? (Math.sin(t * 61) > 0.2 ? 1 : 0.25) : 1;
    const nl = neonLevel * buzz;
    neonMat.color.setHex(0x3a2a22).lerp(cb.setHex(0xffffff), nl);
    neonLight.intensity = nl * 2.2;
    const f = lerp(9);
    fairyLight.intensity = f * 1.3;
    for (let n = 0; n < N; n++) {
      const tw = reduced ? 1 : 0.65 + 0.35 * Math.sin(t * 2.2 + n * 1.7);
      fairy.setColorAt(n, fc.setHex(FAIRY[n % 4]).multiplyScalar(0.12 + 0.95 * f * tw));
    }
    fairy.instanceColor.needsUpdate = true;
    screenLight.intensity = lerp(10) * (0.85 + (reduced ? 0 : Math.sin(t * 3.1) * 0.1 + Math.sin(t * 7.3) * 0.05)) * 1.4;
    screenLight.color.setHSL(((t * 12) % 360) / 360, 0.35, 0.72);
    nightK = lerp(11);
    cityMat.color.copy(skyMat.color).lerp(ca.setHex(0x2a2440), 0.55 + nightK * 0.3);
    cityLightsMat.opacity = nightK;
    starMat.opacity = lerp(12);
    // first coffee: the mug steams in the morning
    const morning = h > 6 && h < 11.5 ? Math.sin(((h - 6) / 5.5) * Math.PI) : 0;
    steam.forEach((s, n) => {
      const u = (t * 0.45 + n / 3) % 1;
      s.position.set(Math.sin(t * 1.3 + n * 2) * 0.02, 0.12 + u * 0.22, 0);
      s.material.opacity = morning * (1 - u) * 0.55;
      s.scale.setScalar(0.04 + u * 0.06);
    });
  }

  /* ---------- the playful bits ---------- */
  function wakeCat() { if (catAwakeAt < 0 || t - catAwakeAt > 3.5) catAwakeAt = t; }
  function animateCat() {
    const awake = catAwakeAt >= 0 && t - catAwakeAt < 4;
    const u = awake ? t - catAwakeAt : 0;
    // it pops up, looks at you, stretches, then curls back
    const up = awake ? Math.min(1, u * 4) * Math.min(1, (4 - u) * 2) : 0;
    cat.position.y = catHome.y + (awake && u < 0.5 ? Math.sin((u / 0.5) * Math.PI) * 0.25 : 0);
    catHead.position.set(0.17 + up * 0.04, 0.08 + up * 0.1, 0.06);
    catHead.rotation.z = up * 0.35 + (awake ? Math.sin(u * 5) * 0.08 * up : Math.sin(t * 0.9) * 0.03);
    catBody.scale.y = 0.62 + up * 0.18 + (awake ? 0 : Math.sin(t * 1.6) * 0.03);
    eyes.forEach((e) => { e.material = up > 0.4 ? eyeOpen : eyeShut; e.scale.set(0.012, up > 0.4 ? 0.03 : 0.008, up > 0.4 ? 0.022 : 0.03); });
    tailC.rotation.z = 1.2 + (awake ? Math.sin(u * 9) * 0.35 : Math.sin(t * 0.7) * 0.08);
    // Zzz drift up from its head while it sleeps
    const head = catHead.getWorldPosition(tmpV);
    zzz.forEach((s, n) => {
      const k = (t * 0.35 + n / 3) % 1;
      s.position.set(head.x + 0.06 + k * 0.12, head.y + 0.08 + k * 0.4, head.z + Math.sin(k * 6 + n) * 0.04);
      s.scale.setScalar(0.07 + k * 0.08);
      s.material.opacity = awake ? 0 : Math.sin(k * Math.PI) * 0.95;
    });
    const pop = awake ? Math.min(1, u * 6) * Math.min(1, (2.4 - u) * 4) : 0;
    bubble.material.opacity = Math.max(0, pop);
    bubble.position.set(head.x + 0.05, head.y + 0.12, head.z);
    bubble.scale.set(0.52, 0.26, 1).multiplyScalar(0.6 + 0.4 * Math.max(0, pop));
  }
  const tmpV = new THREE.Vector3();
  function animateConfetti(dt) {
    if (confAt < 0) return;
    const age = t - confAt;
    if (age > 2.6) { confAt = -1; confetti.visible = false; return; }
    conf.forEach((c, i) => {
      c.v.y -= dt * 3.6; c.v.multiplyScalar(1 - dt * 0.9);
      c.p.addScaledVector(c.v, dt);
      if (c.p.y < 0.02) { c.p.y = 0.02; c.v.set(0, 0, 0); }
      c.r += dt * 8;
      q.setFromEuler(e3.set(c.r, c.r * 0.7, 0));
      m4.compose(c.p, q, one); confetti.setMatrixAt(i, m4);
    });
    confetti.instanceMatrix.needsUpdate = true;
  }

  /* ---------- the camera: a fixed three-quarter view that leans a little toward the pointer ---------- */
  const LOOK = new THREE.Vector3(0, 0.9, -0.1);
  let rect = null, dirty = true, W = 1, H = 1;
  function resize() {
    const r = gl.getBoundingClientRect();
    W = r.width; H = r.height;
    const dpr = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2, Math.sqrt(1.6e6 / Math.max(1, r.width * r.height)));
    renderer.setPixelRatio(dpr);
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / Math.max(1, r.height);
    camera.fov = camera.aspect < 0.9 ? 40 : 32;
    camera.updateProjectionMatrix();
    rect = r;
    dirty = true;
  }
  let px = 0, py = 0, cx = 0, cy = 0;
  addEventListener('pointermove', (e) => {
    if (!rect || coarse) return;
    px = Math.max(-1, Math.min(1, (e.clientX - (rect.left + rect.width / 2)) / (rect.width * 0.8)));
    py = Math.max(-1, Math.min(1, (e.clientY - (rect.top + rect.height / 2)) / (rect.height * 0.8)));
  }, { passive: true });
  addEventListener('scroll', () => { rect = null; }, { passive: true });
  const ro = new ResizeObserver(resize); ro.observe(gl);
  gl.addEventListener('pointerenter', () => { rect = gl.getBoundingClientRect(); });
  function place(t) {
    const sway = reduced ? 0 : Math.sin(t * 0.25) * 0.05;
    const a = 0.72 + cx * 0.16 + sway, R = camera.aspect < 0.9 ? 12.5 : 10.8;
    camera.position.set(Math.sin(a) * R + LOOK.x, 5.0 - cy * 0.6, Math.cos(a) * R + LOOK.z);
    camera.lookAt(LOOK);
  }

  /* ---------- time: the auto clock, the first-view time-lapse, the switch and the scrubber ---------- */
  const DAY = 36, START = 8;                            // seconds per day; the first view sweeps 8:00 → 21:30
  let hour = START, sweep = null, holdUntil = 0, seen = false;
  // run the clock forward to an hour over a few seconds (a time-lapse), always forward so it reads as time passing
  function sweepTo(to, secs) {
    const from = hour, dist = ((to - from) % 24 + 24) % 24 || 24;
    sweep = { from, dist, at: t, secs: reduced ? 0.01 : secs };
    wake();
  }
  function stepSweep() {
    if (!sweep) return;
    const k = Math.min(1, (t - sweep.at) / sweep.secs), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    hour = (sweep.from + sweep.dist * e) % 24;
    if (k >= 1) { sweep = null; holdUntil = t + 6; }
  }

  const ui = buildUI();
  function act(id) {
    if (window.YS && YS.sfx) YS.sfx(id === 'screens' ? 'chime' : 'tick');
    played(id);
    if (id === 'lamp') lampManual = !(lampManual === null ? lightsAuto : lampManual);
    else if (id === 'neon') neonManual = !(neonManual === null ? lightsAuto : neonManual);
    else if (id === 'window') sweepTo((Math.floor(hour / 6) + 1) * 6 + 1.5, 1.8);
    else if (id === 'cat') wakeCat();
    else if (id === 'screens') { exportAt = t; setTimeout(() => { burst(); }, 1600); setTimeout(() => { exportAt = -1; }, 3600); }
    else if (id === 'camera') { flashAt = t; if (frameEl) { frameEl.classList.remove('rf-flashing'); void frameEl.offsetWidth; frameEl.classList.add('rf-flashing'); } }
    wake();
  }
  function played(id) {
    if (frameEl) frameEl.classList.add('rf-played');
    const dot = ui.spots[id];
    if (dot) dot.el.classList.add('done');
  }

  // what you can tap: a dot over each thing, and the same thing in the scene takes a click
  function buildUI() {
    const SPOTS = [
      ['window', 'Skip ahead a few hours', new THREE.Vector3(-1.98, 1.6, -0.4)],
      ['neon', 'Switch the neon', new THREE.Vector3(-0.2, 1.84, -1.95)],
      ['screens', 'Export the edit', new THREE.Vector3(-0.46, 1.32, -1.76)],
      ['cat', 'Wake the cat', new THREE.Vector3(1.28, 1.0, -1.42)],
      ['lamp', 'Switch the lamp', new THREE.Vector3(2.06, 1.74, -0.78)],
      ['camera', 'Take a photo', new THREE.Vector3(-0.75, 1.3, 1.15)],
    ];
    const layer = frameEl && frameEl.querySelector('.rf-spots');
    const spots = {};
    SPOTS.forEach(([id, label, at]) => {
      let el = null;
      if (layer) {
        el = document.createElement('button');
        el.type = 'button'; el.className = 'rf-spot'; el.dataset.spot = id;
        el.setAttribute('aria-label', label);
        el.innerHTML = '<i aria-hidden="true"></i><span class="mono">' + label + '</span>';
        el.addEventListener('click', (e) => { e.stopPropagation(); act(id); });
        layer.appendChild(el);
      }
      spots[id] = { el, at };
    });
    // the bottom bar: a sun/moon switch and the day as a timeline you can scrub
    const flip = frameEl && frameEl.querySelector('.rf-flip');
    const scrub = frameEl && frameEl.querySelector('.rf-scrub');
    if (flip) flip.addEventListener('click', () => { played('flip'); sweepTo(isDay(hour) ? 22 : 9.5, 2.2); if (window.YS && YS.sfx) YS.sfx('tick'); });
    if (scrub) {
      scrub.addEventListener('input', () => { played('scrub'); sweep = null; hour = +scrub.value % 24; holdUntil = t + 8; wake(); });
      scrub.addEventListener('pointerdown', () => { holdUntil = Infinity; });
      const let_go = () => { holdUntil = t + 6; };
      scrub.addEventListener('pointerup', let_go); scrub.addEventListener('pointercancel', let_go); scrub.addEventListener('change', let_go);
    }
    return { spots, flip, scrub };
  }
  // the dots follow their things on screen (transforms only, from the cached size)
  const pv = new THREE.Vector3();
  function placeSpots() {
    for (const id in ui.spots) {
      const s = ui.spots[id];
      if (!s.el) continue;
      pv.copy(s.at).project(camera);
      s.el.style.transform = `translate(${((pv.x + 1) / 2 * W).toFixed(1)}px, ${((1 - pv.y) / 2 * H).toFixed(1)}px)`;
    }
  }
  // a click in the scene: whichever thing it lands on
  const ray = new THREE.Raycaster(), nv = new THREE.Vector2();
  const HITS = [[neon, 'neon'], [mainMon, 'screens'], [cat, 'cat'], [lampShade, 'lamp'], [bulb, 'lamp'], [tri, 'camera'], [sky, 'window']];
  gl.addEventListener('click', (e) => {
    const r = gl.getBoundingClientRect();
    nv.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(nv, camera);
    const hit = ray.intersectObjects(HITS.map((h) => h[0]), true)[0];
    if (!hit) { if (frameEl) { frameEl.classList.remove('rf-nudge'); void frameEl.offsetWidth; frameEl.classList.add('rf-nudge'); } return; }
    let o = hit.object;
    while (o && !HITS.some((h) => h[0] === o)) o = o.parent;
    const found = HITS.find((h) => h[0] === o);
    if (found) act(found[1]);
  });

  /* ---------- run ---------- */
  const timeEl = document.getElementById('room-time'), phaseEl = document.getElementById('room-phase');
  let last = performance.now(), lastDraw = 0, lastScreen = 0, lastHud = '', visible = true, running = false, t = 0;
  const host = gl.closest('main > section');
  new IntersectionObserver((en) => { visible = en[en.length - 1].isIntersecting; if (visible) wake(); }).observe(gl);
  function onScreen() {
    if (!visible || document.hidden || gl.closest('.buried')) return false;
    if (window.YS && YS.sections && YS.currentIndex && host) return YS.sections[YS.currentIndex()] === host;
    return true;
  }
  function hud() {
    const hh = Math.floor(hour) % 24, mm = Math.floor((hour % 1) * 6) * 10;
    const s = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
    if (s === lastHud) return;
    lastHud = s;
    if (timeEl) timeEl.textContent = s;
    if (phaseEl) phaseEl.textContent = PHASES.find((p) => hour % 24 < p[0])[1];
    if (ui.scrub && document.activeElement !== ui.scrub) ui.scrub.value = hour.toFixed(1);
    const day = isDay(hour);
    if (frameEl && frameEl.classList.contains('is-day') !== day) {
      frameEl.classList.toggle('is-day', day);
      if (ui.flip) ui.flip.setAttribute('aria-label', day ? 'Switch to night' : 'Switch to day');
    }
  }
  function frame(now) {
    if (!running) return;
    if (!onScreen()) { running = false; renderer.setAnimationLoop(null); return; }
    if ((window.YS && YS.gliding) || now - lastDraw < (lite() ? 48 : coarse ? 48 : 32)) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now; lastDraw = now;
    t += dt;
    // the first time we're seen, the day runs as a time-lapse so the trick shows itself
    if (!seen) { seen = true; if (!reduced && !posterMode) sweepTo(corp() ? 16.5 : 21.5, corp() ? 4.5 : 5.5); }
    if (sweep) stepSweep();
    else if (!reduced && t > holdUntil) hour = (hour + dt * 24 / DAY) % 24;
    const k = 1 - Math.exp(-dt * 3);
    cx += (px - cx) * k; cy += (py - cy) * k;
    if (now - lastScreen > 160) { lastScreen = now; drawScreens(t); }
    setHour(hour, dt, t); animateCat(); animateConfetti(dt);
    if (flashAt >= 0) { const a = t - flashAt; flashLight.intensity = a < 0.5 ? (1 - a / 0.5) * 14 : 0; flashMat.color.setHex(a < 0.3 ? 0xffffff : 0x5a4a3a); if (a > 0.5) flashAt = -1; }
    recMat.color.setHex(Math.sin(t * 4) > 0 ? 0xff4a3a : 0x5a2a22);
    place(t); hud(); placeSpots();
    renderer.render(scene, camera);
  }
  let gone = false;     // handed back to the poster for good (light mode, below)
  function wake() {
    if (gone || running || !onScreen()) return;
    running = true; last = performance.now();
    renderer.setAnimationLoop(frame);
  }
  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('ys:section', wake);

  resize();
  if (posterMode) hour = posterDay ? 14 : 21.5;         // the poster: neon, lamp, screens and fairy lights on (?poster=day: full sun)
  else if (reduced && corp()) hour = 14;
  setHour(hour, 10, 0); animateCat(); place(0); hud(); placeSpots(); renderer.render(scene, camera);
  gl.classList.add('is-live');
  if (frameEl) frameEl.classList.add('is-live');
  // the graphics driver can take the 3D away (a GPU reset, too many WebGL pages open, a laptop switching
  // graphics chips): the canvas would go black, so the poster comes back instead, and the room returns if the
  // browser hands the context back
  gl.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    running = false; renderer.setAnimationLoop(null);
    gl.classList.remove('is-live'); if (frameEl) frameEl.classList.remove('is-live');
  });
  // light mode switching on mid-visit means main.js saw frames dropping: the poster takes over from the live room
  // (the same picture, held still), and the GPU memory goes back to the browser
  document.addEventListener('ys:lite', () => {
    if (posterMode || asked) return;     // (a visitor who pressed Step inside keeps the room they asked for)
    running = false; renderer.setAnimationLoop(null);
    gl.classList.remove('is-live'); if (frameEl) frameEl.classList.remove('is-live');
    if (timeEl) timeEl.textContent = corp() ? '14:00' : '21:30';     // what the poster shows
    if (phaseEl) phaseEl.textContent = corp() ? 'Afternoon' : 'Late night';
    gone = true; renderer.dispose(); renderer.forceContextLoss();
  }, { once: true });
  gl.addEventListener('webglcontextrestored', () => {
    if (gone) return;
    gl.classList.add('is-live'); if (frameEl) frameEl.classList.add('is-live');
    renderer.render(scene, camera); wake();
  });
  if (!posterMode) wake();
  // switching theme while the room is up runs the clock to that theme's hour
  document.addEventListener('ys:theme', () => { if (seen) sweepTo(corp() ? 16.5 : 21.5, 3); });
  window.YS = window.YS || {};
  YS.room = { setHour: (h) => { sweep = null; hour = h; holdUntil = t + 8; setHour(h, 10, t); animateCat(); place(t); hud(); placeSpots(); renderer.render(scene, camera); }, act, wake };
}
