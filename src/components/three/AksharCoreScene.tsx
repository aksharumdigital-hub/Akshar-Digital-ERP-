import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createBrushedMetalTexture,
  createContactShadowTexture,
  createStudioGridTexture,
  detectSoftwareWebGL,
  disposeObjectTree,
  scheduleFrame,
} from './aksharThreeUtils';

interface AksharCoreSceneProps {
  className?: string;
  intensity?: 'hero' | 'ambient';
}

const _pointerVec = new THREE.Vector2();
const _targetCam = new THREE.Vector3();

function buildAksharCoreAssembly(brushedTex: THREE.CanvasTexture): {
  root: THREE.Group;
  rings: THREE.Mesh[];
  core: THREE.Mesh;
  satellites: THREE.Group[];
} {
  const root = new THREE.Group();

  // Shared PBR Materials with deliberate roughness/metalness contrast (>= 0.25 delta)
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x161618,
    metalness: 0.35,
    roughness: 0.62,
  });
  const satinSteelMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    metalness: 0.82,
    roughness: 0.32,
    bumpMap: brushedTex,
    bumpScale: 0.015,
  });
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xfecd04,
    metalness: 0.94,
    roughness: 0.18,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    bumpMap: brushedTex,
    bumpScale: 0.012,
  });
  const matteGoldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe5b800,
    metalness: 0.68,
    roughness: 0.44,
  });
  const coreCrystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xfecd04,
    emissive: 0xd9a300,
    emissiveIntensity: 0.42,
    metalness: 0.2,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  // 1. Primary Base: Stepped Hexagonal Architectural Plinth (grounded at y = 0)
  const hexShape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const r = 1.95;
    if (i === 0) hexShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else hexShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  hexShape.closePath();
  const baseGeo = new THREE.ExtrudeGeometry(hexShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  baseGeo.rotateX(-Math.PI / 2);
  const baseMesh = new THREE.Mesh(baseGeo, obsidianMat);
  baseMesh.position.y = 0.05;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  root.add(baseMesh);

  // 2. LatheGeometry Gold Plinth Collar
  const lathePts = [
    new THREE.Vector2(1.15, 0.0),
    new THREE.Vector2(1.52, 0.0),
    new THREE.Vector2(1.48, 0.09),
    new THREE.Vector2(1.32, 0.17),
    new THREE.Vector2(1.08, 0.17),
  ];
  const collarGeo = new THREE.LatheGeometry(lathePts, 36);
  const collarMesh = new THREE.Mesh(collarGeo, goldMat);
  collarMesh.position.y = 0.31;
  collarMesh.castShadow = true;
  root.add(collarMesh);

  // 3. Central Elevated Pedestal Ring
  const pedGeo = new THREE.CylinderGeometry(0.95, 1.12, 0.26, 24);
  const pedMesh = new THREE.Mesh(pedGeo, satinSteelMat);
  pedMesh.position.y = 0.6;
  pedMesh.castShadow = true;
  root.add(pedMesh);

  // 4. Three Interlocking Beveled Gimbal Rings around floating hub center (y = 2.55)
  const centerY = 2.55;
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.055, 18, 72), goldMat);
  ring1.position.y = centerY;
  ring1.castShadow = true;
  root.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.045, 16, 64), satinSteelMat);
  ring2.position.y = centerY;
  ring2.rotation.x = Math.PI / 3;
  ring2.castShadow = true;
  root.add(ring2);

  const ring3 = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.036, 16, 56), matteGoldTrimMat);
  ring3.position.y = centerY;
  ring3.rotation.y = Math.PI / 4;
  ring3.rotation.x = -Math.PI / 5;
  root.add(ring3);

  // 5. Inner Faceted Core Crystal (Composite: Octahedron + Equator Band)
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), coreCrystalMat);
  core.position.y = centerY;
  core.castShadow = true;
  root.add(core);

  const eqBand = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.032, 12, 32), obsidianMat);
  eqBand.rotation.x = Math.PI / 2;
  core.add(eqBand);

  // 6. Six Sculptural Module Beacon Satellites + Curved Conduit Arcs
  const satellites: THREE.Group[] = [];
  const nodeColors = [0xfecd04, 0x38bdf8, 0x34d399, 0xa78bfa, 0xfb923c, 0xf43f5e];
  const beaconBodyGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.12, 6);
  const beaconCapGeo = new THREE.OctahedronGeometry(0.14, 0);

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const radius = 2.45;
    const sat = new THREE.Group();
    const yOffset = Math.sin(angle * 2) * 0.35;
    sat.position.set(Math.cos(angle) * radius, centerY + yOffset, Math.sin(angle) * radius);

    const podBase = new THREE.Mesh(beaconBodyGeo, obsidianMat);
    const podCap = new THREE.Mesh(
      beaconCapGeo,
      new THREE.MeshStandardMaterial({
        color: nodeColors[i],
        emissive: nodeColors[i],
        emissiveIntensity: 0.35,
        metalness: 0.6,
        roughness: 0.22,
      })
    );
    podCap.position.y = 0.16;
    sat.add(podBase, podCap);
    sat.userData = { angle, radius, baseY: centerY + yOffset, phase: i * 1.05 };
    root.add(sat);
    satellites.push(sat);

    // Subtle curved data arc from plinth to orbital beacon
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(Math.cos(angle) * 1.25, 0.45, Math.sin(angle) * 1.25),
      new THREE.Vector3(Math.cos(angle) * 2.1, 1.35, Math.sin(angle) * 2.1),
      new THREE.Vector3(Math.cos(angle) * radius, centerY + yOffset - 0.08, Math.sin(angle) * radius)
    );
    const tubeGeo = new THREE.TubeGeometry(curve, 20, 0.014, 6, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0x3b3b40,
      metalness: 0.75,
      roughness: 0.35,
    });
    root.add(new THREE.Mesh(tubeGeo, tubeMat));
  }

  return { root, rings: [ring1, ring2, ring3], core, satellites };
}

export function AksharCoreScene({ className = '', intensity = 'hero' }: AksharCoreSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isSoftwareGl = detectSoftwareWebGL();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgHex = 0x0b0b0d;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.048);

    // Studio PBR environment reflections (mandatory for crisp metals on all devices)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    camera.position.set(0, 3.6, 8.6);
    camera.lookAt(0, 2.0, 0);

    // Balanced 3-point warm/cool studio lighting rig (1 shadow caster)
    const hemi = new THREE.HemisphereLight(0xc2dcff, 0x3a2e16, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4d6, 2.75);
    keyLight.position.set(6, 9, 6);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -5;
      keyLight.shadow.camera.right = 5;
      keyLight.shadow.camera.top = 5;
      keyLight.shadow.camera.bottom = -5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfecd04, 1.75);
    rimLight.position.set(-6, 4.5, -5);
    scene.add(rimLight);

    // Studio ground plane + architectural grid (offset Y to avoid Z-fighting)
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const brushedTex = createBrushedMetalTexture(256);
    brushedTex.anisotropy = maxAniso;

    const gridTex = createStudioGridTexture(512);
    gridTex.anisotropy = maxAniso;

    const floorMesh = new THREE.Mesh(
      new THREE.CircleGeometry(28, 64),
      new THREE.MeshStandardMaterial({
        color: 0x0f0f12,
        metalness: 0.45,
        roughness: 0.72,
      })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const gridPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 34),
      new THREE.MeshBasicMaterial({
        map: gridTex,
        transparent: true,
        opacity: intensity === 'hero' ? 0.65 : 0.4,
        depthWrite: false,
      })
    );
    gridPlane.rotation.x = -Math.PI / 2;
    gridPlane.position.y = 0.02;
    scene.add(gridPlane);

    // Soft radial contact shadow directly beneath the assembly
    const shadowTex = createContactShadowTexture(256);
    const contactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(3.1, 48),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.035;
    scene.add(contactShadow);

    // Hero composite sculpture
    const { root, rings, core, satellites } = buildAksharCoreAssembly(brushedTex);
    scene.add(root);

    // Instanced ambient micro-stars / data nodes (single draw call)
    const starCount = 72;
    const starGeo = new THREE.OctahedronGeometry(0.045, 0);
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfecd04,
      emissive: 0xfecd04,
      emissiveIntensity: 0.6,
      roughness: 0.3,
      metalness: 0.8,
    });
    const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    for (let i = 0; i < starCount; i++) {
      const r = 4.2 + ((i * 73) % 100) / 14;
      const theta = (i * 2.39996) % (Math.PI * 2);
      const y = 0.8 + ((i * 19) % 55) / 10;
      const sc = 0.65 + ((i * 31) % 35) / 100;
      dummy.position.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
      dummy.scale.setScalar(sc);
      dummy.rotation.set(i * 0.4, i * 0.7, 0);
      dummy.updateMatrix();
      stars.setMatrixAt(i, dummy.matrix);
      tint.setHex(i % 4 === 0 ? 0xfecd04 : i % 3 === 0 ? 0x93c5fd : 0xe5e5e5);
      stars.setColorAt(i, tint);
    }
    stars.computeBoundingSphere();
    scene.add(stars);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let disposed = false;
    let frameKind: 'raf' | 'timeout' = 'raf';
    let frameId = 0;
    let elapsed = 0;
    let lastNow = performance.now();

    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      _pointerVec.set(nx, ny);
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 320);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    const onContextRestored = () => {
      renderer.render(scene, camera);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const renderFrame = (dt: number) => {
      elapsed += dt;
      const speed = prefersReduced ? 0.08 : 1.0;

      root.rotation.y += dt * 0.14 * speed;
      rings[0].rotation.x = Math.sin(elapsed * 0.35 * speed) * 0.28 + 0.32;
      rings[0].rotation.z += dt * 0.22 * speed;
      rings[1].rotation.y -= dt * 0.28 * speed;
      rings[2].rotation.x += dt * 0.38 * speed;

      core.rotation.y += dt * 0.65 * speed;
      core.rotation.x = Math.sin(elapsed * 0.6 * speed) * 0.22;
      core.position.y = 2.55 + Math.sin(elapsed * 1.15 * speed) * 0.1;

      for (const sat of satellites) {
        const { baseY, phase } = sat.userData as { baseY: number; phase: number };
        sat.position.y = baseY + Math.sin(elapsed * 1.3 * speed + phase) * 0.12;
        sat.rotation.y += dt * 0.8 * speed;
      }

      stars.rotation.y -= dt * 0.03 * speed;

      _targetCam.set(
        _pointerVec.x * 1.15,
        3.55 - _pointerVec.y * 0.55,
        intensity === 'hero' ? 8.3 : 9.6
      );
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCam.x, 3.2, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCam.y, 3.2, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCam.z, 3.2, dt);
      camera.lookAt(0, 2.05, 0);

      renderer.render(scene, camera);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastNow) / 1000, 0.1);
      lastNow = now;
      renderFrame(dt);
      scheduleFrame(renderer, isSoftwareGl, tick, (kind, id) => {
        frameKind = kind;
        frameId = id;
      });
    };

    // Draw initial frame immediately then enter paced loop
    renderFrame(0.016);
    scheduleFrame(renderer, isSoftwareGl, tick, (kind, id) => {
      frameKind = kind;
      frameId = id;
    });

    return () => {
      disposed = true;
      if (frameKind === 'raf') cancelAnimationFrame(frameId);
      else window.clearTimeout(frameId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      disposeObjectTree(scene);
      envTex.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [intensity]);

  if (webglFailed) {
    return (
      <div
        className={`relative overflow-hidden bg-[#0B0B0D] ${className}`}
        aria-hidden="true"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 42%, rgba(254,205,4,0.22), rgba(11,11,13,0.95) 62%)',
        }}
      />
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="akshar-core-3d-canvas"
      className={`relative overflow-hidden bg-[#0B0B0D] ${className}`}
      aria-hidden="true"
    />
  );
}
