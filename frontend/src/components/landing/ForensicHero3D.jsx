import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useReducedMotion } from 'motion/react';
import { AsciiSchematic, TgFrame } from '../ui';

const MODE_TELEMETRY = {
  chrome: {
    code: 'OBJ_01 / CHAIN.CHROME',
    provenance: 'VERIFIED TOPOLOGY · PMREM CHROME',
    readout: 'INTERLOCKED ARTIFACT HUB · DRAG TO ORBIT · 6 CORRELATED NODES',
  },
  particles: {
    code: 'OBJ_02 / INDICATORS.CLOUD',
    provenance: 'INFERRED CLUSTERING · 1,600 SIGNALS',
    readout: 'DISPERSED INDICATOR VECTORS · POINTER REACTIVE · REAL-TIME FIELD',
  },
};

function detectSoftwareGl(gl) {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const rendererStr = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software|Mesa/i.test(rendererStr);
  } catch {
    return false;
  }
}

export function ForensicHero3D({ className = '' }) {
  const prefersReduced = useReducedMotion();
  const canvasMountRef = useRef(null);
  const modeRef = useRef('chrome');
  const [viewMode, setViewMode] = useState('chrome');
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    modeRef.current = viewMode;
  }, [viewMode]);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return undefined;

    let renderer = null;
    let scene = null;
    let camera = null;
    let pmremGenerator = null;
    let envTarget = null;
    let roomEnv = null;
    let rafId = null;
    let resizeObserver = null;
    let disposed = false;

    const disposables = [];
    const register = (resource) => {
      if (resource) disposables.push(resource);
      return resource;
    };

    try {
      const width = Math.max(mountEl.clientWidth || 560, 280);
      const height = Math.max(mountEl.clientHeight || 420, 320);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });

      const isSoftwareGl = detectSoftwareGl(renderer.getContext());
      const dprCap = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

      renderer.setPixelRatio(dprCap);
      renderer.setSize(width, height, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.setClearColor(0x101110, 0);

      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      mountEl.innerHTML = '';
      mountEl.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
      camera.position.set(0, 0.15, 6.2);

      // Studio environment reflections for Titanium Silver chrome
      pmremGenerator = new THREE.PMREMGenerator(renderer);
      pmremGenerator.compileEquirectangularShader();
      roomEnv = new RoomEnvironment();
      envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;

      // Key, Fill, and Forensic Citron Rim Lighting
      const keyLight = new THREE.DirectionalLight(0xcfd6d2, 2.2);
      keyLight.position.set(4, 5, 5);
      scene.add(keyLight);

      const citronRim = new THREE.DirectionalLight(0xc8d76a, 1.8);
      citronRim.position.set(-5, -2, -3);
      scene.add(citronRim);

      const infoFill = new THREE.PointLight(0x7896ae, 1.5, 18);
      infoFill.position.set(-4, 3, 4);
      scene.add(infoFill);

      // Root group for pointer/drag interaction
      const rootGroup = new THREE.Group();
      scene.add(rootGroup);

      // 1) Multi-part Procedural Chrome Attack-Chain Artifact
      const chromeGroup = new THREE.Group();
      rootGroup.add(chromeGroup);

      const titaniumMat = register(
        new THREE.MeshStandardMaterial({
          color: 0xcfd6d2,
          metalness: 0.96,
          roughness: 0.14,
          envMapIntensity: 1.4,
        })
      );

      const graphiteMat = register(
        new THREE.MeshStandardMaterial({
          color: 0x20231f,
          metalness: 0.84,
          roughness: 0.34,
          envMapIntensity: 1.0,
        })
      );

      const wireframeCageMat = register(
        new THREE.MeshBasicMaterial({
          color: 0x737970,
          wireframe: true,
          transparent: true,
          opacity: 0.28,
        })
      );

      // Part 1: Interlocked sculptural chrome knot (correlating chain)
      const knotGeo = register(new THREE.TorusKnotGeometry(1.05, 0.24, isSoftwareGl ? 72 : 136, 20, 2, 3));
      const knotMesh = new THREE.Mesh(knotGeo, titaniumMat);
      chromeGroup.add(knotMesh);

      // Part 2: Outer precision calibration gimbal ring
      const outerRingGeo = register(new THREE.TorusGeometry(1.88, 0.022, 16, isSoftwareGl ? 64 : 112));
      const outerRingMesh = new THREE.Mesh(outerRingGeo, titaniumMat);
      outerRingMesh.rotation.x = Math.PI * 0.34;
      outerRingMesh.rotation.y = Math.PI * 0.16;
      chromeGroup.add(outerRingMesh);

      // Part 3: Secondary cross-axis telemetry ring
      const innerRingGeo = register(new THREE.TorusGeometry(1.58, 0.018, 12, isSoftwareGl ? 56 : 96));
      const innerRingMesh = new THREE.Mesh(innerRingGeo, graphiteMat);
      innerRingMesh.rotation.x = -Math.PI * 0.28;
      innerRingMesh.rotation.z = Math.PI * 0.25;
      chromeGroup.add(innerRingMesh);

      // Part 4: Faceted icosahedron telemetry cage
      const cageGeo = register(new THREE.IcosahedronGeometry(1.75, 1));
      const cageMesh = new THREE.Mesh(cageGeo, wireframeCageMat);
      chromeGroup.add(cageMesh);

      // Part 5: Vertical forensic spindle axis
      const spindleGeo = register(new THREE.CylinderGeometry(0.018, 0.018, 3.8, 12));
      const spindleMesh = new THREE.Mesh(spindleGeo, graphiteMat);
      chromeGroup.add(spindleMesh);

      // Parts 6-9: Four color-coded forensic indicator satellites (Lure, Domain, Payload, Chain)
      const satelliteSpecs = [
        { color: 0xc8d76a, pos: [1.88, 0.18, 0.0], size: 0.1 }, // Citron Chain Verdict
        { color: 0xd85d55, pos: [-1.52, -0.78, 0.72], size: 0.085 }, // Crimson Payment Payload
        { color: 0xd4a05c, pos: [0.45, 1.56, -0.68], size: 0.085 }, // Amber Domain Hop
        { color: 0x7896ae, pos: [-0.95, 0.98, 1.18], size: 0.08 }, // Info Initial Contact
      ];
      const satGeo = register(new THREE.OctahedronGeometry(1, 0));
      const satellites = satelliteSpecs.map((spec) => {
        const mat = register(
          new THREE.MeshStandardMaterial({
            color: spec.color,
            emissive: spec.color,
            emissiveIntensity: 0.35,
            metalness: 0.55,
            roughness: 0.25,
          })
        );
        const mesh = new THREE.Mesh(satGeo, mat);
        mesh.scale.setScalar(spec.size);
        mesh.position.set(...spec.pos);
        chromeGroup.add(mesh);
        return mesh;
      });

      // 2) GPU Particle Indicator Field
      const particleCount = isSoftwareGl ? 680 : 1650;
      const positions = new Float32Array(particleCount * 3);
      const basePositions = new Float32Array(particleCount * 3);
      const colors = new Float32Array(particleCount * 3);

      const colSilver = new THREE.Color(0xcfd6d2);
      const colCitron = new THREE.Color(0xc8d76a);
      const colInfo = new THREE.Color(0x7896ae);
      const colAmber = new THREE.Color(0xd4a05c);

      for (let i = 0; i < particleCount; i++) {
        const i3 = i * 3;
        const t = (i / particleCount) * Math.PI * 14;
        const radius = 1.2 + ((i * 37) % 100) / 58 + Math.sin(t * 0.6) * 0.45;
        const phi = Math.acos(1 - (2 * (i + 0.5)) / particleCount);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;

        const px = radius * Math.sin(phi) * Math.cos(theta);
        const py = radius * Math.sin(phi) * Math.sin(theta) * 0.88;
        const pz = radius * Math.cos(phi);

        positions[i3] = px;
        positions[i3 + 1] = py;
        positions[i3 + 2] = pz;

        basePositions[i3] = px;
        basePositions[i3 + 1] = py;
        basePositions[i3 + 2] = pz;

        const pick = i % 11;
        const c =
          pick === 0 || pick === 5
            ? colCitron
            : pick === 2
              ? colAmber
              : pick === 3 || pick === 7
                ? colInfo
                : colSilver;
        colors[i3] = c.r;
        colors[i3 + 1] = c.g;
        colors[i3 + 2] = c.b;
      }

      const particleGeo = register(new THREE.BufferGeometry());
      particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const particleMat = register(
        new THREE.PointsMaterial({
          size: isSoftwareGl ? 0.045 : 0.032,
          vertexColors: true,
          transparent: true,
          opacity: 0.72,
          sizeAttenuation: true,
          depthWrite: false,
        })
      );

      const particleCloud = new THREE.Points(particleGeo, particleMat);
      rootGroup.add(particleCloud);

      // Interaction state (pointer parallax + drag orbit)
      let targetRotX = 0.14;
      let targetRotY = -0.35;
      let isDragging = false;
      let lastX = 0;
      let lastY = 0;
      let pointerParallaxX = 0;
      let pointerParallaxY = 0;

      const onPointerDown = (e) => {
        isDragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
      };

      const onPointerMove = (e) => {
        const rect = mountEl.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          pointerParallaxX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.32;
          pointerParallaxY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.24;
        }
        if (isDragging) {
          const dx = e.clientX - lastX;
          const dy = e.clientY - lastY;
          targetRotY += dx * 0.008;
          targetRotX += dy * 0.008;
          lastX = e.clientX;
          lastY = e.clientY;
        }
      };

      const onPointerUp = () => {
        isDragging = false;
      };

      mountEl.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);

      resizeObserver = new ResizeObserver((entries) => {
        if (disposed || !renderer || !camera) return;
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(entry.contentRect.width, 260);
        const h = Math.max(entry.contentRect.height, 280);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      });
      resizeObserver.observe(mountEl);

      // Render one immediate clean pose (static for reduced motion)
      const renderStaticPose = () => {
        rootGroup.rotation.set(0.18, -0.4, 0);
        chromeGroup.visible = true;
        chromeGroup.scale.setScalar(1);
        particleCloud.scale.setScalar(1.02);
        renderer.render(scene, camera);
      };

      if (prefersReduced) {
        renderStaticPose();
        return () => {
          disposed = true;
          mountEl.removeEventListener('pointerdown', onPointerDown);
          window.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('pointerup', onPointerUp);
          if (resizeObserver) resizeObserver.disconnect();
          disposables.forEach((r) => r.dispose?.());
          if (envTarget) envTarget.dispose();
          if (pmremGenerator) pmremGenerator.dispose();
          if (roomEnv) roomEnv.dispose?.();
          if (renderer) renderer.dispose();
        };
      }

      const timer = new THREE.Timer();
      timer.connect(document);
      let blendChrome = modeRef.current === 'chrome' ? 1 : 0;
      let lastDrawAt = 0;

      const animate = () => {
        if (disposed) return;
        rafId = requestAnimationFrame(animate);

        const now = performance.now();
        if (isSoftwareGl && now - lastDrawAt < 33) {
          return;
        }
        lastDrawAt = now;

        timer.update(now);
        const elapsed = timer.getElapsed();
        const isChromeMode = modeRef.current === 'chrome';
        blendChrome += ((isChromeMode ? 1 : 0) - blendChrome) * 0.08;

        // Smooth angular rotation + pointer parallax + scroll offset
        const scrollDrift = Math.min(window.scrollY * 0.0008, 0.65);
        if (!isDragging) {
          targetRotY += 0.0022;
        }
        rootGroup.rotation.y += (targetRotY + pointerParallaxX - rootGroup.rotation.y) * 0.06;
        rootGroup.rotation.x +=
          (targetRotX + pointerParallaxY + scrollDrift * 0.3 - rootGroup.rotation.x) * 0.06;

        // Chrome sculptural scale & satellite micro-orbit
        const chromeScale = 0.42 + blendChrome * 0.58;
        chromeGroup.scale.setScalar(chromeScale);
        knotMesh.visible = blendChrome > 0.25;
        outerRingMesh.rotation.z = elapsed * 0.22;
        innerRingMesh.rotation.y = -elapsed * 0.28;
        cageMesh.rotation.y = elapsed * 0.1;

        satellites.forEach((sat, idx) => {
          sat.rotation.y = elapsed * (0.9 + idx * 0.2);
          sat.rotation.x = elapsed * 0.6;
        });

        // Expand/contract particle field based on active mode
        const cloudScale = 1.0 + (1 - blendChrome) * 0.22;
        particleCloud.scale.setScalar(cloudScale);
        particleCloud.rotation.y = -elapsed * 0.08;
        particleMat.opacity = 0.44 + (1 - blendChrome) * 0.48;

        const posAttr = particleGeo.attributes.position;
        const arr = posAttr.array;
        const spread = 1 + (1 - blendChrome) * 0.16;
        for (let i = 0; i < particleCount; i++) {
          const i3 = i * 3;
          const wave = Math.sin(elapsed * 0.8 + i * 0.04) * 0.045;
          arr[i3] = basePositions[i3] * spread + wave;
          arr[i3 + 1] = basePositions[i3 + 1] * spread - wave * 0.6;
          arr[i3 + 2] = basePositions[i3 + 2] * spread;
        }
        posAttr.needsUpdate = true;

        renderer.render(scene, camera);
      };

      animate();

      return () => {
        disposed = true;
        if (rafId) cancelAnimationFrame(rafId);
        mountEl.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        if (resizeObserver) resizeObserver.disconnect();
        timer.dispose();
        disposables.forEach((r) => r.dispose?.());
        if (envTarget) envTarget.dispose();
        if (pmremGenerator) pmremGenerator.dispose();
        if (roomEnv) roomEnv.dispose?.();
        if (renderer) renderer.dispose();
      };
    } catch {
      setWebglFailed(true);
      return undefined;
    }
  }, [prefersReduced]);

  const activeTelemetry = MODE_TELEMETRY[viewMode];

  return (
    <TgFrame tone="default" className={`p-4 sm:p-5 ${className}`}>
      {/* Top Viewport Mode Switcher (OBJ_01 / CHAIN.CHROME vs PARTICLES) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#343832] pb-3">
        <div className="font-mono-tabular text-[11px] tracking-[0.06em] text-[#CFD6D2]">
          {activeTelemetry.code}
        </div>
        <div
          className="flex gap-1 border border-[#343832] bg-[#101110] p-0.5"
          role="tablist"
          aria-label="3D visualization mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'chrome'}
            onClick={() => setViewMode('chrome')}
            className={`px-2.5 py-1 font-mono-tabular text-[10px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
              viewMode === 'chrome'
                ? 'bg-[#CFD6D2] text-[#101110] font-semibold'
                : 'text-[#A1A59D] hover:text-[#E8E9E4]'
            }`}
          >
            CHROME ARTIFACT
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'particles'}
            onClick={() => setViewMode('particles')}
            className={`px-2.5 py-1 font-mono-tabular text-[10px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
              viewMode === 'particles'
                ? 'bg-[#C8D76A] text-[#101110] font-semibold'
                : 'text-[#A1A59D] hover:text-[#E8E9E4]'
            }`}
          >
            PARTICLES
          </button>
        </div>
      </div>

      {/* Isolated 3D WebGL Canvas Stage (No glass blur layers overlapping WebGL) */}
      <div className="relative mt-3 h-[340px] sm:h-[400px] border border-[#343832] bg-[#101110] tg-grid-bg overflow-hidden">
        {webglFailed ? (
          <div className="flex h-full items-center justify-center p-4">
            <AsciiSchematic
              caption="FALLBACK CORRELATION TOPOLOGY"
              lines={[
                { text: '┌─ [01] SMS LURE ──CONTAINS──▶ [02] portal-verify.ex ─┐', toneClass: 'text-[#CFD6D2]' },
                { text: '│                                      │              │', toneClass: 'text-[#343832]' },
                { text: '└─ [04] CHAIN 76.4 ◀┈INFERRED┈ [03] QR PAYMENT URI ───┘', toneClass: 'text-[#C8D76A]' },
              ]}
            />
          </div>
        ) : (
          <div
            ref={canvasMountRef}
            className="h-full w-full cursor-grab active:cursor-grabbing"
            aria-label="Interactive 3D TRUSTGAP chrome attack-chain artifact and indicator particle cloud"
          />
        )}

        {/* Lightweight Non-Occluding Corner Telemetry Coordinates */}
        <div className="pointer-events-none absolute top-3 left-3 font-mono-tabular text-[10px] text-[#737970]">
          AX: 40° · PMREM STUDIO · {prefersReduced ? 'STATIC POSE' : '60FPS'}
        </div>
        <div className="pointer-events-none absolute bottom-3 right-3 font-mono-tabular text-[10px] text-[#CFD6D2]/80">
          DRAG TO INSPECT CHAIN GEOMETRY
        </div>
      </div>

      {/* ASCII Telemetry Readout Footer */}
      <div className="mt-3 border border-[#343832] bg-[#101110] p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px]">
          <span className="text-[#C8D76A]">{activeTelemetry.provenance}</span>
          <span className="text-[#737970]">TRUSTGAP ENGINE</span>
        </div>
        <pre className="tg-ascii-surface overflow-x-auto text-[11px] text-[#CFD6D2]">
{`┌─ TELEMETRY ──────────────────────────────────────────────────────────┐
│ ${activeTelemetry.readout.padEnd(68, ' ')} │
└──────────────────────────────────────────────────────────────────────┘`}
        </pre>
      </div>
    </TgFrame>
  );
}
