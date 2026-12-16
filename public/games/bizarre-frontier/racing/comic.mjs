/**
 * sbrStyle.js
 * Steel Ball Run look for a three.js scene (r160+).
 *
 * What it does
 *   1. Ink outlines on every mesh, skinned riders included (screen-space, normal + depth)
 *   2. Cel shading (4-step ramp) and hard sun shadows
 *   3. Araki color: saturated, violet shadows, hot orange highlights
 *   4. Screentone dots inside the darkest shadows
 *   5. Banded cobalt-teal-orange sky with a low sun, warm haze
 *   6. Monument Valley mesas, ゴゴゴ sound effect sprites, speed lines, dutch angle
 *
 * Usage
 *   import { applySBRLook, addMesas, addGogogo, dutch } from './sbrStyle.js';
 *   const sbr = applySBRLook(renderer, scene, camera);
 *   addMesas(scene, { groundY: 0 });
 *   addGogogo(scene, new THREE.Vector3(0, 7, -14));
 *   // render loop: sbr.render(dt)         instead of renderer.render(scene, camera)
 *   // on resize:   renderer.setSize(w, h); camera.aspect = w / h; sbr.resize();
 *   // while riding: sbr.setSpeed(0..1)    speed lines + FOV punch
 *   // dramatic beat: dutch(camera, target, 0.1)
 *
 * Optional: load the font for the sound effects
 *   <link href="https://fonts.googleapis.com/css2?family=Zen+Antique&display=swap" rel="stylesheet">
 */
import * as THREE from '../vendor/three.module.js';
import { EffectComposer } from '../vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/addons/postprocessing/RenderPass.js';
import { ShaderPass } from '../vendor/addons/postprocessing/ShaderPass.js';
import { OutputPass } from '../vendor/addons/postprocessing/OutputPass.js';

export const PALETTE = {
  ink: 0x120f1c,
  skyTop: 0x1d4fbf,
  skyMid: 0x2fc4c0,
  skyLow: 0xff8a3d,
  sun: 0xffd36b,
  haze: 0xf29a5c,
  mesa: 0xc4532b,
  gogogo: 0xff4fa0,
};

// ---------- shared helpers ----------
const NO_INK = new Set();   // sky, sprites: skipped in the outline pass
const WOBBLE = new Set();   // sound effect sprites that shake

function makeRamp(levels = [60, 130, 200, 255]) {
  const t = new THREE.DataTexture(new Uint8Array(levels), levels.length, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}
export const RAMP = makeRamp();
export function registerNoInk(mesh){mesh.userData.noInk=true;NO_INK.add(mesh);return mesh;}
export function unregisterNoInk(mesh){NO_INK.delete(mesh);WOBBLE.delete(mesh);}

// ---------- 1. toon materials ----------
export function toonify(root, ramp = RAMP) {
  const cache = new Map();
  root.traverse((m) => {
    if (!m.isMesh || m.userData.noInk) return;
    const swap = (old) => {
      if(cache.has(old))return cache.get(old);
      if (!old || !(old.isMeshStandardMaterial || old.isMeshPhongMaterial || old.isMeshLambertMaterial)) return old;
      const t = new THREE.MeshToonMaterial({
        color: old.color, map: old.map, alphaMap: old.alphaMap, alphaTest: old.alphaTest,
        transparent: old.transparent, opacity: old.opacity, side: old.side,
        vertexColors: old.vertexColors, emissive: old.emissive, emissiveMap: old.emissiveMap,
        gradientMap: ramp,
      });
      t.name = old.name;
      const originalCompile=old.onBeforeCompile;
      t.onBeforeCompile=shader=>{originalCompile.call(old,shader);if(!old.map?.isCanvasTexture)shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=mix(diffuse,diffuseColor.rgb,.48);');};t.customProgramCacheKey=()=>`frontier-cel-${!!old.map?.isCanvasTexture}-${old.customProgramCacheKey()}`;
      cache.set(old,t);
      return t;
    };
    m.material = Array.isArray(m.material) ? m.material.map(swap) : swap(m.material);
    // Keep the scene author's shadow policy, especially for particles and grass.
  });
}

// ---------- 2. sky ----------
function makeSky(camera, sunDir) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: {
      cTop: { value: new THREE.Color(PALETTE.skyTop) },
      cMid: { value: new THREE.Color(PALETTE.skyMid) },
      cLow: { value: new THREE.Color(PALETTE.skyLow) },
      cSun: { value: new THREE.Color(PALETTE.sun) },
      uSun: { value: sunDir.clone() },
      uBands: { value: 9 },
    },
    vertexShader: `varying vec3 vDir;
      void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 cTop, cMid, cLow, cSun, uSun; uniform float uBands;
      void main(){
        float h = floor(clamp(vDir.y, 0., 1.) * uBands) / uBands;   // flat poster bands
        vec3 c = mix(cLow, cMid, smoothstep(0., .22, h));
        c = mix(c, cTop, smoothstep(.2, .75, h));
        float s = dot(normalize(vDir), normalize(uSun));
        c += cSun * (step(.9, s) * .12 + step(.965, s) * .25);         // stepped glow
        c = mix(c, cSun * 1.6, step(.9975, s));                         // sun disc
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(camera.far * 0.8, 32, 16), mat);
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  NO_INK.add(dome);
  return dome;
}

// ---------- 3. lights ----------
function relight(scene, sunDir) {
  const old = [];
  scene.traverse((n) => n.isLight && old.push(n));
  old.forEach((n) => n.removeFromParent());

  const sun = new THREE.DirectionalLight(PALETTE.sun, 3.4);          // low golden key
  sun.position.copy(sunDir).multiplyScalar(120);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 300 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;

  const rim = new THREE.DirectionalLight(0x6fe8ff, 1.6);              // cyan edge light from the other side
  rim.position.set(-sunDir.x, 0.4, -sunDir.z).multiplyScalar(60);

  const fill = new THREE.HemisphereLight(0x5a6dff, 0x8a2f6a, 1.35);   // cobalt sky, magenta ground bounce
  scene.add(sun, sun.target, rim, fill);
  return {sun,rim,fill};
}

// ---------- 4. ink + grade + screentone + speed lines ----------
const INK_SHADER = {
  uniforms: {
    tDiffuse: { value: null }, tNormal: { value: null }, tDepth: { value: null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uNear: { value: 0.1 }, uFar: { value: 1000 }, uTime: { value: 0 },
    uInkW: { value: 1.6 }, uInkA: { value: 0.95 }, uNEdge: { value: 0.45 }, uDEdge: { value: 0.03 },
    uSat: { value: 0.35 }, uTone: { value: 0.9 }, uCell: { value: 5 }, uThresh: { value: 0.14 },
    uSpeed: { value: 0 }, uInk: { value: new THREE.Color(PALETTE.ink) },
  },
  vertexShader: `varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `#include <packing>
    uniform sampler2D tDiffuse, tNormal, tDepth;
    uniform vec2 uRes; uniform vec3 uInk;
    uniform float uNear, uFar, uTime, uInkW, uInkA, uNEdge, uDEdge, uSat, uTone, uCell, uThresh, uSpeed;
    varying vec2 vUv;

    float lin(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar); }
    float hash(float n){ return fract(sin(n * 91.345) * 43758.5453); }

    void main(){
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      float l = dot(col, vec3(.2126, .7152, .0722));

      // color: pump saturation, violet shadows, hot highlights, punchy contrast
      col = mix(vec3(l), col, 1. + uSat);
      col = mix(col * vec3(.55, .42, 1.), col * vec3(1.12, 1., .78), smoothstep(.05, .45, l));
      col = max((col - .18) * 1.15 + .18, 0.);
      col += vec3(.045,.025,.075) * (1.-smoothstep(.08,.35,l));

      // screentone dots in the deepest shadows
      vec2 gp = mat2(.7071, -.7071, .7071, .7071) * gl_FragCoord.xy / uCell;
      float dark = clamp((uThresh - l) / uThresh, 0., 1.);
      col = mix(col, uInk, step(length(fract(gp) - .5), dark * .62) * uTone);

      // ink lines: normal creases (roberts cross) + depth discontinuities (laplacian)
      vec2 px = uInkW / uRes;
      float en = length(texture2D(tNormal, vUv + px * vec2(-1., -1.)).rgb - texture2D(tNormal, vUv + px * vec2(1., 1.)).rgb)
               + length(texture2D(tNormal, vUv + px * vec2(-1., 1.)).rgb - texture2D(tNormal, vUv + px * vec2(1., -1.)).rgb);
      float dc = lin(vUv);
      float ed = (abs(lin(vUv - vec2(px.x, 0.)) + lin(vUv + vec2(px.x, 0.)) - 2. * dc)
                + abs(lin(vUv - vec2(0., px.y)) + lin(vUv + vec2(0., px.y)) - 2. * dc)) / max(dc, 1.);
      float edge = max(smoothstep(uNEdge, uNEdge + .25, en), smoothstep(uDEdge, uDEdge * 2.5, ed));
      col = mix(col, uInk, edge * uInkA);

      // manga speed lines, choppy 14 fps flicker
      if (uSpeed > .001) {
        vec2 p = (vUv - .5) * vec2(uRes.x / uRes.y, 1.);
        float k = floor(atan(p.y, p.x) * 46.) + floor(uTime * 14.) * 17.;
        float line = step(.78, hash(k)) * smoothstep(.3, .75, length(p));
        col = mix(col, vec3(1.), line * uSpeed * .85);
      }

      col *= 1. - .4 * smoothstep(.45, 1., length(vUv - .5) * 1.5);   // vignette
      gl_FragColor = vec4(col, 1.);
    }`,
};

// ---------- main entry ----------
export function applySBRLook(renderer, scene, camera, opts = {}) {
  const o = {
    sunDir: new THREE.Vector3(-0.5, 0.22, -0.8).normalize(),
    fog: [60, camera.far * 0.7],
    inkWidth: 1.6, inkOpacity: 0.95, normalEdge: 0.45, depthEdge: 0.03,
    saturation: 0.35, toneStrength: 0.9, toneCell: 5, toneLevel: 0.14,
    ...opts,
  };
  const baseFov = camera.fov;

  renderer.toneMapping = THREE.NoToneMapping;           // flat cel colors, no filmic roll-off
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;         // hard-edged shadows

  toonify(scene);scene.traverse(n=>{if(n.userData.noInk)NO_INK.add(n);});
  const lights=relight(scene, o.sunDir);
  scene.background = null;
  scene.fog = new THREE.Fog(PALETTE.haze, o.fog[0], o.fog[1]);
  const dome = makeSky(camera, o.sunDir);
  scene.add(dome);

  const buf = renderer.getDrawingBufferSize(new THREE.Vector2());
  const normalRT = new THREE.WebGLRenderTarget(buf.x, buf.y, { depthTexture: new THREE.DepthTexture(buf.x, buf.y) });
  const normalMat = new THREE.MeshNormalMaterial();
  const alphaNormals=new Map();
  function normalFor(original){if(!original?.alphaTest)return normalMat;if(alphaNormals.has(original))return alphaNormals.get(original);const material=new THREE.MeshNormalMaterial({side:original.side});const alpha=original.alphaMap||original.map;if(alpha){material.onBeforeCompile=shader=>{shader.uniforms.inkAlpha={value:alpha};shader.vertexShader='varying vec2 inkUv;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ninkUv=uv;');shader.fragmentShader='varying vec2 inkUv;uniform sampler2D inkAlpha;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('void main() {',`void main() {if(texture2D(inkAlpha,inkUv).${original.alphaMap?'g':'a'}<${original.alphaTest.toFixed(3)})discard;`);};material.customProgramCacheKey=()=>`ink-alpha-${original.alphaTest}-${!!original.alphaMap}`;}alphaNormals.set(original,material);return material;}


  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.UnsignedByteType, samples: 0 })
  );
  composer.addPass(new RenderPass(scene, camera));
  const ink = new ShaderPass(INK_SHADER);
  const u = ink.uniforms;
  u.tNormal.value = normalRT.texture;
  u.tDepth.value = normalRT.depthTexture;
  u.uInkW.value = o.inkWidth;   u.uInkA.value = o.inkOpacity;
  u.uNEdge.value = o.normalEdge; u.uDEdge.value = o.depthEdge;
  u.uSat.value = o.saturation;  u.uTone.value = o.toneStrength;
  u.uCell.value = o.toneCell;   u.uThresh.value = o.toneLevel;
  composer.addPass(ink);
  composer.addPass(new OutputPass());

  let t = 0;
  const clearColor = new THREE.Color();

  function resize() {
    const size = renderer.getSize(new THREE.Vector2());
    const b = renderer.getDrawingBufferSize(new THREE.Vector2());
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(size.x, size.y);
    normalRT.setSize(b.x, b.y);
    u.uRes.value.copy(b);
  }

  function render(dt = 0.016) {
    t += dt;
    u.uTime.value = t;
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
    dome.position.copy(camera.position);
    for (const s of WOBBLE) {
      s.material.rotation = Math.sin(t * 16 + s.id) * 0.035;
      const k = 1 + Math.sin(t * 9 + s.id) * 0.04;
      s.scale.set(s.userData.w * k, s.userData.h * k, 1);
    }

    // normal + depth pass for the ink lines
    const hidden = [...NO_INK].map((n) => [n, n.visible]);
    hidden.forEach(([n]) => (n.visible = false));
    const prevRT = renderer.getRenderTarget();
    const prevAlpha = renderer.getClearAlpha();
    const prevShadow = renderer.shadowMap.autoUpdate;
    renderer.getClearColor(clearColor);
    renderer.setClearColor(0x8080ff, 1);
    renderer.shadowMap.autoUpdate = false;
    const replaced=[];scene.traverse(mesh=>{if(!mesh.isMesh||!mesh.visible||NO_INK.has(mesh))return;const original=mesh.material;replaced.push([mesh,original]);mesh.material=Array.isArray(original)?original.map(normalFor):normalFor(original);});
    renderer.setRenderTarget(normalRT);
    renderer.render(scene, camera);
    for(const [mesh,material]of replaced)mesh.material=material;
    renderer.setRenderTarget(prevRT);
    renderer.setClearColor(clearColor, prevAlpha);
    renderer.shadowMap.autoUpdate = prevShadow;
    hidden.forEach(([n, v]) => (n.visible = v));

    composer.render(dt);
  }

  function setSpeed(v) {
    u.uSpeed.value = v;
    if(o.changeFov!==false){camera.fov = baseFov + v * 8;camera.updateProjectionMatrix();}
  }

  resize();
  function setFocus(x,y,z){lights.sun.position.set(x+o.sunDir.x*120,y+o.sunDir.y*120,z+o.sunDir.z*120);lights.sun.target.position.set(x,y,z);lights.sun.target.updateMatrixWorld();lights.rim.position.set(x-o.sunDir.x*60,y+24,z-o.sunDir.z*60);}
  function dispose(){normalRT.depthTexture.dispose();normalRT.dispose();normalMat.dispose();for(const material of alphaNormals.values())material.dispose();alphaNormals.clear();composer.dispose();ink.dispose();for(const mesh of [...NO_INK])if(mesh===dome||mesh.parent===scene){NO_INK.delete(mesh);WOBBLE.delete(mesh);}dome.removeFromParent();dome.geometry.dispose();dome.material.dispose();}
  return { composer, render, resize, setSpeed, setFocus, dispose, sun:lights.sun, dome, uniforms: u };
}

// ---------- props ----------
/** Ring of stacked-tier mesas (talus slope, cliff, cap) like the American badlands in SBR. */
export function addMesas(scene, { count = 12, inner = 140, outer = 320, groundY = 0, seed = 7 } = {}) {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const mats = [PALETTE.mesa, 0xd9703a].map((c) => new THREE.MeshToonMaterial({ color: c, gradientMap: RAMP }));
  const group = new THREE.Group();

  for (let i = 0; i < count; i++) {
    const w = 16 + rnd() * 26, h = 30 + rnd() * 50, mat = mats[i % 2];
    const tier = (rt, rb, y0, y1) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, y1 - y0, 7), mat);
      m.position.y = (y0 + y1) / 2;
      m.castShadow = m.receiveShadow = true;
      return m;
    };
    const mesa = new THREE.Group();
    mesa.add(tier(w * 0.8, w * 1.5, 0, h * 0.35), tier(w * 0.75, w * 0.8, h * 0.35, h * 0.85), tier(w * 0.85, w * 0.75, h * 0.85, h));
    const a = rnd() * Math.PI * 2, r = inner + rnd() * (outer - inner);
    mesa.position.set(Math.cos(a) * r, groundY, Math.sin(a) * r);
    mesa.rotation.y = rnd() * Math.PI;
    group.add(mesa);
  }
  scene.add(group);
  return group;
}

/** Billboard ゴゴゴ with a thick ink stroke. Shakes every frame. Place it near the menacing thing. */
export function addGogogo(scene, position, text = 'ゴ ゴ ゴ', color = '#ff4fa0') {
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 256;
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;

  const draw = () => {
    g.clearRect(0, 0, 1024, 256);
    g.font = '190px "Zen Antique", "Noto Serif JP", "Yu Mincho", serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 34; g.strokeStyle = '#120f1c'; g.strokeText(text, 512, 128);
    g.fillStyle = color; g.fillText(text, 512, 128);
    tex.needsUpdate = true;
  };
  draw();
  document.fonts?.load('190px "Zen Antique"').then(draw).catch(() => {});

  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sprite.userData.w = 8; sprite.userData.h = 2;
  sprite.scale.set(8, 2, 1);
  sprite.position.copy(position);
  NO_INK.add(sprite);
  WOBBLE.add(sprite);
  scene.add(sprite);
  return sprite;
}

// ---------- camera ----------
/** Dutch angle that survives lookAt. Pass 0 to level out again. */
export function dutch(camera, target, rad = 0.09) {
  camera.up.set(Math.sin(rad), Math.cos(rad), 0);
  camera.lookAt(target);
}