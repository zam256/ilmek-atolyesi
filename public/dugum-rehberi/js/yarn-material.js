import * as THREE from '../vendor/three.module.js';

function seededRand(seed) {
  let t = seed >>> 0 || 1337;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a subtle procedural PMREM softbox studio environment so mercerized
 * cotton embroidery floss and the walnut loom clamp receive natural specular sheen.
 */
export function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#201c18');

  const panelGeo = new THREE.PlaneGeometry(1, 1);
  const addPanel = (pos, lookAt, scale, color, intensity) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(panelGeo, mat);
    mesh.position.set(...pos);
    mesh.scale.set(...scale);
    mesh.lookAt(...lookAt);
    envScene.add(mesh);
  };

  // Warm overhead-right key softbox
  addPanel([5, 6, 4], [0, 0, 0], [8, 6, 1], '#fff1d6', 2.4);
  // Subtle cream front bounce
  addPanel([0, 1, 7], [0, 0, 0], [10, 5, 1], '#f6ebcb', 1.0);
  // Cool petrol rim panel (left-rear)
  addPanel([-6, 3.5, -5], [0, 0, 0], [7, 6, 1], '#6cb8c8', 2.0);
  // Warm amber bounce (right-rear-low)
  addPanel([5, -3, -4], [0, 0, 0], [6, 5, 1], '#f2a900', 0.9);
  // Subtle warm floor bounce
  addPanel([0, -6, 0], [0, 0, 0], [14, 14, 1], '#3b3229', 0.6);

  const renderTarget = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return renderTarget.texture;
}

/**
 * Generates seamless 512x512 twisted 6-ply DMC cotton floss textures:
 * albedoMap (multiplied by material.color), bumpMap, and roughnessMap.
 * U runs along the cord length; V runs around the circumference.
 */
export function createYarnTextures() {
  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  albedoCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  albedoCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const aCtx = albedoCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');

  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  const plies = 6; // 6-ply embroidery cotton floss
  const twistFreqU = 2; // helical twists per tile along cord
  const twistFreqV = plies;
  const rand = seededRand(4242);

  // Precompute slight per-ply tone variation for realistic multi-strand cotton
  const plyBias = Array.from({ length: plies }, () => 0.96 + rand() * 0.08);
  const noise = new Float32Array(size * size);
  for (let i = 0; i < noise.length; i += 1) {
    noise[i] = rand();
  }

  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      // Seamless helical phase across tile boundaries
      const phase = (v * twistFreqV - u * twistFreqU) % twistFreqV;
      const wrapped = phase < 0 ? phase + twistFreqV : phase;
      const plyIdx = Math.floor(wrapped) % plies;
      const f = wrapped - Math.floor(wrapped); // 0..1 across single ply

      // Rounded ply crown with deep groove between adjacent strands
      const plyProfile = Math.pow(Math.max(0, Math.sin(f * Math.PI)), 0.58);
      const groovePinch = Math.pow(Math.max(0, Math.sin(f * Math.PI)), 0.22);

      // Fine secondary cotton micro-fibers tilted slightly counter to main ply twist
      const microPhase = (v * 42 + u * 18) * Math.PI * 2;
      const microFibers = 0.5 + 0.5 * Math.sin(microPhase + Math.sin(u * Math.PI * 8) * 0.6);

      // Subtle spun fiber grain
      const idx = y * size + x;
      const grain = (noise[idx] - 0.5) * 0.09;

      // Combine into seamless height (0..1)
      const h = Math.max(
        0,
        Math.min(1, plyProfile * 0.78 + microFibers * 0.14 + groovePinch * 0.08 + grain * 0.6),
      );

      // Albedo modulation keeps colors rich while shadowing ply grooves warmly
      const lum = Math.max(
        0.54,
        Math.min(1.06, (0.58 + 0.44 * plyProfile + 0.05 * microFibers + grain * 0.4) * plyBias[plyIdx]),
      );
      const aR = Math.round(Math.min(255, lum * 252));
      const aG = Math.round(Math.min(255, lum * 249));
      const aB = Math.round(Math.min(255, lum * 244));

      // Roughness: crests slightly silkier (mercerized cotton), grooves matte
      const rough = Math.max(140, Math.min(248, Math.round(238 - plyProfile * 76 + grain * 28)));
      const bump = Math.round(h * 255);

      const p = idx * 4;
      aImg.data[p] = aR;
      aImg.data[p + 1] = aG;
      aImg.data[p + 2] = aB;
      aImg.data[p + 3] = 255;

      bImg.data[p] = bump;
      bImg.data[p + 1] = bump;
      bImg.data[p + 2] = bump;
      bImg.data[p + 3] = 255;

      rImg.data[p] = rough;
      rImg.data[p + 1] = rough;
      rImg.data[p + 2] = rough;
      rImg.data[p + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const setupTex = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    return tex;
  };

  return {
    albedoMap: setupTex(albedoCanvas, true),
    bumpMap: setupTex(bumpCanvas, false),
    roughnessMap: setupTex(roughCanvas, false),
  };
}

export function createYarnMaterial(hexColor, textures) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hexColor),
    map: textures.albedoMap,
    bumpMap: textures.bumpMap,
    bumpScale: 0.032,
    roughnessMap: textures.roughnessMap,
    roughness: 0.84,
    metalness: 0.02,
    envMapIntensity: 0.55,
  });
}

export function setYarnColor(material, hexColor) {
  material.color.set(hexColor);
  material.needsUpdate = true;
}

/**
 * Generates a warm walnut wood material for the top loom anchor bar.
 */
export function createWoodMaterial() {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const rand = seededRand(8871);

  for (let y = 0; y < h; y += 1) {
    const v = y / h;
    for (let x = 0; x < w; x += 1) {
      const u = x / w;
      const warp = Math.sin(u * Math.PI * 2 * 3 + Math.sin(v * Math.PI * 5) * 0.4) * 0.08;
      const ring = 0.5 + 0.5 * Math.sin((v * 14 + warp * 18) * Math.PI);
      const streak = Math.sin(u * Math.PI * 2 * 24 + v * 9) * 0.04;
      const grain = (rand() - 0.5) * 0.04;
      const shade = Math.max(0, Math.min(1, 0.35 + ring * 0.42 + streak + grain));
      const p = (y * w + x) * 4;
      img.data[p] = Math.round(58 + shade * 68);
      img.data[p + 1] = Math.round(37 + shade * 45);
      img.data[p + 2] = Math.round(24 + shade * 28);
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.56,
    metalness: 0.04,
    bumpMap: tex,
    bumpScale: 0.008,
  });
}
