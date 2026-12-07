import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useReducedMotion } from 'motion/react';
import { AsciiSchematic } from '../ui';

const MODE_TELEMETRY = {
  chrome: {
    code: 'OBJ_01 / CHAIN.CHROME',
    provenance: 'VERIFIED TOPOLOGY · PMREM CHROME',
    readout: 'INTERLOCKED ARTIFACT HUB · DRAG TO ORBIT · 6 CORRELATED NODES',
  },
  particles: {
    code: 'OBJ_02 / INDICATORS.CLOUD',
    provenance: 'INFERRED CLUSTERING · 1,650 SIGNALS',
    readout: 'DISPERSED INDICATOR VECTORS · POINTER REACTIVE · REAL-TIME FIELD',
  },
};

const HERO_BG_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;

const HERO_BG_FRAGMENT = `
  uniform float uTime;
  uniform vec2 uResolution;
  varying vec2 vUv;

  void main() {
    vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
    vec2 p = (vUv - 0.5) * aspect;
    float rad = length(p);

    vec3 colOuter = vec3(0.0627, 0.0667, 0.0627); // #101110
    vec3 colMid   = vec3(0.0902, 0.0980, 0.0863); // #171916
    vec3 colCore  = vec3(0.1370, 0.1510, 0.1310); // studio lit #20231F

    vec3 bg = mix(colCore, colMid, smoothstep(0.08, 0.52, rad));
    bg = mix(bg, colOuter, smoothstep(0.45, 0.95, rad));

    float topo = sin(p.x * 5.0 + uTime * 0.05) * cos(p.y * 4.2 - uTime * 0.04);
    float isoline = 1.0 - smoothstep(0.0, 0.04, abs(fract(topo * 3.8) - 0.5));
    bg = mix(bg, vec3(0.204, 0.220, 0.196), isoline * 0.45);

    float ring = 1.0 - smoothstep(0.0, 0.003, abs(rad - 0.34));
    bg = mix(bg, vec3(0.471, 0.588, 0.682), ring * 0.30);

    gl_FragColor = vec4(bg, 1.0);
  }
`;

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
        alpha: false,
        powerPreference: 'high-performance',
      });

      const isSoftwareGl = detectSoftwareGl(renderer.getContext());
      const dprCap = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

      renderer.setPixelRatio(dprCap);
      renderer.setSize(width, height, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.setClearColor(0x171916, 1);

      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      mountEl.innerHTML = '';
      mountEl.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
      camera.position.set(0, 0.15, 6.2);

      // Opaque Cyber-Topography Studio Backdrop inside WebGL
      const bgUniforms = {
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(width, height) },
      };
      const bgGeo = register(new THREE.PlaneGeometry(2, 2));
      const bgMat = register(
        new THREE.ShaderMaterial({
          uniforms: bgUniforms,
          vertexShader: HERO_BG_VERTEX,
          fragmentShader: HERO_BG_FRAGMENT,
          depthWrite: false,
          depthTest: false,
        })
      );
      const bgMesh = new THREE.Mesh(bgGeo, bgMat);
      bgMesh.frustumCulled = false;
      bgMesh.renderOrder = -10;
      scene.add(bgMesh);

      pmremGenerator = new THREE.PMREMGenerator(renderer);
      pmremGenerator.compileEquirectangularShader();
      roomEnv = new RoomEnvironment();
      envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;

      const keyLight = new THREE.DirectionalLight(0xcfd6d2, 2.2);
      keyLight.position.set(4, 5, 5);
      scene.add(keyLight);

      const citronRim = new THREE.DirectionalLight(0xc8d76a, 1.8);
      citronRim.position.set(-5, -2, -3);
      scene.add(citronRim);

      const infoFill = new THREE.PointLight(0x7896ae, 1.5, 18);
      infoFill.position.set(-4, 3, 4);
      scene.add(infoFill);

      const rootGroup = new THREE.Group();
      scene.add(rootGroup);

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
        })
      );

      const knotGeo = register(new THREE.TorusKnotGeometry(1.05, 0.24, isSoftwareGl ? 72 : 136, 20, 2, 3));
      const knotMesh = new THREE.Mesh(knotGeo, titaniumMat);
      chromeGroup.add(knotMesh);

      const outerRingGeo = register(new THREE.TorusGeometry(1.88, 0.022, 16, isSoftwareGl ? 64 : 112));
      const outerRingMesh = new THREE.Mesh(outerRingGeo, titaniumMat);
      outerRingMesh.rotation.x = Math.PI * 0.34;
      outerRingMesh.rotation.y = Math.PI * 0.16;
      chromeGroup.add(outerRingMesh);

      const innerRingGeo = register(new THREE.TorusGeometry(1.58, 0.018, 12, isSoftwareGl ? 56 : 96));
      const innerRingMesh = new THREE.Mesh(innerRingGeo, graphiteMat);
      innerRingMesh.rotation.x = -Math.PI * 0.28;
      innerRingMesh.rotation.z = Math.PI * 0.25;
      chromeGroup.add(innerRingMesh);

      const cageGeo = register(new THREE.IcosahedronGeometry(1.75, 1));
      const cageMesh = new THREE.Mesh(cageGeo, wireframeCageMat);
      chromeGroup.add(cageMesh);

      const spindleGeo = register(new THREE.CylinderGeometry(0.018, 0.018, 3.8, 12));
      const spindleMesh = new THREE.Mesh(spindleGeo, graphiteMat);
      chromeGroup.add(spindleMesh);

      const satelliteSpecs = [
        { color: 0xc8d76a, pos: [1.88, 0.18, 0.0], size: 0.1 },
        { color: 0xd85d55, pos: [-1.52, -0.78, 0.72], size: 0.085 },
        { color: 0xd4a05c, pos: [0.45, 1.56, -0.68], size: 0.085 },
        { color: 0x7896ae, pos: [-0.95, 0.98, 1.18], size: 0.08 },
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
          sizeAttenuation: true,
        })
      );

      const particleCloud = new THREE.Points(particleGeo, particleMat);
      rootGroup.add(particleCloud);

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
        bgUniforms.uResolution.value.set(w, h);
        renderer.setSize(w, h, false);
      });
      resizeObserver.observe(mountEl);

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
        bgUniforms.uTime.value = elapsed;

        const isChromeMode = modeRef.current === 'chrome';
        blendChrome += ((isChromeMode ? 1 : 0) - blendChrome) * 0.08;

        const scrollDrift = Math.min(window.scrollY * 0.0008, 0.65);
        if (!isDragging) {
          targetRotY += 0.0022;
        }
        rootGroup.rotation.y += (targetRotY + pointerParallaxX - rootGroup.rotation.y) * 0.06;
        rootGroup.rotation.x +=
          (targetRotX + pointerParallaxY + scrollDrift * 0.3 - rootGroup.rotation.x) * 0.06;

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

        const cloudScale = 1.0 + (1 - blendChrome) * 0.22;
        particleCloud.scale.setScalar(cloudScale);
        particleCloud.rotation.y = -elapsed * 0.08;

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
    <div className={`space-y-3 ${className}`}>
      {/* Unboxed Hairline Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#343832] pb-2.5">
        <div className="font-mono-tabular text-[11px] tracking-[0.06em] text-[#CFD6D2]">
          {activeTelemetry.code}
        </div>
        <div className="flex gap-4 font-mono-tabular text-[11px]" role="tablist" aria-label="3D visualization mode">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'chrome'}
            onClick={() => setViewMode('chrome')}
            className={`pb-0.5 border-b-2 transition-colors cursor-pointer ${
              viewMode === 'chrome'
                ? 'border-[#CFD6D2] text-[#CFD6D2] font-semibold'
                : 'border-transparent text-[#737970] hover:text-[#E8E9E4]'
            }`}
          >
            CHROME ARTIFACT
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'particles'}
            onClick={() => setViewMode('particles')}
            className={`pb-0.5 border-b-2 transition-colors cursor-pointer ${
              viewMode === 'particles'
                ? 'border-[#C8D76A] text-[#C8D76A] font-semibold'
                : 'border-transparent text-[#737970] hover:text-[#E8E9E4]'
            }`}
          >
            PARTICLES
          </button>
        </div>
      </div>

      {/* Opaque WebGL Canvas Stage (Hairline top/bottom rules only, zero enclosed box) */}
      <div className="relative h-[340px] sm:h-[400px] border-t border-b border-[#343832] overflow-hidden">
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

        <div className="pointer-events-none absolute top-3 left-3 font-mono-tabular text-[10px] text-[#737970]">
          AX: 40° · PMREM STUDIO · {prefersReduced ? 'STATIC POSE' : '60FPS'}
        </div>
        <div className="pointer-events-none absolute bottom-3 right-3 font-mono-tabular text-[10px] text-[#CFD6D2]">
          DRAG TO INSPECT CHAIN GEOMETRY
        </div>
      </div>

      {/* Open Unboxed ASCII Telemetry */}
      <div className="space-y-1.5 pt-1">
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
    </div>
  );
}
