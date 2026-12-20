// The 3D board: three.js (WebGL) with physically based materials, soft
// shadows, a generated environment map for reflections and animated discs
// that lift, spin over and land.
//
// The renderer's canvas is transparent and covers the viewport, so the
// painted venue backdrop (scenes.js) and the opponent show through behind
// the board. The camera is fitted so that the board fills a target
// rectangle given by the layout.

import * as THREE from '../../vendor/three.module.min.js';
import { paintDiscFace, shade } from './skins.js';

const DISC_R = 0.42, DISC_H = 0.13, FRAME = 0.62;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

const CAMERAS = [
  { elev: 56, yaw: 0 },
  { elev: 78, yaw: 0 },
  { elev: 38, yaw: -18 },
];

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

export class Board3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
    this.camPreset = 0;
    this.rect = { x: 0, y: 0, w: 100, h: 100 };
    this.size = 8;
    this.g = null;
    this.discs = [];
    this.anims = [];
    this.markers = { legal: [], hint: -1, preview: [], last: -1, cursor: -1, hover: -1, toMove: 1 };
    this.particles = [];
    this.time = 0;
    this.speed = 1;
    this.reducedMotion = false;
    this.onFlip = null;
    this.running = false;
    this.raycaster = new THREE.Raycaster();
    this._frame = this._frame.bind(this);
    this.buildLights();
    this.buildEnvironment();
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.markerGroup = new THREE.Group();
    this.scene.add(this.markerGroup);
  }

  // ---- scene setup --------------------------------------------------------------

  buildLights() {
    this.hemi = new THREE.HemisphereLight(0xfff4e0, 0x202030, 0.4);
    this.scene.add(this.hemi);
    const key = new THREE.DirectionalLight(0xfff1dc, 1.9);
    key.position.set(-4, 12, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -9; key.shadow.camera.right = 9;
    key.shadow.camera.top = 9; key.shadow.camera.bottom = -9;
    key.shadow.camera.near = 1; key.shadow.camera.far = 40;
    key.shadow.bias = -0.0004;
    key.shadow.radius = 4;
    this.key = key;
    this.scene.add(key);
    this.rim = new THREE.PointLight(0xffc27a, 30, 30, 2);
    this.rim.position.set(5, 5, -6);
    this.scene.add(this.rim);
  }

  buildEnvironment() {
    // a small studio scene rendered into a prefiltered environment map:
    // gives the glossy discs and the varnished frame believable reflections
    const env = new THREE.Scene();
    const room = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 20), new THREE.MeshBasicMaterial({ color: 0x2a2520, side: THREE.BackSide }));
    env.add(room);
    const panel = (color, intensity, pos, size) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
      m.position.set(...pos);
      m.lookAt(0, 0, 0);
      env.add(m);
    };
    panel(0xfff0d8, 6, [0, 4.9, 0], [8, 8]);
    panel(0xffd2a0, 3, [-9.9, 2, 0], [6, 4]);
    panel(0xa8c8ff, 2, [9.9, 2, 3], [5, 3]);
    panel(0xffffff, 2.5, [0, 2, -9.9], [10, 3]);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(env, 0.04).texture;
    this.scene.environmentIntensity = 0.32;
    pm.dispose();
  }

  setStyle({ theme, skin, showCoords, ambient }) {
    if (theme) this.theme = theme;
    if (skin) this.skin = skin;
    if (showCoords !== undefined) this.showCoords = showCoords;
    if (ambient) {
      this.rim.color.set(ambient);
      this.hemi.color.set(ambient).lerp(new THREE.Color(0xffffff), 0.6);
    }
    if (this.g) this.buildBoard();
  }

  setGame(g) {
    this.g = g;
    this.size = g.size;
    this.anims = [];
    this.buildBoard();
    this.fitCamera();
  }

  disposeGroup(group) {
    group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); }
    });
    group.clear();
  }

  buildBoard() {
    if (!this.theme || !this.skin || !this.g) return;
    this.disposeGroup(this.root);
    const N = this.size, half = N / 2, outer = half + FRAME;
    this.discMats = this.makeDiscMaterials();

    // frame: a bevelled, varnished wooden ring
    const shape = new THREE.Shape();
    roundedRectPath(shape, -outer, -outer, 2 * outer, 2 * outer, 0.35);
    const hole = new THREE.Path();
    hole.moveTo(-half, -half); hole.lineTo(half, -half); hole.lineTo(half, half); hole.lineTo(-half, half); hole.lineTo(-half, -half);
    shape.holes.push(hole);
    const frameGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.32, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 4, curveSegments: 8 });
    frameGeo.rotateX(-Math.PI / 2);
    frameGeo.translate(0, -0.2, 0);
    const woodTex = woodTexture(this.theme.frame, this.theme.frameDark);
    woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
    woodTex.repeat.set(0.12, 0.12);
    const frameMat = new THREE.MeshPhysicalMaterial({ map: woodTex, roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.25 });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.castShadow = true;
    frame.receiveShadow = true;
    this.root.add(frame);

    // felt playing surface
    const feltTex = feltTexture(this.g, this.theme, N);
    const felt = new THREE.Mesh(new THREE.PlaneGeometry(N, N), new THREE.MeshStandardMaterial({ map: feltTex, roughness: 0.95, metalness: 0 }));
    felt.rotation.x = -Math.PI / 2;
    felt.position.y = 0;
    felt.receiveShadow = true;
    this.root.add(felt);
    this.felt = felt;

    // coordinates printed on the frame
    if (this.showCoords) {
      const lbl = new THREE.Mesh(new THREE.PlaneGeometry(2 * outer, 2 * outer), new THREE.MeshBasicMaterial({ map: coordTexture(N, outer), transparent: true, depthWrite: false }));
      lbl.rotation.x = -Math.PI / 2;
      lbl.position.y = 0.205;
      this.root.add(lbl);
    }

    // shadow catcher: the table under the board
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.45 }));
    catcher.rotation.x = -Math.PI / 2;
    catcher.position.y = -0.29;
    catcher.receiveShadow = true;
    this.root.add(catcher);

    // black holes: a slowly rotating vortex in each blocked square
    this.vortices = [];
    this.g.cells.forEach((v, i) => {
      if (v !== 3 || (this.g.rules.shape === 'octagon' && isEdgeCut(i, N))) return;
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.46, 48), new THREE.MeshBasicMaterial({ map: vortexTexture(), transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      const [x, z] = this.cellPos(i);
      m.position.set(x, 0.01, z);
      this.root.add(m);
      this.vortices.push(m);
    });
    // octagon cuts: raise wooden blocks so the frame fills the cut corners
    this.g.cells.forEach((v, i) => {
      if (v !== 3 || this.g.rules.shape !== 'octagon' || !isEdgeCut(i, N)) return;
      const b = new THREE.Mesh(new THREE.BoxGeometry(1, 0.32, 1), frameMat);
      const [x, z] = this.cellPos(i);
      b.position.set(x, -0.04 + 0.16 - 0.12, z);
      b.castShadow = b.receiveShadow = true;
      this.root.add(b);
    });

    // discs
    const geo = new THREE.CylinderGeometry(DISC_R, DISC_R, DISC_H, 48, 1);
    this.discGeo = geo;
    this.discs = Array.from(this.g.cells, (c, i) => {
      const mesh = new THREE.Mesh(geo, this.discMats);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const [x, z] = this.cellPos(i);
      mesh.position.set(x, DISC_H / 2, z);
      mesh.visible = c === 1 || c === 2;
      if (c === 2) mesh.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
      mesh.userData = { color: c === 1 || c === 2 ? c : 0 };
      this.root.add(mesh);
      return mesh;
    });
    this.buildMarkers();
  }

  makeDiscMaterials() {
    const sk = this.skin;
    const face = (side, seed) => {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const x = c.getContext('2d');
      x.translate(128, 128);
      paintDiscFace(x, 126, side, seed);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    const mat = (side, seed) => new THREE.MeshPhysicalMaterial({
      map: face(side, seed), roughness: 0.6 - side.gloss * 0.35, metalness: side.metal * 0.85,
      clearcoat: side.gloss * 0.7, clearcoatRoughness: 0.2,
      emissive: side.glow ? new THREE.Color(side.glow) : new THREE.Color(0), emissiveIntensity: side.glow ? 0.25 : 0,
      ...(side.glow ? { emissiveMap: null } : {}),
    });
    // the side band: the top half is colour 1, the bottom half colour 2
    const c = document.createElement('canvas');
    c.width = 8; c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = shade(sk[2].rim, -0.05); x.fillRect(0, 0, 8, 32);
    x.fillStyle = shade(sk[1].rim, -0.05); x.fillRect(0, 32, 8, 32);
    x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, 31, 8, 2);
    const sideTex = new THREE.CanvasTexture(c);
    sideTex.colorSpace = THREE.SRGBColorSpace;
    const sideMat = new THREE.MeshPhysicalMaterial({ map: sideTex, roughness: 0.4, clearcoat: 0.5, metalness: (sk[1].metal + sk[2].metal) / 2 * 0.8 });
    return [sideMat, mat(sk[1], 3), mat(sk[2], 5)];
  }

  buildMarkers() {
    this.disposeGroup(this.markerGroup);
    const N = this.size;
    this.legalMeshes = [];
    const dotGeo = new THREE.CircleGeometry(0.14, 32);
    this.legalMatDark = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false });
    this.legalMatLight = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false });
    for (let i = 0; i < N * N; i++) {
      const m = new THREE.Mesh(dotGeo, this.legalMatDark);
      m.rotation.x = -Math.PI / 2;
      const [x, z] = this.cellPos(i);
      m.position.set(x, 0.012, z);
      m.visible = false;
      this.markerGroup.add(m);
      this.legalMeshes.push(m);
    }
    this.hintMesh = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 12, 48), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.95 }));
    this.hintMesh.rotation.x = -Math.PI / 2;
    this.hintMesh.visible = false;
    this.markerGroup.add(this.hintMesh);

    this.cursorMesh = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.7, 4, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(this.theme.accent), transparent: true, opacity: 0.9, depthWrite: false }));
    this.cursorMesh.rotation.x = -Math.PI / 2;
    this.cursorMesh.rotation.z = Math.PI / 4;
    this.cursorMesh.visible = false;
    this.markerGroup.add(this.cursorMesh);

    this.lastMesh = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
    this.lastMesh.visible = false;
    this.markerGroup.add(this.lastMesh);

    const ghostMats = this.discMats.map((m) => { const c = m.clone(); c.transparent = true; c.opacity = 0.5; c.depthWrite = false; return c; });
    this.ghost = new THREE.Mesh(this.discGeo, ghostMats);
    this.ghost.visible = false;
    this.markerGroup.add(this.ghost);

    this.previewMeshes = [];
    const ringGeo = new THREE.RingGeometry(0.16, 0.22, 32);
    this.previewMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(this.theme.accent), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
    for (let k = 0; k < 40; k++) {
      const m = new THREE.Mesh(ringGeo, this.previewMat);
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      this.markerGroup.add(m);
      this.previewMeshes.push(m);
    }
  }

  cellPos(i) {
    const N = this.size;
    return [(i % N) - N / 2 + 0.5, ((i / N) | 0) - N / 2 + 0.5];
  }

  setMarkers(m) {
    Object.assign(this.markers, m);
    if (!this.legalMeshes) return;
    const mk = this.markers;
    const legal = new Set(mk.legal);
    this.legalMeshes.forEach((mesh, i) => {
      mesh.visible = legal.has(i);
      mesh.material = mk.toMove === 1 ? this.legalMatDark : this.legalMatLight;
    });
    this.hintMesh.visible = mk.hint >= 0;
    if (mk.hint >= 0) { const [x, z] = this.cellPos(mk.hint); this.hintMesh.position.set(x, 0.05, z); }
    this.cursorMesh.visible = mk.cursor >= 0;
    if (mk.cursor >= 0) { const [x, z] = this.cellPos(mk.cursor); this.cursorMesh.position.set(x, 0.02, z); }
    this.ghost.visible = mk.hover >= 0 && this.g && this.g.cells[mk.hover] === 0;
    if (this.ghost.visible) {
      const [x, z] = this.cellPos(mk.hover);
      this.ghost.position.set(x, DISC_H / 2 + 0.05, z);
      this.ghost.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), mk.toMove === 2 ? Math.PI : 0);
    }
    this.previewMeshes.forEach((p, k) => {
      const i = mk.preview[k];
      p.visible = i !== undefined;
      if (p.visible) { const [x, z] = this.cellPos(i); p.position.set(x, DISC_H + 0.01, z); }
    });
  }

  sync() {
    if (!this.g) return;
    this.anims = [];
    this.g.cells.forEach((c, i) => {
      const d = this.discs[i];
      if (!d) return;
      const [x, z] = this.cellPos(i);
      d.visible = c === 1 || c === 2;
      d.userData.color = d.visible ? c : 0;
      d.position.set(x, DISC_H / 2, z);
      d.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), c === 2 ? Math.PI : 0);
    });
  }

  // ---- camera ---------------------------------------------------------------------

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1, 3840 / Math.max(1, w));
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.fitCamera();
  }

  setRect(rect) { this.rect = { ...rect }; this.fitCamera(); }

  cycleCamera() {
    this.camPreset = (this.camPreset + 1) % CAMERAS.length;
    this.fitCamera();
  }

  setCameraPreset(n) { this.camPreset = n % CAMERAS.length; this.fitCamera(); }

  fitCamera() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    const cam = this.camera;
    cam.aspect = w / h;
    cam.clearViewOffset();
    const p = CAMERAS[this.camPreset];
    const el = (p.elev * Math.PI) / 180, yaw = (p.yaw * Math.PI) / 180;
    const outer = this.size / 2 + FRAME + 0.1;
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
    let dist = 30;
    const corners = [[-outer, -outer], [outer, -outer], [outer, outer], [-outer, outer]].map(([x, z]) => new THREE.Vector3(x, 0, z));
    let bb = null;
    for (let it = 0; it < 4; it++) {
      cam.position.copy(dir).multiplyScalar(dist);
      cam.lookAt(0, 0, 0);
      cam.updateMatrixWorld();
      cam.updateProjectionMatrix();
      bb = this.projectBox(corners, w, h);
      const sx = bb.w / this.rect.w, sy = bb.h / this.rect.h;
      dist *= Math.max(sx, sy);
    }
    cam.position.copy(dir).multiplyScalar(dist);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    bb = this.projectBox(corners, w, h);
    // shift the projection so that the board lands in the target rectangle
    const cx = this.rect.x + this.rect.w / 2, cy = this.rect.y + this.rect.h / 2;
    const bcx = bb.x + bb.w / 2, bcy = bb.y + bb.h / 2;
    cam.setViewOffset(w, h, bcx - cx, bcy - cy, w, h);
    cam.updateProjectionMatrix();
    this.baseCam = { pos: cam.position.clone() };
    this.farEdgeY = this.screenY(new THREE.Vector3(0, 0.2, -outer));
  }

  projectBox(points, w, h) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of points) {
      const v = p.clone().project(this.camera);
      const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  screenY(p) {
    const v = p.clone().project(this.camera);
    return (1 - v.y) / 2 * (this.canvas.clientHeight || 1);
  }

  /** Screen point (CSS px) of a cell centre. */
  screenOf(i) {
    const [x, z] = this.cellPos(i);
    const v = new THREE.Vector3(x, 0.1, z).project(this.camera);
    return [(v.x + 1) / 2 * this.canvas.clientWidth, (1 - v.y) / 2 * this.canvas.clientHeight];
  }

  /** y (CSS px) of the far edge of the board: where the table edge appears. */
  getFarEdgeY() { return this.farEdgeY; }

  pick(clientX, clientY) {
    if (!this.felt) return -1;
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -DISC_H / 2);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(plane, hit)) return -1;
    const N = this.size;
    const cx = Math.floor(hit.x + N / 2), cz = Math.floor(hit.z + N / 2);
    if (cx < 0 || cz < 0 || cx >= N || cz >= N) return -1;
    return cz * N + cx;
  }

  // ---- animation ------------------------------------------------------------------

  animateMove(mv) {
    const sp = this.reducedMotion ? 3 : this.speed;
    const now = performance.now();
    const N = this.size;
    const d = this.discs[mv.idx];
    const [x, z] = this.cellPos(mv.idx);
    d.visible = true;
    d.userData.color = mv.color;
    d.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), mv.color === 2 ? Math.PI : 0);
    this.anims.push({ mesh: d, kind: 'drop', t0: now, dur: 300 / sp, x, z });
    d.position.set(x, 2, z);
    const px = mv.idx % N, py = (mv.idx / N) | 0;
    let last = now + 300 / sp;
    const order = [...mv.flips].sort((a, b) => cheb(a, mv.idx, N) - cheb(b, mv.idx, N));
    order.forEach((f, k) => {
      const fx = f % N, fy = (f / N) | 0;
      const dist = cheb(f, mv.idx, N);
      const t0 = now + (220 + dist * 95) / sp;
      const mesh = this.discs[f];
      mesh.userData.color = mv.color;
      const dx = fx - px, dz = fy - py;
      const axis = new THREE.Vector3(-dz, 0, dx).normalize();
      const q0 = mesh.quaternion.clone();
      const q1 = new THREE.Quaternion().setFromAxisAngle(axis, Math.PI).multiply(q0);
      const [cx, cz] = this.cellPos(f);
      this.anims.push({ mesh, kind: 'flip', t0, dur: 480 / sp, q0, q1, x: cx, z: cz });
      last = Math.max(last, t0 + 480 / sp);
      if (this.onFlip) setTimeout(() => this.onFlip(k, f), t0 - now + 200 / sp);
    });
    return new Promise((res) => setTimeout(res, last - now + 40));
  }

  burst(i, color, amount = 1) {
    if (this.reducedMotion) return;
    const [x, z] = this.cellPos(i);
    const n = Math.round(60 * amount);
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const vel = [];
    const palette = [new THREE.Color(0xffd36b), new THREE.Color(0xffffff), new THREE.Color(color === 1 ? 0xff8f6b : 0x8fd3ff)];
    for (let k = 0; k < n; k++) {
      pos.set([x, 0.2, z], k * 3);
      const a = Math.random() * Math.PI * 2, v = 1.5 + Math.random() * 3;
      vel.push([Math.cos(a) * v, 3 + Math.random() * 4, Math.sin(a) * v]);
      const c = palette[k % 3];
      col.set([c.r, c.g, c.b], k * 3);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.12, vertexColors: true, transparent: true, depthWrite: false }));
    this.scene.add(pts);
    this.particles.push({ pts, vel, life: 1.4, max: 1.4 });
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this._frame);
  }

  stop() { this.running = false; }

  _frame(now) {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    this.update(now, dt);
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(this._frame);
  }

  update(now, dt) {
    for (let k = this.anims.length - 1; k >= 0; k--) {
      const a = this.anims[k];
      let p = (now - a.t0) / a.dur;
      if (p < 0) continue;
      if (p >= 1) p = 1;
      if (a.kind === 'drop') {
        const e = 1 - (1 - p) ** 3;
        const bounce = p > 0.7 ? Math.sin((p - 0.7) / 0.3 * Math.PI) * 0.08 : 0;
        a.mesh.position.y = DISC_H / 2 + (1 - e) * 2 + bounce;
      } else {
        const e = easeInOut(p);
        a.mesh.quaternion.slerpQuaternions(a.q0, a.q1, e);
        a.mesh.position.y = DISC_H / 2 + Math.sin(e * Math.PI) * 0.7;
      }
      if (p === 1) {
        if (a.kind === 'flip') a.mesh.quaternion.copy(a.q1);
        a.mesh.position.y = DISC_H / 2;
        this.anims.splice(k, 1);
      }
    }
    // pulsing markers
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 4);
    if (this.hintMesh?.visible) this.hintMesh.scale.setScalar(0.95 + 0.1 * pulse);
    if (this.cursorMesh?.visible) this.cursorMesh.material.opacity = 0.55 + 0.4 * pulse;
    if (this.legalMatDark) { this.legalMatDark.opacity = 0.25 + 0.15 * pulse; this.legalMatLight.opacity = 0.3 + 0.2 * pulse; }
    if (this.lastMesh && this.g) {
      const l = this.markers.last;
      this.lastMesh.visible = l >= 0 && this.g.cells[l] > 0 && this.g.cells[l] < 3 && !this.anims.length;
      if (this.lastMesh.visible) { const [x, z] = this.cellPos(l); this.lastMesh.position.set(x, DISC_H + 0.03, z); }
    }
    for (const v of this.vortices || []) v.rotation.z -= dt * 1.2;
    // a very slow breathing camera, unless reduced motion is on
    if (this.baseCam && !this.reducedMotion) {
      const s = Math.sin(this.time * 0.25) * 0.15, c = Math.cos(this.time * 0.19) * 0.1;
      this.camera.position.set(this.baseCam.pos.x + s, this.baseCam.pos.y + c, this.baseCam.pos.z);
      this.camera.lookAt(0, 0, 0);
    }
    for (let k = this.particles.length - 1; k >= 0; k--) {
      const p = this.particles[k];
      p.life -= dt;
      const pos = p.pts.geometry.attributes.position;
      for (let i = 0; i < p.vel.length; i++) {
        const v = p.vel[i];
        v[1] -= 9 * dt;
        pos.array[i * 3] += v[0] * dt; pos.array[i * 3 + 1] += v[1] * dt; pos.array[i * 3 + 2] += v[2] * dt;
      }
      pos.needsUpdate = true;
      p.pts.material.opacity = Math.max(0, p.life / p.max);
      if (p.life <= 0) {
        this.scene.remove(p.pts);
        p.pts.geometry.dispose(); p.pts.material.dispose();
        this.particles.splice(k, 1);
      }
    }
  }

  destroy() {
    this.stop();
    this.disposeGroup(this.root);
    this.disposeGroup(this.markerGroup);
    this.renderer.dispose();
  }
}

// ---- generated textures ----------------------------------------------------------

function canvasTex(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function woodTexture(base, dark) {
  return canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    let s = 3;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) {
      x.strokeStyle = r() < 0.55 ? `rgba(0,0,0,${0.05 + r() * 0.12})` : `rgba(255,230,190,${0.03 + r() * 0.06})`;
      x.lineWidth = 1 + r() * 3;
      x.beginPath();
      const y = r() * h;
      x.moveTo(0, y);
      for (let k = 1; k <= 8; k++) x.lineTo((k / 8) * w, y + Math.sin(k + y) * 6 + (r() - 0.5) * 4);
      x.stroke();
    }
    const g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(255,255,255,.06)'); g.addColorStop(1, shade(dark, 0) + '22');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
}

function feltTexture(g, theme, N) {
  const px = N <= 8 ? 128 : 96;
  return canvasTex(N * px, N * px, (x, w) => {
    const grd = x.createRadialGradient(w / 2, w / 2, w * 0.1, w / 2, w / 2, w * 0.75);
    grd.addColorStop(0, shade(theme.felt, 0.12));
    grd.addColorStop(1, theme.feltDark);
    x.fillStyle = grd; x.fillRect(0, 0, w, w);
    let s = 11;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < w * 10; i++) {
      x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.06)';
      x.fillRect(r() * w, r() * w, 1, 1 + r() * 3);
    }
    x.strokeStyle = theme.grid;
    x.lineWidth = px * 0.035;
    for (let i = 0; i <= N; i++) {
      x.beginPath(); x.moveTo(i * px, 0); x.lineTo(i * px, w); x.stroke();
      x.beginPath(); x.moveTo(0, i * px); x.lineTo(w, i * px); x.stroke();
    }
    if (N >= 8) {
      x.fillStyle = theme.star;
      const q = N === 8 ? 2 : 3;
      for (const [a, b] of [[q, q], [N - q, q], [q, N - q], [N - q, N - q]]) { x.beginPath(); x.arc(a * px, b * px, px * 0.08, 0, Math.PI * 2); x.fill(); }
    }
    g.cells.forEach((v, i) => {
      if (v !== 3) return;
      const cx = (i % N) * px, cy = ((i / N) | 0) * px;
      if (g.rules.shape === 'octagon' && isEdgeCut(i, N)) { x.fillStyle = theme.frameDark; x.fillRect(cx, cy, px, px); return; }
      const rg = x.createRadialGradient(cx + px / 2, cy + px / 2, 0, cx + px / 2, cy + px / 2, px / 2);
      rg.addColorStop(0, '#000'); rg.addColorStop(0.7, '#0a0014'); rg.addColorStop(1, 'rgba(60,20,90,.6)');
      x.fillStyle = rg; x.fillRect(cx, cy, px, px);
    });
  });
}

function coordTexture(N, outer) {
  const px = 64;
  const size = Math.round(2 * outer * px);
  return canvasTex(size, size, (x) => {
    x.fillStyle = 'rgba(255,240,210,.8)';
    x.font = `600 ${Math.round(px * 0.34)}px Georgia, serif`;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const off = (outer - N / 2) * px;
    for (let i = 0; i < N; i++) {
      const l = String.fromCharCode(97 + i);
      x.fillText(l, off + (i + 0.5) * px, off / 2);
      x.fillText(l, off + (i + 0.5) * px, size - off / 2);
      x.fillText(String(i + 1), off / 2, off + (i + 0.5) * px);
      x.fillText(String(i + 1), size - off / 2, off + (i + 0.5) * px);
    }
  });
}

function vortexTexture() {
  return canvasTex(256, 256, (x) => {
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.5, 'rgba(15,0,35,.95)'); g.addColorStop(0.85, 'rgba(130,70,220,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.translate(128, 128);
    x.strokeStyle = 'rgba(200,150,255,.5)';
    x.lineWidth = 4;
    for (let a = 0; a < 4; a++) {
      x.beginPath();
      for (let q = 0; q < 50; q++) {
        const ang = a * Math.PI / 2 + q * 0.12, rr = 115 * (1 - q / 50);
        x[q ? 'lineTo' : 'moveTo'](Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      x.stroke();
    }
  });
}

function roundedRectPath(s, x, y, w, h, r) {
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
}

function cheb(a, b, s) {
  return Math.max(Math.abs((a % s) - (b % s)), Math.abs(((a / s) | 0) - ((b / s) | 0)));
}

function isEdgeCut(i, s) {
  const x = i % s, y = (i / s) | 0;
  const dx = Math.min(x, s - 1 - x), dy = Math.min(y, s - 1 - y);
  return dx + dy < (s >= 10 ? 3 : 2);
}
