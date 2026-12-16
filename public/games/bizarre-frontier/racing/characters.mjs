/**
 * sbrCharacters.js
 * Steel Ball Run character design for three.js riders. Pairs with sbrStyle.js.
 *
 * What it does
 *   1. Araki proportions: small head, broad chest, narrow waist, long legs, big hands (bone scaling)
 *   2. Four rider archetypes, each with its own color, fabric pattern, hat and pose
 *   3. Procedural hats (stetson, tall crown, plumed) so every silhouette reads at a glance
 *   4. Patterned jackets: star, check, stripe, argyle
 *   5. A scarf that streams behind the rider and lifts with speed
 *   6. JoJo spine S-curves (gallop, menace, flourish)
 *   7. Face linework for close-ups: heavy under-eye lines, brows, full lips
 *   8. Thick ink silhouettes on characters (inverted hull, works on skinned meshes)
 *
 * Usage
 *   import { createRider } from './sbrCharacters.js';
 *   const rider = createRider(riderModel, 'dandy');   // dandy | outlaw | noble | drifter
 *   // render loop, AFTER mixer.update(dt) if you use animations:
 *   rider.update(clock.elapsedTime, speed01);         // speed01 = 0..1
 *   // no animation mixer, static rider: rider.update(t, speed01, false)
 *
 * Adapted for the seated Frontier rig: local -Z is forward; pose updates use
 * rest quaternions so static rider transforms never accumulate. Hats, scarves,
 * and decals are sized in world units.
 * Compatible bone names follow Mixamo or Ready Player Me: (Hips, Spine, Spine1, Spine2, Neck,
 * Head, LeftArm, LeftHand, LeftUpLeg, LeftLeg, LeftFoot and Right*). Bone axes: Y along the bone,
 * Z forward. If something leans the wrong way, flip the sign in POSES.
 */
import * as THREE from '../vendor/three.module.js';
import { PALETTE, RAMP, registerNoInk, unregisterNoInk } from './comic.mjs?v=forgiving-race-1';

// ---------- archetypes ----------
export const BUILDS = {
  lean:  { shoulders: 1.12, waist: 0.82, head: 0.86, legs: 1.15 },
  broad: { shoulders: 1.3,  waist: 0.88, head: 0.9,  legs: 1.08 },
};

export const ARCHETYPES = {
  dandy:   { jacket: 0x7a2fd0, trim: 0xffc531, pants: 0x1a1030, hatColor: 0x2a0f55, pattern: 'star',   hat: 'plume',   pose: 'flourish', build: 'lean' },
  outlaw:  { jacket: 0xc4532b, trim: 0x120f1c, pants: 0x2a1a14, hatColor: 0x120f1c, pattern: 'check',  hat: 'stetson', pose: 'menace',   build: 'broad' },
  noble:   { jacket: 0x19b5b0, trim: 0xf6e7c1, pants: 0x0f2b3a, hatColor: 0xf6e7c1, pattern: 'stripe', hat: 'tall',    pose: 'gallop',   build: 'lean' },
  drifter: { jacket: 0xff4fa0, trim: 0x1d4fbf, pants: 0x14121f, hatColor: 0x1d4fbf, pattern: 'argyle', hat: 'stetson', pose: 'gallop',   build: 'broad' },
};

const POSES = {   // euler XYZ offsets in radians, spine and head only so it works over any arm animation
  gallop:   { Spine: [0.18, 0, 0], Spine1: [0.14, 0, 0], Spine2: [0.12, 0, 0], Neck: [-0.2, 0, 0], Head: [-0.22, 0, 0] },
  menace:   { Spine: [0.28, 0, 0.06], Spine1: [0.2, 0, 0], Spine2: [0.18, 0, -0.1], Neck: [0.3, 0, 0.1], Head: [0.1, 0, 0.2] },
  flourish: { Spine: [-0.14, 0, 0.14], Spine1: [-0.08, 0, -0.22], Spine2: [-0.06, 0, 0.2], Neck: [0, 0, -0.16], Head: [-0.12, 0, 0.3] },
};

// ---------- rig helpers ----------
export function findBones(root) {
  if (root.userData.sbrBones) return root.userData.sbrBones;
  const out = {};
  root.traverse((o) => { if (o.isBone) out[o.name.replace(/^mixamorig[:_]?/i, '')] ??= o; });
  return (root.userData.sbrBones = out);
}

const accum = (b) => {                      // product of the parent bones' scales
  const a = new THREE.Vector3(1, 1, 1);
  for (let p = b.parent; p && p.isBone; p = p.parent) a.multiply(p.scale);
  return a;
};

/** Sets absolute (root-relative) bone scales, so repeated calls give the same result. */
export function proportion(root, k = BUILDS.lean) {
  const B = findBones(root);
  const set = (n, x, y, z) => {
    const b = B[n];
    if (!b) return;
    const a = accum(b);
    b.scale.set(x / a.x, y / a.y, z / a.z);
  };
  set('Spine', k.waist, 1, k.waist);
  set('Spine2', k.shoulders, 1, k.shoulders * 0.9);
  set('Neck', 1, 1.12, 1);
  set('Head', k.head, k.head, k.head);
  for (const s of ['Left', 'Right']) {
    set(s + 'Arm', 1, 1, 1);
    set(s + 'Hand', 1.15, 1.15, 1.15);        // Araki hands are big
    set(s + 'UpLeg', 1, k.legs, 1);
    set(s + 'Leg', 1, k.legs, 1);
    set(s + 'Foot', 1, 1, 1);
  }
}

const _q = new THREE.Quaternion(), _e = new THREE.Euler();
export function applyPose(root, name, amount = 1, { additive = true } = {}) {
  const B = findBones(root);
  for (const [key, r] of Object.entries(POSES[name] || {})) {
    const b = B[key];
    if (!b) continue;
    b.userData.sbrRest ??= b.quaternion.clone();
    _q.setFromEuler(_e.set(-r[0] * amount, r[1] * amount, r[2] * amount));
    if (additive) b.quaternion.multiply(_q);
    else b.quaternion.copy(b.userData.sbrRest).multiply(_q);
  }
}

// ---------- fabric ----------
export function patternTexture(kind, base, trim, repeat = 3) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  const hex = (c) => '#' + new THREE.Color(c).getHexString();
  g.fillStyle = hex(base); g.fillRect(0, 0, 256, 256);
  g.fillStyle = hex(trim);

  if (kind === 'check') for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) g.fillRect(x * 64, y * 64, 64, 64);
  if (kind === 'stripe') for (let x = 1; x < 8; x += 2) g.fillRect(x * 32, 0, 32, 256);
  if (kind === 'star') {
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 ? 15 : 34, a = -Math.PI / 2 + (i * Math.PI) / 5;
        g.lineTo(64 + c * 128 + Math.cos(a) * rad, 64 + r * 128 + Math.sin(a) * rad);
      }
      g.closePath(); g.fill();
    }
  }
  if (kind === 'argyle') {
    const diamond = (cx, cy, h) => { g.beginPath(); g.moveTo(cx, cy - h); g.lineTo(cx + h, cy); g.lineTo(cx, cy + h); g.lineTo(cx - h, cy); g.closePath(); g.fill(); };
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) diamond(64 + c * 128, 64 + r * 128, 56);
    g.fillStyle = 'rgba(18,15,28,0.55)';
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) diamond(c * 128, r * 128, 40);
  }

  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const SLOTS = { jacket: /jacket|coat|shirt|top|torso/i, pants: /pant|trouser|bottom|legs?$/i };

/** Clones materials per mesh (cloned riders often share them), then colors jacket and pants. */
export function dressRider(root, a, slots = SLOTS) {
  const names = [];
  let hit = false;
  const cloned=new Map(),pattern=patternTexture(a.pattern,a.jacket,a.trim,1.25);
  const copy=mat=>{if(!cloned.has(mat))cloned.set(mat,mat.clone());return cloned.get(mat);};
  root.traverse((m) => {
    if (!m.isMesh) return;
    m.material = Array.isArray(m.material) ? m.material.map(copy) : copy(m.material);
    for (const mat of [].concat(m.material)) {
      names.push(mat.name || m.name);
      const key = `${mat.name} ${m.name}`;
      if (slots.jacket.test(key)) {
        mat.color.set(0xffffff);
        mat.map = pattern;
        mat.needsUpdate = true;
        hit = true;
      } else if (slots.pants.test(key)) {
        mat.color.set(a.pants);
        mat.map = null;
        mat.needsUpdate = true;
      }
    }
  });
  if (!hit) console.warn('[sbr] No jacket material matched. Pass opts.slots with a regex for one of these:', names);
}

// ---------- hats ----------
const HAT_PROFILES = {   // [radius, height] with head radius = 1, brim plane at y = 0
  stetson: [[0, 1.05], [0.38, 1.07], [0.52, 0.98], [0.56, 0.55], [0.55, 0.12], [0.9, 0.02], [1.45, 0.1], [1.75, 0.26]],
  tall:    [[0, 1.7], [0.55, 1.7], [0.6, 1.62], [0.58, 0.2], [0.58, 0.08], [1.3, 0], [1.5, 0.05]],
};
const toon = (color, side = THREE.FrontSide) => new THREE.MeshToonMaterial({ color, gradientMap: RAMP, side });

export function makeHat(style = 'stetson', { color = 0x120f1c, band = 0xffc531 } = {}) {
  const tall = style === 'tall';
  const pts = HAT_PROFILES[tall ? 'tall' : 'stetson'].map(([x, y]) => new THREE.Vector2(x, y)).reverse();
  const geo = new THREE.LatheGeometry(pts, 28);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {                    // pinch the crown front to back
    const t = Math.max(0, (p.getY(i) - 0.6) / 0.5);
    if (!tall) p.setZ(i, p.getZ(i) * (1 - 0.2 * Math.min(t, 1)));
  }
  geo.computeVertexNormals();

  const hat = new THREE.Group();
  hat.add(new THREE.Mesh(geo, toon(color, THREE.DoubleSide)));
  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(tall ? 0.6 : 0.575, tall ? 0.6 : 0.575, 0.16, 24, 1, true),
    toon(band, THREE.DoubleSide)
  );
  ring.position.y = tall ? 0.35 : 0.25;
  hat.add(ring);

  if (style === 'plume') {
    const feather = new THREE.Mesh(new THREE.ConeGeometry(0.1, 1.3, 8), toon(band));
    feather.scale.set(1, 1, 0.25);
    feather.rotation.x = -1.0;
    feather.position.set(0.55, 0.3, -0.05).add(new THREE.Vector3(0, 0.54, -0.84).multiplyScalar(0.65));
    hat.add(feather);
  }
  hat.traverse((o) => { o.castShadow = true; });
  hat.userData.noHull = true;
  return hat;
}

/** headRadius is in world units. lift is how many head radii above the head bone the brim sits. */
export function attachHat(head, hat, headRadius = 0.11, lift = 1.25) {
  const s = head.getWorldScale(new THREE.Vector3()).x;
  hat.scale.setScalar(headRadius / s);
  hat.position.set(0, (headRadius * lift) / s, 0);
  head.add(hat);
  return hat;
}

// ---------- scarf ----------
export function makeScarf(neck, { length = 1, width = 0.16, color = 0xffc531, offset = new THREE.Vector3(0, 0.03, 0) } = {}) {
  const s = neck.getWorldScale(new THREE.Vector3()).x;
  const geo = new THREE.PlaneGeometry(length, width, 18, 1);
  geo.translate(length / 2, 0, 0);
  const base = geo.attributes.position.array.slice();
  const mesh = new THREE.Mesh(geo, toon(color, THREE.DoubleSide));
  mesh.castShadow = true;

  const pivot = new THREE.Group();                       // trails along local +Z (away from the horse's forward -Z), ribbon stands upright
  pivot.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1));
  pivot.position.copy(offset).divideScalar(s);
  pivot.scale.setScalar(1 / s);
  pivot.userData.noHull = true;
  pivot.add(mesh);
  neck.add(pivot);

  return {
    mesh: pivot,
    update(t, speed = 0) {
      const p = geo.attributes.position, amp = 0.03 * length + 0.16 * length * speed;
      for (let i = 0; i < p.count; i++) {
        const u = base[i * 3] / length;                  // 0 at the neck, 1 at the tip
        p.setY(i, base[i * 3 + 1] + Math.sin(t * 9 - u * 7) * amp * u * 0.6 + u * u * speed * length * 0.2);
        p.setZ(i, Math.sin(t * 7 - u * 5 + 1.3) * amp * u * 1.2);
      }
      p.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

// ---------- face ----------
/** Flat decal with Araki facial linework. Nudge offset until it sits on your head mesh. */
export function makeFace(head, { size = 0.2, offset = new THREE.Vector3(0, 0.11, 0.113), lips = '#e0457b' } = {}) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const g = cv.getContext('2d');
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = '#120f1c';

  for (const [cx, o] of [[170, -1], [342, 1]]) {         // o = which side is the outer corner
    g.lineWidth = 18;                                    // heavy brow, inner end low
    g.beginPath(); g.moveTo(cx - o * 60, 178); g.quadraticCurveTo(cx, 138, cx + o * 72, 150); g.stroke();

    g.beginPath(); g.moveTo(cx - 62, 232); g.quadraticCurveTo(cx, 196, cx + 62, 232); g.quadraticCurveTo(cx, 258, cx - 62, 232);
    g.fillStyle = '#f4efe6'; g.fill();                   // eye white
    g.fillStyle = '#120f1c'; g.beginPath(); g.arc(cx, 230, 23, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + 8, 221, 6, 0, Math.PI * 2); g.fill();

    g.lineWidth = 14;                                    // upper lid with lash flick
    g.beginPath(); g.moveTo(cx - 64, 232); g.quadraticCurveTo(cx, 192, cx + 64, 232); g.lineTo(cx + o * 88, 216); g.stroke();
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(cx - 60, 234); g.quadraticCurveTo(cx, 258, cx + 60, 234); g.stroke();

    g.lineWidth = 6;                                     // the under-eye strokes
    for (let k = 0; k < 3; k++) {
      g.beginPath(); g.moveTo(cx - 44 + k * 30, 268); g.quadraticCurveTo(cx - 34 + k * 30, 282, cx - 18 + k * 30, 284); g.stroke();
    }
  }
  g.lineWidth = 7;                                       // nose, cheek lines
  g.beginPath(); g.moveTo(256, 240); g.lineTo(248, 330); g.lineTo(272, 342); g.stroke();
  g.lineWidth = 5;
  g.beginPath(); g.moveTo(190, 350); g.quadraticCurveTo(178, 380, 194, 406); g.moveTo(322, 350); g.quadraticCurveTo(334, 380, 318, 406); g.stroke();

  g.beginPath(); g.moveTo(190, 398); g.quadraticCurveTo(225, 376, 256, 390); g.quadraticCurveTo(287, 376, 322, 398); g.quadraticCurveTo(256, 448, 190, 398);
  g.fillStyle = lips; g.fill(); g.lineWidth = 9; g.stroke();
  g.lineWidth = 6; g.beginPath(); g.moveTo(190, 398); g.quadraticCurveTo(256, 414, 322, 398); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(238, 417, 18, 5, 0, 0, Math.PI * 2); g.fill();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = head.getWorldScale(new THREE.Vector3()).x;
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  plane.position.copy(offset).divideScalar(s);plane.rotation.y=Math.PI;
  plane.scale.setScalar(1 / s);
  plane.userData.noHull = true;
  registerNoInk(plane);                                  // a flat decal must not get its own outline
  head.add(plane);
  return plane;
}

// ---------- silhouette ink ----------
const INK = new THREE.Color(PALETTE.ink);
const INK_GLSL = `vec3(${INK.r.toFixed(5)}, ${INK.g.toFixed(5)}, ${INK.b.toFixed(5)})`;

function hullMaterial(width) {
  const uW = { value: width };
  const m = new THREE.MeshNormalMaterial({ side: THREE.BackSide });   // its vertex shader already skins normals
  m.customProgramCacheKey = () => 'sbrHull';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uW = uW;
    sh.vertexShader = 'uniform float uW;\n' + sh.vertexShader.replace(
      '#include <skinning_vertex>',
      '#include <skinning_vertex>\n  transformed += normalize(objectNormal) * uW;'
    );
    sh.fragmentShader = sh.fragmentShader.replace(/\}\s*$/, `  gl_FragColor = vec4(${INK_GLSL}, 1.0);\n}`);
  };
  return m;
}

const hasFlag = (o, flag) => { for (let p = o; p; p = p.parent) if (p.userData[flag]) return true; return false; };

/** Extruded back-face shell, so riders get a bold contour on top of the screen-space ink. */
export function outlineCharacter(root, { width = 0.012 } = {}) {
  const targets = [];
  root.traverse((m) => { if (m.isMesh && !m.userData.sbrHull && !m.children.some(c=>c.userData.sbrHull) && m.visible && !hasFlag(m, 'noHull') && !m.material.isShaderMaterial) targets.push(m); });
  for (const m of targets) {
    const hull = m.clone(false);                         // SkinnedMesh clones share the skeleton
    hull.material = hullMaterial(width / (m.getWorldScale(new THREE.Vector3()).x || 1));
    hull.position.set(0, 0, 0); hull.quaternion.identity(); hull.scale.set(1, 1, 1);
    hull.castShadow = hull.receiveShadow = false;
    hull.userData.sbrHull = true;
    registerNoInk(hull);
    m.add(hull);
  }
  return targets.length;
}

// ---------- one call ----------
export function createRider(root, name = 'outlaw', opts = {}) {
  const a = ARCHETYPES[name];
  const o = { headRadius: 0.23, oldHat: /hat|cap/i, face: true, slots: SLOTS, ...opts };

  root.traverse((m) => { if (m.isMesh && o.oldHat.test(m.name)) m.visible = false; });
  proportion(root, BUILDS[a.build]);
  dressRider(root, a, o.slots);
  root.updateWorldMatrix(true, true);

  const B = findBones(root), parts = {};
  if (B.Head) {
    parts.hat = attachHat(B.Head, makeHat(a.hat, { color: a.hatColor, band: a.trim }), o.headRadius);
    if (o.face) parts.face = makeFace(B.Head, { size: o.headRadius * 1.9, offset: new THREE.Vector3(0, 0, -o.headRadius * 1.29) });
  }
  if (B.Neck) parts.scarf = makeScarf(B.Neck, { length: o.headRadius * 9, width: o.headRadius * 1.5, color: a.trim, offset: new THREE.Vector3(0, o.headRadius * 0.3, .09) });
  outlineCharacter(root, { width: o.headRadius * 0.1 });

  return {
    archetype: a, parts,
    dispose(){root.traverse(m=>{if(m.userData.noInk)unregisterNoInk(m);});},
    update(t, speed = 0, additive = true) {
      parts.scarf?.update(t, speed);
      applyPose(root, a.pose, .45+.15*speed, { additive });
    },
  };
}