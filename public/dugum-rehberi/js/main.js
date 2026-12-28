import * as THREE from '../vendor/three.module.js';
import { OrbitController } from './controls.js';
import {
  createStudioEnvironment,
  createWoodMaterial,
  createYarnMaterial,
  createYarnTextures,
  setYarnColor,
} from './yarn-material.js';
import { YarnTube } from './tube-mesh.js';
import {
  KNOT_META,
  WORK_RADIUS,
  CORE_RADIUS,
  KnotChoreographer,
  getActiveStep,
  getKnotSteps,
} from './knot-choreography.js';

// Curated İlmek Atölyesi color pairs: [workingHex, coreHex, name]
const PALETTES = [
  { id: 'kehribar-petrol', name: 'Kehribar & Petrol', work: '#F2A900', core: '#1F5E6B' },
  { id: 'mercan-krem', name: 'Mercan & Fildişi', work: '#D96B4F', core: '#F6EBCB' },
  { id: 'adacayi-terracotta', name: 'Terracotta & Adaçayı', work: '#B85D3B', core: '#86B39A' },
];

const CAMERA_PRESETS = [
  { id: 'iso', label: 'Çapraz 3B', pos: [2.40, 0.65, 7.65], target: [0.22, 0.30, 0] },
  { id: 'front', label: 'Ön', pos: [0, 0.42, 7.85], target: [0.15, 0.30, 0] },
  { id: 'side', label: 'Yan', pos: [6.80, 0.48, 1.35], target: [0, 0.32, 0] },
  { id: 'back', label: 'Arka', pos: [-2.15, 0.58, -7.45], target: [0, 0.32, 0] },
  { id: 'macro', label: 'Yakın', pos: [1.05, 0.68, 3.25], target: [0.08, 0.48, 0] },
];

const DURATION_SEC = 11.5;

const state = {
  knotType: 'FK',
  u: 0.0,
  playing: true,
  loop: true,
  speed: 1.0,
  showGuides: true,
  darkTheme: true,
  paletteIdx: 0,
  colorsSwapped: false,
  cameraPreset: 'iso',
};

// =============================================================================
// DOM References
// =============================================================================
const canvasWrap = document.getElementById('canvas-wrap');
const btnTheme = document.getElementById('btn-theme');
const btnPlay = document.getElementById('btn-play');
const iconPlay = document.getElementById('icon-play');
const iconPause = document.getElementById('icon-pause');
const btnPrevStep = document.getElementById('btn-prev-step');
const btnNextStep = document.getElementById('btn-next-step');
const btnReset = document.getElementById('btn-reset');
const scrubber = document.getElementById('scrubber');
const stepPipsWrap = document.getElementById('step-pips');
const timeReadout = document.getElementById('time-readout');
const btnLoop = document.getElementById('btn-loop');
const btnGuides = document.getElementById('btn-guides');
const btnSwapColors = document.getElementById('btn-swap-colors');
const paletteBtn = document.getElementById('btn-palette');

const infoArrow = document.getElementById('info-arrow');
const infoTitle = document.getElementById('info-title');
const infoStepBadge = document.getElementById('info-step-badge');
const infoStepTitle = document.getElementById('info-step-title');
const infoStepDesc = document.getElementById('info-step-desc');
const infoRule = document.getElementById('info-rule');
const infoSwapPill = document.getElementById('info-swap-pill');
const dotWork = document.getElementById('dot-work');
const dotCore = document.getElementById('dot-core');
const lblWork = document.getElementById('lbl-work');
const lblCore = document.getElementById('lbl-core');

const knotButtons = Array.from(document.querySelectorAll('.knot-pill'));
const speedButtons = Array.from(document.querySelectorAll('.speed-pill'));
const camPresetsWrap = document.getElementById('camera-presets');

// =============================================================================
// Renderer & Scene
// =============================================================================
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  const errEl = document.getElementById('webgl-error');
  document.getElementById('webgl-error-msg').textContent = String(err?.message || err);
  errEl.classList.remove('hidden');
  throw err;
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
canvasWrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#161412');
scene.fog = new THREE.Fog('#161412', 11, 26);
scene.environment = createStudioEnvironment(renderer);

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(...CAMERA_PRESETS[0].pos);
const orbit = new OrbitController(camera, renderer.domElement);
orbit.flyTo(CAMERA_PRESETS[0].pos, CAMERA_PRESETS[0].target, 0);

// =============================================================================
// Lighting
// =============================================================================
const hemiLight = new THREE.HemisphereLight('#fff4de', '#26201a', 0.85);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight('#fff0d2', 2.35);
keyLight.position.set(4.5, 6.0, 5.5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 20;
keyLight.shadow.camera.left = -3.8;
keyLight.shadow.camera.right = 3.8;
keyLight.shadow.camera.top = 3.8;
keyLight.shadow.camera.bottom = -3.8;
keyLight.shadow.bias = -0.0005;
keyLight.shadow.normalBias = 0.025;
keyLight.shadow.radius = 5;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight('#6cb8c8', 1.35);
rimLight.position.set(-4.8, 2.2, -4.5);
scene.add(rimLight);

const fillLight = new THREE.DirectionalLight('#f6ebcb', 0.92);
fillLight.position.set(-3.2, -1.2, 4.6);
scene.add(fillLight);

// =============================================================================
// Studio Backdrop & Top Walnut Loom Clamp
// =============================================================================
const floorGeo = new THREE.CircleGeometry(8.5, 64);
const floorMat = new THREE.MeshStandardMaterial({
  color: '#1b1815',
  roughness: 0.94,
  metalness: 0.0,
});
const floorMesh = new THREE.Mesh(floorGeo, floorMat);
floorMesh.rotation.x = -Math.PI / 2;
floorMesh.position.y = -2.42;
floorMesh.receiveShadow = true;
scene.add(floorMesh);

// Top wooden loom anchor bar holding the two strands cleanly
const loomGroup = new THREE.Group();
const woodMat = createWoodMaterial();
const brassMat = new THREE.MeshStandardMaterial({
  color: '#c99b44',
  metalness: 0.78,
  roughness: 0.28,
});

const barMesh = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.34, 0.42), woodMat);
barMesh.position.set(0, 2.50, 0);
barMesh.castShadow = true;
barMesh.receiveShadow = true;
loomGroup.add(barMesh);

// Decorative beveled top cap trim
const trimMesh = new THREE.Mesh(new THREE.BoxGeometry(3.24, 0.055, 0.46), brassMat);
trimMesh.position.set(0, 2.66, 0);
loomGroup.add(trimMesh);

// Two brass anchor eyelets & top knotted collars at x = -0.58 and x = +0.58
[-0.58, 0.58].forEach((xSlot) => {
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.08, 24), brassMat);
  plate.position.set(xSlot, 2.32, 0);
  loomGroup.add(plate);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.022, 12, 24), brassMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(xSlot, 2.30, 0);
  loomGroup.add(ring);

  const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.50, 16), brassMat);
  peg.position.set(xSlot, 2.48, 0.05);
  peg.rotation.x = Math.PI * 0.5;
  loomGroup.add(peg);
});

scene.add(loomGroup);

// Subtle vertical anchor guide tick line on backdrop so swap vs stay is effortless to read
const tickMat = new THREE.LineBasicMaterial({ color: '#f6ebcb', transparent: true, opacity: 0.14 });
[-0.58, 0.58].forEach((xSlot) => {
  const pts = [new THREE.Vector3(xSlot, 2.28, -0.35), new THREE.Vector3(xSlot, -2.35, -0.35)];
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), tickMat));
});

// =============================================================================
// Yarns & Choreography
// =============================================================================
const yarnTextures = createYarnTextures();
const workMat = createYarnMaterial(PALETTES[0].work, yarnTextures);
const coreMat = createYarnMaterial(PALETTES[0].core, yarnTextures);

const choreographer = new KnotChoreographer(180);
const workTube = new YarnTube({ radius: WORK_RADIUS, tubularSegments: 180, radialSegments: 14, material: workMat });
const coreTube = new YarnTube({ radius: CORE_RADIUS, tubularSegments: 180, radialSegments: 14, material: coreMat });
scene.add(workTube.mesh);
scene.add(coreTube.mesh);

// =============================================================================
// 3D Guide Overlay ("4" Window Ring + Animated Arrow Ribbon & Cone)
// =============================================================================
const guideGroup = new THREE.Group();
scene.add(guideGroup);

const windowRingGeo = new THREE.TorusGeometry(1, 0.075, 16, 48);
const windowRingMat = new THREE.MeshBasicMaterial({
  color: '#f2a900',
  transparent: true,
  opacity: 0.0,
  depthWrite: false,
});
const windowRing = new THREE.Mesh(windowRingGeo, windowRingMat);
guideGroup.add(windowRing);

const arrowRibbonMat = new THREE.MeshBasicMaterial({
  color: '#f2a900',
  transparent: true,
  opacity: 0.85,
  depthWrite: false,
  depthTest: false,
});
let arrowRibbonMesh = null;

const arrowConeMat = new THREE.MeshBasicMaterial({
  color: '#f9e6a8',
  transparent: true,
  opacity: 0.96,
  depthWrite: false,
  depthTest: false,
});
const arrowCone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.27, 18), arrowConeMat);
arrowCone.renderOrder = 22;
arrowCone.visible = false;
guideGroup.add(arrowCone);

const _upVec = new THREE.Vector3(0, 1, 0);

function updateGuides(knotType, u, pulseSec) {
  if (!state.showGuides) {
    guideGroup.visible = false;
    return;
  }
  guideGroup.visible = true;
  const g = choreographer.getGuideVisuals(knotType, u);

  // Glowing "4" window ring
  if (g.ring && g.ring.opacity > 0.01) {
    windowRing.visible = true;
    const pulse = 1 + 0.065 * Math.sin(pulseSec * 5.2);
    windowRing.position.set(g.ring.x, g.ring.y, g.ring.z);
    windowRing.scale.setScalar(g.ring.radius * pulse);
    windowRingMat.color.set(g.ring.accent === 'petrol' ? '#5fa8b8' : '#f2a900');
    windowRingMat.opacity = 0.62 * g.ring.opacity;
  } else {
    windowRing.visible = false;
  }

  // Animated trajectory ribbon + tip arrow cone
  if (arrowRibbonMesh) {
    guideGroup.remove(arrowRibbonMesh);
    arrowRibbonMesh.geometry.dispose();
    arrowRibbonMesh = null;
  }

  if (g.pathPts && g.pathPts.length >= 2) {
    const vectors = g.pathPts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const curve = new THREE.CatmullRomCurve3(vectors);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.022, 8, false);
    arrowRibbonMat.color.set(g.arrowColor);
    arrowRibbonMesh = new THREE.Mesh(tubeGeo, arrowRibbonMat);
    arrowRibbonMesh.renderOrder = 21;
    guideGroup.add(arrowRibbonMesh);

    const t = Math.max(0.05, Math.min(0.98, g.arrowT));
    const pos = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    arrowCone.visible = true;
    arrowCone.position.copy(pos);
    arrowCone.quaternion.setFromUnitVectors(_upVec, tan);
    arrowConeMat.color.set(g.arrowColor === '#f2a900' ? '#f9e6a8' : '#bce6f0');
  } else {
    arrowCone.visible = false;
  }
}

// =============================================================================
// Color, Theme & UI Sync
// =============================================================================
function getCurrentColors() {
  const pal = PALETTES[state.paletteIdx];
  return state.colorsSwapped
    ? { work: pal.core, core: pal.work, name: pal.name }
    : { work: pal.work, core: pal.core, name: pal.name };
}

function applyColors() {
  const c = getCurrentColors();
  setYarnColor(workMat, c.work);
  setYarnColor(coreMat, c.core);
  dotWork.style.backgroundColor = c.work;
  dotCore.style.backgroundColor = c.core;
  paletteBtn.textContent = `Palet: ${c.name}`;
}

function applyTheme(dark) {
  state.darkTheme = Boolean(dark);
  document.documentElement.setAttribute('data-theme', state.darkTheme ? 'dark' : 'light');
  btnTheme.textContent = state.darkTheme ? 'Açık Stüdyo' : 'Koyu Stüdyo';

  if (state.darkTheme) {
    scene.background.set('#161412');
    scene.fog.color.set('#161412');
    floorMat.color.set('#1e1a16');
    hemiLight.intensity = 0.85;
    tickMat.color.set('#f6ebcb');
    tickMat.opacity = 0.14;
  } else {
    scene.background.set('#f5efe0');
    scene.fog.color.set('#f5efe0');
    floorMat.color.set('#ece3cd');
    hemiLight.intensity = 1.15;
    tickMat.color.set('#4d2a00');
    tickMat.opacity = 0.16;
  }
}

function renderStepPips() {
  const steps = getKnotSteps(state.knotType);
  stepPipsWrap.innerHTML = '';
  steps.forEach((step) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'step-pip';
    btn.style.left = `${step.startU * 100}%`;
    btn.title = `Adım ${step.index + 1}: ${step.title}`;
    btn.dataset.stepIndex = String(step.index);
    btn.addEventListener('click', () => {
      state.u = step.startU + 0.005;
      updateSimulation();
    });
    stepPipsWrap.appendChild(btn);
  });
}

function updateKnotInfoUI() {
  const meta = KNOT_META[state.knotType];
  infoArrow.textContent = meta.arrowText;
  infoTitle.textContent = `${meta.code} — ${meta.name}`;
  infoRule.textContent = meta.ruleDesc;
  infoSwapPill.textContent = meta.swapLabel;
  infoSwapPill.classList.toggle('pill-swap', meta.swaps);
  infoSwapPill.classList.toggle('pill-stay', !meta.swaps);

  lblWork.textContent = meta.workingSide === 'left' ? 'Sol ip (Aktif)' : 'Sağ ip (Aktif)';
  lblCore.textContent = meta.workingSide === 'left' ? 'Sağ ip (Sabit)' : 'Sol ip (Sabit)';

  knotButtons.forEach((btn) => {
    const active = btn.dataset.knot === state.knotType;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  renderStepPips();
}

function syncPlayButton() {
  iconPlay.style.display = state.playing ? 'none' : 'block';
  iconPause.style.display = state.playing ? 'block' : 'none';
  btnPlay.title = state.playing ? 'Duraklat (Boşluk)' : 'Oynat (Boşluk)';
}

function updateDynamicUI() {
  const step = getActiveStep(state.knotType, state.u);
  infoStepBadge.textContent = `Adım ${step.index + 1} / 8 · ${step.badge}`;
  infoStepTitle.textContent = step.title;
  infoStepDesc.textContent = step.desc;

  scrubber.value = String(Math.round(state.u * 1000));
  timeReadout.textContent = `${(state.u * DURATION_SEC).toFixed(1)}s / ${DURATION_SEC.toFixed(1)}s`;

  const pips = stepPipsWrap.querySelectorAll('.step-pip');
  pips.forEach((pip) => {
    const idx = Number(pip.dataset.stepIndex);
    pip.classList.toggle('active', idx === step.index);
    pip.classList.toggle('passed', idx < step.index);
  });
}

let lastPulseSec = 0;
function updateSimulation(pulseSec = lastPulseSec) {
  lastPulseSec = pulseSec;
  const { workSamples, coreSamples } = choreographer.evaluate(state.knotType, state.u);
  workTube.updateFromSampledPoints(workSamples);
  coreTube.updateFromSampledPoints(coreSamples);
  updateGuides(state.knotType, state.u, pulseSec);
  updateDynamicUI();
}

function setKnotType(type) {
  if (!KNOT_META[type]) return;
  state.knotType = type;
  updateKnotInfoUI();
  updateSimulation();
}

function setCameraPreset(presetId, instant = false) {
  const preset = CAMERA_PRESETS.find((p) => p.id === presetId) ?? CAMERA_PRESETS[0];
  state.cameraPreset = preset.id;
  orbit.flyTo(preset.pos, preset.target, instant ? 0 : 620);
  camPresetsWrap.querySelectorAll('.cam-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.preset === preset.id);
  });
}

// Build camera preset buttons
CAMERA_PRESETS.forEach((preset) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cam-pill' + (preset.id === state.cameraPreset ? ' active' : '');
  btn.dataset.preset = preset.id;
  btn.textContent = preset.label;
  btn.addEventListener('click', () => setCameraPreset(preset.id));
  camPresetsWrap.appendChild(btn);
});

// Wire controls
knotButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    setKnotType(btn.dataset.knot);
    state.u = 0.0;
    state.playing = true;
    syncPlayButton();
    updateSimulation();
  });
});

speedButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.speed = Number(btn.dataset.speed) || 1.0;
    speedButtons.forEach((b) => b.classList.toggle('active', b === btn));
  });
});

btnPlay.addEventListener('click', () => {
  if (!state.playing && state.u >= 0.999) state.u = 0.0;
  state.playing = !state.playing;
  syncPlayButton();
});

btnReset.addEventListener('click', () => {
  state.u = 0.0;
  updateSimulation();
});

btnPrevStep.addEventListener('click', () => {
  const steps = getKnotSteps(state.knotType);
  const cur = getActiveStep(state.knotType, state.u);
  const targetIdx = Math.max(0, cur.index - 1);
  state.u = steps[targetIdx].startU + 0.005;
  state.playing = false;
  syncPlayButton();
  updateSimulation();
});

btnNextStep.addEventListener('click', () => {
  const steps = getKnotSteps(state.knotType);
  const cur = getActiveStep(state.knotType, state.u);
  const targetIdx = Math.min(steps.length - 1, cur.index + 1);
  state.u = steps[targetIdx].startU + 0.005;
  state.playing = false;
  syncPlayButton();
  updateSimulation();
});

scrubber.addEventListener('input', () => {
  state.playing = false;
  syncPlayButton();
  state.u = Number(scrubber.value) / 1000;
  updateSimulation();
});

btnLoop.addEventListener('click', () => {
  state.loop = !state.loop;
  btnLoop.classList.toggle('active', state.loop);
});

btnGuides.addEventListener('click', () => {
  state.showGuides = !state.showGuides;
  btnGuides.classList.toggle('active', state.showGuides);
  updateGuides(state.knotType, state.u, lastPulseSec);
});

btnSwapColors.addEventListener('click', () => {
  state.colorsSwapped = !state.colorsSwapped;
  applyColors();
});

paletteBtn.addEventListener('click', () => {
  state.paletteIdx = (state.paletteIdx + 1) % PALETTES.length;
  applyColors();
});

btnTheme.addEventListener('click', () => applyTheme(!state.darkTheme));

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') {
    e.preventDefault();
    btnPlay.click();
  } else if (e.code === 'ArrowLeft') {
    btnPrevStep.click();
  } else if (e.code === 'ArrowRight') {
    btnNextStep.click();
  } else if (e.code === 'KeyR') {
    btnReset.click();
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Deterministic inspection hook
window.__knotDemo = {
  setProgress(val) {
    state.u = Math.max(0, Math.min(1, Number(val) || 0));
    updateSimulation();
  },
  setKnotType(type) {
    setKnotType(type);
  },
  setPlaying(bool) {
    state.playing = Boolean(bool);
    syncPlayButton();
  },
  setCameraPreset(id) {
    setCameraPreset(id, true);
    orbit.update(0.016);
    renderer.render(scene, camera);
  },
  setTheme(mode) {
    applyTheme(mode !== 'light');
  },
  getState() {
    const step = getActiveStep(state.knotType, state.u);
    return {
      knotType: state.knotType,
      u: Number(state.u.toFixed(3)),
      playing: state.playing,
      stepIndex: step.index,
      stepTitle: step.title,
      cameraPreset: state.cameraPreset,
      darkTheme: state.darkTheme,
    };
  },
};

// Initial render (supports URL query params: ?knot=FK&u=0.18&cam=iso&play=0&theme=light)
const params = new URLSearchParams(window.location.search);
const qKnot = params.get('knot');
if (qKnot && KNOT_META[qKnot.toUpperCase()]) {
  state.knotType = qKnot.toUpperCase();
}
// The pattern stores colors by position. The mesh uses working/core roles.
const left = params.get('left');
const right = params.get('right');
const hexColor = /^#[0-9a-f]{6}$/i;
if (hexColor.test(left) && hexColor.test(right)) {
  const leftWorks = KNOT_META[state.knotType].workingSide === 'left';
  PALETTES.unshift({
    name: 'Şablon',
    work: leftWorks ? left : right,
    core: leftWorks ? right : left,
  });
  document.querySelector('.knot-switcher').remove();
  btnSwapColors.remove();
  paletteBtn.remove();
  document.querySelector('.brand-text h1').textContent = 'Canlı Örme';
  document.querySelector('.brand-text p').textContent = 'Şablondaki ip renkleriyle adım adım';
}
const qU = params.get('u');
if (qU !== null && !Number.isNaN(Number(qU))) {
  state.u = Math.max(0, Math.min(1, Number(qU)));
}
const qPlay = params.get('play');
if (qPlay === '0' || qPlay === 'false') {
  state.playing = false;
}
const qCam = params.get('cam');
const qTheme = params.get('theme');

applyColors();
applyTheme(qTheme !== 'light');
updateKnotInfoUI();
if (qCam) setCameraPreset(qCam, true);
syncPlayButton();
updateSimulation(0);
orbit.update(0.016);
renderer.render(scene, camera);

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) * 0.001);
  lastTime = now;

  if (state.playing) {
    state.u += (dt * state.speed) / DURATION_SEC;
    if (state.u >= 1.0) {
      if (state.loop) {
        state.u = state.u % 1.0;
      } else {
        state.u = 1.0;
        state.playing = false;
        syncPlayButton();
      }
    }
    updateSimulation(now * 0.001);
  } else {
    updateGuides(state.knotType, state.u, now * 0.001);
  }

  orbit.update(dt);
  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
