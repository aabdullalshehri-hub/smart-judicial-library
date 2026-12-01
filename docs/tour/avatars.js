// الدكاترة: نماذج بشرية جاهزة من مكتبة Microsoft Rocketbox (ترخيص MIT، انظر avatars/README.md).
// هنا تُحمَّل، تُجلس على المكتب، ويُحرَّك الرأس والفك عند الكلام. النماذج لا تمثّل أشخاصاً حقيقيين.
import * as THREE from 'three';
import { FBXLoader } from './vendor/loaders/FBXLoader.js';

const manager = new THREE.LoadingManager();
// ملفات FBX تشير إلى صور TGA الأصلية؛ نتجاهلها ونركّب الصور المحوَّلة يدوياً
manager.setURLModifier((u) => (/\.tga$/i.test(u) ? 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==' : u));
const fbx = new FBXLoader(manager);
const textures = new THREE.TextureLoader();
const loadTex = (url) => new Promise((resolve) => textures.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; resolve(t); }, undefined, () => resolve(null)));

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

// يجهّز عظمة للتدوير حول محاور النموذج (لا محاورها المحلية الغريبة)
function handle(bone, root) {
  root.updateMatrixWorld(true);
  const rootQ = root.getWorldQuaternion(new THREE.Quaternion());
  const parentQ = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  return { bone, base: bone.quaternion.clone(), toParent: parentQ.invert().multiply(rootQ) };
}
function turn(h, rotations) {
  const q = h.base.clone();
  for (const [axis, angle] of rotations) {
    const a = axis.clone().applyQuaternion(h.toParent).normalize();
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(a, angle));
  }
  h.bone.quaternion.copy(q);
}
function pose(bone, root, rotations) { if (bone) { turn(handle(bone, root), rotations); bone.updateMatrixWorld(true); } }

export const SEATED = { drop: 0.4, lean: 0.07, down: 0.5, forward: 0.62, elbow: 0.8, inward: 0.55, wrist: 0.2 };

// حجاب مرسوم بالكود: قماش يحيط بالوجه من الجبهة إلى ما تحت الذقن ويغطي الرأس، ثم ينسدل على الكتفين.
// يُبنى حول معالم الوجه (العينين) حتى يلتصق بحافة الوجه ولا يطفو حول الرأس.
function hoodGeometry(center, segU = 72, segV = 20) {
  const deg = Math.PI / 180;
  const hem = { top: [35 * deg, 0.093], side: [53 * deg, 0.076], bottom: [58 * deg, 0.142] };  // [زاوية الحافة عن الأمام، بعدها عن المركز]
  const semi = new THREE.Vector3(0.103, 0.15, 0.13);                                           // أنصاف محاور الرأس مع سماكة القماش
  const back = new THREE.Vector3(0, 0.12, -1).normalize();
  const pos = [], idx = [];
  for (let iu = 0; iu <= segU; iu++) {
    const alpha = (iu / segU) * Math.PI * 2, ca = Math.cos(alpha), sa = Math.sin(alpha);
    const vert = ca >= 0 ? hem.top : hem.bottom;
    const theta = hem.side[0] * sa * sa + vert[0] * ca * ca;
    const rHem = hem.side[1] * sa * sa + vert[1] * ca * ca;
    const edge = new THREE.Vector3(Math.sin(theta) * sa, Math.sin(theta) * ca, Math.cos(theta));
    const omega = Math.acos(THREE.MathUtils.clamp(edge.dot(back), -1, 1));
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const d = edge.clone().multiplyScalar(Math.sin((1 - v) * omega) / Math.sin(omega)).addScaledVector(back, Math.sin(v * omega) / Math.sin(omega));
      const bulge = 1 + 0.42 * Math.max(0, -d.z) ** 1.4;   // مساحة للشعر خلف الرأس
      const rEll = bulge / Math.sqrt((d.x / semi.x) ** 2 + (d.y / semi.y) ** 2 + (d.z / semi.z) ** 2);
      const k = THREE.MathUtils.smoothstep(v, 0, 0.13);
      const r = THREE.MathUtils.lerp(rHem, rEll, k);
      pos.push(center.x + d.x * r, center.y + d.y * r, center.z + d.z * r);
    }
  }
  for (let iu = 0; iu < segU; iu++) for (let iv = 0; iv < segV; iv++) {
    const a = iu * (segV + 1) + iv, b = a + segV + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const hemPoints = [];
  for (let iu = 0; iu < segU; iu += 2) { const o = iu * (segV + 1) * 3; hemPoints.push(new THREE.Vector3(pos[o], pos[o + 1], pos[o + 2])); }
  return { geometry: g, hemPoints };
}
function addHijab(root, model, bones, color) {
  const mat = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
  const eyeL = model.getObjectByName('Bip01_LEye'), eyeR = model.getObjectByName('Bip01_REye');
  const eye = eyeL.getWorldPosition(new THREE.Vector3()).add(eyeR.getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5);
  root.worldToLocal(eye);
  const center = new THREE.Vector3(0, eye.y + 0.003, eye.z - 0.054);

  const scarf = new THREE.Group();
  const { geometry, hemPoints } = hoodGeometry(center);
  scarf.add(new THREE.Mesh(geometry, mat));
  const hemCurve = new THREE.CatmullRomCurve3(hemPoints, true);
  scarf.add(new THREE.Mesh(new THREE.TubeGeometry(hemCurve, 120, 0.0075, 8, true), mat));
  root.add(scarf); bones.head.attach(scarf);

  // اللفّة حول العنق والكتفين
  const drape = new THREE.Group();
  const chinY = eye.y - 0.118;
  const profile = [[0.072, 0.035], [0.075, 0], [0.086, -0.03], [0.118, -0.065], [0.165, -0.105], [0.192, -0.15], [0.2, -0.2]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const wrap = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), mat);
  wrap.position.set(0, chinY, center.z - 0.012); wrap.scale.set(1, 1, 0.8); drape.add(wrap);
  root.add(drape); (bones.neck ?? bones.head).attach(drape);
}

export async function loadAvatar(key, { hair = false, hijab = null, seated = SEATED } = {}) {
  const dir = `./avatars/${key}/`;
  const [model, body, head, hairTex] = await Promise.all([
    fbx.loadAsync(dir + 'model.fbx'), loadTex(dir + 'body.jpg'), loadTex(dir + 'head.jpg'),
    hair && !hijab ? loadTex(dir + 'hair.png') : null,
  ]);
  model.scale.setScalar(0.01);
  model.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    o.frustumCulled = false; o.castShadow = true;
    const list = (Array.isArray(o.material) ? o.material : [o.material]).map((src) => {
      if (/glasses/.test(src.name)) return new THREE.MeshLambertMaterial({ visible: false });
      if (/opacity/.test(src.name)) {
        return new THREE.MeshLambertMaterial({ map: hairTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, visible: !!hairTex });
      }
      return new THREE.MeshLambertMaterial({ map: /body/.test(src.name) ? body : head });
    });
    o.material = Array.isArray(o.material) ? list : list[0];
  });

  const root = new THREE.Group(); root.add(model);
  const bone = (n) => model.getObjectByName('Bip01_' + n);
  const bones = { head: bone('Head'), neck: bone('Neck'), jaw: bone('MJaw') };

  if (seated) {
    const s = seated;
    pose(bone('Spine1'), root, [[X, s.lean]]);
    for (const [side, sign] of [['L', 1], ['R', -1]]) {
      pose(bone(`${side}_UpperArm`), root, [[Z, -sign * s.down], [X, -s.forward]]);
      pose(bone(`${side}_Forearm`), root, [[X, -s.elbow], [Y, -sign * s.inward]]);
      pose(bone(`${side}_Hand`), root, [[X, s.wrist]]);
    }
    pose(bones.neck, root, [[X, -s.lean * 0.6]]);
    model.position.y = -s.drop;
  }
  root.updateMatrixWorld(true);
  if (hijab) addHijab(root, model, bones, hijab);

  const hHead = handle(bones.head, root);
  const hJaw = bones.jaw ? handle(bones.jaw, root) : null;
  // k: شدّة الكلام من 0 إلى 1، t: الزمن بالثواني
  root.userData.animate = (t, k, phase = 0) => {
    turn(hHead, [
      [Y, Math.sin(t * 0.7 + phase) * 0.1 * (1 - k * 0.5)],
      [X, k * (0.04 + Math.sin(t * 7.3 + phase) * 0.035 + Math.sin(t * 4.1) * 0.02)],
      [Z, Math.sin(t * 0.9 + phase * 2) * 0.02],
    ]);
    if (hJaw) turn(hJaw, [[X, k * (0.015 + Math.max(0, Math.sin(t * 10.5 + phase)) * 0.06)]]);
  };
  return root;
}
