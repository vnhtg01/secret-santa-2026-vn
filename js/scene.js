// =============================================================
//  ENGINE 3D (Three.js): ngôi làng trong rừng, 9 ngôi nhà xếp
//  thành vòng tròn quanh đống lửa trại.
//  Toạ độ mặt đất: (x, y) ⇔ thế giới 3D (x, 0, z=y)
// =============================================================
THREE.ColorManagement.legacyMode = false; // màu hex hiển thị đúng (không bị nhạt)
const TAU = Math.PI * 2;
const NH = PLAYERS.length;
const RH = 15.5;     // bán kính tâm nhà
const RING = 11;     // bán kính đường đất vòng tròn
const RDOOR = 13.2;  // điểm đứng trước cửa
const EDGE = 27;     // bìa rừng
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const angleOfIdx = (i) => Math.PI / 2 + ((i + 0.5) * TAU) / NH;
const SLOTS = PLAYERS.map((p, i) => {
  const a = angleOfIdx(i);
  return { id: p.id, i, a, x: Math.cos(a) * RH, y: Math.sin(a) * RH, door: { x: Math.cos(a) * RDOOR, y: Math.sin(a) * RDOOR } };
});
const slotOf = (id) => SLOTS.find((s) => s.id === id);

const ROOF_COLORS = ["#b83b3b", "#d9668f", "#5a6f9e", "#4f9bd0", "#7d5ba6", "#e0a526", "#4a4e5a", "#e07a5f", "#2a9d8f", "#5d8a3a", "#8b5a2b"];
const WALL_COLORS = ["#f6ead0", "#f6e0e6", "#f4f4f0", "#d8e8f0", "#e8dcc6", "#f3e6b8", "#c9c3b8", "#e0efe8", "#c99a6e"];
const BULB_COLORS = ["#ff4d4d", "#ffd94d", "#4dff88", "#4dc3ff", "#ff7af0"];

// ---------- helpers ----------
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shade(hex, amt) {
  const c = new THREE.Color(hex);
  return amt < 0 ? c.multiplyScalar(1 + amt) : c.lerp(new THREE.Color("#ffffff"), amt);
}
const MATS = {};
function M(color, o = {}) {
  const k = color + JSON.stringify(o);
  return (MATS[k] ||= new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o }));
}
function glowMat(color, intensity = 1.5) {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity });
}
function mesh(geo, mat, x = 0, y = 0, z = 0, cast = true, recv = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = recv;
  return m;
}
function canvasTex(w, h, draw, repeat) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  draw(cv.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.encoding = THREE.sRGBEncoding;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}
const TEX = {};
function textures() {
  if (TEX.grass) return TEX;
  const r = rng(7);
  TEX.grass = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = "#7cbf4a"; c.fillRect(0, 0, w, h);
    const cols = ["#6fb340", "#8acb55", "#76b946", "#93d160", "#68a83c"];
    for (let i = 0; i < 2600; i++) { c.fillStyle = cols[(r() * cols.length) | 0]; c.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 5); }
  }, 36);
  TEX.grassS = TEX.grass.clone(); TEX.grassS.repeat.set(7, 7); TEX.grassS.needsUpdate = true;
  TEX.grassP = TEX.grass.clone(); TEX.grassP.repeat.set(3, 3); TEX.grassP.needsUpdate = true;
  TEX.dirt = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = "#c79a62"; c.fillRect(0, 0, w, h);
    const cols = ["#b8895a", "#d4a86e", "#a97c4f", "#ddb37c"];
    for (let i = 0; i < 900; i++) { c.fillStyle = cols[(r() * cols.length) | 0]; c.beginPath(); c.arc(r() * w, r() * h, 1 + r() * 2.5, 0, TAU); c.fill(); }
  }, 10);
  TEX.shingle = canvasTex(64, 64, (c, w, h) => {
    c.fillStyle = "#ffffff"; c.fillRect(0, 0, w, h);
    for (let row = 0; row < 8; row++) {
      for (let k = -1; k < 5; k++) {
        const x = k * 16 + (row % 2) * 8, y = row * 8;
        c.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.08})`;
        c.beginPath(); c.arc(x + 8, y + 2, 8, 0, Math.PI); c.fill();
      }
      c.fillStyle = "rgba(0,0,0,0.25)"; c.fillRect(0, row * 8 + 7, w, 1);
    }
  }, 3);
  TEX.stone = canvasTex(64, 64, (c, w, h) => {
    c.fillStyle = "#86857d"; c.fillRect(0, 0, w, h);
    for (let row = 0; row < 4; row++) for (let k = 0; k < 5; k++) {
      c.fillStyle = ["#b0afa6", "#a3a299", "#bdbcb2", "#96958c"][(r() * 4) | 0];
      c.fillRect(k * 16 + (row % 2) * 8 - 8 + 1, row * 16 + 1, 14, 14);
    }
  });
  TEX.sky = canvasTex(4, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#5fa8e6"); g.addColorStop(0.45, "#a9d4f0"); g.addColorStop(0.75, "#ffe2b8"); g.addColorStop(1, "#ffd39a");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  TEX.dot = canvasTex(64, 64, (c, w, h) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.4, "rgba(255,255,255,0.5)"); g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  TEX.clearing = canvasTex(256, 256, (c, w, h) => {
    const g = c.createRadialGradient(128, 128, 60, 128, 128, 128);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.75, "#e6e6e6"); g.addColorStop(1, "#000000");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  TEX.clearing.wrapS = TEX.clearing.wrapT = THREE.ClampToEdgeWrapping;
  return TEX;
}

// =============================================================
//  HẠT (lửa, khói, pháo hoa, đom đóm…)
// =============================================================
// Tuyết rơi: các bông tuyết bay quanh tâm camera, rơi xuống đất thì quay lại trên cao
class Snow {
  constructor(parent, n = 1600) {
    this.n = n; this.R = 38; this.H = 28;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3);
    const size = new Float32Array(n);
    this.v = []; 
    for (let i = 0; i < n; i++) {
      this.pos[i * 3] = (Math.random() * 2 - 1) * this.R;
      this.pos[i * 3 + 1] = Math.random() * this.H;
      this.pos[i * 3 + 2] = (Math.random() * 2 - 1) * this.R;
      size[i] = 0.12 + Math.random() * 0.22;
      this.v.push({ fall: 1 + Math.random() * 1.6, ph: Math.random() * TAU, sw: 0.3 + Math.random() * 0.7 });
    }
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute("psize", new THREE.BufferAttribute(size, 1));
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 600 }, uOp: { value: 1 } },
      vertexShader: `attribute float psize; uniform float uScale; varying float vA;
        void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0);
          vA = clamp(position.y * 0.8, 0.0, 1.0);
          gl_PointSize = psize * uScale / -mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying float vA; uniform float uOp;
        void main(){ float d=length(gl_PointCoord-0.5); if(d>0.5) discard;
          gl_FragColor = vec4(1.0, 1.0, 1.0, 0.9 * uOp * vA * smoothstep(0.5, 0.15, d)); }`,
      transparent: true, depthWrite: false,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
    parent.add(this.points);
    this.t = 0;
  }
  update(dt, cx, cz) {
    const t = (this.t += dt), P = this.pos, R = this.R, W = 2 * R;
    for (let i = 0; i < this.n; i++) {
      const v = this.v[i], j = i * 3;
      P[j + 1] -= v.fall * dt;
      P[j] += (Math.sin(t * 0.9 + v.ph) * v.sw + 0.25) * dt;
      P[j + 2] += Math.cos(t * 0.7 + v.ph) * v.sw * 0.6 * dt;
      if (P[j + 1] < 0) P[j + 1] += this.H;
      // giữ tuyết quanh tâm camera
      if (P[j] < cx - R) P[j] += W; else if (P[j] > cx + R) P[j] -= W;
      if (P[j + 2] < cz - R) P[j + 2] += W; else if (P[j + 2] > cz + R) P[j + 2] -= W;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

// Mưa: các vệt nước rơi xiên quanh tâm camera (bật khi có bão)
class Rain {
  constructor(parent, n = 1500) {
    this.n = n; this.R = 34; this.H = 26;
    this.p = new Float32Array(n * 6);
    this.v = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this.p[i * 6] = (Math.random() * 2 - 1) * this.R;
      this.p[i * 6 + 1] = Math.random() * this.H;
      this.p[i * 6 + 2] = (Math.random() * 2 - 1) * this.R;
      this.v[i] = 22 + Math.random() * 10;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.p, 3));
    this.geo = g;
    this.mat = new THREE.LineBasicMaterial({ color: 0xb4c8e0, transparent: true, opacity: 0, depthWrite: false });
    this.lines = new THREE.LineSegments(g, this.mat);
    this.lines.frustumCulled = false;
    this.lines.visible = false;
    parent.add(this.lines);
  }
  update(dt, cx, cz, amount) {
    this.mat.opacity = 0.55 * amount;
    this.lines.visible = amount > 0.01;
    if (!this.lines.visible) return;
    const P = this.p, R = this.R, W = 2 * R, wind = -4;
    for (let i = 0; i < this.n; i++) {
      const j = i * 6;
      P[j + 1] -= this.v[i] * dt;
      P[j] += wind * dt;
      if (P[j + 1] < 0) { P[j + 1] += this.H; }
      if (P[j] < cx - R) P[j] += W; else if (P[j] > cx + R) P[j] -= W;
      if (P[j + 2] < cz - R) P[j + 2] += W; else if (P[j + 2] > cz + R) P[j + 2] -= W;
      P[j + 3] = P[j] - wind * 0.035; P[j + 4] = P[j + 1] + 0.9; P[j + 5] = P[j + 2];
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

class Particles {
  constructor(parent, max, additive) {
    this.max = max; this.list = [];
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute("pcol", new THREE.BufferAttribute(this.col, 3));
    g.setAttribute("psize", new THREE.BufferAttribute(this.size, 1));
    g.setAttribute("palpha", new THREE.BufferAttribute(this.alpha, 1));
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 600 } },
      vertexShader: `attribute vec3 pcol; attribute float psize; attribute float palpha; uniform float uScale;
        varying vec3 vC; varying float vA;
        void main(){ vC=pcol; vA=palpha; vec4 mv=modelViewMatrix*vec4(position,1.0);
          gl_PointSize = psize * uScale / -mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA;
        void main(){ float d=length(gl_PointCoord-0.5); if(d>0.5) discard;
          gl_FragColor = vec4(vC, vA*smoothstep(0.5,0.1,d)); }`,
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 10 : 9;
    parent.add(this.points);
  }
  add(p) {
    if (this.list.length >= this.max) this.list.shift();
    Object.assign(p, { age: 0, vx: p.vx || 0, vy: p.vy || 0, vz: p.vz || 0, s1: p.s1 ?? p.s0, a0: p.a0 ?? 1 });
    p.c = new THREE.Color(p.color || "#ffffff").convertLinearToSRGB();
    this.list.push(p);
  }
  update(dt) {
    const dead = [];
    this.list = this.list.filter((p) => {
      p.age += dt;
      if (p.age >= p.life) { if (p.onDeath) dead.push(p); return false; }
      p.vy -= (p.g || 0) * dt;
      if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      return true;
    });
    dead.forEach((p) => p.onDeath(p));
    const n = this.list.length;
    for (let i = 0; i < n; i++) {
      const p = this.list[i], k = p.age / p.life;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      this.col[i * 3] = p.c.r; this.col[i * 3 + 1] = p.c.g; this.col[i * 3 + 2] = p.c.b;
      this.size[i] = p.s0 + (p.s1 - p.s0) * k;
      let a = p.a0 * Math.min(1, (1 - k) * 3) * (p.fadeIn ? Math.min(1, k * 6) : 1);
      if (p.blink) a *= 0.5 + 0.5 * Math.sin(p.age * 5 + p.blink);
      this.alpha[i] = a;
    }
    this.geo.setDrawRange(0, n);
    ["position", "pcol", "psize", "palpha"].forEach((a) => (this.geo.attributes[a].needsUpdate = true));
  }
}

// =============================================================
//  NHÀ
// =============================================================
const BULB_MATS = BULB_COLORS.map((c) => glowMat(c, 2.2));
const HOUSE_TYPES = ["cottage", "tower", "tall"];

function giftMesh(color = "#e63946", s = 0.4) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(s, s * 0.85, s), M(color), 0, s * 0.425, 0));
  const rb = M("#ffd23f", { roughness: 0.4 });
  g.add(mesh(new THREE.BoxGeometry(s * 1.03, s * 0.87, s * 0.2), rb, 0, s * 0.425, 0));
  g.add(mesh(new THREE.BoxGeometry(s * 0.2, s * 0.87, s * 1.03), rb, 0, s * 0.425, 0));
  [-1, 1].forEach((k) => {
    const b = mesh(new THREE.TorusGeometry(s * 0.14, s * 0.05, 6, 10), rb, k * s * 0.13, s * 0.9, 0);
    b.rotation.y = Math.PI / 2;
    b.rotation.x = k * 0.5;
    g.add(b);
  });
  return g;
}

function buildRoof(len, span, rise, roofMat, wallMat) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-span / 2, 0); shape.lineTo(span / 2, 0); shape.lineTo(0, rise); shape.lineTo(-span / 2, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false });
  geo.translate(0, 0, -len / 2);
  const gable = mesh(geo, wallMat);
  gable.rotation.y = Math.PI / 2;
  g.add(gable);
  const half = span / 2, slope = Math.hypot(half, rise), over = 0.5, th = 0.18;
  const L = slope + over, alpha = Math.atan2(rise, half);
  [1, -1].forEach((s) => {
    const plane = mesh(new THREE.BoxGeometry(len + 0.7, th, L), roofMat);
    plane.rotation.x = s * alpha;
    const dz = (half / slope) * (over / 2), dy = -(rise / slope) * (over / 2);
    plane.position.set(0, rise / 2 + dy + (Math.cos(alpha) * th) / 2, s * (half / 2 + dz) + (s * Math.sin(alpha) * th) / 2);
    g.add(plane);
  });
  const ridge = mesh(new THREE.CylinderGeometry(0.13, 0.13, len + 0.8, 8), M("#5a3a22"));
  ridge.rotation.z = Math.PI / 2;
  ridge.position.y = rise + 0.08;
  g.add(ridge);
  return g;
}

function buildWindow(h, x, y, z, ry, shutters = true) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  g.add(mesh(new THREE.BoxGeometry(0.72, 0.72, 0.06), h.winMat, 0, 0, 0, false));
  const fr = M("#fff8ec");
  g.add(mesh(new THREE.BoxGeometry(0.84, 0.08, 0.1), fr, 0, 0.4, 0.01), mesh(new THREE.BoxGeometry(0.84, 0.08, 0.1), fr, 0, -0.4, 0.01));
  g.add(mesh(new THREE.BoxGeometry(0.06, 0.72, 0.09), fr, 0, 0, 0.02), mesh(new THREE.BoxGeometry(0.72, 0.06, 0.09), fr, 0, 0, 0.02));
  if (shutters) {
    g.add(mesh(new THREE.BoxGeometry(0.3, 0.78, 0.05), h.trimMat, -0.55, 0, 0.01), mesh(new THREE.BoxGeometry(0.3, 0.78, 0.05), h.trimMat, 0.55, 0, 0.01));
    g.add(mesh(new THREE.BoxGeometry(0.86, 0.16, 0.22), M("#7a4a24"), 0, -0.5, 0.1));
    ["#ff5d73", "#ffd166", "#ff8fab", "#c77dff"].forEach((c, k) => g.add(mesh(new THREE.SphereGeometry(0.08, 8, 6), M(c), -0.3 + k * 0.2, -0.38, 0.12)));
  }
  return g;
}

function buildMiniTree() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.3, 6), M("#6b4423"), 0, 0.15, 0));
  [[0.55, 0.3], [0.42, 0.62], [0.28, 0.9]].forEach(([r, y]) => g.add(mesh(new THREE.ConeGeometry(r, 0.55, 10), M("#2f7a4a"), 0, y + 0.25, 0)));
  BULB_COLORS.forEach((c, k) => {
    const a = k * 1.3, yy = 0.5 + k * 0.17, rr = 0.42 - k * 0.06;
    g.add(mesh(new THREE.SphereGeometry(0.055, 6, 5), BULB_MATS[k], Math.cos(a) * rr, yy, Math.sin(a) * rr, false));
  });
  g.add(mesh(new THREE.OctahedronGeometry(0.1), glowMat("#ffd700", 1.5), 0, 1.5, 0));
  [["#e63946", 0.35, 0.25], ["#4dc3ff", -0.3, 0.35], ["#9d4edd", 0.05, 0.5]].forEach(([c, x, z]) => g.add(giftMesh(c, 0.22).translateX(x).translateZ(z)));
  return g;
}

function buildHouse(i, p) {
  const T = textures();
  const type = HOUSE_TYPES[i % 3];
  const g = new THREE.Group();
  const h = {
    g, type, bulbs: [],
    wallMat: new THREE.MeshStandardMaterial({ color: p.wall, roughness: 0.92 }),
    roofMat: new THREE.MeshStandardMaterial({ color: p.roof, roughness: 0.7, map: T.shingle }),
    trimMat: new THREE.MeshStandardMaterial({ color: shade(p.roof, -0.3), roughness: 0.8 }),
    winMat: new THREE.MeshStandardMaterial({ color: "#34405e", emissive: "#ffb347", emissiveIntensity: 0, roughness: 0.3 }),
    lanternMat: new THREE.MeshStandardMaterial({ color: "#fff2c0", emissive: "#ffc05a", emissiveIntensity: 0 }),
    insideMat: new THREE.MeshStandardMaterial({ color: "#2a1a10", emissive: "#ffb347", emissiveIntensity: 0 }),
  };
  const wood = M("#6b4226");
  const stone = new THREE.MeshStandardMaterial({ color: "#ffffff", map: T.stone, roughness: 1 });
  let w, d, top, frontZ;
  const bulbPts = [];

  if (type === "tower") {
    const R = 1.75, H = 2.8;
    w = 3.6; d = 3.6; frontZ = R;
    g.add(mesh(new THREE.CylinderGeometry(R + 0.2, R + 0.25, 0.3, 24), stone, 0, 0.15, 0));
    g.add(mesh(new THREE.CylinderGeometry(R, R, H, 24), h.wallMat, 0, 0.3 + H / 2, 0));
    g.add(mesh(new THREE.CylinderGeometry(R + 0.05, R + 0.05, 0.14, 24), wood, 0, 0.3 + H, 0));
    g.add(mesh(new THREE.CylinderGeometry(R + 0.05, R + 0.05, 0.12, 24), wood, 0, 0.3 + H * 0.5, 0));
    g.add(mesh(new THREE.ConeGeometry(R + 0.6, 2.8, 24), h.roofMat, 0, 0.3 + H + 1.4, 0));
    top = 0.3 + H + 2.8;
    g.add(mesh(new THREE.SphereGeometry(0.16, 10, 8), glowMat("#ffd700", 0.6), 0, top + 0.1, 0));
    [-0.95, 0.95].forEach((a) => g.add(buildWindow(h, Math.sin(a) * (R + 0.02), 0.3 + H * 0.58, Math.cos(a) * (R + 0.02), a)));
    g.add(buildWindow(h, 0, 0.3 + H * 0.62, -(R + 0.02), Math.PI, false));
    h.chimney = new THREE.Vector3(0.8, 0.3 + H + 1.0, -0.6);
    g.add(mesh(new THREE.BoxGeometry(0.5, 1.6, 0.5), stone, h.chimney.x, h.chimney.y - 0.8, h.chimney.z));
    g.add(mesh(new THREE.BoxGeometry(0.62, 0.14, 0.62), M("#7d7d75"), h.chimney.x, h.chimney.y + 0.05, h.chimney.z));
    for (let k = 0; k < 22; k++) { const a = (k / 22) * TAU; bulbPts.push([Math.sin(a) * (R + 0.55), 0.3 + H + 0.05, Math.cos(a) * (R + 0.55)]); }
  } else {
    const tall = type === "tall";
    w = tall ? 3.0 : 3.7; d = tall ? 3.2 : 3.0;
    const H = tall ? 3.7 : 2.55, rise = tall ? 2.3 : 1.8;
    frontZ = d / 2;
    g.add(mesh(new THREE.BoxGeometry(w + 0.3, 0.3, d + 0.3), stone, 0, 0.15, 0));
    g.add(mesh(new THREE.BoxGeometry(w, H, d), h.wallMat, 0, 0.3 + H / 2, 0));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => g.add(mesh(new THREE.BoxGeometry(0.16, H, 0.16), wood, (sx * w) / 2, 0.3 + H / 2, (sz * d) / 2)));
    g.add(mesh(new THREE.BoxGeometry(w + 0.06, 0.14, d + 0.06), wood, 0, 0.3 + H, 0));
    if (tall) g.add(mesh(new THREE.BoxGeometry(w + 0.06, 0.12, d + 0.06), wood, 0, 0.3 + H * 0.5, 0));
    const roof = tall ? buildRoof(d, w, rise, h.roofMat, h.wallMat) : buildRoof(w, d, rise, h.roofMat, h.wallMat);
    if (tall) roof.rotation.y = Math.PI / 2;
    roof.position.y = 0.3 + H;
    g.add(roof);
    top = 0.3 + H + rise;
    if (tall) {
      [-0.75, 0.75].forEach((x) => g.add(buildWindow(h, x, 0.3 + H * 0.74, d / 2 + 0.02, 0)));
      g.add(buildWindow(h, 0, 0.3 + H + rise * 0.33, d / 2 + 0.02, 0, false));
      h.chimney = new THREE.Vector3(w * 0.25, 0.3 + H + rise * 0.6 + 0.9, -d * 0.15);
      for (let k = 0; k <= 16; k++) {
        const x = -w / 2 - 0.35 + (k / 16) * (w + 0.7);
        bulbPts.push([x, 0.3 + H + rise * (1 - Math.abs(x) / (w / 2 + 0.35)) - 0.02, d / 2 + 0.45]);
      }
    } else {
      [-1.15, 1.15].forEach((x) => g.add(buildWindow(h, x, 0.3 + H * 0.56, d / 2 + 0.02, 0)));
      [-1, 1].forEach((s) => g.add(buildWindow(h, s * (w / 2 + 0.02), 0.3 + H * 0.56, 0, (s * Math.PI) / 2, false)));
      g.add(mesh(new THREE.BoxGeometry(w + 0.06, 0.12, 0.08), wood, 0, 0.3 + H * 0.9, d / 2 + 0.04));
      h.chimney = new THREE.Vector3(w * 0.28, 0.3 + H + rise * 0.6 + 0.9, -d * 0.2);
      for (let k = 0; k <= 18; k++) {
        const t = k / 18;
        bulbPts.push([-w / 2 - 0.3 + t * (w + 0.6), 0.3 + H - 0.1 - Math.sin(t * Math.PI * 4) ** 2 * 0.12, d / 2 + 0.55]);
      }
    }
    g.add(mesh(new THREE.BoxGeometry(0.6, 1.8, 0.6), stone, h.chimney.x, h.chimney.y - 0.9, h.chimney.z));
    g.add(mesh(new THREE.BoxGeometry(0.75, 0.16, 0.75), M("#7d7d75"), h.chimney.x, h.chimney.y + 0.05, h.chimney.z));
  }

  // cửa
  const fz = frontZ + 0.04;
  g.add(mesh(new THREE.BoxGeometry(1.12, 1.66, 0.06), wood, 0, 0.3 + 0.8, fz - 0.03));
  g.add(mesh(new THREE.BoxGeometry(0.92, 1.5, 0.02), h.insideMat, 0, 0.3 + 0.75, fz - 0.01, false));
  h.doorPivot = new THREE.Group();
  h.doorPivot.position.set(-0.46, 0.3, fz);
  const door = new THREE.Group();
  door.add(mesh(new THREE.BoxGeometry(0.92, 1.5, 0.08), M("#8b5a2b"), 0.46, 0.75, 0));
  const arch = mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 16, 1, false, -Math.PI / 2, Math.PI), M("#8b5a2b"), 0.46, 1.5, 0);
  arch.rotation.x = Math.PI / 2;
  door.add(arch);
  [0.3, 0.75, 1.2].forEach((y) => door.add(mesh(new THREE.BoxGeometry(0.94, 0.05, 0.1), M("#6b4226"), 0.46, y, 0.01)));
  door.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), M("#ffd23f", { metalness: 0.6, roughness: 0.3 }), 0.78, 0.75, 0.07));
  h.wreath = new THREE.Group();
  h.wreath.add(mesh(new THREE.TorusGeometry(0.22, 0.07, 8, 16), M("#2d8a4e"), 0.46, 1.25, 0.08));
  h.wreath.add(mesh(new THREE.SphereGeometry(0.07, 8, 6), M("#e63946"), 0.46, 1.04, 0.12));
  for (let k = 0; k < 5; k++) { const a = k * 1.25; h.wreath.add(mesh(new THREE.SphereGeometry(0.035, 6, 4), M("#e63946"), 0.46 + Math.cos(a) * 0.22, 1.25 + Math.sin(a) * 0.22, 0.14)); }
  door.add(h.wreath);
  h.doorPivot.add(door);
  g.add(h.doorPivot);
  h.doorAngle = 0;
  g.add(mesh(new THREE.BoxGeometry(1.4, 0.12, 0.6), stone, 0, 0.06, fz + 0.3));

  // đèn lồng cạnh cửa
  const lan = new THREE.Group();
  lan.position.set(0.85, 1.75, fz + 0.12);
  lan.add(mesh(new THREE.BoxGeometry(0.2, 0.28, 0.2), h.lanternMat, 0, 0, 0, false));
  lan.add(mesh(new THREE.ConeGeometry(0.17, 0.14, 4), M("#2b2b2b"), 0, 0.21, 0));
  g.add(lan);

  // dây đèn
  bulbPts.forEach(([x, y, z], k) => {
    const b = mesh(new THREE.SphereGeometry(0.075, 6, 5), BULB_MATS[k % 5], x, y, z, false, false);
    b.userData.k = k;
    h.bulbs.push(b);
    g.add(b);
  });

  // hộp thư
  const mb = new THREE.Group();
  mb.position.set(w / 2 + 0.55, 0, frontZ + 1.0);
  mb.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), wood, 0, 0.45, 0));
  mb.add(mesh(new THREE.BoxGeometry(0.34, 0.3, 0.5), M("#3d6fb6"), 0, 1.0, 0));
  mb.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 12, 1, false, -Math.PI / 2, Math.PI), M("#3d6fb6"), 0, 1.15, 0).rotateX(Math.PI / 2));
  h.flag = new THREE.Group();
  h.flag.add(mesh(new THREE.BoxGeometry(0.03, 0.45, 0.03), M("#333333"), 0.19, 1.2, -0.1));
  h.flag.add(mesh(new THREE.BoxGeometry(0.03, 0.16, 0.22), M("#e63946"), 0.19, 1.36, -0.01));
  mb.add(h.flag);
  g.add(mb);

  // cây thông nhỏ (trang trí)
  h.decorTree = buildMiniTree();
  h.decorTree.position.set(-w / 2 - 0.75, 0, frontZ + 0.7);
  g.add(h.decorTree);

  // mũi tên chỉ (hover)
  h.marker = new THREE.Group();
  const cone = mesh(new THREE.ConeGeometry(0.35, 0.7, 4), glowMat("#ffd23f", 0.8), 0, 0, 0, false, false);
  cone.rotation.x = Math.PI;
  h.marker.add(cone);
  h.marker.position.y = top + 1.2;
  h.marker.visible = false;
  g.add(h.marker);

  // ánh sáng ấm trước cửa
  h.light = new THREE.PointLight(0xffb85a, 0, 7, 2);
  h.light.position.set(0, 1.6, frontZ + 1.1);
  g.add(h.light);

  h.top = top;
  h.frontZ = frontZ;
  h.pick = new THREE.Mesh(new THREE.BoxGeometry(w + 1.6, top + 0.6, d + 2.2), new THREE.MeshBasicMaterial());
  h.pick.position.set(0, (top + 0.6) / 2, 0.5);
  h.pick.visible = false;
  g.add(h.pick);
  return h;
}

function applyHouse(h, st) {
  h.wallMat.color.set(st.wall);
  h.roofMat.color.set(st.roof);
  h.trimMat.color.copy(shade(st.roof, -0.3));
  h.winMat.color.set(st.lit ? "#ffd27a" : "#34405e");
  h.winMat.emissiveIntensity = st.lit ? 1.4 : 0;
  h.lanternMat.emissiveIntensity = st.lit ? 2.4 : 0;
  h.insideMat.emissiveIntensity = st.lit ? 1.4 : 0.05;
  h.light.intensity = st.lit ? 1.3 : 0;
  h.bulbs.forEach((b) => (b.visible = !!st.lights));
  h.decorTree.visible = !!st.snowman;
  h.wreath.visible = !!st.wreath;
  h.flag.visible = !!st.mail;
}

// =============================================================
//  NHÂN VẬT (chibi 3D)
// =============================================================
function buildChar(p, o = {}) {
  const look = o.look || p.look;
  const skin = o.skin || "#f6cfa8";
  const shirt = o.shirt || p.shirt;
  const hair = o.hair || p.hair;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const P = { root, body };
  const sk = M(skin), sh = M(shirt), hr = M(hair), dark = M("#2b2d42");
  const legGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.36, 8);
  legGeo.translate(0, -0.18, 0);
  P.legs = [-0.12, 0.12].map((x) => {
    const l = mesh(legGeo, dark, x, 0.38, 0);
    const shoe = mesh(new THREE.SphereGeometry(0.1, 8, 6), M("#3a2418"), 0, -0.36, 0.04);
    shoe.scale.set(1, 0.6, 1.4);
    l.add(shoe);
    body.add(l);
    return l;
  });
  P.normal = new THREE.Group();
  body.add(P.normal);
  P.normal.add(mesh(new THREE.CylinderGeometry(0.26, 0.33, 0.52, 14), sh, 0, 0.62, 0));
  P.normal.add(mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.07, 14), M("#3a2418"), 0, 0.42, 0));
  P.normal.add(mesh(new THREE.TorusGeometry(0.2, 0.05, 6, 14), M("#" + shade(shirt, 0.4).getHexString()), 0, 0.88, 0).rotateX(Math.PI / 2));
  const armGeo = new THREE.CylinderGeometry(0.065, 0.06, 0.42, 8);
  armGeo.translate(0, -0.21, 0);
  P.arms = [-1, 1].map((s) => {
    const a = mesh(armGeo, sh, s * 0.33, 0.85, 0);
    a.rotation.z = s * 0.15;
    a.add(mesh(new THREE.SphereGeometry(0.075, 8, 6), sk, 0, -0.44, 0));
    P.normal.add(a);
    return a;
  });
  const head = new THREE.Group();
  head.position.y = 1.15;
  P.normal.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.3, 20, 16), sk));
  const eyeMat = o.eyes ? glowMat(o.eyes, 0.8) : M("#1b1b1b");
  [-0.1, 0.1].forEach((x) => {
    head.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), eyeMat, x, 0.02, 0.27, false));
    head.add(mesh(new THREE.SphereGeometry(0.015, 6, 4), M("#ffffff"), x + 0.015, 0.04, 0.31, false));
    const bl = mesh(new THREE.SphereGeometry(0.05, 8, 6), M("#ff9a9a"), x * 1.7, -0.08, 0.24, false);
    bl.scale.set(1, 0.6, 0.4);
    head.add(bl);
  });
  const mouth = mesh(new THREE.TorusGeometry(0.05, 0.012, 4, 10, Math.PI), M("#7a2e2e"), 0, -0.1, 0.285, false);
  mouth.rotation.z = Math.PI;
  head.add(mouth);
  if (look !== "cap" && look !== "grinch") {
    const cap = mesh(new THREE.SphereGeometry(0.318, 20, 12, 0, TAU, 0, Math.PI * 0.52), hr);
    cap.rotation.x = -0.35;
    head.add(cap);
  }
  if (["bow", "flower", "star"].includes(look)) head.add(mesh(new THREE.CylinderGeometry(0.27, 0.31, 0.5, 14), hr, 0, -0.18, -0.1));
  const acc = new THREE.Group();
  head.add(acc);
  const santaHat = () => {
    acc.add(mesh(new THREE.TorusGeometry(0.27, 0.07, 8, 18), M("#ffffff"), 0, 0.2, 0).rotateX(Math.PI / 2));
    const c = mesh(new THREE.ConeGeometry(0.27, 0.55, 16), M("#d62839"), 0, 0.45, -0.05);
    c.rotation.x = -0.5;
    c.add(mesh(new THREE.SphereGeometry(0.08, 8, 6), M("#ffffff"), 0, 0.28, 0));
    acc.add(c);
  };
  switch (look) {
    case "santa": case "grinch": santaHat(); break;
    case "bow":
      [-1, 1].forEach((s) => { const c = mesh(new THREE.ConeGeometry(0.11, 0.22, 10), M("#ff6fae"), s * 0.13, 0.3, 0); c.rotation.z = (s * Math.PI) / 2; acc.add(c); });
      acc.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), M("#ff3d8b"), 0, 0.3, 0));
      break;
    case "chef": {
      acc.add(mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.3, 16), M("#ffffff"), 0, 0.34, 0));
      const puff = mesh(new THREE.SphereGeometry(0.3, 14, 10), M("#ffffff"), 0, 0.56, 0);
      puff.scale.set(1, 0.65, 1);
      acc.add(puff);
      const mo = new THREE.Group();
      mo.position.set(0.05, 0.82, 0);
      mo.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), M("#9aa0aa")));
      [-1, 1].forEach((s) => mo.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), M("#f4a6b6"), s * 0.07, 0.08, 0)));
      mo.add(mesh(new THREE.SphereGeometry(0.02, 6, 4), M("#111111"), 0, 0.01, 0.1));
      acc.add(mo);
      break;
    }
    case "cap":
      acc.add(mesh(new THREE.SphereGeometry(0.32, 18, 10, 0, TAU, 0, Math.PI / 2), M("#1d4ed8"), 0, 0.02, 0));
      acc.add(mesh(new THREE.BoxGeometry(0.34, 0.03, 0.24), M("#1d4ed8"), 0, 0.05, 0.36));
      acc.add(mesh(new THREE.SphereGeometry(0.04, 6, 4), M("#ffd23f"), 0, 0.33, 0));
      break;
    case "grandma":
      acc.add(mesh(new THREE.SphereGeometry(0.14, 10, 8), hr, 0, 0.3, -0.14));
      [-0.1, 0.1].forEach((x) => acc.add(mesh(new THREE.TorusGeometry(0.065, 0.012, 6, 14), M("#333333"), x, 0.02, 0.3)));
      acc.add(mesh(new THREE.BoxGeometry(0.07, 0.015, 0.015), M("#333333"), 0, 0.03, 0.31));
      break;
    case "pineapple":
      for (let k = 0; k < 6; k++) {
        const c = mesh(new THREE.ConeGeometry(0.06, 0.42, 6), M(k % 2 ? "#3cb44b" : "#2d9e3a"), 0, 0.42, 0);
        c.rotation.set(Math.cos(k) * 0.45, 0, Math.sin(k * 1.7) * 0.45);
        acc.add(c);
      }
      break;
    case "wolf":
      [-1, 1].forEach((s) => {
        const e = mesh(new THREE.ConeGeometry(0.1, 0.28, 8), M("#6c757d"), s * 0.17, 0.32, 0);
        e.rotation.z = -s * 0.3;
        e.add(mesh(new THREE.ConeGeometry(0.05, 0.16, 6), M("#f4a6b6"), 0, -0.02, 0.04));
        acc.add(e);
      });
      break;
    case "flower":
      for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; acc.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), M("#ff8fc0"), 0.24 + Math.cos(a) * 0.07, 0.16 + Math.sin(a) * 0.07, 0.1)); }
      acc.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), M("#ffd23f"), 0.24, 0.16, 0.13));
      break;
    case "star": {
      acc.add(mesh(new THREE.TorusGeometry(0.29, 0.03, 6, 20), M("#ffd23f"), 0, 0.12, 0).rotateX(Math.PI / 2 - 0.3));
      const s = new THREE.Shape();
      for (let k = 0; k < 10; k++) { const r = k % 2 ? 0.07 : 0.16, a = (k / 10) * TAU + Math.PI / 2; k ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      acc.add(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }), glowMat("#ffd23f", 0.6), 0, 0.46, 0));
      break;
    }
  }
  P.gift = giftMesh("#e63946", 0.42);
  P.gift.position.set(0, 0.6, 0.36);
  body.add(P.gift);
  P.cloak = new THREE.Group();
  P.cloak.add(mesh(new THREE.ConeGeometry(0.55, 1.45, 16), M("#3b2a5a"), 0, 0.78, 0));
  P.cloak.add(mesh(new THREE.SphereGeometry(0.34, 14, 10), M("#2d1b4e"), 0, 1.24, 0));
  P.cloak.add(mesh(new THREE.SphereGeometry(0.26, 12, 10), M("#0d0718"), 0, 1.2, 0.12));
  [-0.09, 0.09].forEach((x) => P.cloak.add(mesh(new THREE.SphereGeometry(0.04, 6, 4), glowMat("#ffe066", 2), x, 1.22, 0.36, false)));
  P.cloak.visible = false;
  body.add(P.cloak);
  root.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  return P;
}

// Câu thoại của đoàn sói chạy qua làng
const WOLF_LINES = [
  "Awoooo! 🐺🌕",
  "Thơm mùi cừu quá 🤤",
  "Tối nay lẩu cừu nha anh em! 🍲",
  "Tui là dân làng thiệt mà 😇",
  "Đừng vote tui nha 🥺",
  "Tiên tri là đứa nào? 👀",
  "Tui ăn chay mà, sói gì đâu 🥬",
  "Cảnh sát trưởng đâu ra đây! 🤠",
  "Nhiệm vụ của mày là gì? Nói nhỏ thôi 🤫",
  "Ai thấy con sói kia không? 🔍",
];

// Biển biểu tình cầm trên tay
const _signTex = {};
function protestSign(text) {
  if (!_signTex[text]) _signTex[text] = canvasTex(128, 80, (c, w, h) => {
    c.fillStyle = "#fffdf5"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#dc2626"; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8);
    c.fillStyle = "#111"; c.font = "bold 30px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(text, w / 2, h / 2 + 2);
  });
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.6, 6), M("#8b5a2b"), 0.42, 1.3, 0));
  const board = mesh(new THREE.BoxGeometry(0.9, 0.56, 0.04), new THREE.MeshStandardMaterial({ map: _signTex[text] }), 0.42, 2.15, 0);
  g.add(board);
  return g;
}

class Char {
  constructor(p, o = {}) {
    Object.assign(this, { p, x: 0, y: 0, yaw: 0, carry: true, masked: false, speed: 5.5, path: [], anim: 0, moving: false, label: true, paused: false, jump: 0, jumpV: 0, wave: false, hidden: false, riding: false }, o);
    this.P = buildChar(p, o);
    this.tagH = o.tagH || ((o.look || p.look) === "chef" ? 2.45 : 2.0);
  }
  walk(pts, speed) {
    if (speed) this.speed = speed;
    this.path = pts.map((q) => ({ ...q }));
    if (!this.path.length) return Promise.resolve();
    return new Promise((res) => (this._res = res));
  }
  face(x, y) { this.yaw = Math.atan2(x - this.x, y - this.y); }
  hop() { this.jumpV = 4.5; this.jump = 0.001; }
  update(dt) {
    this.anim += dt;
    if (!this.riding) {
      if (this.jump > 0 || this.jumpV > 0) {
        this.jumpV -= 18 * dt;
        this.jump = Math.max(0, this.jump + this.jumpV * dt);
        if (this.jump === 0) this.jumpV = 0;
      }
      if (this.path.length && !this.paused) {
        const tg = this.path[0];
        const dx = tg.x - this.x, dy = tg.y - this.y, dist = Math.hypot(dx, dy), step = this.speed * dt;
        if (dist > 0.01) {
          let dyaw = Math.atan2(dx, dy) - this.yaw;
          dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
          this.yaw += dyaw * Math.min(1, dt * 12);
        }
        this.moving = true;
        if (dist <= step) {
          this.x = tg.x; this.y = tg.y; this.path.shift();
          if (!this.path.length) { this.moving = false; const r = this._res; this._res = null; r && r(); }
        } else { this.x += (dx / dist) * step; this.y += (dy / dist) * step; }
      } else this.moving = false;
    }
    const P = this.P;
    P.root.visible = !this.hidden;
    P.root.position.set(this.x, this.jump, this.y);
    P.root.rotation.y = this.yaw;
    const sw = this.moving ? Math.sin(this.anim * 14) : 0;
    P.legs[0].rotation.x = this.riding ? -1.2 : sw * 0.7;
    P.legs[1].rotation.x = this.riding ? -1.2 : -sw * 0.7;
    P.body.position.y = this.moving ? Math.abs(Math.sin(this.anim * 14)) * 0.06 : Math.sin(this.anim * 2) * 0.01;
    P.normal.visible = !this.masked;
    P.cloak.visible = this.masked;
    P.gift.visible = this.carry;
    if (this.carry) {
      P.arms.forEach((a) => a.rotation.set(-1.25, 0, 0));
    } else if (this.wave) {
      P.arms[0].rotation.set(sw * 0.6, 0, -0.15);
      P.arms[1].rotation.set(0, 0, 2.6 + Math.sin(this.anim * 9) * 0.35);
    } else {
      P.arms[0].rotation.set(-sw * 0.6, 0, -0.15);
      P.arms[1].rotation.set(sw * 0.6, 0, 0.15);
    }
  }
}

// =============================================================
//  XE TUẦN LỘC
// =============================================================
function buildSleigh() {
  const g = new THREE.Group();
  const red = M("#c1121f"), gold = M("#ffd23f", { metalness: 0.5, roughness: 0.35 }), brown = M("#8b5a2b");
  g.add(mesh(new THREE.BoxGeometry(1.2, 0.55, 1.8), red, 0, 0.65, 0));
  g.add(mesh(new THREE.BoxGeometry(1.2, 0.6, 0.3), red, 0, 1.05, -0.8));
  g.add(mesh(new THREE.BoxGeometry(1.26, 0.08, 1.86), gold, 0, 0.95, 0));
  [-0.55, 0.55].forEach((x) => {
    g.add(mesh(new THREE.BoxGeometry(0.08, 0.08, 2.3), gold, x, 0.12, 0.1));
    const curl = mesh(new THREE.TorusGeometry(0.28, 0.04, 6, 12, Math.PI), gold, x, 0.4, 1.25);
    curl.rotation.y = Math.PI / 2;
    curl.rotation.z = -Math.PI / 2;
    g.add(curl);
    [-0.5, 0.5].forEach((z) => g.add(mesh(new THREE.BoxGeometry(0.06, 0.35, 0.06), gold, x, 0.3, z)));
  });
  const deer = new THREE.Group();
  deer.position.set(0, 0, 2.6);
  const body = mesh(new THREE.SphereGeometry(0.4, 12, 10), brown, 0, 0.95, 0);
  body.scale.set(0.85, 0.8, 1.4);
  deer.add(body);
  [[-0.2, 0.35], [0.2, 0.35], [-0.2, -0.35], [0.2, -0.35]].forEach(([x, z]) => deer.add(mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.7, 6), M("#5e3a1d"), x, 0.45, z)));
  deer.add(mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.5, 8), brown, 0, 1.3, 0.45).rotateX(0.5));
  deer.add(mesh(new THREE.SphereGeometry(0.22, 12, 10), brown, 0, 1.6, 0.65));
  deer.add(mesh(new THREE.SphereGeometry(0.08, 8, 6), glowMat("#ff2a2a", 2), 0, 1.57, 0.87));
  [-1, 1].forEach((s) => {
    const an = mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.45, 5), M("#d9b98a"), s * 0.12, 1.92, 0.6);
    an.rotation.z = -s * 0.5;
    an.add(mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.22, 5), M("#d9b98a"), s * 0.08, 0.1, 0).rotateZ(s * 0.9));
    deer.add(an);
  });
  g.add(deer);
  [-0.3, 0.3].forEach((x) => g.add(mesh(new THREE.BoxGeometry(0.03, 0.03, 1.8), gold, x, 0.9, 1.75)));
  const gift = giftMesh("#4dc3ff", 0.5);
  gift.position.set(0.25, 0.95, -0.45);
  g.add(gift);
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  return { g, gift, deer };
}

// =============================================================
//  SCENE
// =============================================================
class Scene {
  constructor(stage, opts = {}) {
    this.stage = stage;
    this.overlay = stage.querySelector(".overlay");
    this.cv = stage.querySelector("canvas");
    const T = textures();
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: this.cv, antialias: true }));
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputEncoding = THREE.sRGBEncoding;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    const S = (this.scene = new THREE.Scene());
    S.background = T.sky;
    this.fogBase = new THREE.Color("#e9e4c4");
    S.fog = new THREE.Fog(this.fogBase.clone(), 50, 120);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 400);

    this.hemi = new THREE.HemisphereLight(0xdff1ff, 0x5d7a35, 1.1);
    S.add(this.hemi);
    const sun = (this.sun = new THREE.DirectionalLight(0xffe6c0, 2.2));
    sun.position.set(26, 38, 22);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 120 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    S.add(sun);

    this.fx = new Particles(S, 2500, true);
    this.fxn = new Particles(S, 2500, false);
    this.snow = new Snow(S);
    this.rain = new Rain(S);
    this.storm = 0; this.flash = 0; this.boltT = 3;
    this.veil = document.createElement("div");
    this.veil.className = "storm-veil";
    this.veil.innerHTML = `<svg class="bolt" viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="" /></svg>`;
    stage.insertBefore(this.veil, stage.querySelector(".overlay"));
    this.buildWorld();

    this.houses = {}; this.H = {}; this.plates = {};
    PLAYERS.forEach((p, i) => {
      this.houses[p.id] = { roof: p.roof, wall: p.wall, lit: false, ready: false, lights: true, snowman: false, wreath: true, mail: false, doorOpen: false };
      const h = buildHouse(i, p);
      const s = SLOTS[i];
      h.g.position.set(s.x, 0, s.y);
      h.g.rotation.y = Math.atan2(-Math.cos(s.a), -Math.sin(s.a));
      h.pick.userData.id = p.id;
      S.add(h.g);
      this.H[p.id] = h;
      applyHouse(h, this.houses[p.id]);
      h.g.updateMatrixWorld(true);
      h.chimneyW = h.g.localToWorld(h.chimney.clone());
      h.plateW = h.g.localToWorld(new THREE.Vector3(0, h.top + 0.5, 0));
      h.midW = h.g.localToWorld(new THREE.Vector3(0, h.top * 0.55, h.frontZ + 0.4));
      const el = document.createElement("div");
      el.className = "plate";
      el.innerHTML = `<span>${p.emoji}</span>${p.short}`;
      this.overlay.appendChild(el);
      this.plates[p.id] = el;
    });

    this.chars = []; this.bubbles = []; this.tweens = []; this.updaters = [];
    this.follow = null; this.blizzard = 0; this.hover = null; this.highlight = null; this.platesOn = true;
    this.t = 0; this.smokeT = 0; this.bulbT = 0; this.bulbPhase = 0;
    this.home = { x: 0, y: opts.homeY ?? -1.5 };
    this.cam = { ...this.home, zoom: 1 };
    this.camT = { ...this.cam };
    this.userAz = 0; this.camAz = 0; this.userZoom = 1;
    this.wasDrag = () => false;
    if (opts.interactive) this.enableControls();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(this.stage);
    this.last = performance.now();
    requestAnimationFrame((n) => this.loop(n));
  }

  // ---------- thế giới ----------
  buildWorld() {
    const S = this.scene, T = textures(), R = rng(2026);
    const ground = mesh(new THREE.CircleGeometry(160, 64), new THREE.MeshStandardMaterial({ color: "#a6c88a", map: T.grass }), 0, 0, 0, false, true);
    ground.rotation.x = -Math.PI / 2;
    S.add(ground);
    const clr = mesh(new THREE.CircleGeometry(25, 64), new THREE.MeshStandardMaterial({ color: "#f6ffe6", map: T.grassS, alphaMap: T.clearing, transparent: true, depthWrite: false }), 0, 0.01, 0, false, true);
    clr.rotation.x = -Math.PI / 2;
    S.add(clr);
    const dirtMat = new THREE.MeshStandardMaterial({ color: "#ffffff", map: T.dirt, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const ring = mesh(new THREE.RingGeometry(RING - 0.9, RING + 0.9, 96), dirtMat, 0, 0.03, 0, false, true);
    ring.rotation.x = -Math.PI / 2;
    S.add(ring);
    SLOTS.forEach((s) => {
      const len = RDOOR + 0.9 - RING;
      const sp = mesh(new THREE.PlaneGeometry(1.5, len), dirtMat, Math.cos(s.a) * (RING + len / 2), 0.035, Math.sin(s.a) * (RING + len / 2), false, true);
      sp.rotation.x = -Math.PI / 2;
      sp.rotation.z = -s.a + Math.PI / 2;
      S.add(sp);
    });
    const fireArea = mesh(new THREE.CircleGeometry(3.4, 32), dirtMat, 0, 0.03, 0, false, true);
    fireArea.rotation.x = -Math.PI / 2;
    S.add(fireArea);

    // ---- lửa trại ----
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      const st = mesh(new THREE.DodecahedronGeometry(0.32, 0), M(k % 2 ? "#8d8d86" : "#a3a29a"), Math.cos(a) * 1.25, 0.18, Math.sin(a) * 1.25);
      st.rotation.set(R() * 3, R() * 3, R() * 3);
      S.add(st);
    }
    for (let k = 0; k < 4; k++) {
      const holder = new THREE.Group();
      holder.rotation.y = (k / 4) * TAU;
      const lg = mesh(new THREE.CylinderGeometry(0.13, 0.15, 1.7, 8), M("#6b4226"), 0.35, 0.35, 0);
      lg.rotation.z = Math.PI / 2 - 0.55;
      holder.add(lg);
      S.add(holder);
    }
    S.add(mesh(new THREE.CircleGeometry(0.9, 16), glowMat("#ff5a00", 1.5), 0, 0.06, 0, false).rotateX(-Math.PI / 2));
    this.flames = [];
    [["#ff5a00", 0.75, 1.9, 0], ["#ff9a1f", 0.55, 1.5, 0.3], ["#ffd23f", 0.32, 1.05, 0.6]].forEach(([c, r, h, ph]) => {
      for (let k = 0; k < 3; k++) {
        const f = new THREE.Mesh(new THREE.ConeGeometry(r * (1 - k * 0.15) * 0.8, h * (1 - k * 0.1), 10, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.55, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
        const a = (k / 3) * TAU + ph;
        f.position.set(Math.cos(a) * 0.18 * k, h / 2 + 0.25, Math.sin(a) * 0.18 * k);
        f.userData = { ph: ph + k * 2.1, baseY: f.position.y };
        S.add(f);
        this.flames.push(f);
      }
    });
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.dot, color: "#ff9a3c", transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.set(6, 6, 1);
    glow.position.y = 1.2;
    S.add(glow);
    this.fireGlow = glow;
    this.fireLight = new THREE.PointLight(0xff8a3a, 2.2, 22, 1.6);
    this.fireLight.position.set(0, 2, 0);
    S.add(this.fireLight);
    // ghế khúc gỗ
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.3;
      const lg = mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.9, 12), M("#7a4a24"), Math.cos(a) * 4.8, 0.3, Math.sin(a) * 4.8);
      lg.rotation.z = Math.PI / 2;
      lg.rotation.y = -a + Math.PI / 2;
      [1, -1].forEach((s) => { const c = mesh(new THREE.CircleGeometry(0.3, 12), M("#d9a86c"), 0, s * 0.951, 0); c.rotation.x = -s * Math.PI / 2; lg.add(c); });
      S.add(lg);
    }

    // ---- cây thông Noel lớn phía sau ----
    const tg = new THREE.Group();
    const ta = -Math.PI / 2 + 0.22;
    tg.position.set(Math.cos(ta) * 22.5, 0, Math.sin(ta) * 22.5);
    tg.add(mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.6, 8), M("#5e3a1d"), 0, 0.8, 0));
    [[3.4, 3.2, 2.2], [2.8, 2.9, 4.0], [2.1, 2.6, 5.7], [1.4, 2.2, 7.2]].forEach(([rr, hh, y]) => tg.add(mesh(new THREE.ConeGeometry(rr, hh, 14), M("#2a6e45"), 0, y, 0)));
    this.bigBulbs = [];
    for (let k = 0; k < 46; k++) {
      const y = 1.8 + R() * 6.0, rr = Math.max(0.3, 3.3 - (y - 1.6) * 0.42), a = R() * TAU;
      const b = mesh(new THREE.SphereGeometry(0.14, 6, 5), BULB_MATS[k % 5], Math.cos(a) * rr, y, Math.sin(a) * rr, false, false);
      b.userData.k = k;
      this.bigBulbs.push(b);
      tg.add(b);
    }
    const star = new THREE.Shape();
    for (let k = 0; k < 10; k++) { const rr = k % 2 ? 0.28 : 0.65, a = (k / 10) * TAU + Math.PI / 2; k ? star.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : star.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    this.bigStar = mesh(new THREE.ExtrudeGeometry(star, { depth: 0.18, bevelEnabled: false }), glowMat("#ffd700", 1.8), 0, 8.8, -0.09);
    tg.add(this.bigStar);
    [["#e63946", 1.6, 0.6], ["#4dc3ff", -1.2, 1.2], ["#9d4edd", 0.2, 1.9], ["#2a9d8f", -2, -0.3], ["#ffd23f", 2.2, -0.5]].forEach(([c, x, z]) => tg.add(giftMesh(c, 0.7).translateX(x).translateZ(z)));
    tg.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    S.add(tg);
    this.treePos = { x: tg.position.x, y: tg.position.z };

    // ---- đèn lồng trên cột ----
    SLOTS.forEach((s) => {
      const a = s.a + Math.PI / NH;
      const lp = new THREE.Group();
      lp.position.set(Math.cos(a) * (RING + 1.6), 0, Math.sin(a) * (RING + 1.6));
      lp.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.3, 6), M("#3a2a1a"), 0, 1.15, 0));
      lp.add(mesh(new THREE.BoxGeometry(0.34, 0.42, 0.34), glowMat("#ffd27a", 1.6), 0, 2.45, 0, false));
      lp.add(mesh(new THREE.ConeGeometry(0.3, 0.22, 4), M("#2b2b2b"), 0, 2.77, 0).rotateY(Math.PI / 4));
      S.add(lp);
    });

    // ---- rừng (instanced) ----
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 1, 6); trunkGeo.translate(0, 0.5, 0);
    const coneGeo = new THREE.ConeGeometry(1, 1, 9); coneGeo.translate(0, 0.5, 0);
    const ballGeo = new THREE.SphereGeometry(1, 12, 10);
    const trees = [];
    for (let k = 0; k < 330; k++) {
      const rr = 20.5 + Math.pow(R(), 0.8) * 62, a = R() * TAU;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      if (Math.hypot(x - this.treePos.x, z - this.treePos.y) < 4.5) continue;
      const t = R();
      trees.push({ x, z, type: t < 0.45 ? "pine" : t < 0.82 ? "round" : "cypress", s: 0.8 + R() * 0.7 });
    }
    const nPine = trees.filter((t) => t.type === "pine").length, nRound = trees.filter((t) => t.type === "round").length;
    const trunks = new THREE.InstancedMesh(trunkGeo, M("#6b4226"), trees.length);
    const cones = new THREE.InstancedMesh(coneGeo, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9 }), nPine * 3);
    const balls = new THREE.InstancedMesh(ballGeo, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9 }), nRound * 4 + (trees.length - nPine - nRound));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    let it = 0, ic = 0, ib = 0;
    const pineC = ["#2f6b3a", "#3a7d44", "#285c33", "#33733f"], roundC = ["#6fae3c", "#82c04a", "#5e9e34", "#9acb55", "#77b843"], cypC = ["#3d7a35", "#4a8a3a"];
    trees.forEach((t) => {
      const s = t.s, th = t.type === "pine" ? 1.4 : t.type === "round" ? 2.0 : 1.0;
      m4.compose(v.set(t.x, 0, t.z), q.identity(), sc.set(s, th * s, s));
      trunks.setMatrixAt(it++, m4);
      if (t.type === "pine") {
        const c = pineC[(R() * pineC.length) | 0];
        [[2.4, 2.6, 1.0], [1.9, 2.3, 2.4], [1.3, 2.0, 3.7]].forEach(([r0, h0, y0]) => {
          m4.compose(v.set(t.x, y0 * s, t.z), q.setFromAxisAngle(up, R() * 3), sc.set(r0 * s, h0 * s, r0 * s));
          cones.setMatrixAt(ic, m4); cones.setColorAt(ic++, col.set(c));
        });
      } else if (t.type === "round") {
        const c = roundC[(R() * roundC.length) | 0];
        [[0, 3.3, 0, 1.9], [0.9, 2.8, 0.3, 1.3], [-0.8, 2.9, -0.4, 1.4], [0.1, 4.3, 0.2, 1.3]].forEach(([dx, dy, dz, r0]) => {
          m4.compose(v.set(t.x + dx * s, dy * s, t.z + dz * s), q.identity(), sc.set(r0 * s, r0 * s * 0.92, r0 * s));
          balls.setMatrixAt(ib, m4); balls.setColorAt(ib++, col.set(c).offsetHSL(0, 0, (R() - 0.5) * 0.06));
        });
      } else {
        m4.compose(v.set(t.x, 3.2 * s, t.z), q.identity(), sc.set(0.85 * s, 3.0 * s, 0.85 * s));
        balls.setMatrixAt(ib, m4); balls.setColorAt(ib++, col.set(cypC[(R() * 2) | 0]));
      }
    });
    [trunks, cones, balls].forEach((im) => { im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; S.add(im); });

    // ---- bụi cây, hoa, cỏ, đá, nấm ----
    const okSpot = (x, z) => {
      const rr = Math.hypot(x, z), a = Math.atan2(z, x);
      if (Math.abs(rr - RING) < 1.3 || rr < 6) return false;
      for (const s of SLOTS) {
        if (Math.hypot(x - s.x, z - s.y) < 3.6) return false;
        if (rr > RING && rr < RDOOR + 1.4 && Math.abs(Math.atan2(Math.sin(a - s.a), Math.cos(a - s.a))) * rr < 1.3) return false;
      }
      return true;
    };
    const scatter = (n, rMin, rMax) => { const pts = []; let g = 0; while (pts.length < n && g++ < n * 30) { const rr = rMin + R() * (rMax - rMin), a = R() * TAU, x = Math.cos(a) * rr, z = Math.sin(a) * rr; if (okSpot(x, z)) pts.push([x, z]); } return pts; };
    const bushPts = scatter(46, 16.5, 21);
    const bushes = new THREE.InstancedMesh(ballGeo, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9 }), bushPts.length * 2);
    let bi = 0;
    bushPts.forEach(([x, z]) => {
      const s = 0.5 + R() * 0.5, c = roundC[(R() * roundC.length) | 0];
      [[0, 0], [0.5, 0.3]].forEach(([dx, dz], k) => {
        m4.compose(v.set(x + dx * s, 0.35 * s, z + dz * s), q.identity(), sc.set(s * (1 - k * 0.3), s * 0.75 * (1 - k * 0.3), s * (1 - k * 0.3)));
        bushes.setMatrixAt(bi, m4); bushes.setColorAt(bi++, col.set(c));
      });
    });
    bushes.castShadow = true; bushes.receiveShadow = true;
    S.add(bushes);
    const flowerPts = scatter(380, 5.5, 22);
    const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 6, 5), new THREE.MeshStandardMaterial({ color: "#ffffff" }), flowerPts.length);
    const fc = ["#ff5d73", "#ffd166", "#ffffff", "#ff8fab", "#c77dff", "#ffa94d"];
    flowerPts.forEach(([x, z], k) => { m4.compose(v.set(x, 0.12, z), q.identity(), sc.set(1, 1, 1)); flowers.setMatrixAt(k, m4); flowers.setColorAt(k, col.set(fc[(R() * fc.length) | 0])); });
    S.add(flowers);
    const tuftPts = scatter(500, 5, 24);
    const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.07, 0.35, 4), new THREE.MeshStandardMaterial({ color: "#ffffff" }), tuftPts.length * 3);
    let ti = 0;
    const eul = new THREE.Euler();
    tuftPts.forEach(([x, z]) => [0, 1, 2].forEach((k) => {
      m4.compose(v.set(x + (R() - 0.5) * 0.2, 0.15, z + (R() - 0.5) * 0.2), q.setFromEuler(eul.set((R() - 0.5) * 0.6, 0, (R() - 0.5) * 0.6)), sc.set(1, 0.7 + R() * 0.6, 1));
      tufts.setMatrixAt(ti, m4); tufts.setColorAt(ti++, col.set(["#5e9e34", "#6fae3c", "#4f8a2c"][k]));
    }));
    S.add(tufts);
    const rockPts = scatter(22, 7, 22);
    const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.5, 0), M("#9c9a90"), rockPts.length);
    rockPts.forEach(([x, z], k) => { const s = 0.4 + R() * 0.8; m4.compose(v.set(x, 0.15 * s, z), q.setFromEuler(eul.set(R(), R() * 3, R())), sc.set(s, s * 0.7, s)); rocks.setMatrixAt(k, m4); });
    rocks.castShadow = true; rocks.receiveShadow = true;
    S.add(rocks);
    scatter(14, 16, 22).forEach(([x, z]) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.3, 6), M("#f4ead5"), 0, 0.15, 0));
      g.add(mesh(new THREE.SphereGeometry(0.2, 10, 6, 0, TAU, 0, Math.PI / 2), M("#e63946"), 0, 0.28, 0));
      g.add(mesh(new THREE.SphereGeometry(0.035, 5, 4), M("#ffffff"), 0.08, 0.42, 0.05));
      S.add(g);
    });

    // ---- cừu ----
    this.sheep = [];
    for (let k = 0; k < 5; k++) {
      const g = new THREE.Group();
      const wool = M("#fbfbf6");
      const b = mesh(new THREE.IcosahedronGeometry(0.55, 1), wool, 0, 0.62, 0);
      b.scale.set(0.9, 0.78, 1.2);
      g.add(b);
      [[0.3, 0.85, 0.3], [-0.3, 0.85, 0.2], [0, 0.95, -0.3], [0.25, 0.7, -0.45]].forEach(([x, y, z]) => g.add(mesh(new THREE.IcosahedronGeometry(0.3, 1), wool, x, y, z)));
      const head = mesh(new THREE.SphereGeometry(0.24, 12, 10), M("#3b3b3b"), 0, 0.78, 0.68);
      head.scale.set(0.85, 1, 1.15);
      g.add(head);
      [-1, 1].forEach((s) => {
        g.add(mesh(new THREE.SphereGeometry(0.05, 6, 4), M("#ffffff"), s * 0.1, 0.86, 0.9));
        const ear = mesh(new THREE.SphereGeometry(0.09, 6, 4), M("#3b3b3b"), s * 0.22, 0.86, 0.62);
        ear.scale.set(1.6, 0.5, 0.8);
        g.add(ear);
      });
      g.add(mesh(new THREE.IcosahedronGeometry(0.18, 1), wool, 0, 1.0, 0.6));
      const legs = [];
      [[-0.22, 0.3], [0.22, 0.3], [-0.22, -0.3], [0.22, -0.3]].forEach(([x, z]) => { const l = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 6), M("#3b3b3b"), x, 0.2, z); legs.push(l); g.add(l); });
      g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      g.scale.setScalar(0.85);
      const a = R() * TAU, rr = 6.3 + R() * 3;
      this.sheep.push({ g, legs, x: Math.cos(a) * rr, y: Math.sin(a) * rr, tx: 0, ty: 0, yaw: R() * TAU, wait: R() * 4, moving: false, t: R() * 10 });
      S.add(g);
    }
  }

  resize() {
    const w = this.stage.clientWidth, h = this.stage.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const tv = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    this.baseDist = Math.min(115, Math.max(23.5 / (tv * this.camera.aspect), 15.5 / tv));
    this.fx.mat.uniforms.uScale.value = this.fxn.mat.uniforms.uScale.value = this.snow.mat.uniforms.uScale.value = (h * this.renderer.getPixelRatio()) / (2 * tv);
    this.stage.style.setProperty("--u", Math.min(w, (h * 16) / 9) / 480);
  }

  enableControls() {
    const cv = this.cv;
    const pts = new Map();
    let moved = 0, pinch0 = 0, zoom0 = 1;
    cv.addEventListener("pointerdown", (e) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) moved = 0;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = this.userZoom; }
    });
    window.addEventListener("pointermove", (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 1) {
        moved += Math.abs(dx) + Math.abs(dy);
        if (moved > 6) { this.userAz -= dx * 0.006; cv.style.cursor = "grabbing"; }
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        this.userZoom = Math.max(0.75, Math.min(2.8, (zoom0 * Math.hypot(a.x - b.x, a.y - b.y)) / pinch0));
        moved = 99;
      }
    });
    const up = (e) => { pts.delete(e.pointerId); cv.style.cursor = ""; };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    cv.addEventListener("wheel", (e) => { e.preventDefault(); this.userZoom = Math.max(0.75, Math.min(2.8, this.userZoom * (e.deltaY > 0 ? 0.92 : 1.08))); }, { passive: false });
    this.wasDrag = () => moved > 6;
  }

  // ---------- trạng thái nhà ----------
  setHouse(id, patch) {
    Object.assign(this.houses[id], patch);
    const st = this.houses[id];
    applyHouse(this.H[id], st);
    this.plates[id].classList.toggle("lit", !!st.lit);
    this.plates[id].classList.toggle("ready", !!st.ready);
  }
  pick(clientX, clientY) {
    const r = this.cv.getBoundingClientRect();
    const v = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const rc = new THREE.Raycaster();
    rc.setFromCamera(v, this.camera);
    const hits = rc.intersectObjects(Object.values(this.H).map((h) => h.pick), false);
    return hits.length ? hits[0].object.userData.id : null;
  }

  // ---------- đường đi ----------
  door(id) { return { ...slotOf(id).door }; }
  ringPt(a) { return { x: Math.cos(a) * RING, y: Math.sin(a) * RING }; }
  edgePoint(a) { return { x: Math.cos(a) * EDGE, y: Math.sin(a) * EDGE }; }
  gapAngle(id) { return slotOf(id).a + Math.PI / NH; }
  houseCenter(id) { const s = slotOf(id); return { x: s.x, y: s.y }; }
  arc(a1, a2) {
    const d = Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1));
    const n = Math.max(1, Math.ceil(Math.abs(d) / 0.2));
    const pts = [];
    for (let k = 1; k <= n; k++) pts.push(this.ringPt(a1 + (d * k) / n));
    return pts;
  }
  routeFrom(pt, toId) {
    const a = Math.atan2(pt.y, pt.x), s2 = slotOf(toId);
    return [this.ringPt(a), ...this.arc(a, s2.a), { ...s2.door }];
  }
  path(fromId, toId) { const s1 = slotOf(fromId); return [this.ringPt(s1.a), ...this.arc(s1.a, slotOf(toId).a), this.door(toId)]; }
  homePath(ch, id) { return this.routeFrom(ch, id); }
  plazaSpot(i, n) { const a = (i / n) * TAU + 0.2; return { x: Math.cos(a) * 6.8, y: Math.sin(a) * 6.8 }; }

  // ---------- nhân vật ----------
  addChar(p, o) {
    const ch = new Char(p, o);
    this.scene.add(ch.P.root);
    if (ch.label) {
      ch.tag = document.createElement("div");
      ch.tag.className = "tag";
      this.overlay.appendChild(ch.tag);
    }
    this.chars.push(ch);
    ch.update(0);
    return ch;
  }
  removeChar(ch) {
    this.chars = this.chars.filter((c) => c !== ch);
    this.scene.remove(ch.P.root);
    ch.tag && ch.tag.remove();
    if (this.follow === ch) this.follow = null;
  }
  // chờ theo thời gian của cảnh 3D (máy chậm thì hoạt ảnh vẫn khớp nhau)
  after(sec) {
    const end = this.t + sec;
    return new Promise((res) => this.updaters.push(() => { if (this.t >= end) { res(); return false; } }));
  }

  // ---------- tia chớp ----------
  lightning() {
    this.flash = 1;
    let x = 10 + Math.random() * 80, y = 0;
    const pts = [[x, y]];
    while (y < 55) { y += 5 + Math.random() * 8; x += (Math.random() - 0.5) * 12; pts.push([x, y]); }
    const pl = this.veil.querySelector("polyline");
    pl.setAttribute("points", pts.map((p) => p.join(",")).join(" "));
    this.veil.classList.remove("zap"); void this.veil.offsetWidth; this.veil.classList.add("zap");
    setTimeout(() => window.Sfx && Sfx.thunder && Sfx.thunder(), 250 + Math.random() * 600);
  }

  // ---------- bia mộ trước nhà (Ma sói) ----------
  setTomb(id, on) {
    this.tombs = this.tombs || {};
    if (!on) { if (this.tombs[id]) { this.scene.remove(this.tombs[id]); delete this.tombs[id]; } return; }
    if (this.tombs[id]) return;
    const s = slotOf(id), g = new THREE.Group();
    const stone = M("#a3a9b0");
    g.add(mesh(new THREE.BoxGeometry(0.9, 0.9, 0.24), stone, 0, 0.45, 0));
    const top = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.24, 20), stone, 0, 0.9, 0);
    top.rotation.x = Math.PI / 2;
    g.add(top);
    g.add(mesh(new THREE.BoxGeometry(0.09, 0.5, 0.05), M("#5b6168"), 0, 0.85, 0.13));
    g.add(mesh(new THREE.BoxGeometry(0.32, 0.09, 0.05), M("#5b6168"), 0, 0.95, 0.13));
    const mound = mesh(new THREE.SphereGeometry(0.6, 14, 8), M("#6b4a2b"), 0, 0, 0.55, false, true);
    mound.scale.set(0.9, 0.25, 1.1);
    g.add(mound);
    const side = { x: -Math.sin(s.a), y: Math.cos(s.a) };
    g.position.set(s.door.x + side.x * 1.6 - Math.cos(s.a) * 0.6, 0, s.door.y + side.y * 1.6 - Math.sin(s.a) * 0.6);
    g.rotation.y = Math.atan2(-Math.cos(s.a), -Math.sin(s.a));
    g.scale.setScalar(1.6);
    g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    this.scene.add(g);
    this.tombs[id] = g;
    this.poof(g.position.x, g.position.z, 0.6);
  }

  // ---------- đoàn biểu tình Paris chạy ngang làng ----------
  // ---------- đoàn chạy ngang làng: biểu tình Paris, hoặc đoàn sói (wolf: true) ----------
  parade(opts = {}) {
    if (this.paradeOn) return;
    const wolf = !!opts.wolf;
    this.paradeOn = true;
    setTimeout(() => (this.paradeOn = false), 30000); // phòng khi nhân vật bị xoá giữa chừng
    const k1 = (Math.random() * NH) | 0, k2 = (k1 + 4 + ((Math.random() * 2) | 0)) % NH;
    const g1 = Math.PI / 2 + k1 * TAU / NH, g2 = Math.PI / 2 + k2 * TAU / NH;
    const a = this.ringPt(g1), b = this.ringPt(g2);
    // điểm giữa lệch khỏi đống lửa
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ml = Math.hypot(mx, my) || 1;
    const mid = { x: (mx / ml) * 7, y: (my / ml) * 7 };
    const route = [this.edgePoint(g1), a, mid, b, { x: Math.cos(g2) * EDGE * 1.25, y: Math.sin(g2) * EDGE * 1.25 }];
    const n = 8 + ((Math.random() * 3) | 0);
    const shirts = ["#1d4ed8", "#ffffff", "#dc2626", "#f59e0b", "#16a34a", "#7c3aed", "#334155", "#ec4899"];
    const hairs = ["#2b1a10", "#5a3a1e", "#c98b3a", "#111111", "#8a8a8a", "#d9a066"];
    const looks = ["cap", "bow", "flower", "none", "none", "cap"];
    let left = n;
    for (let i = 0; i < n; i++) {
      const jx = (Math.random() - 0.5) * 2.4, jy = (Math.random() - 0.5) * 2.4;
      const pts = route.map((q) => ({ x: q.x + jx, y: q.y + jy }));
      const back = 1 + i * 0.9 + Math.random() * 0.6; // xếp hàng phía sau người dẫn đầu
      const dx = pts[1].x - pts[0].x, dy = pts[1].y - pts[0].y, dl = Math.hypot(dx, dy);
      const start = { x: pts[0].x - (dx / dl) * back, y: pts[0].y - (dy / dl) * back };
      const p = wolf
        ? { id: "wolf" + i, name: "", short: "", emoji: "", shirt: ["#4b4f58", "#5c6370", "#3d424a", "#6b7280"][i % 4], hair: ["#6c757d", "#4b5057", "#8a8f99"][i % 3], look: "wolf" }
        : { id: "paris" + i, name: "", short: "", emoji: "", shirt: shirts[(Math.random() * shirts.length) | 0], hair: hairs[(Math.random() * hairs.length) | 0], look: looks[(Math.random() * looks.length) | 0] };
      const ch = this.addChar(p, wolf
        ? { ...start, carry: false, label: false, speed: 8 + Math.random() * 2, skin: "#a7adb5", eyes: "#ffd23f" }
        : { ...start, carry: false, label: false, speed: 7 + Math.random() * 1.5 });
      ch.parade = true;
      if (wolf) {
        if (i === 0) this.say(ch, "🐺 Ma sói 2026 tới rồi! Tin ai, ngờ ai? 👀", 9000);
        else if (i % 2 === 1) setTimeout(() => this.chars.includes(ch) && this.say(ch, WOLF_LINES[(Math.random() * WOLF_LINES.length) | 0], 2000, "small"), 2200 + i * 650 + Math.random() * 500);
        if (Math.random() < 0.4) setTimeout(() => this.chars.includes(ch) && ch.hop(), 1500 + Math.random() * 4000);
      } else {
        if (i % 2 === 0) ch.P.root.add(protestSign(i % 4 === 0 ? "GRÈVE !" : "NON !"));
        if (i === 0) this.say(ch, "Nhanh nha, đoàn biểu tình Paris đến rồi! 🏃💨", 9000);
        else if (Math.random() < 0.2) setTimeout(() => this.chars.includes(ch) && this.say(ch, ["✊ Grève !", "Non ! Non !", "Allez ! 📢", "Liberté ! 🇫🇷"][(Math.random() * 4) | 0], 1600, "small"), 1500 + Math.random() * 4000);
      }
      ch.walk(pts).then(() => { this.removeChar(ch); if (--left === 0) this.paradeOn = false; });
    }
    // dân làng hoảng hồn
    const id = PLAYERS[(Math.random() * PLAYERS.length) | 0].id;
    setTimeout(() => this.sayHouse(id, wolf ? "Sói!! Khoá cửa, tắt đèn, giả chết!! 😱" : "Ối giời ơi! Đóng cửa lại! 😱", 2200), 2500);
  }
  async openDoor(id, ms = 900) {
    Sfx.door();
    this.setHouse(id, { doorOpen: true });
    await wait(ms);
    this.setHouse(id, { doorOpen: false });
  }
  async knock(ch, id) {
    const s = slotOf(id);
    ch.face(s.x, s.y);
    for (let i = 0; i < 2; i++) { Sfx.knock(); ch.hop(); await wait(330); }
    this.say(ch, "Cốc cốc! 🎁", 1400);
    await wait(900);
  }

  // ---------- bong bóng thoại ----------
  say(target, text, ms = 1800, cls = "") {
    const el = document.createElement("div");
    el.className = "bubble " + cls;
    el.textContent = text;
    this.overlay.appendChild(el);
    const v = new THREE.Vector3();
    const pos = target instanceof Char ? () => v.set(target.x, target.tagH + 0.6 + target.jump, target.y) : () => target;
    const b = { el, pos, until: this.t + ms / 1000 };
    this.bubbles.push(b);
    return b;
  }
  sayHouse(id, text, ms) { return this.say(this.H[id].midW, text, ms, "from-house"); }

  // ---------- camera ----------
  focus(x, y, zoom = 1.6) { this.follow = null; Object.assign(this.camT, { x, y, zoom }); }
  // nhìn thẳng vào mặt trước ngôi nhà (camera đứng phía lửa trại)
  focusHouse(id, zoom = 1.8) {
    const s = slotOf(id);
    this.focus(s.x * 0.86, s.y * 0.86, zoom);
    this.azOverride = Math.atan2(-Math.cos(s.a), -Math.sin(s.a));
  }
  reset() { this.follow = null; this.azOverride = null; Object.assign(this.camT, { ...this.home, zoom: 1 }); }
  // bám theo nhân vật, camera đứng phía lửa trại nhìn ra để thấy mặt trước các ngôi nhà
  track(ch, zoom = 1.9) { this.follow = ch; this.camT.zoom = zoom; }

  // ---------- hiệu ứng ----------
  burst(x, y, z, n, colors, o = {}) {
    for (let i = 0; i < n; i++) {
      const th = Math.random() * TAU, ph = Math.acos(2 * Math.random() - 1), v = (o.speed || 5) * (0.5 + Math.random() * 0.5);
      (o.additive === false ? this.fxn : this.fx).add({
        x, y, z, vx: Math.sin(ph) * Math.cos(th) * v, vy: Math.cos(ph) * v + (o.up || 0), vz: Math.sin(ph) * Math.sin(th) * v,
        g: o.g ?? 3, drag: o.drag ?? 1.2, life: (o.life || 1.4) * (0.6 + Math.random() * 0.4), color: colors[(Math.random() * colors.length) | 0],
        s0: o.size || 0.25, s1: o.size1 ?? (o.size || 0.25) * 0.5,
      });
    }
  }
  firework(x, y, h = 12) {
    this.fx.add({
      x, y: 1, z: y, vy: 16, g: 0, life: (h - 1) / 16, color: "#fff3b0", s0: 0.35,
      onDeath: (p) => {
        Sfx.boom();
        const c = [BULB_COLORS[(Math.random() * 5) | 0], BULB_COLORS[(Math.random() * 5) | 0], "#ffffff"];
        this.burst(p.x, p.y, p.z, 90, c, { speed: 8, g: 2.5, drag: 1.4, life: 1.8, size: 0.4 });
      },
    });
  }
  fireworks(x, y, n = 4) {
    for (let i = 0; i < n; i++) setTimeout(() => this.firework(x + (Math.random() - 0.5) * 8, y + (Math.random() - 0.5) * 8, 10 + Math.random() * 5), i * 280);
  }
  poof(x, y, h = 1) { Sfx.poof(); this.burst(x, h, y, 50, ["#ffffff", "#e8ecff", "#d6dcf5"], { additive: false, speed: 3, g: -0.5, drag: 2.5, life: 1, size: 0.5, size1: 1.1 }); }
  confettiAt(x, y, h = 1.5) { this.burst(x, h, y, 80, BULB_COLORS.concat(["#ffffff"]), { additive: false, speed: 6, up: 4, g: 6, drag: 1.5, life: 1.8, size: 0.18 }); }
  throwPinecone(fromId, ch) {
    const from = this.H[fromId].midW.clone();
    const cone = mesh(new THREE.ConeGeometry(0.16, 0.38, 7), M("#7a4a24"), from.x, from.y, from.z);
    this.scene.add(cone);
    return new Promise((res) => {
      let k = 0;
      this.updaters.push((dt) => {
        k = Math.min(1, k + dt * 1.4);
        const tx = ch.x, ty = ch.y, th = 1.2;
        cone.position.set(from.x + (tx - from.x) * k, from.y + (th - from.y) * k + Math.sin(k * Math.PI) * 3, from.z + (ty - from.z) * k);
        cone.rotation.x += dt * 12;
        if (k >= 1) {
          this.scene.remove(cone);
          this.burst(tx, th, ty, 20, ["#7a4a24", "#a0703c", "#5e3a1d"], { additive: false, speed: 3, g: 6, life: 0.6, size: 0.15 });
          res();
          return false;
        }
        return true;
      });
    });
  }
  tween(obj, to, dur, ease = (k) => k) {
    const from = {};
    for (const k in to) from[k] = obj[k];
    return new Promise((res) => this.tweens.push({ obj, from, to, dur, k: 0, ease, res }));
  }
  makeSleigh() {
    const sl = buildSleigh();
    this.scene.add(sl.g);
    const o = { x: 0, h: 0, y: 0, rider: null, gifts: true, lastX: 0, lastY: 0 };
    const wp = new THREE.Vector3();
    o.update = () => {
      const dx = o.x - o.lastX, dy = o.y - o.lastY;
      if (Math.hypot(dx, dy) > 0.002) sl.g.rotation.y = Math.atan2(dx, dy);
      o.lastX = o.x; o.lastY = o.y;
      sl.g.position.set(o.x, o.h + Math.sin(this.t * 4) * 0.08, o.y);
      sl.gift.visible = o.gifts;
      sl.deer.rotation.x = Math.sin(this.t * 10) * 0.05;
      if (o.rider) {
        sl.g.updateMatrixWorld(true);
        sl.g.localToWorld(wp.set(0, 0.55, -0.1));
        Object.assign(o.rider, { x: wp.x, y: wp.z, jump: wp.y, yaw: sl.g.rotation.y });
      }
      if (o.h > 0.5 && Math.random() < 0.6) this.fx.add({ x: o.x + (Math.random() - 0.5), y: o.h + 0.3, z: o.y + (Math.random() - 0.5), vy: -0.3, life: 1.2, color: ["#ffe9a8", "#ffffff", "#ffd23f"][(Math.random() * 3) | 0], s0: 0.25, s1: 0.05 });
      return !o.dead;
    };
    o.remove = () => { o.dead = true; this.scene.remove(sl.g); };
    this.updaters.push(o.update);
    return o;
  }
  makeGift(color = "#4dc3ff") {
    const g = giftMesh(color, 0.5);
    this.scene.add(g);
    const o = { x: 0, h: 0, y: 0 };
    o.update = () => { g.position.set(o.x, o.h, o.y); g.rotation.y += 0.05; return !o.dead; };
    o.remove = () => { o.dead = true; this.scene.remove(g); };
    this.updaters.push(o.update);
    return o;
  }

  // ---------- vòng lặp ----------
  loop(now) {
    if (this.sleep) { this.last = now; requestAnimationFrame((n) => this.loop(n)); return; }
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    this.syncDom();
    requestAnimationFrame((n) => this.loop(n));
  }
  update(dt) {
    const t = (this.t += dt);
    this.tweens = this.tweens.filter((tw) => {
      tw.k = Math.min(1, tw.k + dt / tw.dur);
      const e = tw.ease(tw.k);
      for (const key in tw.to) tw.obj[key] = tw.from[key] + (tw.to[key] - tw.from[key]) * e;
      if (tw.k >= 1) { tw.res(); return false; }
      return true;
    });
    this.updaters = this.updaters.filter((u) => u(dt) !== false);
    this.chars.forEach((c) => c.update(dt));
    // lâu lâu đoàn biểu tình chạy qua
    if (this.paradeT === undefined) this.paradeT = 20 + Math.random() * 20;
    if ((this.paradeT -= dt) <= 0) { this.paradeT = 50 + Math.random() * 50; this.parade(); }
    // lửa trại
    this.flames.forEach((f) => {
      const ph = f.userData.ph, k = 1 + Math.sin(t * 9 + ph) * 0.12 + Math.sin(t * 23 + ph * 2) * 0.06;
      f.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k));
      f.position.y = f.userData.baseY * k;
      f.rotation.y = t * 0.8 + ph;
    });
    this.fireLight.intensity = 2 + Math.sin(t * 13) * 0.25 + Math.sin(t * 31) * 0.15;
    this.fireGlow.material.opacity = 0.45 + Math.sin(t * 11) * 0.08;
    if (Math.random() < dt * 14) this.fx.add({ x: (Math.random() - 0.5) * 0.8, y: 1, z: (Math.random() - 0.5) * 0.8, vx: (Math.random() - 0.5) * 0.6, vy: 2 + Math.random() * 2, vz: (Math.random() - 0.5) * 0.6, life: 1.5, color: Math.random() < 0.5 ? "#ffb347" : "#ffd23f", s0: 0.14, s1: 0.03 });
    for (let k = 0; k < 3; k++) if (Math.random() < dt * 30) this.fx.add({ x: (Math.random() - 0.5) * 0.9, y: 0.4, z: (Math.random() - 0.5) * 0.9, vx: (Math.random() - 0.5) * 0.3, vy: 1.6 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 0.3, drag: 0.5, life: 0.9, color: ["#ff5a00", "#ff8c1a", "#ffc43d"][k], s0: 0.9 - k * 0.15, s1: 0.15, a0: 0.55 });
    if (Math.random() < dt * 4) this.fxn.add({ x: (Math.random() - 0.5) * 0.4, y: 2.6, z: (Math.random() - 0.5) * 0.4, vy: 1.1, vx: 0.2, life: 3, color: "#c9c4bb", s0: 0.6, s1: 2.2, a0: 0.3, fadeIn: true });
    // đom đóm
    if (Math.random() < dt * 6) { const a = Math.random() * TAU, rr = 17 + Math.random() * 8; this.fx.add({ x: Math.cos(a) * rr, y: 0.5 + Math.random() * 2.5, z: Math.sin(a) * rr, vx: (Math.random() - 0.5) * 0.4, vy: (Math.random() - 0.5) * 0.2, vz: (Math.random() - 0.5) * 0.4, life: 5, color: "#e8ff8a", s0: 0.22, fadeIn: true, blink: Math.random() * 6 }); }
    // khói ống khói
    this.smokeT += dt;
    if (this.smokeT > 0.25) {
      this.smokeT = 0;
      PLAYERS.forEach((p) => {
        if (!this.houses[p.id].ready) return;
        const c = this.H[p.id].chimneyW;
        this.fxn.add({ x: c.x + (Math.random() - 0.5) * 0.2, y: c.y + 0.1, z: c.z + (Math.random() - 0.5) * 0.2, vx: 0.35, vy: 1.1, vz: 0.1, life: 3.2, color: "#eeeeea", s0: 0.45, s1: 1.8, a0: 0.6, fadeIn: true });
      });
    }
    // bão: tối trời, mưa, chớp
    const sm = this.storm;
    if (sm > 0.55) {
      this.boltT -= dt;
      if (this.boltT <= 0) { this.boltT = 2.5 + Math.random() * 4; this.lightning(); }
    }
    this.flash = Math.max(0, this.flash - dt * 3.2);
    const fl = this.flash > 0 ? this.flash * (0.6 + 0.4 * Math.sin(this.t * 60)) : 0;
    this.hemi.intensity = 1.1 + (0.32 - 1.1) * sm + fl * 2.2;
    this.sun.intensity = 2.2 + (0.25 - 2.2) * sm + fl * 1.5;
    this.veil.style.opacity = Math.min(1, sm * 0.9);
    this.veil.style.setProperty("--flash", fl);
    this.snow.mat.uniforms.uOp.value = 1 - sm;
    this.rain.update(dt, this.cam.x, this.cam.y, sm);
    // sương mù (Santa bịt mặt)
    const b = this.blizzard;
    const fd = this.baseDist / (this.cam.zoom * this.userZoom);
    this.scene.fog.near = (fd + 12) * (1 - b) + 3 * b;
    this.scene.fog.far = (fd + 85) * (1 - b) + 26 * b;
    this.scene.fog.color.copy(this.fogBase).lerp(new THREE.Color("#f2f4f7"), b).lerp(new THREE.Color("#3c4656"), sm * 0.8);
    if (b > 0.15 && Math.random() < dt * 40 * b) {
      const cx = this.cam.x, cz = this.cam.y;
      this.fxn.add({ x: cx + (Math.random() - 0.5) * 30, y: Math.random() * 6, z: cz + (Math.random() - 0.5) * 30, vx: -2 - Math.random() * 2, vy: -0.2, life: 3, color: "#ffffff", s0: 1.6, s1: 3, a0: 0.3 * b, fadeIn: true });
    }
    this.fx.update(dt);
    this.fxn.update(dt);
    this.snow.update(dt, this.cam.x, this.cam.y);
    // đèn nhấp nháy
    this.bulbT += dt;
    if (this.bulbT > 0.4) {
      this.bulbT = 0; this.bulbPhase++;
      Object.values(this.H).forEach((h) => h.bulbs.forEach((bb) => (bb.material = BULB_MATS[(bb.userData.k + this.bulbPhase) % 5])));
      this.bigBulbs.forEach((bb) => (bb.material = BULB_MATS[(bb.userData.k + this.bulbPhase) % 5]));
    }
    this.bigStar.rotation.y = Math.sin(t) * 0.4;
    // cửa + mũi tên
    PLAYERS.forEach((p) => {
      const h = this.H[p.id], st = this.houses[p.id];
      h.doorAngle += ((st.doorOpen ? -1.75 : 0) - h.doorAngle) * Math.min(1, dt * 8);
      h.doorPivot.rotation.y = h.doorAngle;
      const show = this.hover === p.id || this.highlight === p.id;
      h.marker.visible = show;
      if (show) { h.marker.position.y = h.top + 1.3 + Math.sin(t * 5) * 0.25; h.marker.rotation.y = t * 2; }
    });
    // cừu
    this.sheep.forEach((s) => {
      s.t += dt;
      if (this.sheepFlee && !s.flee) {
        s.flee = true;
        const a = Math.atan2(s.y, s.x) + (Math.random() - 0.5) * 0.6;
        s.tx = Math.cos(a) * 36; s.ty = Math.sin(a) * 36; s.moving = true; s.speed = 4.5 + Math.random() * 1.5;
        if (Math.random() < 0.7) this.say(new THREE.Vector3(s.x, 1.7, s.y), ["Beeeee!! 😱", "Sói tới!! 🐑💨", "Chạy điiii 🏃", "Mẹ ơi cứu con 😭"][(Math.random() * 4) | 0], 1800, "small");
      } else if (!this.sheepFlee && s.flee) {
        s.flee = false; s.g.visible = true;
        const a = Math.random() * TAU, rr = 6.3 + Math.random() * 3;
        s.tx = Math.cos(a) * rr; s.ty = Math.sin(a) * rr; s.moving = true; s.speed = 2.5;
      }
      if (!s.moving) {
        s.wait -= dt;
        if (s.wait <= 0) {
          let a, rr, n = 0;
          do { a = Math.random() * TAU; rr = 6.3 + Math.random() * 3; } while (Math.hypot(Math.cos(a) * rr - s.x, Math.sin(a) * rr - s.y) > 5 && n++ < 30);
          s.tx = Math.cos(a) * rr; s.ty = Math.sin(a) * rr; s.moving = true;
        }
      } else {
        const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy);
        if (d < 0.05) {
          s.moving = false; s.wait = 2 + Math.random() * 5;
          if (s.flee) { s.g.visible = false; s.wait = 1e9; }
          s.speed = 0;
          if (Math.random() < 0.2) this.say(new THREE.Vector3(s.x, 1.7, s.y), Math.random() < 0.5 ? "Beee~ 🐑" : "Meee! 🐑", 1400, "small");
        } else {
          const sp = s.speed || 0.9;
          s.x += (dx / d) * dt * sp; s.y += (dy / d) * dt * sp;
          let dyaw = Math.atan2(dx, dy) - s.yaw;
          dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
          s.yaw += dyaw * Math.min(1, dt * 4);
        }
      }
      s.g.position.set(s.x, s.moving ? Math.abs(Math.sin(s.t * 8)) * 0.06 : 0, s.y);
      s.g.rotation.y = s.yaw;
      s.legs.forEach((l, k) => (l.rotation.x = s.moving ? Math.sin(s.t * (s.speed > 2 ? 22 : 10) + (k % 2) * Math.PI) * 0.5 : 0));
    });
    // camera
    if (this.follow) { this.camT.x = this.follow.x; this.camT.y = this.follow.y; }
    const kk = 1 - Math.exp(-dt * 2.6);
    ["x", "y", "zoom"].forEach((a) => (this.cam[a] += (this.camT[a] - this.cam[a]) * kk));
    let azT = this.azOverride ?? this.userAz;
    if (this.follow && Math.hypot(this.follow.x, this.follow.y) > 3) {
      const a = Math.atan2(this.follow.y, this.follow.x);
      azT = Math.atan2(-Math.cos(a), -Math.sin(a));
    }
    this.camAz += Math.atan2(Math.sin(azT - this.camAz), Math.cos(azT - this.camAz)) * Math.min(1, dt * 3);
    const zoom = this.cam.zoom * this.userZoom;
    const dist = this.baseDist / zoom;
    const pol = Math.max(0.6, 0.86 - (zoom - 1) * 0.1);
    const az = this.camAz;
    this.camera.position.set(this.cam.x + Math.sin(pol) * Math.sin(az) * dist, Math.cos(pol) * dist + 0.8, this.cam.y + Math.sin(pol) * Math.cos(az) * dist);
    this.camera.lookAt(this.cam.x, 0.8, this.cam.y);
  }
  project(v) {
    const p = v.clone().project(this.camera);
    return { left: ((p.x + 1) / 2) * 100 + "%", top: ((1 - p.y) / 2) * 100 + "%", hidden: p.z > 1 || Math.abs(p.x) > 1.15 || Math.abs(p.y) > 1.15 };
  }
  syncDom() {
    PLAYERS.forEach((p) => {
      const el = this.plates[p.id], pos = this.project(this.H[p.id].plateW);
      el.style.left = pos.left; el.style.top = pos.top;
      el.style.display = this.platesOn && !pos.hidden ? "" : "none";
    });
    const v = new THREE.Vector3();
    this.chars.forEach((ch) => {
      if (!ch.tag) return;
      const pos = this.project(v.set(ch.x, ch.tagH + ch.jump, ch.y));
      ch.tag.style.left = pos.left; ch.tag.style.top = pos.top;
      ch.tag.textContent = ch.masked ? "❓❓❓" : `${ch.p.emoji} ${ch.p.short}`;
      ch.tag.style.display = ch.hideTag || ch.hidden || pos.hidden ? "none" : "";
    });
    this.bubbles = this.bubbles.filter((b) => {
      if (this.t > b.until) { b.el.remove(); return false; }
      const pos = this.project(b.pos());
      b.el.style.left = pos.left; b.el.style.top = pos.top;
      b.el.style.display = pos.hidden ? "none" : "";
      return true;
    });
  }
}

// =============================================================
//  ẢNH CHÂN DUNG (dùng trong modal)
// =============================================================
let _portrait = null;
function portrait(p, o = {}) {
  if (!_portrait) {
    const cv = document.createElement("canvas");
    cv.width = 160; cv.height = 200;
    const r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true });
    r.outputEncoding = THREE.sRGBEncoding;
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x99bb77, 0.9));
    const d = new THREE.DirectionalLight(0xffffff, 1);
    d.position.set(2, 3, 4);
    sc.add(d);
    const cam = new THREE.PerspectiveCamera(30, 0.8, 0.1, 50);
    cam.position.set(0.8, 1.5, 4.6);
    cam.lookAt(0, 1.05, 0);
    _portrait = { r, sc, cam, cv };
  }
  const ch = new Char(p, { carry: false, ...o });
  ch.anim = 0.4;
  ch.update(0);
  ch.P.root.rotation.y = 0.3;
  _portrait.sc.add(ch.P.root);
  _portrait.r.render(_portrait.sc, _portrait.cam);
  const url = _portrait.cv.toDataURL();
  _portrait.sc.remove(ch.P.root);
  return url;
}
