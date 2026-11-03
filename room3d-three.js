/* The parts of three.js the Studio room (room3d.js) uses, and nothing else.
   On the live site the build (tools/build.mjs) bundles these from the three package into this one file, served
   from our own domain: no CDN that an ad blocker, Brave's shields, a school or office network or an outage can
   block, no import map (older Safari has none), and about half of three.js left out.
   Opened straight from the source folder (no build), 'three' still comes from the import map in index.html.
   Add a name here when room3d.js starts using a new part of three. */
export { ACESFilmicToneMapping, BoxGeometry, BufferGeometry, CanvasTexture, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Euler, Float32BufferAttribute, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh, Line, LineBasicMaterial, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera, PlaneGeometry, PointLight, Points, PointsMaterial, Quaternion, Raycaster, SRGBColorSpace, Scene, SphereGeometry, Sprite, SpriteMaterial, TorusGeometry, Vector2, Vector3, WebGLRenderer } from 'three';
