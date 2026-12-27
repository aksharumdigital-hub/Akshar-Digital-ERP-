import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Compass, Pause, Play, RotateCcw } from 'lucide-react';
import {
  createBrushedMetalTexture,
  createContactShadowTexture,
  detectSoftwareWebGL,
  disposeObjectTree,
  scheduleFrame,
} from './aksharThreeUtils';

export interface ConstellationNodeInput {
  id: string;
  label: string;
  groupId: string;
  colorHex?: number;
}

interface CommandConstellation3DProps {
  nodes: ConstellationNodeInput[];
  level: number;
  xpPercent: number;
  pulseToken?: number;
  onSelectNode: (id: string) => void;
}

const NODE_PALETTE = [
  0xfecd04,
  0x38bdf8,
  0x34d399,
  0xfb923c,
  0xa78bfa,
  0xf43f5e,
  0x2dd4bf,
  0xfbbf24,
];

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();

export function CommandConstellation3D({
  nodes,
  level,
  xpPercent,
  pulseToken = 0,
  onSelectNode,
}: CommandConstellation3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelectNode);
  const rotatingRef = useRef(true);
  const resetCamRef = useRef(false);
  const pulseRef = useRef(0);
  const nodesRef = useRef(nodes);

  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const [isRotating, setIsRotating] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelectNode;
  }, [onSelectNode]);

  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  useEffect(() => {
    rotatingRef.current = isRotating;
  }, [isRotating]);

  useEffect(() => {
    if (pulseToken > 0) {
      pulseRef.current = 1.0;
    }
  }, [pulseToken]);

  useEffect(() => {
    if (collapsed) return;
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 220);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgHex = 0x0c0c0f;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.055);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 70);
    const defaultCamPos = new THREE.Vector3(0, 3.8, 9.2);
    camera.position.copy(defaultCamPos);
    camera.lookAt(0, 0.8, 0);

    // Warm/cool studio rig
    scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x262015, 0.78));
    const keyLight = new THREE.DirectionalLight(0xfff1cc, 2.1);
    keyLight.position.set(5, 8, 6);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfecd04, 1.25);
    rimLight.position.set(-6, 3.5, -5);
    scene.add(rimLight);

    const brushedTex = createBrushedMetalTexture(256);
    brushedTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    // Contact shadow plane + stage disc
    const stageDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.8, 0.12, 48),
      new THREE.MeshStandardMaterial({
        color: 0x141418,
        metalness: 0.4,
        roughness: 0.7,
      })
    );
    stageDisc.position.y = -0.06;
    stageDisc.receiveShadow = true;
    scene.add(stageDisc);

    const shadowTex = createContactShadowTexture(256);
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(4.4, 48),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.015;
    scene.add(shadowDisc);

    // Central XP Rank Core Assembly
    const hub = new THREE.Group();
    scene.add(hub);

    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      metalness: 0.4,
      roughness: 0.62,
    });
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xfecd04,
      metalness: 0.94,
      roughness: 0.18,
      clearcoat: 0.85,
      bumpMap: brushedTex,
      bumpScale: 0.012,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.85,
      roughness: 0.28,
    });

    const corePedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.18, 0.42, 6), obsidianMat);
    corePedestal.position.y = 0.21;
    hub.add(corePedestal);

    // Progress Arc Ring reflecting actual XP %
    const clampedPct = Math.max(0.08, Math.min(1, xpPercent / 100));
    const xpArcGeo = new THREE.TorusGeometry(1.42, 0.075, 16, 64, clampedPct * Math.PI * 2);
    const xpArcMesh = new THREE.Mesh(xpArcGeo, goldMat);
    xpArcMesh.rotation.x = Math.PI / 2;
    xpArcMesh.position.y = 0.48;
    hub.add(xpArcMesh);

    const xpTrackGeo = new THREE.TorusGeometry(1.42, 0.025, 10, 64);
    const xpTrackMesh = new THREE.Mesh(xpTrackGeo, steelMat);
    xpTrackMesh.rotation.x = Math.PI / 2;
    xpTrackMesh.position.y = 0.48;
    hub.add(xpTrackMesh);

    const centralGem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.58, 0),
      new THREE.MeshPhysicalMaterial({
        color: 0xfecd04,
        emissive: 0xd9a300,
        emissiveIntensity: 0.45,
        metalness: 0.22,
        roughness: 0.1,
        clearcoat: 1.0,
      })
    );
    centralGem.position.y = 1.25;
    centralGem.castShadow = true;
    hub.add(centralGem);

    const centralRing = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.032, 12, 48), goldMat);
    centralRing.position.y = 1.25;
    centralRing.rotation.x = Math.PI / 3;
    hub.add(centralRing);

    // Expanding shockwave ring for interactive clicks
    const pulseRingMat = new THREE.MeshBasicMaterial({
      color: 0xfecd04,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const pulseRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.15, 48), pulseRingMat);
    pulseRing.rotation.x = -Math.PI / 2;
    pulseRing.position.y = 0.04;
    scene.add(pulseRing);

    // Orbital clickable module nodes (raycast target array)
    const orbitGroup = new THREE.Group();
    scene.add(orbitGroup);

    const displayNodes = nodesRef.current.slice(0, 14);
    const interactables: THREE.Object3D[] = [];
    const nodeGroups: THREE.Group[] = [];

    const podGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.2, 6);
    const capGeo = new THREE.OctahedronGeometry(0.24, 0);

    displayNodes.forEach((mod, i) => {
      const ringRadius = i % 2 === 0 ? 3.25 : 4.25;
      const angle = (i / Math.max(1, displayNodes.length)) * Math.PI * 2;
      const yBase = i % 2 === 0 ? 0.95 : 1.48;
      const color = mod.colorHex ?? NODE_PALETTE[i % NODE_PALETTE.length];

      const group = new THREE.Group();
      group.position.set(Math.cos(angle) * ringRadius, yBase, Math.sin(angle) * ringRadius);

      const pod = new THREE.Mesh(podGeo, obsidianMat);
      const capMat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.3,
        metalness: 0.65,
        roughness: 0.2,
      });
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.y = 0.28;
      cap.castShadow = true;

      // Invisible enlarged proxy sphere makes raycasting snappy and forgiving
      const proxy = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 12, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      proxy.userData = { id: mod.id, label: mod.label, group };
      interactables.push(proxy);

      group.add(pod, cap, proxy);
      group.userData = { baseY: yBase, phase: i * 0.72, id: mod.id, label: mod.label, capMat };
      orbitGroup.add(group);
      nodeGroups.push(group);

      // Connecting arc beam to central hub
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, 0.55, 0),
        new THREE.Vector3(Math.cos(angle) * (ringRadius * 0.55), yBase + 0.5, Math.sin(angle) * (ringRadius * 0.55)),
        new THREE.Vector3(Math.cos(angle) * ringRadius, yBase, Math.sin(angle) * ringRadius)
      );
      const lineGeo = new THREE.TubeGeometry(curve, 16, 0.014, 6, false);
      const lineMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.32,
      });
      orbitGroup.add(new THREE.Mesh(lineGeo, lineMat));
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let disposed = false;
    let frameKind: 'raf' | 'timeout' = 'raf';
    let frameId = 0;
    let elapsed = 0;
    let lastNow = performance.now();
    let hoveredId: string | null = null;
    let lastRaycastMs = 0;
    let orbitYaw = 0;
    let pointerOffsetX = 0;
    let pointerOffsetY = 0;

    const updatePointerNdc = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointerOffsetX = _ndc.x * 1.1;
      pointerOffsetY = _ndc.y * 0.45;
      return true;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!updatePointerNdc(e)) return;
      const now = performance.now();
      if (now - lastRaycastMs < 48) return;
      lastRaycastMs = now;
      _raycaster.setFromCamera(_ndc, camera);
      const hits = _raycaster.intersectObjects(interactables, false);
      if (hits.length > 0) {
        const meta = hits[0].object.userData as { id: string; label: string };
        if (hoveredId !== meta.id) {
          hoveredId = meta.id;
          setHoveredLabel(meta.label);
          renderer.domElement.style.cursor = 'pointer';
        }
      } else if (hoveredId !== null) {
        hoveredId = null;
        setHoveredLabel(null);
        renderer.domElement.style.cursor = 'default';
      }
    };

    const handleClick = (e: PointerEvent) => {
      if (!updatePointerNdc(e)) return;
      _raycaster.setFromCamera(_ndc, camera);
      const hits = _raycaster.intersectObjects(interactables, false);
      if (hits.length > 0) {
        const meta = hits[0].object.userData as { id: string };
        pulseRef.current = 1.0;
        onSelectRef.current(meta.id);
      } else {
        pulseRef.current = 0.85;
      }
    };

    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 220);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove, { passive: true });
    renderer.domElement.addEventListener('pointerdown', handleClick);
    window.addEventListener('resize', handleResize);

    const renderFrame = (dt: number) => {
      elapsed += dt;
      if (rotatingRef.current) {
        orbitYaw += dt * 0.18;
      }
      if (resetCamRef.current) {
        orbitYaw = THREE.MathUtils.damp(orbitYaw, 0, 5, dt);
        pointerOffsetX = THREE.MathUtils.damp(pointerOffsetX, 0, 5, dt);
        pointerOffsetY = THREE.MathUtils.damp(pointerOffsetY, 0, 5, dt);
        if (Math.abs(orbitYaw) < 0.02) resetCamRef.current = false;
      }

      orbitGroup.rotation.y = orbitYaw;
      centralGem.rotation.y += dt * 0.72;
      centralGem.position.y = 1.25 + Math.sin(elapsed * 1.4) * 0.08;
      centralRing.rotation.z -= dt * 0.42;

      for (const grp of nodeGroups) {
        const { baseY, phase, id, capMat } = grp.userData as {
          baseY: number;
          phase: number;
          id: string;
          capMat: THREE.MeshStandardMaterial;
        };
        const isHot = hoveredId === id;
        const targetScale = isHot ? 1.28 : 1.0;
        const nextScale = THREE.MathUtils.damp(grp.scale.x, targetScale, 10, dt);
        grp.scale.setScalar(nextScale);
        grp.position.y = baseY + Math.sin(elapsed * 1.5 + phase) * 0.09;
        capMat.emissiveIntensity = isHot ? 0.95 : 0.3;
      }

      // Click shockwave ripple animation
      if (pulseRef.current > 0.01) {
        const p = 1 - pulseRef.current;
        const sc = 1 + p * 4.4;
        pulseRing.scale.set(sc, sc, 1);
        pulseRingMat.opacity = pulseRef.current * 0.75;
        pulseRef.current = Math.max(0, pulseRef.current - dt * 1.45);
      } else {
        pulseRingMat.opacity = 0;
      }

      camera.position.x = THREE.MathUtils.damp(camera.position.x, defaultCamPos.x + pointerOffsetX, 4, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, defaultCamPos.y - pointerOffsetY, 4, dt);
      camera.lookAt(0, 0.85, 0);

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

    renderFrame(0.016);
    scheduleFrame(renderer, isSoftwareGl, tick, (kind, id) => {
      frameKind = kind;
      frameId = id;
    });

    return () => {
      disposed = true;
      if (frameKind === 'raf') cancelAnimationFrame(frameId);
      else window.clearTimeout(frameId);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handleClick);
      window.removeEventListener('resize', handleResize);
      disposeObjectTree(scene);
      envTex.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [collapsed, xpPercent]);

  if (webglFailed) {
    return null;
  }

  return (
    <section
      aria-label="Interactive 3D Command Constellation"
      className="relative w-full rounded-2xl overflow-hidden border border-[#222226] bg-[#0C0C0F]"
    >
      {/* Top Left Minimal Spec Header (no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-4 right-4 z-10 flex items-center justify-between gap-3">
        <div className="bg-[#0C0C0F]/90 px-3 py-1.5 rounded-lg border border-white/10">
          <p className="text-[11px] font-mono text-[#FECD04] font-semibold tracking-wide">
            3D Command Hub · Level {level} ({Math.round(xpPercent)}% XP)
          </p>
        </div>
        {hoveredLabel && !collapsed && (
          <div className="bg-[#FECD04] text-[#0A0A0A] px-3 py-1 rounded-lg text-xs font-semibold">
            Click to open {hoveredLabel}
          </div>
        )}
      </div>

      {/* Isolated 3D WebGL Canvas Mount */}
      {!collapsed && (
        <div
          ref={mountRef}
          data-testid="command-constellation-3d"
          className="w-full h-[220px] sm:h-[260px]"
        />
      )}

      {collapsed && (
        <div className="h-14 flex items-center justify-center px-4 text-xs text-[#A3A3A3]">
          <span className="inline-flex items-center gap-2">
            <Compass className="w-3.5 h-3.5 text-[#FECD04]" aria-hidden="true" />
            3D constellation paused
          </span>
        </div>
      )}

      {/* Unified Bottom Control Dock (Zero backdrop-blur over WebGL) */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 bg-[#121216]/95 border border-white/12 rounded-xl px-2 py-1">
        {!collapsed && (
          <>
            <button
              type="button"
              onClick={() => setIsRotating((r) => !r)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#E5E5E5] hover:text-[#FECD04] hover:bg-white/5 rounded-lg transition-colors whitespace-nowrap"
            >
              {isRotating ? (
                <>
                  <Pause className="w-3 h-3" aria-hidden="true" />
                  Pause Orbit
                </>
              ) : (
                <>
                  <Play className="w-3 h-3" aria-hidden="true" />
                  Orbit
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                resetCamRef.current = true;
                pulseRef.current = 0.8;
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#E5E5E5] hover:text-[#FECD04] hover:bg-white/5 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Reset View
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#FECD04] hover:bg-white/5 rounded-lg transition-colors whitespace-nowrap"
        >
          {collapsed ? (
            <>
              <ChevronDown className="w-3 h-3" aria-hidden="true" />
              Show 3D
            </>
          ) : (
            <>
              <ChevronUp className="w-3 h-3" aria-hidden="true" />
              Hide 3D
            </>
          )}
        </button>
      </div>
    </section>
  );
}
