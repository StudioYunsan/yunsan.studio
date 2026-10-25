/* Yunsan Studio — your Blender cat.
   Export from Blender: File → Export → glTF 2.0 (.glb), cat facing the Front view (Numpad 1),
   save as assets/cat.glb. If that file exists, it replaces the procedural cat in the About
   viewport and turns to follow the cursor the same way. If it doesn't, nothing here runs. */

const MODEL_URL = './assets/cat.glb';
const canvasEl = document.getElementById('cat');

// wait until the Studio section is about to come on screen: three.js is ~600KB of work we don't need at startup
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
const lite = () => document.documentElement.classList.contains('lite');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (canvasEl) await nearView(canvasEl);
// fetch the cat while three.js downloads, instead of one after the other; no file, no three.js
const catBytes = canvasEl && !lite() ? fetch(MODEL_URL).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null) : null;
if (catBytes && await catBytes) {
  try {
    const [THREE, { GLTFLoader }] = await Promise.all([import('three'), import('three/addons/loaders/GLTFLoader.js')]);
    const loader = new GLTFLoader();
    const gltf = await loader.parseAsync(await catBytes, './assets/');

    const holder = canvasEl.parentNode;
    const gl = document.createElement('canvas');
    gl.setAttribute('role', 'img');
    gl.setAttribute('aria-label', canvasEl.getAttribute('aria-label') || 'Yunsan cat');
    gl.className = 'is-live cat-gl';
    gl.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    holder.insertBefore(gl, canvasEl);
    if (window.YS && window.YS.cat) window.YS.cat.stop();
    canvasEl.remove();
    const file = document.getElementById('hud-file');
    if (file) file.textContent = 'cat.glb';
    // the crew switch (main.js) swaps the model through YS.cat.setMascot: assets/<name>.glb.
    // The rest of the crew preloads in idle time once the cat is up, so a pick is usually instant;
    // if it isn't there yet, the viewport shows a loading state until it is.
    let paused = false, pop = 0, popV = 0, want = 'cat', busyT = 0;
    const models = { cat: gltf.scene }, pending = {};
    const fig = holder.closest('.viewport');
    window.YS = window.YS || {};
    window.YS.cat = { start() { paused = false; }, stop() { paused = true; }, setMascot };
    function load(name) {
      return pending[name] || (pending[name] = loader.loadAsync('./assets/' + name + '.glb')
        .then((g) => (models[name] = g.scene))
        .catch((e) => { delete pending[name]; throw e; }));
    }
    function busy(name) {
      clearTimeout(busyT);
      if (fig) fig.classList.toggle('is-loading', !!name);
      if (name) { gl.setAttribute('aria-busy', 'true'); if (file) file.textContent = 'Loading ' + name + '.glb…'; }
      else gl.removeAttribute('aria-busy');
    }
    async function setMascot(name) {
      want = name;
      if (!models[name]) {
        busyT = setTimeout(() => { if (want === name) busy(name); }, 120);   // no flash when it's nearly there
        try { await load(name); } catch (e) {
          console.warn(name + '.glb could not be loaded', e);
          if (want === name) { busy(null); if (file) file.textContent = 'Couldn’t load ' + name + '.glb'; }
          return;
        }
      }
      if (want !== name) return;
      busy(null);
      if (file) file.textContent = name + '.glb';
      show(models[name]);
      if (!reduced) popV = 5;
    }

    const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.5 : 2));   // phones: 1.5 is sharp enough
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);

    scene.add(new THREE.HemisphereLight(0xfff1dc, 0x2a211e, 1.4));
    const key = new THREE.DirectionalLight(0xffe2b8, 2.2);
    key.position.set(-2, 3, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xf0a53a, 1.2);
    rim.position.set(3, 1, -2);
    scene.add(rim);

    // Centre each model and scale it to a 2-unit box so any export size works.
    const pivot = new THREE.Group();
    let fit = 1;
    function show(model) {
      if (!model.userData.fit) {
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        model.position.sub(box.getCenter(new THREE.Vector3()));
        model.userData.fit = 2 / Math.max(size.x, size.y, size.z);
      }
      pivot.clear();
      pivot.add(model);
      fit = model.userData.fit;
      pivot.scale.setScalar(fit);
    }
    show(models.cat);
    scene.add(pivot);
    camera.position.set(0, 0.1, 5.2);
    camera.lookAt(0, 0, 0);

    // picked before this finished loading
    const picked = document.querySelector('.mascots [aria-pressed="true"]');
    if (picked && picked.dataset.mascot !== 'cat') { setMascot(picked.dataset.mascot); if (file) file.textContent = picked.dataset.mascot + '.glb'; }

    // warm the rest of the crew as soon as the page has a breather: ~30KB each (skipped on Save-Data / 2G)
    const conn = navigator.connection;
    if (!(conn && (conn.saveData || /2g/.test(conn.effectiveType || '')))) {
      (window.requestIdleCallback || setTimeout)(() => ['panda', 'rabbit', 'fox'].forEach((n) => load(n).catch(() => {})), { timeout: 600 });
    }

    const mixer = gltf.animations.length ? new THREE.AnimationMixer(gltf.scene) : null;
    if (mixer) gltf.animations.forEach((clip) => mixer.clipAction(clip).play());

    function resize() {
      const r = gl.getBoundingClientRect();
      renderer.setSize(r.width, r.height, false);
      camera.aspect = r.width / Math.max(1, r.height);
      camera.updateProjectionMatrix();
    }
    new ResizeObserver(resize).observe(gl);
    resize();

    let pointer = null, lastMove = -1e9, yaw = 0, pitch = 0, visible = true, lastDraw = 0;
    const coarse = matchMedia('(pointer: coarse)').matches;
    addEventListener('pointermove', (e) => { pointer = [e.clientX, e.clientY]; lastMove = performance.now(); }, { passive: true });
    new IntersectionObserver((en) => { visible = en[0].isIntersecting; }).observe(gl);
    const hud = document.getElementById('hud-rot');
    const clock = new THREE.Clock();

    renderer.setAnimationLoop(() => {
      if (!visible || paused || gl.closest('.buried') || (window.YS && YS.gliding)) return;
      if (performance.now() - lastDraw < (lite() ? 48 : coarse ? 30 : 0)) return;   // ~20fps in light mode, ~30fps on phones
      lastDraw = performance.now();
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;
      let ty, tp;
      if (!pointer || performance.now() - lastMove > 3500) {
        ty = reduced ? 0 : Math.sin(t * 0.35) * 0.3;
        tp = reduced ? 0 : Math.sin(t * 0.5 + 1) * 0.08;
      } else {
        const r = gl.getBoundingClientRect();
        ty = 0.58 * Math.tanh(((pointer[0] - (r.left + r.width / 2)) / (innerWidth * 0.5)) * 1.7);
        tp = 0.34 * Math.tanh(((pointer[1] - (r.top + r.height * 0.45)) / (innerHeight * 0.5)) * 1.7);
      }
      const k = 1 - Math.exp(-dt * 7);
      yaw += (ty - yaw) * k;
      pitch += (tp - pitch) * k;
      pivot.rotation.set(pitch, yaw, -yaw * 0.16, 'YXZ');
      popV += (-pop * 160 - popV * 10) * dt; pop += popV * dt;   // springy pop when the mascot is swapped
      pivot.scale.setScalar(fit * (1 + pop * 0.1));
      if (mixer) mixer.update(dt);
      renderer.render(scene, camera);
      if (hud) hud.textContent = 'Yaw ' + (yaw * 57.3).toFixed(1) + '° / Pitch ' + (pitch * 57.3).toFixed(1) + '°';
    });
  } catch (err) {
    console.warn('cat.glb could not be loaded; keeping the built-in cat.', err);
  }
}
