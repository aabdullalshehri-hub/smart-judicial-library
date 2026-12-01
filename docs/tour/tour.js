// جولة ثلاثية الأبعاد: ممر الجامعة ← مكتب د. فيصل ← قاعة مجلس الأساتذة.
// المشهد كله مرسوم بالكود (three.js) بأشكال بسيطة؛ لا يمثّل مبنى حقيقياً ولا أشخاصاً حقيقيين.
// الدالة renderAt(t) ترسم اللقطة عند الثانية t، فيخرج الفيديو ثابت السرعة عند التصدير.
import * as THREE from './vendor/three.module.min.js';

export const DURATION = 60;
const W = 1080, H = 1920;

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);

const BG = 0xf3ecdd;
const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);
scene.fog = new THREE.Fog(BG, 13, 42);
const camera = new THREE.PerspectiveCamera(68, W / H, 0.08, 120);

scene.add(new THREE.HemisphereLight(0xfff6e6, 0xcbb894, 2.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.25); sun.position.set(-3, 6, 4); scene.add(sun);
const fill = new THREE.DirectionalLight(0xfff0d8, 0.45); fill.position.set(4, 3, 2); scene.add(fill);

// ---------- أدوات ----------
const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const basic = (o = {}) => new THREE.MeshBasicMaterial(o);
const m = {
  wall: lam(0xf1e8d7), wallWarm: lam(0xe9ddc6), ceil: basic({ color: 0xf0e8d8 }), floor: lam(0xdad1bf),
  wood: lam(0x94704b), woodDark: lam(0x5b4331), woodFloor: lam(0xb99466),
  navy: lam(0x1a2f55), navyDeep: lam(0x12213c), gold: lam(0xcaa24f), paper: lam(0xfffdf8),
  leaf: lam(0x4f8355), leaf2: lam(0x3d6c45), trunk: lam(0x6b5540), pot: lam(0xc2b193),
  skin: lam(0xe7c6a2), ink: lam(0x1d2430), glass: lam(0xc9dde6), cushion: lam(0x23406e),
  glow: basic({ color: 0xfff4d8, fog: false }), metal: lam(0x8c8f96),
};

function box(w, h, d, mat, x, y, z, parent = scene) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); parent.add(o); return o;
}
function plane(w, h, mat, x, y, z, rx = 0, ry = 0, parent = scene) {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); parent.add(o); return o;
}
function cyl(rt, rb, h, mat, x, y, z, parent = scene, seg = 16) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); o.position.set(x, y, z); parent.add(o); return o;
}
function sph(r, mat, x, y, z, parent = scene) {
  const o = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat); o.position.set(x, y, z); parent.add(o); return o;
}
const FLOOR = -Math.PI / 2, CEIL = Math.PI / 2, FACE_PX = Math.PI / 2, FACE_NX = -Math.PI / 2, FACE_NZ = Math.PI;

function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
}
const font = (weight, size, fam = 'Amiri') => `${weight} ${size}px "${fam}"`;
function fitText(g, text, weight, size, fam, maxW) {
  let s = size; g.font = font(weight, s, fam);
  while (g.measureText(text).width > maxW && s > 24) { s -= 4; g.font = font(weight, s, fam); }
}
const signMat = (t) => basic({ map: t, fog: true });

// بقع ضوء وظلال تلامس مرسومة (أخف من الإضاءة الحقيقية)
const poolTex = tex(256, 256, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,247,225,0.3)'); gr.addColorStop(1, 'rgba(255,247,225,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const mPool = basic({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
const shadeTex = tex(256, 256, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(40,30,15,0.42)'); gr.addColorStop(0.6, 'rgba(40,30,15,0.16)'); gr.addColorStop(1, 'rgba(40,30,15,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const mShade = basic({ map: shadeTex, transparent: true, depthWrite: false });
const pool = (x, y, z, w, d) => plane(w, d, mPool, x, y, z, FLOOR);
const shade = (x, z, w, d, y = 0.012) => plane(w, d, mShade, x, y, z, FLOOR);

function plant(x, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
  cyl(0.21, 0.15, 0.44, m.pot, 0, 0.22, 0, g); cyl(0.025, 0.04, 0.8, m.trunk, 0, 0.8, 0, g, 8);
  [[0, 1.36, 0, 0.3, 0], [0.2, 1.2, 0.08, 0.22, 1], [-0.2, 1.22, -0.06, 0.23, 0], [0.05, 1.58, -0.1, 0.2, 1], [-0.08, 1.12, 0.2, 0.2, 1], [0.13, 1.42, 0.18, 0.18, 0]]
    .forEach(([lx, ly, lz, r, k]) => { const o = sph(r, k ? m.leaf : m.leaf2, lx, ly, lz, g); o.scale.y = 0.86; });
  shade(x, z, 1.1 * s, 1.1 * s);
}
function bench(x, z, alongZ = true) {
  const g = new THREE.Group(); g.position.set(x, 0, z); if (!alongZ) g.rotation.y = Math.PI / 2; scene.add(g);
  box(0.46, 0.1, 1.5, m.cushion, 0, 0.47, 0, g); box(0.42, 0.06, 1.46, m.woodDark, 0, 0.39, 0, g);
  for (const dz of [-0.62, 0.62]) box(0.36, 0.38, 0.06, m.woodDark, 0, 0.19, dz, g);
  shade(x, z, 1.0, 2.0);
}
function poster(side, z, word, bg) {
  const t = tex(512, 720, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#caa24f'; g.lineWidth = 6; g.strokeRect(34, 34, w - 68, h - 68);
    g.fillStyle = '#f5ecd6'; fitText(g, word, 700, 210, 'Amiri', w - 120); g.fillText(word, w / 2, h * 0.47);
    g.save(); g.translate(w / 2, h * 0.76); g.rotate(Math.PI / 4); g.strokeRect(-16, -16, 32, 32); g.restore();
  });
  const x = side * 2.07;
  box(0.05, 1.5, 1.08, m.woodDark, side * 2.085, 1.75, z);
  plane(1.0, 1.42, signMat(t), x - side * 0.03, 1.75, z, 0, side > 0 ? FACE_NX : FACE_PX);
}

// ---------- لوحات الدكاترة المعلّقة ----------
function bladeSign(side, zDoor, name, spec) {
  const t = tex(1024, 584, (g, w, h) => {
    g.fillStyle = '#16294a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#caa24f'; g.lineWidth = 16; g.strokeRect(26, 26, w - 52, h - 52);
    g.fillStyle = '#ffffff'; fitText(g, name, 700, 230, 'Amiri', w - 130); g.fillText(name, w / 2, h * 0.38);
    g.fillStyle = '#ecd9a4'; fitText(g, spec, 700, 96, 'Tajawal', w - 130); g.fillText(spec, w / 2, h * 0.76);
  });
  const x = side * 1.36, z = zDoor + 0.7, y = 2.5;
  box(1.32, 0.76, 0.05, m.navyDeep, x, y, z);
  plane(1.28, 0.73, signMat(t), x, y, z + 0.03);
  for (const dx of [-0.5, 0.5]) cyl(0.012, 0.012, 0.44, m.gold, x + dx, 3.09, z, scene, 6);
}
function doorParts(parent, leafW, leafH) {
  // ورقة الباب محلياً: تمتد على المحور الأفقي المحلي من 0 إلى leafW
  box(leafW, leafH, 0.05, m.wood, leafW / 2, leafH / 2, 0, parent);
  box(0.16, leafH * 0.52, 0.056, m.glass, leafW * 0.72, leafH * 0.63, 0, parent);
  box(0.03, 0.16, 0.1, m.gold, leafW * 0.12, leafH * 0.48, 0, parent);
}
function closedDoor(side, z) {
  const g = new THREE.Group(); g.position.set(side * 2.07, 0, z - 0.5); g.rotation.y = -Math.PI / 2; scene.add(g);
  doorParts(g, 1.0, 2.15);
  const x = side * 2.06;
  for (const dz of [-0.55, 0.55]) box(0.09, 2.25, 0.09, m.woodDark, x, 1.125, z + dz);
  box(0.09, 0.09, 1.19, m.woodDark, x, 2.25, z);
}

// ---------- الدكتور: هيئة مجرّدة برداء وقبعة تخرّج ----------
function makeDoctor(gownColor) {
  const outer = new THREE.Group(); const body = new THREE.Group(); outer.add(body);
  const gown = lam(gownColor);
  const torso = cyl(0.17, 0.27, 0.64, gown, 0, 0.32, 0, body, 22);
  const sh = sph(0.2, gown, 0, 0.61, 0, body); sh.scale.set(1.34, 0.56, 0.96);
  for (const sx of [-1, 1]) {
    const st = box(0.07, 0.5, 0.02, m.gold, sx * 0.085, 0.37, 0.205, body); st.rotation.set(-0.17, 0, sx * -0.13);
    const arm = cyl(0.055, 0.05, 0.44, gown, sx * 0.25, 0.39, 0.2, body, 10); arm.rotation.set(1.15, 0, sx * 0.25);
    sph(0.055, m.skin, sx * 0.19, 0.3, 0.41, body);
  }
  const head = new THREE.Group(); head.position.y = 0.86; body.add(head);
  cyl(0.055, 0.062, 0.1, m.skin, 0, -0.12, 0, head, 12);
  sph(0.14, m.skin, 0, 0, 0, head);
  for (const sx of [-1, 1]) sph(0.017, m.ink, sx * 0.05, 0.015, 0.128, head);
  cyl(0.126, 0.142, 0.08, m.ink, 0, 0.115, 0, head, 20);
  const board = box(0.4, 0.022, 0.4, m.ink, 0, 0.166, 0, head); board.rotation.y = Math.PI / 4;
  sph(0.02, m.gold, 0, 0.182, 0, head);
  cyl(0.008, 0.015, 0.2, m.gold, 0.2, 0.08, 0.1, head, 6);
  const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.085), basic({ color: 0xe9c66a, fog: false }));
  mark.position.y = 1.26; mark.scale.setScalar(0); body.add(mark);
  outer.userData = { body, head, mark, talk: [], phase: Math.random() * 6 };
  return outer;
}
const doctors = [];
function placeDoctor(color, x, y, z, yaw, talk, phase) {
  const d = makeDoctor(color); d.position.set(x, y, z); d.rotation.y = yaw; d.userData.talk = talk; d.userData.phase = phase;
  scene.add(d); doctors.push(d); return d;
}

// ================= البهو والمدخل =================
function buildLobby() {
  plane(12, 12, m.floor, 0, 0, 6, FLOOR); plane(12, 12, m.ceil, 0, 4.7, 6, CEIL);
  plane(12, 4.7, m.wall, -6, 2.35, 6, 0, FACE_PX); plane(12, 4.7, m.wall, 6, 2.35, 6, 0, FACE_NX);
  plane(3.9, 4.7, m.wall, -4.05, 2.35, 0); plane(3.9, 4.7, m.wall, 4.05, 2.35, 0);
  plane(4.2, 1.4, m.wall, 0, 4.0, 0);
  for (const sx of [-1, 1]) box(0.2, 3.3, 0.42, m.woodDark, sx * 2.2, 1.65, 0.02);
  box(4.6, 0.2, 0.42, m.woodDark, 0, 3.4, 0.02);
  const t = tex(2048, 520, (g, w, h) => {
    g.fillStyle = '#16294a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#caa24f'; g.lineWidth = 12; g.strokeRect(24, 24, w - 48, h - 48); g.lineWidth = 4; g.strokeRect(46, 46, w - 92, h - 92);
    g.fillStyle = '#ffffff'; fitText(g, 'جامعة الملك سعود للقانون', 700, 290, 'Amiri', w - 220); g.fillText('جامعة الملك سعود للقانون', w / 2, h * 0.46);
  });
  box(3.36, 0.88, 0.06, m.navyDeep, 0, 4.02, 0.03); plane(3.3, 0.838, signMat(t), 0, 4.02, 0.07);
  plant(-3.0, 0.9, 1.25); plant(3.0, 0.9, 1.25);
  box(2.4, 0.04, 2.4, m.glow, 0, 4.68, 3.2); pool(0, 0.01, 3.2, 5.5, 5.5);
}

// ================= الممر =================
const DOORS = [
  { side: 1, z: -5, name: 'د. نورة', spec: 'العقود التجارية' },
  { side: -1, z: -8.5, name: 'د. عبدالرحمن', spec: 'المعاملات المدنية' },
  { side: 1, z: -12, name: 'د. فيصل', spec: 'القانون التجاري', open: true },
  { side: -1, z: -15.5, name: 'د. خالد', spec: 'القانون الجنائي' },
  { side: 1, z: -19, name: 'الدستوري والإداري', spec: 'المدخل للقانون' },
  { side: -1, z: -22.5, name: 'د. إبراهيم', spec: 'أصول الفقه' },
];
let officeDoor, hallL, hallR;
function buildCorridor() {
  const L = 27;
  plane(4.2, L, m.floor, 0, 0, -L / 2, FLOOR); plane(4.2, L, m.ceil, 0, 3.3, -L / 2, CEIL);
  plane(1.5, L, m.navy, 0, 0.006, -L / 2, FLOOR);
  for (const sx of [-1, 1]) plane(0.05, L, m.gold, sx * 0.68, 0.009, -L / 2, FLOOR);
  plane(L, 3.3, m.wall, -2.1, 1.65, -L / 2, 0, FACE_PX);
  // الجدار الأيمن مقسوم حول باب مكتب د. فيصل (z = -12)
  plane(11.45, 3.3, m.wall, 2.1, 1.65, -11.45 / 2, 0, FACE_NX);
  plane(L - 12.55, 3.3, m.wall, 2.1, 1.65, -(12.55 + L) / 2, 0, FACE_NX);
  plane(1.1, 1.1, m.wall, 2.1, 2.75, -12, 0, FACE_NX);
  for (const sx of [-1, 1]) box(0.03, 0.13, L, m.woodDark, sx * 2.085, 0.065, -L / 2);
  for (let z = -2; z > -L; z -= 4) { box(2.5, 0.04, 0.26, m.glow, 0, 3.285, z); pool(0, 0.012, z, 3.6, 3.6); }
  for (let z = -4; z > -L; z -= 4) box(4.2, 0.1, 0.14, m.wood, 0, 3.25, z);
  const dado = lam(0xe3d5b9);
  plane(L, 0.95, dado, -2.094, 0.475, -L / 2, 0, FACE_PX); box(0.025, 0.045, L, m.wood, -2.085, 0.96, -L / 2);
  for (const [za, zb] of [[0, -11.45], [-12.55, -L]]) {
    plane(za - zb, 0.95, dado, 2.094, 0.475, (za + zb) / 2, 0, FACE_NX); box(0.025, 0.045, za - zb, m.wood, 2.085, 0.96, (za + zb) / 2);
  }

  for (const d of DOORS) {
    bladeSign(d.side, d.z, d.name, d.spec);
    if (!d.open) closedDoor(d.side, d.z);
  }
  // الباب الذي يُفتح: محوره عند الطرف البعيد، ويفتح إلى داخل المكتب
  for (const dz of [-0.55, 0.55]) box(0.24, 2.25, 0.09, m.woodDark, 2.2, 1.125, -12 + dz);
  box(0.24, 0.09, 1.19, m.woodDark, 2.2, 2.25, -12);
  officeDoor = new THREE.Group(); officeDoor.position.set(2.13, 0, -12.5); scene.add(officeDoor);
  const leaf = new THREE.Group(); leaf.rotation.y = -Math.PI / 2; officeDoor.add(leaf); doorParts(leaf, 1.0, 2.15);

  poster(-1, -3.2, 'العدل', '#1a2f55'); poster(1, -8.6, 'الحق', '#7a3f2e'); poster(-1, -12, 'النظام', '#2f5d4a');
  poster(1, -15.6, 'الأمانة', '#1a2f55'); poster(-1, -19, 'البيّنة', '#5b5230'); poster(1, -22.6, 'الإنصاف', '#7a3f6b');
  plant(-1.7, -1.2); plant(1.7, -2.6); plant(1.7, -10.2); plant(-1.7, -13.8); plant(1.7, -17.2); plant(-1.7, -20.6); plant(1.7, -25.6); plant(-1.7, -25.6);
  bench(-1.78, -5.4); bench(1.78, -14.2); bench(-1.78, -17.6);

  // نهاية الممر: باب القاعة
  plane(1.0, 3.3, m.wall, -1.6, 1.65, -L); plane(1.0, 3.3, m.wall, 1.6, 1.65, -L); plane(2.2, 0.8, m.wall, 0, 2.9, -L);
  for (const sx of [-1, 1]) box(0.1, 2.5, 0.3, m.woodDark, sx * 1.15, 1.25, -L);
  box(2.4, 0.1, 0.3, m.woodDark, 0, 2.55, -L);
  const t = tex(1400, 420, (g, w, h) => {
    g.fillStyle = '#16294a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#caa24f'; g.lineWidth = 12; g.strokeRect(22, 22, w - 44, h - 44);
    g.fillStyle = '#fff'; fitText(g, 'قاعة مجلس الأساتذة', 700, 230, 'Amiri', w - 140); g.fillText('قاعة مجلس الأساتذة', w / 2, h * 0.47);
  });
  box(2.06, 0.62, 0.05, m.navyDeep, 0, 2.95, -L + 0.04); plane(2.0, 0.6, signMat(t), 0, 2.95, -L + 0.07);
  hallL = new THREE.Group(); hallL.position.set(-1.1, 0, -L); scene.add(hallL); doorParts(hallL, 1.1, 2.5);
  hallR = new THREE.Group(); hallR.position.set(1.1, 0, -L); scene.add(hallR);
  const mirror = new THREE.Group(); mirror.scale.x = -1; hallR.add(mirror); doorParts(mirror, 1.1, 2.5);
}

// ================= مكتب د. فيصل =================
function buildOffice() {
  const cz = -12, x0 = 2.1, x1 = 7.3, z0 = cz - 2.6, z1 = cz + 2.6, cx = (x0 + x1) / 2;
  plane(5.2, 5.2, m.woodFloor, cx, 0.004, cz, FLOOR); plane(5.2, 5.2, m.ceil, cx, 3.3, cz, CEIL);
  plane(5.2, 3.3, m.wallWarm, x1, 1.65, cz, 0, FACE_NX);
  plane(5.2, 3.3, m.wall, cx, 1.65, z0); plane(5.2, 3.3, m.wall, cx, 1.65, z1, 0, FACE_NZ);
  box(1.6, 0.04, 1.6, m.glow, cx + 0.4, 3.285, cz);
  plane(2.6, 3.4, m.navy, 5.5, 0.008, cz, FLOOR);
  for (const dz of [-1.62, 1.62]) plane(2.5, 0.05, m.gold, 5.5, 0.011, cz + dz, FLOOR);

  // مكتبة الكتب
  const shelves = tex(1400, 1000, (g, w, h) => {
    const rows = 5, rh = h / rows; let seed = 11;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const cols = ['#16294a', '#8a3a2a', '#2f6b4f', '#c9a24e', '#5b5230', '#7a3f6b', '#2a6f7a', '#efe6d4', '#3b4a66', '#a8822f', '#44403a'];
    for (let r = 0; r < rows; r++) {
      const y0 = r * rh; g.fillStyle = '#4c3725'; g.fillRect(0, y0, w, rh); g.fillStyle = '#39281b'; g.fillRect(0, y0, w, 16);
      let x = 26;
      while (x < w - 70) {
        const bw = 26 + rnd() * 40, bh = rh * (0.6 + rnd() * 0.28);
        if (rnd() < 0.07) { x += bw * 1.6; continue; }
        g.fillStyle = cols[Math.floor(rnd() * cols.length)]; g.fillRect(x, y0 + rh - 20 - bh, bw, bh);
        g.fillStyle = 'rgba(236,217,164,.8)'; g.fillRect(x + 4, y0 + rh - 20 - bh + bh * 0.18, bw - 8, 5); g.fillRect(x + 4, y0 + rh - 20 - bh + bh * 0.27, bw - 8, 3);
        x += bw + 3;
      }
      g.fillStyle = '#80603f'; g.fillRect(0, y0 + rh - 20, w, 20);
    }
    g.strokeStyle = '#5b4331'; g.lineWidth = 30; g.strokeRect(0, 0, w, h);
  });
  box(0.34, 2.6, 3.8, m.woodDark, x1 - 0.17, 1.4, cz);
  plane(3.7, 2.5, lam(0xffffff, { map: shelves }), x1 - 0.345, 1.4, cz, 0, FACE_NX);

  // المكتب وما عليه
  box(0.95, 0.06, 2.1, m.wood, 5.45, 0.78, cz); box(0.04, 0.72, 2.0, m.woodDark, 5.02, 0.38, cz);
  for (const dz of [-1.0, 1.0]) box(0.9, 0.72, 0.04, m.woodDark, 5.45, 0.38, cz + dz);
  shade(5.45, cz, 2.2, 3.2, 0.014);
  const plate = tex(640, 200, (g, w, h) => {
    g.fillStyle = '#16294a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#caa24f'; g.lineWidth = 10; g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = '#ecd9a4'; g.font = font(700, 140); g.fillText('د. فيصل', w / 2, h * 0.47);
  });
  const np = box(0.03, 0.17, 0.56, m.gold, 5.06, 0.895, cz); np.rotation.z = -0.22;
  const npf = plane(0.54, 0.165, signMat(plate), 5.042, 0.897, cz, 0, FACE_NX); npf.rotation.set(0, FACE_NX, 0); npf.rotateX(-0.22);
  box(0.26, 0.015, 0.36, m.metal, 5.5, 0.818, cz - 0.62); const lid = box(0.015, 0.24, 0.36, m.metal, 5.64, 0.93, cz - 0.62); lid.rotation.z = -0.25;
  box(0.2, 0.05, 0.28, lam(0x8a3a2a), 5.42, 0.835, cz + 0.66); box(0.19, 0.045, 0.26, lam(0x2f6b4f), 5.43, 0.882, cz + 0.65); box(0.17, 0.04, 0.25, m.gold, 5.42, 0.925, cz + 0.67);
  cyl(0.045, 0.04, 0.1, m.paper, 5.3, 0.86, cz + 0.3, scene, 14);
  cyl(0.07, 0.09, 0.03, m.gold, 5.7, 0.825, cz + 0.88); cyl(0.012, 0.012, 0.42, m.gold, 5.7, 1.03, cz + 0.88, scene, 6);
  const shadeCone = cyl(0.07, 0.15, 0.16, m.navy, 5.64, 1.26, cz + 0.88); shadeCone.rotation.z = 0.25;

  // الكرسي والدكتور
  box(0.1, 1.05, 0.62, m.cushion, 6.56, 1.0, cz); box(0.5, 0.1, 0.56, m.cushion, 6.3, 0.5, cz); cyl(0.04, 0.04, 0.48, m.metal, 6.3, 0.24, cz, scene, 8);
  placeDoctor(0x23568f, 6.2, 0.52, cz, -Math.PI / 2, [[16.2, 24.3]], 0.4);

  // نافذة يسار الكاميرا، وشهادات يمينها
  const sky = tex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#bfe0f5'); gr.addColorStop(0.7, '#eef7fb'); gr.addColorStop(1, '#fbf3df');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  box(2.2, 1.7, 0.08, m.woodDark, 4.7, 1.85, z0 + 0.03); plane(2.04, 1.54, basic({ map: sky, fog: false }), 4.7, 1.85, z0 + 0.08);
  box(0.05, 1.54, 0.04, m.woodDark, 4.7, 1.85, z0 + 0.09); box(2.04, 0.05, 0.04, m.woodDark, 4.7, 1.85, z0 + 0.09);
  for (const dx of [-1.28, 1.28]) box(0.36, 2.3, 0.07, m.navy, 4.7 + dx, 1.75, z0 + 0.1);
  pool(4.7, 0.02, z0 + 1.5, 3.2, 3.0);
  const cert = tex(400, 300, (g, w, h) => {
    g.fillStyle = '#fffdf8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#caa24f'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#16294a'; g.fillRect(110, 70, 180, 14); g.fillStyle = '#b9b1a0';
    for (let i = 0; i < 4; i++) g.fillRect(70, 118 + i * 26, 260, 8);
    g.fillStyle = '#caa24f'; g.beginPath(); g.arc(w / 2, 246, 22, 0, 7); g.fill();
  });
  for (const dx of [-0.55, 0.55]) {
    box(0.86, 0.66, 0.04, m.woodDark, 4.9 + dx, 1.9, z1 - 0.03); plane(0.78, 0.58, signMat(cert), 4.9 + dx, 1.9, z1 - 0.055, 0, FACE_NZ);
  }
  plant(6.75, z1 - 0.55, 1.15); plant(6.8, z0 + 0.55, 1.0);
  // كرسي الضيف
  box(0.5, 0.08, 0.5, m.cushion, 4.2, 0.46, cz + 1.25); box(0.5, 0.55, 0.07, m.cushion, 4.2, 0.78, cz + 1.5); shade(4.2, cz + 1.3, 1.0, 1.0, 0.016);
}

// ================= قاعة مجلس الأساتذة =================
let screenB;
function buildHall() {
  const zf = -27, zb = -40, Hh = 4.8, cz = (zf + zb) / 2, D = zf - zb;
  plane(10, D, m.navy, 0, 0.004, cz, FLOOR); plane(10, D, m.ceil, 0, Hh, cz, CEIL);
  plane(D, Hh, m.wall, -5, Hh / 2, cz, 0, FACE_PX); plane(D, Hh, m.wall, 5, Hh / 2, cz, 0, FACE_NX);
  plane(10, Hh, m.navyDeep, 0, Hh / 2, zb);
  for (const x of [-4.2, -3.2, 3.2, 4.2]) box(0.5, Hh, 0.06, m.woodDark, x, Hh / 2, zb + 0.04);
  plane(1.9, Hh, m.wall, -3.05, Hh / 2, zf, 0, FACE_NZ); plane(1.9, Hh, m.wall, 3.05, Hh / 2, zf, 0, FACE_NZ);
  for (const z of [-30, -33.5, -37]) { box(3.0, 0.05, 0.9, m.glow, 0, Hh - 0.02, z); pool(0, 0.02, z, 6, 5); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.035, 8, 48), m.glow); ring.rotation.x = Math.PI / 2; ring.position.set(0, 3.9, -36.6); scene.add(ring);
  for (const a of [0, 2.1, 4.2]) cyl(0.008, 0.008, 0.9, m.gold, Math.cos(a) * 1.5, 4.35, -36.6 + Math.sin(a) * 1.5, scene, 6);

  // لافتات جانبية
  const banner = (word) => tex(360, 1000, (g, w, h) => {
    g.fillStyle = '#16294a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#caa24f'; g.lineWidth = 8; g.strokeRect(20, 20, w - 40, h - 40);
    g.fillStyle = '#ecd9a4'; fitText(g, word, 700, 150, 'Amiri', w - 80); g.fillText(word, w / 2, h * 0.3);
    g.save(); g.translate(w / 2, h * 0.62); g.rotate(Math.PI / 4); g.strokeRect(-26, -26, 52, 52); g.restore();
  });
  [['العدل', -1, -31.5], ['الأمانة', 1, -31.5], ['الحق', -1, -35.5], ['البيّنة', 1, -35.5]].forEach(([wd, s, z]) =>
    plane(1.15, 3.2, signMat(banner(wd)), s * 4.97, 2.5, z, 0, s > 0 ? FACE_NX : FACE_PX));

  // المنصة والطاولة
  box(7, 0.25, 3.9, m.wood, 0, 0.125, -37.55); box(7.04, 0.05, 0.06, m.gold, 0, 0.25, -35.6);
  box(4.6, 0.07, 0.9, m.woodDark, 0, 1.04, -36.95); box(4.6, 0.78, 0.05, m.navyDeep, 0, 0.64, -36.52);
  box(4.6, 0.04, 0.055, m.gold, 0, 0.98, -36.515); box(4.6, 0.04, 0.055, m.gold, 0, 0.3, -36.515);
  const seat = [
    { x: 1.4, name: 'د. فيصل', color: 0x23568f, talk: [[33.6, 36.0]] },
    { x: 0, name: 'د. عبدالرحمن', color: 0x2f7b57, talk: [[36.2, 38.6]] },
    { x: -1.4, name: 'د. خالد', color: 0x9a4233, talk: [[38.8, 41.4]] },
  ];
  seat.forEach((s, i) => {
    const t = tex(640, 190, (g, w, h) => {
      g.fillStyle = '#fffdf8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#caa24f'; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20);
      g.fillStyle = '#16294a'; fitText(g, s.name, 700, 132, 'Amiri', w - 60); g.fillText(s.name, w / 2, h * 0.47);
    });
    plane(0.92, 0.27, signMat(t), s.x, 0.66, -36.49);
    box(0.62, 1.1, 0.1, m.cushion, s.x, 1.3, -37.75);
    placeDoctor(s.color, s.x, 0.77, -37.4, 0, s.talk, i * 1.7);
  });

  // الشاشة: الواقعة، ثم قاعدة التوثيق
  const sCase = tex(1600, 900, (g, w, h) => {
    g.fillStyle = '#0f1d33'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#caa24f'; g.font = font(800, 88, 'Tajawal'); g.fillText('الواقعة', w / 2, 150); g.fillRect(w / 2 - 110, 212, 220, 6);
    g.fillStyle = '#fff'; g.font = font(700, 128, 'Tajawal');
    ['شريك باع بضاعة الشركة', 'لحسابه، وحرّر للمشتري', 'شيكاً بلا رصيد.'].forEach((line, i) => g.fillText(line, w / 2, 370 + i * 165));
  });
  const sRule = tex(1600, 900, (g, w, h) => {
    g.fillStyle = '#0f1d33'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.font = font(700, 250); g.fillText('لا رقم مادة', w / 2, 250);
    g.fillStyle = '#ecd9a4'; g.fillText('إلا من مصدره', w / 2, 520);
    g.fillStyle = '#caa24f'; g.fillRect(w / 2 - 300, 690, 600, 5);
    g.fillStyle = '#f4efe2'; g.font = font(500, 70, 'Tajawal'); g.fillText('هيئة الخبراء · أم القرى · وزارة العدل', w / 2, 780);
  });
  box(4.34, 2.52, 0.1, m.ink, 0, 3.25, zb + 0.07);
  plane(4.1, 2.3, basic({ map: sCase, fog: false }), 0, 3.25, zb + 0.13);
  screenB = plane(4.1, 2.3, basic({ map: sRule, fog: false, transparent: true, opacity: 0 }), 0, 3.25, zb + 0.135);

  // مقاعد الحضور
  for (const z of [-30.0, -31.6, -33.2, -34.6]) for (const ax of [1.25, 2.1, 2.95]) for (const s of [-1, 1]) {
    box(0.56, 0.08, 0.5, m.cushion, s * ax, 0.46, z); box(0.56, 0.62, 0.07, m.wood, s * ax, 0.8, z + 0.26);
    for (const dx of [-0.24, 0.24]) box(0.04, 0.44, 0.04, m.woodDark, s * ax + dx, 0.22, z + 0.22);
  }
  plant(-4.3, -27.8, 1.4); plant(4.3, -27.8, 1.4);
}

// ================= الحركة =================
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const bell = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)) ** 2);
// مشي بسرعة ثابتة مع تسارع في البداية وتمهّل في النهاية
function trap(u, a, d) {
  u = clamp01(u); const area = 1 - a / 2 - d / 2; let s;
  if (u < a) s = u * u / (2 * a); else if (u <= 1 - d) s = a / 2 + (u - a); else { const q = u - (1 - d); s = a / 2 + (1 - d - a) + q - q * q / (2 * d); }
  return s / area;
}
const OFFICE_LOOK = [6.2, 0.55, -12], HALL_LOOK = [0, 0.95, -37.4], SCREEN_LOOK = [0, 2.85, -39.9];

function path(t) {
  let p, l;
  if (t < 10.8) {                       // من البهو إلى باب د. فيصل
    const z = lerp(7.2, -12, trap(t / 10.8, 0.08, 0.16));
    p = [lerp(0, -0.5, smooth((t - 7.5) / 3.3)), 1.62, z];
    l = [0, 1.5, z - 12];
    l = mix3(l, [0, 3.7, 0], 1 - smooth((t - 0.9) / 2.2));
    l = mix3(l, [1.36, 2.5, -4.3], 0.82 * bell(t, 3.1, 5.6));
    l = mix3(l, [-1.36, 2.5, -7.8], 0.82 * bell(t, 5.1, 7.4));
    l = mix3(l, [1.36, 2.5, -11.3], 0.82 * bell(t, 6.9, 9.1));
  } else if (t < 12.4) {                // الالتفات إلى الباب
    p = [-0.5, 1.62, -12];
    l = mix3([0, 1.5, -24], [6.2, 0.95, -12], smooth((t - 10.8) / 1.6));
  } else if (t < 24.6) {                // الدخول والجلوس أمام الدكتور
    const k = smooth((t - 12.4) / 2.2), push = clamp01((t - 14.6) / 10);
    p = [lerp(-0.5, 3.4, k) + push * 0.38, lerp(1.62, 1.5, k), -12 + Math.sin(t * 0.5) * 0.03];
    l = mix3([6.2, 0.95, -12], OFFICE_LOOK, k);
  } else if (t < 33.4) {                // بقية الممر ثم دخول القاعة
    const z = lerp(-13.5, -31.2, trap((t - 24.6) / 8.8, 0.06, 0.2));
    p = [0, 1.62, z];
    l = [0, 1.5, z - 12];
    l = mix3(l, [1.36, 2.5, -18.3], 0.82 * bell(t, 24.0, 26.3));
    l = mix3(l, [-1.36, 2.5, -21.8], 0.82 * bell(t, 25.6, 27.9));
    l = mix3(l, HALL_LOOK, smooth((t - 29.4) / 3.6));
  } else {                              // المجلس، ثم الشاشة
    const up = smooth((t - 46) / 1.8);
    const z = lerp(-31.2, -32.4, smooth((t - 33.4) / 12.6)) - up * 0.5 - clamp01((t - 47.8) / 12.2) * 0.4;
    p = [Math.sin(t * 0.35) * 0.05, 1.62, z];
    l = mix3(HALL_LOOK, SCREEN_LOOK, up);
  }
  return { p, l };
}
const speakAmount = (windows, t) => windows.reduce((mx, [a, b]) => Math.max(mx, Math.min(smooth((t - a) / 0.35), smooth((b - t) / 0.35))), 0);

export function renderAt(t) {
  officeDoor.rotation.y = 1.78 * smooth((t - 11.1) / 1.4);
  const hd = smooth((t - 28.4) / 1.6); hallL.rotation.y = 1.75 * hd; hallR.rotation.y = -1.75 * hd;
  screenB.material.opacity = smooth((t - 46.1) / 0.9);

  for (const d of doctors) {
    const u = d.userData, k = speakAmount(u.talk, t);
    u.head.rotation.y = Math.sin(t * 0.7 + u.phase) * 0.09 * (1 - k * 0.6);
    u.head.rotation.x = k * (0.05 + Math.sin(t * 8.2) * 0.05 + Math.sin(t * 5.1) * 0.025);
    u.body.rotation.x = k * 0.07;
    u.body.position.y = Math.sin(t * 1.3 + u.phase) * 0.004;
    u.mark.scale.setScalar(k); u.mark.rotation.y = t * 2.2; u.mark.position.y = 1.27 + Math.sin(t * 3) * 0.02;
  }

  const c = path(t), a = path(t - 0.03), b = path(t + 0.03);
  const speed = Math.hypot(b.p[0] - a.p[0], b.p[2] - a.p[2]) / 0.06;
  const bob = Math.sin(t * Math.PI * 2 * 1.75) * 0.02 * Math.min(1, speed / 1.8);
  camera.position.set(c.p[0], c.p[1] + bob, c.p[2]);
  camera.lookAt(c.l[0], c.l[1] + bob * 0.5, c.l[2]);
  renderer.render(scene, camera);
}

export async function build() {
  await document.fonts.ready;
  await Promise.all(['700 80px Amiri', '500 80px Tajawal', '700 80px Tajawal', '800 80px Tajawal']
    .map((f) => document.fonts.load(f, 'جامعة الملك سعود للقانون د. ١٢٣')));
  buildLobby(); buildCorridor(); buildOffice(); buildHall();
}
