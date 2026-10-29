/* Yunsan Studio — our edit room, in the Studio frame.
   A small low-poly bedroom studio built right here in code (no model file to download): a bed, a desk with two
   monitors cutting a timeline, a lamp, shelves, a plant, fairy lights and a window. The light runs through a day
   every 40 seconds: morning sun, golden hour, then the lamp, the screens and the fairy lights take over at night.
   Tap the frame to flip the lamp.

   Kept light on purpose:
   - three.js only loads when the Studio section is about to come on screen, and never on light mode, data saver
     or 2G; those keep the poster (assets/room-poster.webp)
   - about 60 boxes and cylinders, no shadows, no textures but one tiny canvas for the monitors (redrawn 6×/s)
   - draws at most ~30fps (20 on phones), only while the Studio section is the one on screen, never while the page
     glides between sections; ?poster renders one fixed frame for making the poster */

const canvasEl = document.getElementById('room');
const root = document.documentElement;
const lite = () => root.classList.contains('lite');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const conn = navigator.connection;
const slowNet = !!(conn && (conn.saveData || /2g/.test(conn.effectiveType || '')));
const posterMode = /[?&]poster\b/.test(location.search);

function nearView(el) {
  return new Promise((resolve) => {
    const host = el.closest('main > section') || el;
    const check = () => {
      const rect = window.YS && YS.sectionRect ? YS.sectionRect(host) : host.getBoundingClientRect();
      if (rect.top < innerHeight * 1.6) { window.removeEventListener('scroll', check); resolve(); }
    };
    window.addEventListener('scroll', check, { passive: true });
    check();
  });
}

if (canvasEl && !slowNet && (posterMode || !lite())) {
  await nearView(canvasEl);
  if (!lite() || posterMode) {
    try { await build(); } catch (err) { console.warn('The 3D room could not start; keeping the poster.', err); }
  }
}

async function build() {
  const THREE = await import('three');
  const gl = canvasEl;
  const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: !coarse, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: posterMode });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

  /* ---------- the room ---------- */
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

  const WALL = 0xe2b48c, WALL2 = 0xd7a47b, TRIM = 0x8a5a3c, WOOD = 0xb87a4b, WOOD2 = 0xa86c40, DARK = 0x3a2a22;
  // floor: a raised slab of planks, like a diorama
  box(4.3, 0.2, 4.3, 0.05, -0.22, 0.05, 0x6b4630);
  for (let i = 0; i < 7; i++) box(0.6, 0.02, 4.2, -1.8 + i * 0.6, -0.02, 0.05, i % 2 ? WOOD : WOOD2);
  // back wall (z = -2) and left wall (x = -2) with a window hole: z -1.1..0.3, y 0.95..2.15
  box(4.3, 2.8, 0.16, 0.05, 0, -2.08, WALL);
  box(0.16, 0.95, 4.16, -2.08, 0, 0.12, WALL2);
  box(0.16, 0.65, 4.16, -2.08, 2.15, 0.12, WALL2);
  box(0.16, 1.2, 0.84, -2.08, 0.95, -1.58, WALL2);
  box(0.16, 1.2, 1.9, -2.08, 0.95, 1.25, WALL2);
  // skirting
  box(4.1, 0.1, 0.03, 0.05, 0, -1.99, TRIM);
  box(0.03, 0.1, 4.0, -1.99, 0, 0.1, TRIM);

  // the window: sky outside, a sun/moon that crosses it, a frame, a sill and curtains
  const skyMat = glow(0xbfe3ff);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2), skyMat);
  sky.position.set(-2.5, 1.55, -0.4); sky.rotation.y = Math.PI / 2;
  room.add(sky);
  const orbMat = glow(0xfff4d6);
  const orb = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), orbMat);
  orb.rotation.y = Math.PI / 2;
  room.add(orb);
  const hills = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5), glow(0x5c7a4a));
  hills.position.set(-2.45, 1.0, -0.4); hills.rotation.y = Math.PI / 2;
  room.add(hills);
  const FRAME = 0xf3e6d3;
  box(0.06, 0.06, 1.48, -2.0, 0.92, -0.4, FRAME);
  box(0.06, 0.06, 1.48, -2.0, 2.12, -0.4, FRAME);
  box(0.06, 1.26, 0.06, -2.0, 0.92, -1.12, FRAME);
  box(0.06, 1.26, 0.06, -2.0, 0.92, 0.32, FRAME);
  box(0.04, 1.2, 0.04, -2.0, 0.95, -0.4, FRAME);
  box(0.04, 0.04, 1.4, -2.0, 1.52, -0.4, FRAME);
  box(0.22, 0.05, 1.6, -1.93, 0.88, -0.4, FRAME);
  box(0.06, 1.45, 0.34, -1.9, 0.8, -1.35, 0x8fa37a);
  box(0.06, 1.45, 0.34, -1.9, 0.8, 0.55, 0x8fa37a);
  box(0.08, 0.04, 2.3, -1.92, 2.28, -0.4, DARK);
  cyl(0.07, 0.09, 0.12, -1.93, 0.93, 0.05, 0xc2673d, 7);               // a little cactus on the sill
  cyl(0.04, 0.05, 0.16, -1.93, 1.05, 0.05, 0x6f9a5a, 6);

  // the bed, against the back wall on the right
  box(1.55, 0.32, 2.05, 1.12, 0, -0.98, WOOD2);
  box(1.6, 0.95, 0.1, 1.12, 0, -1.96, WOOD);
  box(1.45, 0.2, 1.95, 1.12, 0.32, -0.98, 0xf4eadc);
  box(1.5, 0.13, 1.25, 1.12, 0.44, -0.6, 0xe8913a);                      // the blanket
  box(1.5, 0.05, 0.16, 1.12, 0.55, -1.2, 0xf6c27a);                      // its folded edge
  box(0.55, 0.15, 0.36, 0.8, 0.52, -1.68, 0xfffaf2).rotation.z = 0.06;
  box(0.55, 0.15, 0.36, 1.42, 0.52, -1.68, 0xfde7d0).rotation.z = -0.05;
  // a fox plush on the blanket
  const plush = new THREE.Group();
  plush.position.set(1.35, 0.57, -0.75); plush.rotation.y = -0.6;
  room.add(plush);
  const ORANGE = 0xe0702e;
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), mat(ORANGE)); body.scale.set(1, 0.85, 1.2); body.position.y = 0.1; plush.add(body);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), mat(ORANGE)); head.position.set(0, 0.24, 0.1); plush.add(head);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.09, 4), mat(0xfff3e6)); snout.rotation.x = Math.PI / 2; snout.position.set(0, 0.22, 0.2); plush.add(snout);
  [-1, 1].forEach((s) => { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 4), mat(ORANGE)); ear.position.set(s * 0.055, 0.34, 0.08); plush.add(ear); });
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 5), mat(ORANGE)); tail.rotation.x = -2.1; tail.position.set(0.02, 0.1, -0.2); plush.add(tail);

  // the desk along the back wall on the left, with two monitors, a keyboard and a mug
  box(1.7, 0.06, 0.72, -1.05, 0.74, -1.62, WOOD);
  [[-1.85, -1.95], [-0.25, -1.95], [-1.85, -1.3], [-0.25, -1.3]].forEach(([x, z]) => box(0.06, 0.74, 0.06, x, 0, z, DARK));
  box(0.42, 0.5, 0.6, -0.5, 0.2, -1.62, WOOD2);                          // drawers
  // the monitor picture: a tiny canvas with an editing timeline, scrubbed a few times a second
  const tl = document.createElement('canvas'); tl.width = 128; tl.height = 72;
  const tg = tl.getContext('2d');
  const screenTex = new THREE.CanvasTexture(tl);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.minFilter = THREE.LinearFilter; screenTex.generateMipmaps = false;
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
  const CLIPS = [['#e8913a', 0, 34, 0], ['#d9534f', 36, 22, 0], ['#5aa6d6', 60, 40, 0], ['#e8913a', 102, 26, 0], ['#8fbf6a', 4, 50, 1], ['#b07fd6', 58, 30, 1], ['#f2c14e', 10, 70, 2], ['#f2c14e', 84, 40, 2]];
  function drawScreen(t) {
    tg.fillStyle = '#16110f'; tg.fillRect(0, 0, 128, 72);
    const hue = (t * 12) % 360;                                          // the preview: a slow colour drift, like footage
    const g = tg.createLinearGradient(0, 0, 128, 36);
    g.addColorStop(0, `hsl(${hue}, 55%, 42%)`); g.addColorStop(1, `hsl(${(hue + 60) % 360}, 60%, 28%)`);
    tg.fillStyle = g; tg.fillRect(30, 3, 68, 34);
    tg.fillStyle = 'rgba(255,240,220,.85)'; tg.beginPath(); tg.arc(64 + Math.sin(t * 0.7) * 16, 20, 5, 0, 7); tg.fill();
    tg.fillStyle = '#231a16'; tg.fillRect(0, 40, 128, 32);
    CLIPS.forEach(([c, x, w, row]) => { tg.fillStyle = c; tg.fillRect(x, 43 + row * 9, w, 7); });
    const ph = (t * 14) % 128;
    tg.fillStyle = '#fff'; tg.fillRect(ph, 40, 1.5, 32);
    screenTex.needsUpdate = true;
  }
  drawScreen(0);
  function monitor(x, z, ry, w) {
    const g = new THREE.Group(); g.position.set(x, 0.8, z); g.rotation.y = ry; room.add(g);
    box(0.05, 0.16, 0.05, 0, 0, -0.02, DARK, g);
    box(0.2, 0.015, 0.14, 0, 0, -0.02, DARK, g);
    box(w + 0.04, w * 0.6 + 0.04, 0.035, 0, 0.13, -0.04, 0x1d1714, g);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.56), screenMat);
    scr.position.set(0, 0.15 + w * 0.3, -0.02); g.add(scr);
    return g;
  }
  monitor(-1.32, -1.78, 0.22, 0.58);
  monitor(-0.72, -1.8, -0.18, 0.5);
  box(0.5, 0.025, 0.16, -1.02, 0.8, -1.42, 0x2b211c);
  box(0.07, 0.025, 0.1, -0.66, 0.8, -1.42, 0x2b211c);
  cyl(0.045, 0.04, 0.1, -0.45, 0.8, -1.48, 0xf3e6d3, 8);                 // mug
  // the chair
  const chair = new THREE.Group(); chair.position.set(-1.0, 0, -0.95); chair.rotation.y = 0.35; room.add(chair);
  cyl(0.24, 0.24, 0.03, 0, 0.02, 0, DARK, 5, chair);
  cyl(0.03, 0.03, 0.42, 0, 0.04, 0, DARK, 6, chair);
  box(0.5, 0.08, 0.48, 0, 0.44, 0, 0xc75b3a, chair);
  box(0.48, 0.55, 0.07, 0, 0.55, 0.24, 0xc75b3a, chair).rotation.x = -0.1;

  // the desk lamp (the light it gives comes on at dusk, or with a tap)
  const lampG = new THREE.Group(); lampG.position.set(-1.72, 0.8, -1.82); room.add(lampG);
  cyl(0.08, 0.09, 0.03, 0, 0, 0, DARK, 8, lampG);
  const arm = box(0.025, 0.42, 0.025, 0, 0.02, 0, DARK, lampG); arm.rotation.z = -0.25;
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.16, 8, 1, true), mat(0xe8913a));
  shade.material.side = THREE.DoubleSide;
  shade.position.set(0.14, 0.44, 0.05); shade.rotation.z = -0.5; lampG.add(shade);
  const bulbMat = glow(0x5a4a3a);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), bulbMat);
  bulb.position.set(0.17, 0.39, 0.05); lampG.add(bulb);
  const lampLight = new THREE.PointLight(0xffb066, 0, 5, 1.6);
  lampLight.position.set(-1.5, 1.18, -1.72); room.add(lampLight);

  // a shelf of books above the desk, and two pictures above the bed
  box(1.3, 0.05, 0.26, -1.05, 1.72, -1.88, WOOD2);
  const BOOKS = [0xc75b3a, 0xe8913a, 0x5a7d9a, 0xf2c14e, 0x8fa37a, 0x6b4a8a, 0xd9534f, 0xf3e6d3];
  let bx = -1.62;
  BOOKS.forEach((c, i) => { const h = 0.2 + ((i * 37) % 9) / 60, w = 0.06 + (i % 3) * 0.015; box(w, h, 0.18, bx + w / 2, 1.77, -1.88, c); bx += w + 0.012; });
  cyl(0.06, 0.05, 0.1, -0.55, 1.77, -1.88, 0xc2673d, 7);
  const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), mat(0x6f9a5a)); leaf.position.set(-0.55, 1.95, -1.88); room.add(leaf);
  box(0.62, 0.46, 0.03, 0.75, 1.32, -1.98, 0xf3e6d3);
  box(0.54, 0.38, 0.01, 0.75, 1.36, -1.96, 0x2c3e50);
  box(0.36, 0.08, 0.012, 0.75, 1.5, -1.955, 0xe8913a);
  box(0.42, 0.56, 0.03, 1.48, 1.22, -1.98, 0xf3e6d3);
  box(0.34, 0.48, 0.01, 1.48, 1.26, -1.96, 0x8fa37a);
  // a big plant in the front-left corner and a round rug
  cyl(0.2, 0.15, 0.36, -1.58, 0, 1.45, 0xc2673d, 8);
  [[0, 0.62, 0, 0.26], [0.12, 0.85, 0.06, 0.2], [-0.1, 0.8, -0.05, 0.18], [0.02, 1.02, 0, 0.14]].forEach(([dx, y, dz, r]) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(0x5f8f4e)); m.position.set(-1.58 + dx, y, 1.45 + dz); room.add(m);
  });
  cyl(1.0, 1.0, 0.02, 0.25, 0, 0.55, 0xd99a8b, 16).scale.z = 0.75;
  cyl(0.72, 0.72, 0.022, 0.25, 0, 0.55, 0xf0c3a8, 16).scale.z = 0.75;

  // fairy lights along the top of the back wall and the left wall
  const N = 22, pts = [];
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    if (u < 0.45) { const k = u / 0.45; pts.push([-1.97, 2.48 - Math.sin(k * Math.PI) * 0.16, 1.7 - k * 3.62]); }
    else { const k = (u - 0.45) / 0.55; pts.push([-1.92 + k * 3.84, 2.48 - Math.sin(k * Math.PI) * 0.2, -1.97]); }
  }
  const fairy = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({ toneMapped: false }), N);
  const FAIRY = [0xffcf7a, 0xff9a5a, 0xfff1c8, 0xff7a9a];
  const m4 = new THREE.Matrix4(), fc = new THREE.Color();
  pts.forEach((p, i) => { m4.makeTranslation(p[0], p[1], p[2]); fairy.setMatrixAt(i, m4); fairy.setColorAt(i, fc.setHex(FAIRY[i % 4])); });
  room.add(fairy);
  const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(p[0], p[1] + 0.02, p[2]))), new THREE.LineBasicMaterial({ color: 0x3a2a22 }));
  room.add(wire);
  const fairyLight = new THREE.PointLight(0xffb36b, 0, 4.5, 1.4);
  fairyLight.position.set(0.2, 2.2, -1.4); room.add(fairyLight);

  /* ---------- light through the day ---------- */
  const hemi = new THREE.HemisphereLight(0xffffff, 0x5a3a2a, 1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.target.position.set(0.3, 0, -0.6);
  scene.add(sun, sun.target);
  const screenLight = new THREE.PointLight(0x9ac8ff, 0, 3, 1.5);
  screenLight.position.set(-1.0, 1.15, -1.25); room.add(screenLight);

  // hour, sky, sun colour and strength, sun height, room fill (sky / ground), lamp, fairy lights, screens
  const KEYS = [
    [0,  0x0e1630, 0x8fa8ff, 0.15, -0.3, 0x4a5580, 0x2a1d14, 0.42, 1, 1, 1],
    [5,  0x1b2347, 0x9fb0ff, 0.2, -0.1, 0x55608a, 0x2a1d14, 0.45, 1, 0.8, 1],
    [6.5, 0xf2a37a, 0xffc59a, 1.0, 0.15, 0xffd2b0, 0x4a3426, 0.8, 0.4, 0.2, 0.6],
    [9,  0xa8d8ff, 0xfff1dc, 2.2, 0.55, 0xfff3e2, 0x6b4a36, 1.25, 0, 0, 0.35],
    [13, 0x8ccaff, 0xffffff, 2.6, 0.9, 0xffffff, 0x6b4a36, 1.4, 0, 0, 0.3],
    [16.5, 0xffc785, 0xffcf8a, 2.4, 0.45, 0xffe6c8, 0x6b4430, 1.15, 0, 0, 0.35],
    [18.5, 0xff8a52, 0xff8d4a, 1.7, 0.15, 0xffb48a, 0x5a3424, 0.85, 0.5, 0.4, 0.6],
    [20, 0x5a3a6a, 0xc89cff, 0.4, -0.05, 0x8a6aa0, 0x3a2418, 0.5, 1, 1, 1],
    [22, 0x141c3a, 0x8fa8ff, 0.2, -0.25, 0x4e5888, 0x2a1d14, 0.45, 1, 1, 1],
    [24, 0x0e1630, 0x8fa8ff, 0.15, -0.3, 0x4a5580, 0x2a1d14, 0.42, 1, 1, 1],
  ];
  const ca = new THREE.Color(), cb = new THREE.Color();
  function mix(i, a, b, k, out) { return out.copy(ca.setHex(a[i])).lerp(cb.setHex(b[i]), k); }
  const PHASES = [[5, 'Late night'], [8, 'Early light'], [12, 'Morning'], [16, 'Afternoon'], [19, 'Golden hour'], [21, 'Dusk'], [24, 'Late night']];
  let lampManual = null, lampAuto = false, lampLevel = 0;
  function setHour(h, dt, t) {
    let i = 0; while (KEYS[i + 1][0] <= h) i++;
    const a = KEYS[i], b = KEYS[i + 1], k = (h - a[0]) / (b[0] - a[0]), lerp = (n) => a[n] + (b[n] - a[n]) * k;
    mix(1, a, b, k, skyMat.color);
    mix(2, a, b, k, sun.color); sun.intensity = lerp(3);
    // the sun (or moon) shines in through the window, lower in the morning and evening
    const day = (h - 6) / 13, el = lerp(4);
    sun.position.set(-6, 1.6 + el * 4, -0.4 + (day - 0.5) * 3);
    const up = h >= 6 && h < 19.5, p = up ? (h - 6) / 13.5 : ((h - 19.5 + 24) % 24) / 10.5;     // the sun by day, the moon by night
    orb.position.set(-2.4, 1.0 + Math.sin(p * Math.PI) * 1.0, -1.05 + p * 1.3);
    orbMat.color.setHex(up ? 0xfff4d6 : 0xe6ecff);
    mix(5, a, b, k, hemi.color); mix(6, a, b, k, hemi.groundColor); hemi.intensity = lerp(7);
    // the lamp follows the light outside, unless someone flipped it; it eases on and off
    const auto = lerp(8) > 0.5;
    if (auto !== lampAuto) { lampAuto = auto; lampManual = null; }
    const want = lampManual === null ? auto : lampManual;
    lampLevel += ((want ? 1 : 0) - lampLevel) * Math.min(1, dt * 6);
    lampLight.intensity = lampLevel * 2.6;
    bulbMat.color.setHex(0x5a4a3a).lerp(cb.setHex(0xfff0c8), lampLevel);
    const f = lerp(9);
    fairyLight.intensity = f * 1.4;
    for (let n = 0; n < N; n++) {
      const tw = reduced ? 1 : 0.65 + 0.35 * Math.sin(t * 2.2 + n * 1.7);
      fairy.setColorAt(n, fc.setHex(FAIRY[n % 4]).multiplyScalar(0.12 + 0.95 * f * tw));
    }
    fairy.instanceColor.needsUpdate = true;
    screenLight.intensity = lerp(10) * (0.85 + (reduced ? 0 : Math.sin(t * 3.1) * 0.1 + Math.sin(t * 7.3) * 0.05)) * 1.3;
    screenLight.color.setHSL(((t * 12) % 360) / 360, 0.35, 0.72);
  }

  /* ---------- the camera: a fixed three-quarter view that leans a little toward the pointer ---------- */
  const LOOK = new THREE.Vector3(0, 0.9, -0.1);
  function resize() {
    const r = gl.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2, Math.sqrt(1.6e6 / Math.max(1, r.width * r.height)));
    renderer.setPixelRatio(dpr);
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / Math.max(1, r.height);
    camera.fov = camera.aspect < 0.9 ? 40 : 32;
    camera.updateProjectionMatrix();
    rect = r;
    dirty = true;
  }
  let rect = null, dirty = true;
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

  // a tap flips the lamp
  gl.addEventListener('click', () => {
    lampManual = !(lampManual === null ? lampAuto : lampManual);
    if (window.YS && YS.sfx) YS.sfx('tick');
    dirty = true; wake();
  });

  /* ---------- run ---------- */
  const DAY = 40, START = 16.6;                       // seconds per day; we open on golden hour
  const timeEl = document.getElementById('room-time'), phaseEl = document.getElementById('room-phase');
  let hour = START, last = performance.now(), lastDraw = 0, lastScreen = 0, lastHud = '', visible = true, running = false, t = 0;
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
  }
  function frame(now) {
    if (!running) return;
    if (!onScreen()) { running = false; renderer.setAnimationLoop(null); return; }
    if ((window.YS && YS.gliding) || now - lastDraw < (lite() ? 48 : coarse ? 48 : 32)) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now; lastDraw = now;
    t += dt;
    if (!reduced) hour = (hour + dt * 24 / DAY) % 24;
    const k = 1 - Math.exp(-dt * 3);
    cx += (px - cx) * k; cy += (py - cy) * k;
    if (now - lastScreen > 160) { lastScreen = now; drawScreen(t); }
    setHour(hour, dt, t); place(t); hud();
    renderer.render(scene, camera);
  }
  function wake() {
    if (running || !onScreen()) return;
    running = true; last = performance.now();
    renderer.setAnimationLoop(frame);
  }
  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('ys:section', wake);

  resize();
  if (posterMode) hour = 21.5;                         // the poster: lamp, screens and fairy lights on
  lampLevel = 0; setHour(hour, 10, 0); place(0); hud(); renderer.render(scene, camera);
  gl.classList.add('is-live');
  if (!posterMode) wake();
  window.YS = window.YS || {};
  YS.room = { setHour: (h) => { hour = h; setHour(h, 10, t); place(t); hud(); renderer.render(scene, camera); }, wake };
}
