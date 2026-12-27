import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { TrophyTier } from '../types';

export type ThreeLearningModel = 'pyramid' | 'molecule' | 'earth' | 'trophy';

interface ThreeLearningCanvasProps {
  model: ThreeLearningModel;
  tier?: TrophyTier;
  unlocked?: boolean;
  caption?: string;
}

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

function disposeTree(root: THREE.Object3D): void {
  const geomSet = new Set<THREE.BufferGeometry>();
  const matSet = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.LineSegments) {
      if (obj.geometry && !geomSet.has(obj.geometry)) {
        geomSet.add(obj.geometry);
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && !matSet.has(m)) {
          matSet.add(m);
          m.dispose();
        }
      }
    }
  });
}

function buildPyramidModel(): THREE.Group {
  const group = new THREE.Group();

  const baseGeom = new THREE.BoxGeometry(2.1, 0.08, 2.1);
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72, metalness: 0.08 });
  const base = new THREE.Mesh(baseGeom, baseMat);
  base.position.y = -0.85;
  group.add(base);

  const pyrGeom = new THREE.ConeGeometry(1.38, 1.75, 4);
  const pyrMat = new THREE.MeshPhysicalMaterial({
    color: 0x2563eb,
    roughness: 0.34,
    metalness: 0.14,
    transparent: true,
    opacity: 0.84,
    clearcoat: 0.4,
  });
  const pyr = new THREE.Mesh(pyrGeom, pyrMat);
  pyr.rotation.y = Math.PI / 4;
  pyr.position.y = 0.06;
  group.add(pyr);

  const edgeGeom = new THREE.EdgesGeometry(pyrGeom);
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x0f172a });
  const edges = new THREE.LineSegments(edgeGeom, edgeMat);
  edges.rotation.y = Math.PI / 4;
  edges.position.y = 0.06;
  group.add(edges);

  const heightLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -0.81, 0),
      new THREE.Vector3(0, 0.93, 0),
    ]),
    new THREE.LineBasicMaterial({ color: 0xd97706 })
  );
  group.add(heightLine);

  const apex = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.75 })
  );
  apex.position.y = 0.94;
  group.add(apex);

  return group;
}

function buildMoleculeModel(): THREE.Group {
  const group = new THREE.Group();

  const oxygen = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 32, 24),
    new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.24, metalness: 0.08, clearcoat: 0.85 })
  );
  oxygen.position.set(0, 0.22, 0);
  group.add(oxygen);

  const hMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.2,
    metalness: 0.05,
    clearcoat: 0.9,
  });
  const bondMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.42, metalness: 0.55 });

  const halfAngle = THREE.MathUtils.degToRad(104.5 / 2);
  const bondLen = 1.18;

  for (const s of [-1, 1] as const) {
    const hx = Math.sin(halfAngle) * bondLen * s;
    const hy = 0.22 - Math.cos(halfAngle) * bondLen;

    const hydrogen = new THREE.Mesh(new THREE.SphereGeometry(0.32, 28, 20), hMat);
    hydrogen.position.set(hx, hy, 0);
    group.add(hydrogen);

    const dir = new THREE.Vector3(hx, hy - 0.22, 0);
    const len = dir.length();
    const bond = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, len, 18), bondMat);
    bond.position.set(hx * 0.5, 0.22 + (hy - 0.22) * 0.5, 0);
    bond.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    group.add(bond);
  }

  return group;
}

function buildEarthModel(): THREE.Group {
  const group = new THREE.Group();

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const ocean = ctx.createLinearGradient(0, 0, 0, 256);
  ocean.addColorStop(0, '#1e3a8a');
  ocean.addColorStop(0.5, '#2563eb');
  ocean.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle lat/long graticule
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Stylized continents (Africa / Guinea highlighted)
  ctx.fillStyle = '#15803d';
  const blobs = [
    [260, 128, 42, 54],
    [130, 118, 34, 48],
    [350, 96, 62, 34],
    [248, 72, 36, 18],
    [400, 178, 28, 18],
  ];
  for (const [cx, cy, rx, ry] of blobs) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Highlight West Africa / Guinea
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(232, 118, 6, 0, Math.PI * 2);
  ctx.fill();

  const earthTex = new THREE.CanvasTexture(canvas);
  earthTex.colorSpace = THREE.SRGBColorSpace;

  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 36, 28),
    new THREE.MeshPhysicalMaterial({
      map: earthTex,
      roughness: 0.42,
      metalness: 0.08,
      clearcoat: 0.45,
      clearcoatRoughness: 0.35,
    })
  );
  globe.rotation.z = THREE.MathUtils.degToRad(23.5);
  group.add(globe);

  const orbit = new THREE.Mesh(
    new THREE.TorusGeometry(1.38, 0.018, 10, 64),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.38, metalness: 0.7 })
  );
  orbit.rotation.x = Math.PI * 0.44;
  orbit.rotation.y = 0.22;
  group.add(orbit);

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 })
  );
  moon.position.set(1.36, 0.14, 0.22);
  group.add(moon);

  return group;
}

function buildTrophyModel(tier: TrophyTier, unlocked: boolean): THREE.Group {
  const group = new THREE.Group();

  const tierColors: Record<TrophyTier, { color: number; metalness: number; roughness: number; emissive: number }> = {
    bronze: { color: 0xb45309, metalness: 0.88, roughness: 0.26, emissive: 0x000000 },
    argent: { color: 0xcbd5e1, metalness: 0.94, roughness: 0.18, emissive: 0x000000 },
    or: { color: 0xf59e0b, metalness: 0.95, roughness: 0.16, emissive: 0x451a03 },
    diamant: { color: 0x38bdf8, metalness: 0.82, roughness: 0.08, emissive: 0x0c4a6e },
  };
  const cfg = tierColors[tier];
  const cupMat = unlocked
    ? new THREE.MeshPhysicalMaterial({
        color: cfg.color,
        metalness: cfg.metalness,
        roughness: cfg.roughness,
        emissive: cfg.emissive,
        emissiveIntensity: 0.25,
        clearcoat: tier === 'diamant' ? 1.0 : 0.45,
      })
    : new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.25, roughness: 0.72 });

  const plinthMat = new THREE.MeshStandardMaterial({
    color: unlocked ? 0x0f172a : 0x475569,
    roughness: 0.42,
    metalness: 0.15,
  });

  // Stepped pedestal
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.34, 1.15), plinthMat);
  plinth.position.y = -0.82;
  group.add(plinth);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 0.22, 24), cupMat);
  collar.position.y = -0.54;
  group.add(collar);

  // Sculpted cup bowl (LatheGeometry)
  const points = [
    new THREE.Vector2(0.0, -0.42),
    new THREE.Vector2(0.14, -0.4),
    new THREE.Vector2(0.12, -0.05),
    new THREE.Vector2(0.42, 0.14),
    new THREE.Vector2(0.62, 0.56),
    new THREE.Vector2(0.68, 0.84),
    new THREE.Vector2(0.58, 0.84),
    new THREE.Vector2(0.46, 0.44),
    new THREE.Vector2(0.0, 0.26),
  ];
  const cup = new THREE.Mesh(new THREE.LatheGeometry(points, 32), cupMat);
  group.add(cup);

  // Two curved handles
  const handleGeom = new THREE.TorusGeometry(0.3, 0.055, 12, 24, Math.PI * 1.15);
  for (const s of [-1, 1] as const) {
    const h = new THREE.Mesh(handleGeom, cupMat);
    h.position.set(s * 0.56, 0.52, 0);
    h.rotation.z = s === 1 ? -Math.PI * 0.58 : Math.PI * 0.42;
    group.add(h);
  }

  return group;
}

export function ThreeLearningCanvas({
  model,
  tier = 'or',
  unlocked = true,
  caption,
}: ThreeLearningCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || typeof window === 'undefined') return;

    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let envTex: THREE.Texture | null = null;
    let modelGroup: THREE.Group | null = null;
    let frameId = 0;
    let disposed = false;

    try {
      const width = Math.max(200, container.clientWidth || 320);
      const height = Math.max(200, container.clientHeight || 260);
      const isSoftwareGl = detectSoftwareWebGL();

      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.setClearColor(0xf8fafc, 1);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
      camera.position.set(0, 0.65, 4.2);

      const pmrem = new THREE.PMREMGenerator(renderer);
      envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmrem.dispose();

      scene.add(new THREE.HemisphereLight(0xeef6ff, 0x334155, 0.9));
      const key = new THREE.DirectionalLight(0xfff7ed, 2.2);
      key.position.set(3, 5, 4);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x93c5fd, 1.1);
      rim.position.set(-3, 2, -3);
      scene.add(rim);

      modelGroup =
        model === 'pyramid'
          ? buildPyramidModel()
          : model === 'molecule'
          ? buildMoleculeModel()
          : model === 'earth'
          ? buildEarthModel()
          : buildTrophyModel(tier, unlocked);
      scene.add(modelGroup);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.enablePan = false;
      controls.enableDamping = !isSoftwareGl;
      controls.autoRotate = !isSoftwareGl;
      controls.autoRotateSpeed = 1.4;
      controls.minDistance = 2.6;
      controls.maxDistance = 7;

      const activeRenderer = renderer;
      const activeControls = controls;

      const onResize = () => {
        if (!container || disposed) return;
        const w = Math.max(200, container.clientWidth);
        const h = Math.max(200, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        activeRenderer.setSize(w, h);
      };
      window.addEventListener('resize', onResize);

      let renderBusy = false;
      let renderDirty = false;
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
          // ignore
        }
        frameId = window.setTimeout(cb, 80);
      };

      const requestRender = () => {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          activeControls.update();
          activeRenderer.render(scene, camera);
          const done = () => {
            renderBusy = false;
            if (renderDirty) requestRender();
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      };

      const tick = () => {
        if (disposed) return;
        activeControls.update();
        activeRenderer.render(scene, camera);
        frameId = requestAnimationFrame(tick);
      };

      if (isSoftwareGl) {
        activeControls.addEventListener('change', requestRender);
        requestRender();
      } else {
        tick();
      }

      return () => {
        disposed = true;
        window.removeEventListener('resize', onResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        activeControls.dispose();
        if (modelGroup) disposeTree(modelGroup);
        if (envTex) envTex.dispose();
        activeRenderer.dispose();
        if (activeRenderer.domElement.parentNode === container) {
          container.removeChild(activeRenderer.domElement);
        }
      };
    } catch {
      setFailed(true);
    }
  }, [model, tier, unlocked]);

  return (
    <div className="relative w-full h-full bg-[#F8FAFC] flex items-center justify-center overflow-hidden">
      {failed ? (
        <span className="text-xs text-[#64748B] px-3 text-center">
          Aperçu 3D indisponible sur cet appareil
        </span>
      ) : (
        <div ref={mountRef} className="w-full h-full" />
      )}
      {caption && (
        <span className="pointer-events-none absolute bottom-2 left-2.5 text-[10px] font-medium text-[#475569] bg-white/90 border border-[#E2E6ED] rounded px-2 py-0.5">
          {caption}
        </span>
      )}
    </div>
  );
}
