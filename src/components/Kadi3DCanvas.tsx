import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CompanionMood } from './StudyCompanion';

interface Kadi3DCanvasProps {
  mood: CompanionMood;
  smiling: boolean;
  isMoving: boolean;
  isSpeaking?: boolean;
  isListening?: boolean;
  jumpTrigger: number;
  lookTargetRef: React.MutableRefObject<{ x: number; y: number }>;
  velocityRef: React.MutableRefObject<{ vx: number; vy: number }>;
  sizePx?: number;
}

const _vec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

/** Convert a grayscale height canvas into a tangent-space normal map DataTexture (linear space) */
function heightCanvasToNormalMap(heightCanvas: HTMLCanvasElement, strength = 2.6): THREE.DataTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const ctx = heightCanvas.getContext('2d')!;
  const src = ctx.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const invLen = 1 / Math.hypot(dx, dy, 1);
      const idx = (y * w + x) * 4;
      out[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** High-detail procedural scalloped feather plumage with individual fine barbule strands */
function createPlumageMaps(options: {
  size?: number;
  base: string;
  tip: string;
  mid: string;
  shadow: string;
  barbuleLight: string;
  rows: number;
  cols: number;
  repeatX?: number;
  repeatY?: number;
  normalStrength?: number;
}): {
  colorMap: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = options.size ?? 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  cCtx.fillStyle = options.shadow;
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#202020';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  const cellW = size / options.cols;
  const cellH = size / options.rows;

  // Deterministic pseudo-random so textures look natural and consistent
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let row = -1; row <= options.rows + 1; row++) {
    const shift = row % 2 === 0 ? 0 : cellW * 0.5;
    for (let col = -1; col <= options.cols + 1; col++) {
      const cx = col * cellW + shift + (rand() - 0.5) * cellW * 0.12;
      const cy = row * cellH + (rand() - 0.5) * cellH * 0.08;
      const fw = cellW * (0.64 + rand() * 0.08);
      const fh = cellH * (0.98 + rand() * 0.12);

      // Soft feather drop shadow on layer below
      cCtx.fillStyle = 'rgba(20, 12, 6, 0.22)';
      cCtx.beginPath();
      cCtx.ellipse(cx, cy + fh * 0.1, fw * 0.96, fh * 0.94, 0, 0, Math.PI * 2);
      cCtx.fill();

      // Main feathered body gradient (lighter downy tip → rich mid → deeper base)
      const grad = cCtx.createRadialGradient(cx, cy + fh * 0.16, fw * 0.06, cx, cy - fh * 0.1, Math.max(fw, fh));
      grad.addColorStop(0, options.tip);
      grad.addColorStop(0.45, options.base);
      grad.addColorStop(0.8, options.mid);
      grad.addColorStop(1, options.shadow);
      cCtx.fillStyle = grad;
      cCtx.beginPath();
      cCtx.ellipse(cx, cy, fw, fh, (rand() - 0.5) * 0.08, 0, Math.PI * 2);
      cCtx.fill();

      // Individual soft barbule hairs fanning outward from central quill
      const strandCount = 12;
      cCtx.lineCap = 'round';
      hCtx.lineCap = 'round';
      for (let s = 0; s < strandCount; s++) {
        const t = (s / (strandCount - 1)) * 2 - 1;
        const startY = cy - fh * 0.5 + (s % 3) * (fh * 0.16);
        const endX = cx + t * fw * 0.96;
        const endY = cy + fh * (0.42 + (1 - Math.abs(t)) * 0.34);

        cCtx.strokeStyle = s % 2 === 0 ? options.barbuleLight : options.shadow;
        cCtx.globalAlpha = s % 2 === 0 ? 0.34 : 0.18;
        cCtx.lineWidth = Math.max(0.9, size / 280);
        cCtx.beginPath();
        cCtx.moveTo(cx, startY);
        cCtx.quadraticCurveTo(cx + t * fw * 0.45, startY + fh * 0.32, endX, endY);
        cCtx.stroke();

        hCtx.strokeStyle = s % 2 === 0 ? 'rgba(255,255,255,0.42)' : 'rgba(90,90,90,0.35)';
        hCtx.lineWidth = Math.max(1.0, size / 260);
        hCtx.beginPath();
        hCtx.moveTo(cx, startY);
        hCtx.quadraticCurveTo(cx + t * fw * 0.45, startY + fh * 0.32, endX, endY);
        hCtx.stroke();
      }
      cCtx.globalAlpha = 1;

      // Central rachis (quill shaft)
      cCtx.strokeStyle = options.barbuleLight;
      cCtx.globalAlpha = 0.28;
      cCtx.lineWidth = Math.max(1.1, size / 240);
      cCtx.beginPath();
      cCtx.moveTo(cx, cy - fh * 0.65);
      cCtx.lineTo(cx, cy + fh * 0.65);
      cCtx.stroke();
      cCtx.globalAlpha = 1;

      // Height map dome for true soft sculpted puff per feather
      const hGrad = hCtx.createRadialGradient(cx, cy + fh * 0.1, fw * 0.08, cx, cy, Math.max(fw, fh));
      hGrad.addColorStop(0, '#f2f2f2');
      hGrad.addColorStop(0.62, '#a4a4a4');
      hGrad.addColorStop(1, '#262626');
      hCtx.fillStyle = hGrad;
      hCtx.globalAlpha = 0.72;
      hCtx.beginPath();
      hCtx.ellipse(cx, cy, fw, fh, 0, 0, Math.PI * 2);
      hCtx.fill();
      hCtx.globalAlpha = 1;

      // Slight roughness variation (soft matte base, slightly smoother center tips)
      const rGrad = rCtx.createRadialGradient(cx, cy + fh * 0.15, fw * 0.06, cx, cy, fw);
      rGrad.addColorStop(0, '#a8a8a8');
      rGrad.addColorStop(1, '#efefef');
      rCtx.fillStyle = rGrad;
      rCtx.beginPath();
      rCtx.ellipse(cx, cy, fw, fh, 0, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  const colorMap = new THREE.CanvasTexture(cCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(options.repeatX ?? 2, options.repeatY ?? 2);

  const normalMap = heightCanvasToNormalMap(hCanvas, options.normalStrength ?? 2.8);
  normalMap.repeat.set(options.repeatX ?? 2, options.repeatY ?? 2);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(options.repeatX ?? 2, options.repeatY ?? 2);

  return { colorMap, normalMap, roughnessMap };
}

/** Fine radiating facial-disc fluff texture matching a realistic owl's face */
function createFaceDiscMaps(): { colorMap: THREE.CanvasTexture; normalMap: THREE.DataTexture } {
  const size = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  const half = size / 2;
  const baseGrad = cCtx.createRadialGradient(half, half, 14, half, half, half);
  baseGrad.addColorStop(0, '#fcf8f2');
  baseGrad.addColorStop(0.62, '#f1e7d8');
  baseGrad.addColorStop(0.85, '#ddc8ae');
  baseGrad.addColorStop(1, '#c3a47f');
  cCtx.fillStyle = baseGrad;
  cCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * Math.PI * 2;
    const inner = 26 + (i % 5) * 8;
    const outer = half * (0.86 + (i % 3) * 0.05);
    cCtx.strokeStyle = i % 2 === 0 ? 'rgba(255,252,244,0.55)' : 'rgba(180,110,48,0.28)';
    cCtx.lineWidth = 1.4;
    cCtx.beginPath();
    cCtx.moveTo(half + Math.cos(a) * inner, half + Math.sin(a) * inner);
    cCtx.lineTo(half + Math.cos(a) * outer, half + Math.sin(a) * outer);
    cCtx.stroke();

    hCtx.strokeStyle = i % 2 === 0 ? 'rgba(235,235,235,0.55)' : 'rgba(70,70,70,0.4)';
    hCtx.lineWidth = 1.5;
    hCtx.beginPath();
    hCtx.moveTo(half + Math.cos(a) * inner, half + Math.sin(a) * inner);
    hCtx.lineTo(half + Math.cos(a) * outer, half + Math.sin(a) * outer);
    hCtx.stroke();
  }

  const colorMap = new THREE.CanvasTexture(cCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  const normalMap = heightCanvasToNormalMap(hCanvas, 2.2);
  return { colorMap, normalMap };
}

/** Realistic woven matte fabric texture for the graduation mortarboard */
function createCapFabricMaps(): { colorMap: THREE.CanvasTexture; normalMap: THREE.DataTexture } {
  const size = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  cCtx.fillStyle = '#323946';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    cCtx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    cCtx.fillRect(0, y, size, 2);
    hCtx.fillStyle = y % 8 === 0 ? '#9c9c9c' : '#646464';
    hCtx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 4) {
    cCtx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.06)';
    cCtx.fillRect(x, 0, 2, size);
    hCtx.fillStyle = x % 8 === 0 ? '#a8a8a8' : '#5e5e5e';
    hCtx.fillRect(x, 0, 2, size);
  }

  const colorMap = new THREE.CanvasTexture(cCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(3, 3);

  const normalMap = heightCanvasToNormalMap(hCanvas, 1.4);
  normalMap.repeat.set(3, 3);
  return { colorMap, normalMap };
}

/** Expressive realistic warm chestnut-amber radial iris texture matching EduGui's hero owl */
function createIrisTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 24, half, half, half);
  grad.addColorStop(0, '#0f0603');
  grad.addColorStop(0.5, '#1a0a04');
  grad.addColorStop(0.56, '#4c1d09');
  grad.addColorStop(0.73, '#9a430c');
  grad.addColorStop(0.86, '#c86a18');
  grad.addColorStop(0.93, '#4a1c08');
  grad.addColorStop(1, '#1c0903');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(half, half);
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(253,186,116,0.28)' : 'rgba(58,20,6,0.34)';
    ctx.lineWidth = i % 3 === 0 ? 2.2 : 1.3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 68, Math.sin(a) * 68);
    ctx.lineTo(Math.cos(a) * 114, Math.sin(a) * 114);
    ctx.stroke();
  }
  ctx.restore();

  // Soft warm bottom-crescent subsurface glow inside the amber iris
  const glow = ctx.createRadialGradient(half, half + 44, 6, half, half + 40, 56);
  glow.addColorStop(0, 'rgba(251, 191, 36, 0.38)');
  glow.addColorStop(1, 'rgba(251, 191, 36, 0.0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft radial grounded contact shadow texture */
function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.38)');
  grad.addColorStop(0.5, 'rgba(15, 23, 42, 0.14)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeObjectTree(root: THREE.Object3D, textures: THREE.Texture[]): void {
  const seenGeom = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      if (obj.geometry && !seenGeom.has(obj.geometry)) {
        seenGeom.add(obj.geometry);
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && !seenMat.has(m)) {
          seenMat.add(m);
          m.dispose();
        }
      }
    }
  });
  for (const t of textures) {
    t.dispose();
  }
}

/** Sculpted tapered beveled 3D feather vane pivoted at its base */
function buildFeatherVane(width: number, length: number, depth = 0.048): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 0.62, -length * 0.14, width * 0.72, -length * 0.68, width * 0.16, -length * 0.94);
  shape.quadraticCurveTo(0, -length * 1.02, -width * 0.16, -length * 0.94);
  shape.bezierCurveTo(-width * 0.72, -length * 0.68, -width * 0.62, -length * 0.14, 0, 0);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.45,
    bevelSize: Math.min(0.022, width * 0.1),
    bevelSegments: 3,
    curveSegments: 14,
  });
  geom.translate(0, 0, -depth * 0.5);
  return geom;
}

/** Lush multi-layered 3D owl wing: warm amber shoulder coverts + 7 fanned royal-blue primary flight feathers */
function buildRealisticWing(
  side: -1 | 1,
  amberMat: THREE.Material,
  blueWingMat: THREE.Material,
  blueTipMat: THREE.Material
): THREE.Group {
  const pivot = new THREE.Group();

  // Warm sculpted muscular shoulder/arm base
  const armGeom = new THREE.SphereGeometry(0.28, 22, 18);
  const arm = new THREE.Mesh(armGeom, amberMat);
  arm.position.set(0.14 * side, -0.02, 0.0);
  arm.scale.set(1.22, 0.92, 0.74);
  arm.rotation.z = side * -0.25;
  pivot.add(arm);

  // Overlapping amber covert feathers over the upper wing shoulder (just like hero banner!)
  const covertGeom = buildFeatherVane(0.17, 0.34, 0.04);
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(covertGeom, amberMat);
    const angle = 0.22 + i * 0.26;
    c.position.set((0.18 + i * 0.04) * side, -0.02 - i * 0.06, 0.07 - i * 0.012);
    c.rotation.z = side * angle;
    c.rotation.y = side * 0.26;
    c.rotation.x = 0.08;
    pivot.add(c);
  }

  // Secondary royal-blue middle row feathers
  const secGeom = buildFeatherVane(0.19, 0.46, 0.042);
  for (let i = 0; i < 5; i++) {
    const sf = new THREE.Mesh(secGeom, i % 2 === 0 ? blueWingMat : blueTipMat);
    sf.position.set((0.22 + i * 0.02) * side, -0.14 - i * 0.07, 0.02 - i * 0.018);
    sf.rotation.z = side * (0.48 - i * 0.11);
    sf.rotation.y = side * 0.24;
    sf.rotation.x = 0.04;
    pivot.add(sf);
  }

  // 7 Fanned royal-blue primary flight feathers for unmistakable silhouette
  const primGeom = buildFeatherVane(0.18, 0.62, 0.036);
  for (let i = 0; i < 7; i++) {
    const pf = new THREE.Mesh(primGeom, i % 2 === 0 ? blueTipMat : blueWingMat);
    const t = i / 6;
    const lenScale = 0.78 + Math.sin(t * Math.PI) * 0.34;
    pf.scale.set(0.92, lenScale, 1.0);
    pf.position.set((0.28 + Math.sin(t * Math.PI) * 0.1) * side, -0.16 - t * 0.26, -0.02 - t * 0.05);
    pf.rotation.z = side * (0.88 - t * 0.92);
    pf.rotation.y = side * 0.18;
    pivot.add(pf);
  }

  return pivot;
}

function buildMortarboardTop(): THREE.ExtrudeGeometry {
  const s = 0.66;
  const shape = new THREE.Shape();
  shape.moveTo(0, s);
  shape.lineTo(s * 1.18, 0);
  shape.lineTo(0, -s);
  shape.lineTo(-s * 1.18, 0);
  shape.closePath();
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.068,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.022,
    bevelSegments: 3,
  });
  geom.rotateX(Math.PI / 2);
  geom.center();
  return geom;
}

function buildRealisticKadiOwl(maxAnisotropy: number) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const textures: THREE.Texture[] = [];
  const register = <T extends THREE.Texture>(t: T): T => {
    t.anisotropy = maxAnisotropy;
    textures.push(t);
    return t;
  };

  // High-detail procedural plumage & fabric maps matching the user's 3D turnaround sheet
  const sandyTan = createPlumageMaps({
    size: 512,
    base: '#cfa97f',
    tip: '#e8cfa9',
    mid: '#b3875c',
    shadow: '#7d5634',
    barbuleLight: '#f5e4cc',
    rows: 10,
    cols: 9,
    repeatX: 2,
    repeatY: 2,
    normalStrength: 3.6,
  });
  register(sandyTan.colorMap);
  register(sandyTan.normalMap);
  register(sandyTan.roughnessMap);

  const creamBelly = createPlumageMaps({
    size: 512,
    base: '#eae0d1',
    tip: '#faf5ed',
    mid: '#cbb89f',
    shadow: '#a48b6f',
    barbuleLight: '#fffaf2',
    rows: 8,
    cols: 7,
    repeatX: 1.4,
    repeatY: 1.7,
    normalStrength: 3.4,
  });
  register(creamBelly.colorMap);
  register(creamBelly.normalMap);
  register(creamBelly.roughnessMap);

  const periwinkleFeather = createPlumageMaps({
    size: 256,
    base: '#6081d4',
    tip: '#8ba7ea',
    mid: '#425db8',
    shadow: '#253d8a',
    barbuleLight: '#bdd0fa',
    rows: 8,
    cols: 6,
    repeatX: 1,
    repeatY: 1.4,
    normalStrength: 3.0,
  });
  register(periwinkleFeather.colorMap);
  register(periwinkleFeather.normalMap);
  register(periwinkleFeather.roughnessMap);

  const faceDisc = createFaceDiscMaps();
  register(faceDisc.colorMap);
  register(faceDisc.normalMap);

  const capFabric = createCapFabricMaps();
  register(capFabric.colorMap);
  register(capFabric.normalMap);

  const irisTex = register(createIrisTexture());
  const shadowTex = register(createContactShadowTexture());

  // Soft plush velvety feathered PBR materials (balanced sheen so shadows & contrast stay crisp)
  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: sandyTan.colorMap,
    normalMap: sandyTan.normalMap,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: sandyTan.roughnessMap,
    roughness: 0.9,
    metalness: 0.0,
    sheen: 0.36,
    sheenRoughness: 0.68,
    sheenColor: new THREE.Color(0xe6cdb0),
  });
  const bellyMat = new THREE.MeshPhysicalMaterial({
    map: creamBelly.colorMap,
    normalMap: creamBelly.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: creamBelly.roughnessMap,
    roughness: 0.92,
    metalness: 0.0,
    sheen: 0.32,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xf2e4d3),
  });
  const blueWingMat = new THREE.MeshPhysicalMaterial({
    map: periwinkleFeather.colorMap,
    normalMap: periwinkleFeather.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: periwinkleFeather.roughnessMap,
    color: 0xffffff,
    roughness: 0.74,
    metalness: 0.04,
    sheen: 0.32,
    sheenRoughness: 0.62,
    sheenColor: new THREE.Color(0xa6bdf5),
  });
  const blueTipMat = new THREE.MeshPhysicalMaterial({
    map: periwinkleFeather.colorMap,
    normalMap: periwinkleFeather.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    color: 0x4b6cc7,
    roughness: 0.66,
    metalness: 0.06,
    sheen: 0.34,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(0x9cb8f5),
  });
  const tuftMat = new THREE.MeshPhysicalMaterial({
    color: 0xc8a176,
    normalMap: sandyTan.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.9,
    sheen: 0.32,
    sheenColor: new THREE.Color(0xedd6b9),
  });
  const faceDiscMat = new THREE.MeshPhysicalMaterial({
    map: faceDisc.colorMap,
    normalMap: faceDisc.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.94,
    sheen: 0.28,
    sheenRoughness: 0.76,
    sheenColor: new THREE.Color(0xf7eee2),
  });
  const eyelidRimMat = new THREE.MeshStandardMaterial({
    color: 0x3b2116,
    roughness: 0.62,
    metalness: 0.02,
  });
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xfdfaf4,
    roughness: 0.12,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const irisMat = new THREE.MeshPhysicalMaterial({
    map: irisTex,
    roughness: 0.06,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
  });
  const pupilCoreMat = new THREE.MeshBasicMaterial({ color: 0x160b06 });
  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.14,
    roughness: 0.02,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    depthWrite: false,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const beakMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0a53c,
    roughness: 0.34,
    metalness: 0.04,
    clearcoat: 0.25,
    clearcoatRoughness: 0.3,
  });
  const cereMat = new THREE.MeshStandardMaterial({
    color: 0xc68829,
    roughness: 0.52,
    metalness: 0.02,
  });
  const nostrilMat = new THREE.MeshBasicMaterial({ color: 0x3a2415 });
  const mouthCavityMat = new THREE.MeshStandardMaterial({ color: 0x6e2a2e, roughness: 0.72 });
  const tongueMat = new THREE.MeshStandardMaterial({ color: 0xe28388, roughness: 0.48 });
  const footMat = new THREE.MeshStandardMaterial({
    color: 0xc79248,
    roughness: 0.58,
    metalness: 0.02,
  });
  const clawMat = new THREE.MeshStandardMaterial({
    color: 0x35261c,
    roughness: 0.3,
    metalness: 0.14,
  });
  const cheekMat = new THREE.MeshStandardMaterial({
    color: 0xec8e84,
    roughness: 0.9,
    transparent: true,
    opacity: 0.46,
  });
  const capMat = new THREE.MeshPhysicalMaterial({
    map: capFabric.colorMap,
    normalMap: capFabric.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.9,
    metalness: 0.02,
    sheen: 0.15,
    sheenRoughness: 0.82,
    sheenColor: new THREE.Color(0x64748b),
  });
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xdca82e,
    roughness: 0.34,
    metalness: 0.72,
    clearcoat: 0.24,
  });
  const sparkleMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    roughness: 0.18,
    metalness: 0.85,
    emissive: 0xd97706,
    emissiveIntensity: 0.48,
  });

  // Grounded soft contact shadow plane directly beneath Kadi
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.78, 1.78),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, -1.08, 0.04);
  root.add(shadowPlane);

  // 1. Plump round plush pear/egg-shaped owl body matching the turnaround sheet
  const bodyPoints = [
    new THREE.Vector2(0.0, -0.8),
    new THREE.Vector2(0.36, -0.78),
    new THREE.Vector2(0.66, -0.58),
    new THREE.Vector2(0.84, -0.22),
    new THREE.Vector2(0.86, 0.1),
    new THREE.Vector2(0.72, 0.38),
    new THREE.Vector2(0.52, 0.52),
    new THREE.Vector2(0.0, 0.55),
  ];
  const bodyMesh = new THREE.Mesh(new THREE.LatheGeometry(bodyPoints, 38), bodyMat);
  bodyMesh.scale.set(1.02, 1.0, 0.96);
  bodyPivot.add(bodyMesh);

  // 2. Large fluffy scalloped cream-white chest & belly cushion
  const bellyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.64, 32, 24), bellyMat);
  bellyMesh.position.set(0, -0.22, 0.34);
  bellyMesh.scale.set(0.98, 0.96, 0.62);
  bodyPivot.add(bellyMesh);

  const ruffGeom = buildFeatherVane(0.19, 0.24, 0.036);
  for (let i = -3; i <= 3; i++) {
    const rf = new THREE.Mesh(ruffGeom, i % 2 === 0 ? bodyMat : bellyMat);
    const angle = i * 0.27;
    rf.position.set(Math.sin(angle) * 0.48, 0.2 - Math.abs(i) * 0.035, 0.5 + Math.cos(angle) * 0.14);
    rf.rotation.z = -angle * 0.52;
    rf.rotation.x = 0.26;
    bodyPivot.add(rf);
  }

  // 3. 5-Feather Layered Royal-Blue Tail Fan
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, -0.55, -0.54);
  tailGroup.rotation.x = 0.55;
  const tailGeom = buildFeatherVane(0.2, 0.52, 0.036);
  for (let i = -2; i <= 2; i++) {
    const tf = new THREE.Mesh(tailGeom, Math.abs(i) % 2 === 0 ? blueTipMat : blueWingMat);
    tf.position.set(i * 0.12, 0, Math.abs(i) * -0.024);
    tf.rotation.z = i * 0.22;
    tf.scale.setScalar(1 - Math.abs(i) * 0.08);
    tailGroup.add(tf);
  }
  bodyPivot.add(tailGroup);

  // 4. Feathered Drumsticks & 3-Toed Zygodactyl Feet with Curved Dark Claws
  const buildRealisticLeg = (side: -1 | 1) => {
    const lg = new THREE.Group();
    lg.position.set(0.24 * side, -0.74, 0.2);

    const drumstick = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 14), bodyMat);
    drumstick.scale.set(0.86, 1.15, 0.86);
    drumstick.position.set(0, 0.06, 0);
    lg.add(drumstick);

    const footGroup = new THREE.Group();
    footGroup.position.set(0, -0.1, 0.07);
    const toeGeom = new THREE.CapsuleGeometry(0.052, 0.17, 6, 10);
    const clawGeom = new THREE.ConeGeometry(0.028, 0.095, 8);
    for (let i = -1; i <= 1; i++) {
      const toePivot = new THREE.Group();
      toePivot.rotation.y = i * 0.34;
      const toe = new THREE.Mesh(toeGeom, footMat);
      toe.rotation.x = Math.PI * 0.54;
      toe.position.set(0, -0.01, 0.08);
      const claw = new THREE.Mesh(clawGeom, clawMat);
      claw.rotation.x = Math.PI * 0.68;
      claw.position.set(0, -0.036, 0.19);
      toePivot.add(toe, claw);
      footGroup.add(toePivot);
    }
    lg.add(footGroup);
    return lg;
  };
  const leftFoot = buildRealisticLeg(-1);
  const rightFoot = buildRealisticLeg(1);
  bodyPivot.add(leftFoot, rightFoot);

  // 5. Lush Layered 3D Amber & Royal-Blue Feathered Wings
  const leftWingPivot = buildRealisticWing(-1, bodyMat, blueWingMat, blueTipMat);
  leftWingPivot.position.set(-0.62, 0.14, 0.02);
  bodyPivot.add(leftWingPivot);

  const rightWingPivot = buildRealisticWing(1, bodyMat, blueWingMat, blueTipMat);
  rightWingPivot.position.set(0.62, 0.14, 0.02);
  bodyPivot.add(rightWingPivot);

  // 6. Sculpted Anatomical 3D Owl Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.34, 0.05);
  bodyPivot.add(headGroup);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.62, 36, 28), bodyMat);
  headSphere.scale.set(1.12, 0.94, 0.96);
  headGroup.add(headSphere);

  // Fluffy heart-shaped radiating facial discs framing both eyes
  const discGeom = new THREE.SphereGeometry(0.35, 28, 22);
  const leftDisc = new THREE.Mesh(discGeom, faceDiscMat);
  leftDisc.position.set(-0.24, 0.03, 0.36);
  leftDisc.scale.set(1.08, 1.12, 0.58);
  const rightDisc = new THREE.Mesh(discGeom, faceDiscMat);
  rightDisc.position.set(0.24, 0.03, 0.36);
  rightDisc.scale.set(1.08, 1.12, 0.58);
  headGroup.add(leftDisc, rightDisc);

  // Fluffy cheek ruffs on left & right edges
  const cheekRuffGeom = buildFeatherVane(0.16, 0.24, 0.03);
  for (const s of [-1, 1] as const) {
    for (let j = 0; j < 3; j++) {
      const cr = new THREE.Mesh(cheekRuffGeom, faceDiscMat);
      cr.position.set(s * (0.52 + j * 0.02), -0.05 - j * 0.08, 0.28 - j * 0.04);
      cr.rotation.z = s * (1.28 + j * 0.18);
      cr.rotation.y = s * 0.45;
      headGroup.add(cr);
    }
  }

  // Fluffy splayed sideways sandy-tan ear tufts sticking out under cap rim
  const tuftPlumeGeom = buildFeatherVane(0.13, 0.36, 0.032);
  for (const s of [-1, 1] as const) {
    for (let t = 0; t < 3; t++) {
      const tp = new THREE.Mesh(tuftPlumeGeom, t === 0 ? bodyMat : tuftMat);
      tp.position.set(s * (0.56 + t * 0.03), 0.3 - t * 0.06, 0.14 - t * 0.05);
      tp.rotation.z = s * (1.88 - t * 0.16);
      tp.rotation.y = s * 0.22;
      tp.scale.set(1.05 - t * 0.14, 1.08 - t * 0.18, 1);
      headGroup.add(tp);
    }
  }

  // Sculpted expressive feathered eyebrows arching smoothly over both eyes
  const browCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.24, 0.56),
    new THREE.Vector3(-0.28, 0.32, 0.54),
    new THREE.Vector3(-0.46, 0.25, 0.44),
  ]);
  const browCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, 0.24, 0.56),
    new THREE.Vector3(0.28, 0.32, 0.54),
    new THREE.Vector3(0.46, 0.25, 0.44),
  ]);
  headGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(browCurveL, 12, 0.036, 8, false), tuftMat),
    new THREE.Mesh(new THREE.TubeGeometry(browCurveR, 12, 0.036, 8, false), tuftMat)
  );

  // Photorealistic Layered 3D Eyes with Dark Eyelid Rims & Clearcoat Cornea Dome
  const eyeGeom = new THREE.SphereGeometry(0.22, 26, 20);
  const rimGeom = new THREE.TorusGeometry(0.205, 0.022, 10, 32);
  const irisDiscGeom = new THREE.CircleGeometry(0.158, 32);
  const pupilCoreGeom = new THREE.CircleGeometry(0.092, 28);
  const corneaGeom = new THREE.SphereGeometry(0.208, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const catchBigGeom = new THREE.SphereGeometry(0.044, 12, 10);
  const catchSmallGeom = new THREE.SphereGeometry(0.019, 10, 8);
  const happyArcGeom = new THREE.TorusGeometry(0.135, 0.036, 10, 24, Math.PI);
  const lidGeom = new THREE.SphereGeometry(0.23, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.53);

  function createRealisticEye(side: -1 | 1) {
    const g = new THREE.Group();
    g.position.set(0.245 * side, 0.065, 0.445);
    g.rotation.y = side * 0.14; // subtle outward owl perspective

    const sclera = new THREE.Mesh(eyeGeom, scleraMat);
    sclera.scale.set(1.0, 1.0, 0.68);
    g.add(sclera);

    // Distinct dark brown orbital lash rim for lifelike expression
    const rim = new THREE.Mesh(rimGeom, eyelidRimMat);
    rim.position.set(0, 0, 0.095);
    rim.scale.set(1.0, 0.96, 0.72);
    g.add(rim);

    const pupilGroup = new THREE.Group();
    pupilGroup.position.set(0, 0, 0.155);

    const irisDisc = new THREE.Mesh(irisDiscGeom, irisMat);
    const pupilCore = new THREE.Mesh(pupilCoreGeom, pupilCoreMat);
    pupilCore.position.set(0, 0, 0.003);

    const catchBig = new THREE.Mesh(catchBigGeom, catchlightMat);
    catchBig.position.set(0.056, 0.056, 0.02);
    const catchSmall = new THREE.Mesh(catchSmallGeom, catchlightMat);
    catchSmall.position.set(-0.048, -0.048, 0.017);

    pupilGroup.add(irisDisc, pupilCore, catchBig, catchSmall);
    g.add(pupilGroup);

    // Transparent glossy cornea dome over eye for realistic liquid highlights
    const cornea = new THREE.Mesh(corneaGeom, corneaMat);
    cornea.rotation.x = Math.PI / 2;
    cornea.position.set(0, 0, 0.075);
    cornea.scale.set(0.86, 0.56, 0.86);
    g.add(cornea);

    const lid = new THREE.Mesh(lidGeom, bodyMat);
    lid.scale.set(1.04, 1.04, 0.75);
    lid.rotation.x = -Math.PI * 0.56;
    g.add(lid);

    const happyArc = new THREE.Mesh(happyArcGeom, eyelidRimMat);
    happyArc.position.set(0, -0.02, 0.172);
    happyArc.visible = false;
    g.add(happyArc);

    return { group: g, sclera, rim, cornea, pupilGroup, lid, happyArc };
  }

  const leftEye = createRealisticEye(-1);
  const rightEye = createRealisticEye(1);
  headGroup.add(leftEye.group, rightEye.group);

  // Sculpted Hooked Upper Beak + Fleshy Cere + Nostril Nares + Articulated Lower Jaw + Interior Tongue
  const beakGroup = new THREE.Group();
  beakGroup.position.set(0, -0.055, 0.615);
  beakGroup.scale.setScalar(1.18);
  headGroup.add(beakGroup);

  const cere = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), cereMat);
  cere.position.set(0, 0.04, 0.02);
  cere.scale.set(1.1, 0.65, 0.9);
  beakGroup.add(cere);

  const upperBeakShape = new THREE.Shape();
  upperBeakShape.moveTo(0, 0.06);
  upperBeakShape.quadraticCurveTo(0.13, 0.02, 0.08, -0.14);
  upperBeakShape.quadraticCurveTo(0, -0.22, -0.08, -0.14);
  upperBeakShape.quadraticCurveTo(-0.13, 0.02, 0, 0.06);
  const upperBeakGeom = new THREE.ExtrudeGeometry(upperBeakShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.036,
    bevelSize: 0.024,
    bevelSegments: 3,
  });
  upperBeakGeom.translate(0, 0, -0.03);
  const upperBeak = new THREE.Mesh(upperBeakGeom, beakMat);
  upperBeak.rotation.x = 0.28;
  beakGroup.add(upperBeak);

  // Tiny sculpted nostril slits (nares)
  const naresGeom = new THREE.SphereGeometry(0.014, 8, 6);
  const leftNare = new THREE.Mesh(naresGeom, nostrilMat);
  leftNare.position.set(-0.042, 0.035, 0.125);
  leftNare.scale.set(0.7, 1.3, 0.6);
  const rightNare = new THREE.Mesh(naresGeom, nostrilMat);
  rightNare.position.set(0.042, 0.035, 0.125);
  rightNare.scale.set(0.7, 1.3, 0.6);
  beakGroup.add(leftNare, rightNare);

  // Interior dark mouth cavity + cute tiny pink tongue (revealed when speaking/smiling!)
  const mouthCavity = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), mouthCavityMat);
  mouthCavity.position.set(0, -0.09, 0.02);
  mouthCavity.scale.set(1.05, 0.72, 0.85);
  beakGroup.add(mouthCavity);

  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), tongueMat);
  tongue.position.set(0, -0.115, 0.068);
  tongue.scale.set(1.05, 0.45, 1.25);
  beakGroup.add(tongue);

  // Articulated lower mandible
  const lowerBeakPivot = new THREE.Group();
  lowerBeakPivot.position.set(0, -0.09, -0.01);
  const lowerBeakGeom = new THREE.ConeGeometry(0.09, 0.18, 16);
  const lowerBeak = new THREE.Mesh(lowerBeakGeom, cereMat);
  lowerBeak.rotation.x = Math.PI * 0.56;
  lowerBeak.position.set(0, -0.04, 0.06);
  lowerBeak.scale.set(1.0, 1.0, 0.65);
  lowerBeakPivot.add(lowerBeak);
  beakGroup.add(lowerBeakPivot);

  // Subtle rosy cheeks sitting cleanly on the front surface of the cream facial discs
  const cheekGeom = new THREE.SphereGeometry(0.11, 14, 12);
  const leftCheek = new THREE.Mesh(cheekGeom, cheekMat);
  leftCheek.position.set(-0.4, -0.09, 0.535);
  leftCheek.scale.set(1.18, 0.68, 0.36);
  const rightCheek = new THREE.Mesh(cheekGeom, cheekMat);
  rightCheek.position.set(0.4, -0.09, 0.535);
  rightCheek.scale.set(1.18, 0.68, 0.36);
  headGroup.add(leftCheek, rightCheek);

  // 7. Realistic Woven Fabric Graduation Mortarboard & Multi-Strand Gold Tassel
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0.53, -0.01);
  capGroup.rotation.z = -0.05;
  capGroup.rotation.x = -0.06;

  const capSkull = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.24, 28), capMat);
  capGroup.add(capSkull);

  const capBoard = new THREE.Mesh(buildMortarboardTop(), capMat);
  capBoard.position.y = 0.13;
  capGroup.add(capBoard);

  const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), goldMat);
  capButton.position.y = 0.185;
  capButton.scale.set(1.1, 0.65, 1.1);
  capGroup.add(capButton);

  // Braided golden cord draping over the mortarboard edge
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.188, 0),
    new THREE.Vector3(0.32, 0.182, 0.08),
    new THREE.Vector3(0.54, 0.145, 0.16),
  ]);
  capGroup.add(new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 16, 0.016, 8, false), goldMat));

  // Multi-strand dangling golden tassel fringe (12 real strands!)
  const tasselPivot = new THREE.Group();
  tasselPivot.position.set(0.54, 0.145, 0.16);
  const tasselStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 10), goldMat);
  tasselStem.position.y = -0.11;
  const tasselCollar = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 10), goldMat);
  tasselCollar.position.y = -0.22;
  tasselCollar.scale.set(1.0, 0.85, 1.0);
  tasselPivot.add(tasselStem, tasselCollar);

  const strandGeom = new THREE.CylinderGeometry(0.008, 0.011, 0.24, 6);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const strand = new THREE.Mesh(strandGeom, goldMat);
    strand.position.set(Math.cos(a) * 0.028, -0.34, Math.sin(a) * 0.028);
    strand.rotation.z = Math.cos(a) * -0.12;
    strand.rotation.x = Math.sin(a) * 0.12;
    tasselPivot.add(strand);
  }
  capGroup.add(tasselPivot);
  headGroup.add(capGroup);

  // 8. Celebration Orbiting Golden Stars
  const sparklesGroup = new THREE.Group();
  const starGeom = new THREE.OctahedronGeometry(0.082, 0);
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(starGeom, sparkleMat);
    const angle = (i / 4) * Math.PI * 2;
    s.position.set(Math.cos(angle) * 1.06, 0.4 + (i % 2) * 0.3, Math.sin(angle) * 0.54);
    sparklesGroup.add(s);
  }
  sparklesGroup.visible = false;
  root.add(sparklesGroup);

  return {
    root,
    textures,
    bodyPivot,
    blueWingMat,
    blueTipMat,
    headGroup,
    leftWingPivot,
    rightWingPivot,
    leftFoot,
    rightFoot,
    leftEye,
    rightEye,
    lowerBeakPivot,
    cheekMat,
    tasselPivot,
    shadowPlane,
    sparklesGroup,
  };
}

export function Kadi3DCanvas({
  mood,
  smiling,
  isMoving,
  isSpeaking = false,
  isListening = false,
  jumpTrigger,
  lookTargetRef,
  velocityRef,
  sizePx = 124,
}: Kadi3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ mood, smiling, isMoving, isSpeaking, isListening, jumpTrigger });
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    stateRef.current = { mood, smiling, isMoving, isSpeaking, isListening, jumpTrigger };
  }, [mood, smiling, isMoving, isSpeaking, isListening, jumpTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || typeof window === 'undefined') return;

    let renderer: THREE.WebGLRenderer | null = null;
    let envTex: THREE.Texture | null = null;
    let kadi: ReturnType<typeof buildRealisticKadiOwl> | null = null;
    let frameId = 0;
    let disposed = false;

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      if (!disposed) setWebglFailed(true);
    };

    try {
      const isSoftwareGl = detectSoftwareWebGL();
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.92;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(sizePx, sizePx);
      renderer.setClearColor(0x000000, 0);

      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = `${sizePx}px`;
      renderer.domElement.style.height = `${sizePx}px`;
      renderer.domElement.style.pointerEvents = 'none';
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
      camera.position.set(0, 0.18, 4.95);

      const pmrem = new THREE.PMREMGenerator(renderer);
      envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      scene.environmentIntensity = 0.42;
      pmrem.dispose();

      // Balanced warm studio daylight rig matching the rich plush 3D reference contrast
      const hemi = new THREE.HemisphereLight(0xfaf4eb, 0x8c6d4d, 0.72);
      scene.add(hemi);

      const key = new THREE.DirectionalLight(0xfff2df, 1.45);
      key.position.set(2.4, 3.6, 3.6);
      scene.add(key);

      const fill = new THREE.DirectionalLight(0xdce8fa, 0.42);
      fill.position.set(-2.8, 1.0, 2.4);
      scene.add(fill);

      const rim = new THREE.DirectionalLight(0xb9d0f5, 0.55);
      rim.position.set(-1.8, 2.2, -3.2);
      scene.add(rim);

      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      kadi = buildRealisticKadiOwl(maxAniso);
      scene.add(kadi.root);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      const prefersReduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      let lastTime = performance.now();
      let elapsed = 0;
      let lastJumpSeen = stateRef.current.jumpTrigger;
      let jumpTimer = 0;
      let nextBlinkAt = 2.6;
      let blinkTimer = 0;
      let wingPhase = 0;
      const wingTintTarget = new THREE.Color(0xffffff);
      const wingTipTarget = new THREE.Color(0x4b6cc7);
      const activeRenderer = renderer;
      const activeKadi = kadi;

      const afterDraw = (cb: () => void) => {
        try {
          const gl = activeRenderer.getContext() as WebGL2RenderingContext;
          if (gl && typeof gl.fenceSync === 'function') {
            const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
            gl.flush();
            const poll = () => {
              if (disposed) return;
              const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
              if (st === gl.UNSIGNALED) {
                frameId = window.setTimeout(poll, 8);
              } else {
                if (sync) gl.deleteSync(sync);
                frameId = window.setTimeout(cb, 80);
              }
            };
            frameId = window.setTimeout(poll, 8);
            return;
          }
        } catch {
          // fallback timeout
        }
        frameId = window.setTimeout(cb, 120);
      };

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        elapsed += dt;

        const {
          mood: m,
          smiling: sm,
          isMoving: moving,
          isSpeaking: speaking,
          isListening: listening,
          jumpTrigger: jt,
        } = stateRef.current;
        // Signature joyful curved eyes (`◠ ◠`) from the 3D turnaround sheet by default!
        const isHappy = !listening && m !== 'thinking' && m !== 'alert';
        const isCelebrating = m === 'celebrating';

        if (jt !== lastJumpSeen) {
          lastJumpSeen = jt;
          jumpTimer = 0.72;
        }
        if (jumpTimer > 0) jumpTimer = Math.max(0, jumpTimer - dt);

        if (listening) {
          wingTintTarget.setHex(0x6ee7d7);
          wingTipTarget.setHex(0x14b8a6);
        } else {
          wingTintTarget.setHex(0xffffff);
          wingTipTarget.setHex(0x4b6cc7);
        }
        activeKadi.blueWingMat.color.lerp(wingTintTarget, Math.min(1, dt * 5));
        activeKadi.blueTipMat.color.lerp(wingTipTarget, Math.min(1, dt * 5));

        // Gentle lifelike breathing bob + celebratory 3D hop
        const bob = prefersReduced ? 0 : Math.sin(elapsed * 2.2) * 0.048;
        const jumpProgress = jumpTimer > 0 ? 1 - jumpTimer / 0.72 : 0;
        const jumpArc = jumpTimer > 0 ? Math.sin(jumpProgress * Math.PI) * 0.34 : 0;
        activeKadi.bodyPivot.position.y = bob + jumpArc;

        const shadowScale = Math.max(0.68, 1.0 - (bob + jumpArc) * 0.45);
        activeKadi.shadowPlane.scale.set(shadowScale, shadowScale, 1);

        const vel = velocityRef.current;
        const bankZ = prefersReduced ? 0 : THREE.MathUtils.clamp(-vel.vx * 0.025, -0.15, 0.15);
        const pitchX = prefersReduced ? 0 : THREE.MathUtils.clamp(vel.vy * 0.014, -0.1, 0.1);
        const spinBonus = jumpTimer > 0 ? jumpProgress * Math.PI * 2 : 0;
        activeKadi.bodyPivot.rotation.z = THREE.MathUtils.damp(activeKadi.bodyPivot.rotation.z, bankZ, 7, dt);
        activeKadi.bodyPivot.rotation.x = THREE.MathUtils.damp(activeKadi.bodyPivot.rotation.x, pitchX, 7, dt);
        activeKadi.bodyPivot.rotation.y =
          spinBonus > 0
            ? spinBonus
            : THREE.MathUtils.damp(
                activeKadi.bodyPivot.rotation.y,
                THREE.MathUtils.clamp(lookTargetRef.current.x * 0.32, -0.38, 0.38),
                5,
                dt
              );

        // Lifelike 3D head tracking & subtle speaking nod
        const lookX = THREE.MathUtils.clamp(lookTargetRef.current.x * 0.4, -0.44, 0.44);
        const lookY = THREE.MathUtils.clamp(lookTargetRef.current.y * 0.22, -0.24, 0.24);
        const speakNod = speaking && !prefersReduced ? Math.sin(elapsed * 8.2) * 0.07 : 0;
        activeKadi.headGroup.rotation.y = THREE.MathUtils.damp(activeKadi.headGroup.rotation.y, lookX, 8, dt);
        activeKadi.headGroup.rotation.x = THREE.MathUtils.damp(
          activeKadi.headGroup.rotation.x,
          lookY + speakNod,
          8,
          dt
        );
        activeKadi.headGroup.rotation.z = THREE.MathUtils.damp(
          activeKadi.headGroup.rotation.z,
          listening
            ? 0.22
            : isHappy
            ? Math.sin(elapsed * 3.8) * 0.07
            : speaking
            ? Math.sin(elapsed * 3.5) * 0.055
            : Math.sin(elapsed * 1.35) * 0.032,
          6,
          dt
        );

        // Expressive pupil tracking
        const px = THREE.MathUtils.clamp(lookTargetRef.current.x * 0.045, -0.045, 0.045);
        const py = THREE.MathUtils.clamp(-lookTargetRef.current.y * 0.036, -0.036, 0.036);
        activeKadi.leftEye.pupilGroup.position.x = px;
        activeKadi.leftEye.pupilGroup.position.y = py;
        activeKadi.rightEye.pupilGroup.position.x = px;
        activeKadi.rightEye.pupilGroup.position.y = py;

        // Natural blinking
        if (elapsed >= nextBlinkAt) {
          blinkTimer = 0.14;
          nextBlinkAt = elapsed + 2.7 + Math.random() * 2.4;
        }
        if (blinkTimer > 0) blinkTimer = Math.max(0, blinkTimer - dt);
        const lidTarget = blinkTimer > 0 && !listening ? 0.04 : -Math.PI * 0.56;
        activeKadi.leftEye.lid.rotation.x = lidTarget;
        activeKadi.rightEye.lid.rotation.x = lidTarget;

        activeKadi.leftEye.happyArc.visible = isHappy;
        activeKadi.rightEye.happyArc.visible = isHappy;
        activeKadi.leftEye.sclera.visible = !isHappy;
        activeKadi.rightEye.sclera.visible = !isHappy;
        activeKadi.leftEye.rim.visible = !isHappy;
        activeKadi.rightEye.rim.visible = !isHappy;
        activeKadi.leftEye.cornea.visible = !isHappy;
        activeKadi.rightEye.cornea.visible = !isHappy;
        activeKadi.leftEye.pupilGroup.visible = !isHappy;
        activeKadi.rightEye.pupilGroup.visible = !isHappy;
        activeKadi.leftEye.lid.visible = !isHappy;
        activeKadi.rightEye.lid.visible = !isHappy;

        // Articulated lower beak jaw reveals pink tongue when speaking or smiling happily!
        const beakTalkWave =
          speaking && !prefersReduced
            ? Math.abs(Math.sin(elapsed * 14.5)) * 0.42 + Math.abs(Math.sin(elapsed * 7.2)) * 0.12
            : 0;
        const lowerJawTarget = speaking ? 0.08 + beakTalkWave : isCelebrating || jumpTimer > 0 ? 0.34 : 0.02;
        activeKadi.lowerBeakPivot.rotation.x = THREE.MathUtils.damp(
          activeKadi.lowerBeakPivot.rotation.x,
          lowerJawTarget,
          14,
          dt
        );
        activeKadi.cheekMat.opacity = THREE.MathUtils.damp(
          activeKadi.cheekMat.opacity,
          isCelebrating || sm ? 0.56 : speaking ? 0.44 : 0.36,
          7,
          dt
        );

        // Articulated plush wing fan (spreads wide when jumping/celebrating like pose #5!)
        const flapSpeed =
          isCelebrating || jumpTimer > 0 ? 11.5 : moving ? 6.0 : speaking ? 5.6 : 1.7;
        wingPhase += dt * flapSpeed;
        const flapAmp = prefersReduced
          ? 0
          : isCelebrating || jumpTimer > 0
          ? 0.42
          : moving
          ? 0.16
          : speaking
          ? 0.14
          : 0.045;
        const baseLift = isCelebrating || jumpTimer > 0 ? 0.85 : speaking ? 0.14 : 0.04;
        // Friendly subtle right-wing wave when smiling/celebrating!
        activeKadi.leftWingPivot.rotation.z = -(baseLift * 0.7 + Math.sin(wingPhase) * flapAmp);
        activeKadi.rightWingPivot.rotation.z = baseLift + Math.sin(wingPhase) * flapAmp;
        activeKadi.leftWingPivot.rotation.x = Math.cos(wingPhase) * flapAmp * 0.2;
        activeKadi.rightWingPivot.rotation.x = Math.cos(wingPhase) * flapAmp * 0.2;

        const footSwing = prefersReduced ? 0 : Math.sin(wingPhase * 0.7) * (jumpTimer > 0 ? 0.22 : 0.025);
        activeKadi.leftFoot.rotation.x = footSwing;
        activeKadi.rightFoot.rotation.x = -footSwing;

        activeKadi.tasselPivot.rotation.z = THREE.MathUtils.damp(
          activeKadi.tasselPivot.rotation.z,
          THREE.MathUtils.clamp(-vel.vx * 0.03 + Math.sin(elapsed * 2.5) * 0.085, -0.45, 0.45),
          6,
          dt
        );

        activeKadi.sparklesGroup.visible = isCelebrating || jumpTimer > 0;
        if (activeKadi.sparklesGroup.visible) {
          activeKadi.sparklesGroup.rotation.y += dt * 2.4;
          _vec.setScalar(0.95 + Math.sin(elapsed * 8) * 0.1);
          activeKadi.sparklesGroup.scale.copy(_vec);
        }

        activeRenderer.render(scene, camera);
        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      tick();
    } catch (err) {
      console.warn('Kadi 3D fallback activated:', err);
      setWebglFailed(true);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      if (kadi) disposeObjectTree(kadi.root, kadi.textures);
      if (envTex) envTex.dispose();
      if (renderer) {
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, [sizePx, lookTargetRef, velocityRef]);

  const statusLabel = isListening
    ? 'Écoute…'
    : isSpeaking
    ? 'Parle…'
    : mood === 'thinking'
    ? 'Réfléchit…'
    : null;

  return (
    <div
      style={{ width: sizePx, height: sizePx }}
      className="relative select-none pointer-events-none"
      aria-hidden="true"
    >
      {webglFailed ? (
        <div className="w-full h-full flex items-center justify-center">
          <svg viewBox="0 0 80 80" className="w-[82%] h-[82%]">
            <polygon points="40,7 64,17 40,25 16,17" fill="#323946" />
            <line x1="59" y1="19" x2="61" y2="31" stroke="#DCA82E" strokeWidth="2.5" strokeLinecap="round" />
            <ellipse cx="40" cy="48" rx="25" ry="23" fill="#CFA97F" />
            <ellipse cx="40" cy="54" rx="16" ry="14" fill="#FAF5ED" />
            <ellipse cx="15" cy="50" rx="8" ry="14" fill={isListening ? '#14B8A6' : '#6081D4'} />
            <ellipse cx="65" cy="50" rx="8" ry="14" fill={isListening ? '#14B8A6' : '#6081D4'} />
            <circle cx="31" cy="39" r="9" fill="#FCF8F2" />
            <circle cx="49" cy="39" r="9" fill="#FCF8F2" />
            <path d="M25,40 Q31,33 37,40" fill="none" stroke="#3B2116" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M43,40 Q49,33 55,40" fill="none" stroke="#3B2116" strokeWidth="2.8" strokeLinecap="round" />
            <polygon
              points={isSpeaking ? '36,44 44,44 40,54' : '36,44 44,44 40,51'}
              fill="#E0A53C"
            />
          </svg>
        </div>
      ) : (
        <div ref={mountRef} style={{ width: sizePx, height: sizePx }} />
      )}

      {statusLabel && (
        <span
          className={`absolute -bottom-1 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[10px] font-semibold text-white whitespace-nowrap shadow-md ${
            isListening
              ? 'bg-[#0F766E]'
              : isSpeaking
              ? 'bg-[#1D4ED8]'
              : 'bg-[#475569]'
          }`}
        >
          {statusLabel}
        </span>
      )}
    </div>
  );
}
