import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useReducedMotion } from 'motion/react';
import { TechnicalLabel, TgButton } from '../components/ui';

const PARTICLE_COUNT = 9000;
const GLOBE_RADIUS = 2.05;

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

// Solid Studio-Lit Cyber-Topography Background Shader (Zero black screen, zero blur)
const BACKDROP_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;

const BACKDROP_FRAGMENT = `
  uniform float uTime;
  uniform vec2 uResolution;
  varying vec2 vUv;

  void main() {
    vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
    vec2 p = (vUv - 0.5) * aspect;

    // Solid Studio Lighting Base (#20231F center -> #171916 mid -> #101110 perimeter)
    float rad = length(p);
    vec3 colOuter = vec3(0.0627, 0.0667, 0.0627);   // #101110
    vec3 colMid   = vec3(0.0902, 0.0980, 0.0863);   // #171916
    vec3 colCore  = vec3(0.1450, 0.1600, 0.1380);   // illuminated #20231F+

    vec3 bg = mix(colCore, colMid, smoothstep(0.05, 0.55, rad));
    bg = mix(bg, colOuter, smoothstep(0.48, 1.05, rad));

    // Precision Cyber-Topography Isolines
    float field = sin(p.x * 4.2 + uTime * 0.04) * cos(p.y * 3.8 - uTime * 0.03)
                + 0.45 * sin(rad * 6.5 - p.x * 2.2);
    float contour = abs(fract(field * 4.5) - 0.5);
    float lineMask = 1.0 - smoothstep(0.0, 0.038, contour);
    bg = mix(bg, vec3(0.204, 0.220, 0.196), lineMask * 0.52); // #343832 contour hairlines

    // Concentric Tactical Sector Rings
    float ring1 = 1.0 - smoothstep(0.0, 0.0028, abs(rad - 0.29));
    float ring2 = 1.0 - smoothstep(0.0, 0.0024, abs(rad - 0.44));
    float ring3 = 1.0 - smoothstep(0.0, 0.0020, abs(rad - 0.62));
    bg = mix(bg, vec3(0.471, 0.588, 0.682), ring1 * 0.25); // #7896AE
    bg = mix(bg, vec3(0.812, 0.839, 0.824), ring2 * 0.18); // #CFD6D2
    bg = mix(bg, vec3(0.204, 0.220, 0.196), ring3 * 0.48); // #343832

    // Fine Drafting Grid Axes
    float gridX = 1.0 - smoothstep(0.0, 0.0018, abs(fract(p.x * 4.0) - 0.5));
    float gridY = 1.0 - smoothstep(0.0, 0.0018, abs(fract(p.y * 4.0) - 0.5));
    float grid = max(gridX, gridY);
    bg = mix(bg, vec3(0.204, 0.220, 0.196), grid * 0.24);

    gl_FragColor = vec4(bg, 1.0);
  }
`;

const VERTEX_SHADER = `
  uniform float uTime;
  uniform vec3 uHoverPoint;
  uniform float uHoverStrength;
  uniform vec3 uPulseOrigin;
  uniform float uPulseAge;
  uniform float uBurst;
  uniform float uPixelRatio;

  attribute vec3 aScatterDir;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSeed;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    vec3 normalDir = normalize(position);

    float breathe = sin(uTime * 1.15 + aSeed * 18.0) * 0.022;
    pos += normalDir * breathe;

    // 1. Hover repulsion scatter
    float hoverDist = distance(position, uHoverPoint);
    float hoverMask = (1.0 - smoothstep(0.0, 0.92, hoverDist)) * uHoverStrength;
    float hoverSwirl = sin(uTime * 4.5 + aSeed * 12.0) * 0.12;
    pos += (aScatterDir * 0.85 + normalDir * 0.35 + vec3(hoverSwirl, -hoverSwirl, 0.0)) * hoverMask;

    // 2. Click shockwave scatter pulse
    float pulseWave = 0.0;
    if (uPulseAge > 0.0 && uPulseAge < 1.0) {
      float arcDist = distance(normalDir, normalize(uPulseOrigin));
      float waveFront = uPulseAge * 2.4;
      float band = exp(-pow((arcDist - waveFront) * 4.8, 2.0)) * (1.0 - uPulseAge);
      pulseWave = band;
      pos += (normalDir * 0.65 + aScatterDir * 0.45) * band;
    }

    // 3. Radial scatter burst on entry
    float burstEase = uBurst * uBurst * (1.2 + aSeed * 1.1);
    pos += (aScatterDir * 5.8 + normalDir * 3.4) * burstEase;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float depthScale = clamp(7.2 / max(-mvPosition.z, 1.0), 0.55, 2.2);
    float sizeBoost = 1.0 + hoverMask * 0.55 + pulseWave * 0.65;
    gl_PointSize = aSize * sizeBoost * depthScale * uPixelRatio;

    vec3 highlight = mix(aColor, vec3(0.784, 0.843, 0.416), clamp(hoverMask * 0.65 + pulseWave * 0.75, 0.0, 1.0));
    vColor = highlight;

    float depthFade = smoothstep(-8.5, 2.2, mvPosition.z);
    vAlpha = clamp((0.62 + 0.38 * depthFade) * (1.0 - smoothstep(0.35, 1.0, uBurst)), 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float strength = smoothstep(0.5, 0.08, d);
    gl_FragColor = vec4(vColor, strength * vAlpha);
  }
`;

const THREAT_HUBS = [
  new THREE.Vector3(0.72, 0.48, 0.50).normalize(),
  new THREE.Vector3(-0.68, 0.54, 0.49).normalize(),
  new THREE.Vector3(0.24, 0.62, -0.74).normalize(),
  new THREE.Vector3(-0.42, -0.35, 0.83).normalize(),
  new THREE.Vector3(0.84, -0.22, -0.49).normalize(),
  new THREE.Vector3(-0.82, 0.14, -0.55).normalize(),
  new THREE.Vector3(0.12, -0.78, 0.61).normalize(),
];

export function OpeningGlobePage({ onEnter }) {
  const prefersReduced = useReducedMotion();
  const canvasMountRef = useRef(null);
  const triggerBurstRef = useRef(null);
  const triggerPulseRef = useRef(null);

  const [entering, setEntering] = useState(false);
  const [scatterState, setScatterState] = useState('COHERENT');
  const [coords, setCoords] = useState({ lat: '+24.8', lon: '-041.2' });
  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return undefined;

    let renderer = null;
    let scene = null;
    let camera = null;
    let rafId = null;
    let resizeObserver = null;
    let disposed = false;

    const disposables = [];
    const register = (res) => {
      if (res) disposables.push(res);
      return res;
    };

    try {
      const width = Math.max(mountEl.clientWidth || window.innerWidth, 320);
      const height = Math.max(mountEl.clientHeight || window.innerHeight, 360);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });

      const isSoftwareGl = detectSoftwareGl(renderer.getContext());
      const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setClearColor(0x171916, 1);

      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      mountEl.innerHTML = '';
      mountEl.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
      camera.position.set(0, 0.08, width < 640 ? 7.6 : 5.9);

      // Opaque Studio Cyber-Topography Backdrop Quad
      const bgUniforms = {
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(width, height) },
      };
      const bgGeo = register(new THREE.PlaneGeometry(2, 2));
      const bgMat = register(
        new THREE.ShaderMaterial({
          uniforms: bgUniforms,
          vertexShader: BACKDROP_VERTEX,
          fragmentShader: BACKDROP_FRAGMENT,
          depthWrite: false,
          depthTest: false,
        })
      );
      const bgMesh = new THREE.Mesh(bgGeo, bgMat);
      bgMesh.frustumCulled = false;
      bgMesh.renderOrder = -10;
      scene.add(bgMesh);

      const globeGroup = new THREE.Group();
      scene.add(globeGroup);

      // Solid Matte Globe Core
      const coreGeo = register(new THREE.SphereGeometry(GLOBE_RADIUS * 0.94, 32, 24));
      const coreMat = register(
        new THREE.MeshBasicMaterial({
          color: 0x171916,
        })
      );
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      globeGroup.add(coreMesh);

      // Structural Wireframe Meridians
      const wireGeo = register(new THREE.SphereGeometry(GLOBE_RADIUS * 0.992, 24, 14));
      const wireMat = register(
        new THREE.MeshBasicMaterial({
          color: 0x343832,
          wireframe: true,
        })
      );
      const wireMesh = new THREE.Mesh(wireGeo, wireMat);
      globeGroup.add(wireMesh);

      const eqRingGeo = register(new THREE.TorusGeometry(GLOBE_RADIUS * 1.18, 0.008, 8, 96));
      const eqRingMat = register(
        new THREE.MeshBasicMaterial({
          color: 0x7896ae,
        })
      );
      const eqRing = new THREE.Mesh(eqRingGeo, eqRingMat);
      eqRing.rotation.x = Math.PI * 0.42;
      eqRing.rotation.y = Math.PI * 0.14;
      globeGroup.add(eqRing);

      // 9,000 Particle Buffer Assembly
      const positions = new Float32Array(PARTICLE_COUNT * 3);
      const scatterDirs = new Float32Array(PARTICLE_COUNT * 3);
      const colors = new Float32Array(PARTICLE_COUNT * 3);
      const sizes = new Float32Array(PARTICLE_COUNT);
      const seeds = new Float32Array(PARTICLE_COUNT);

      const colSilver = new THREE.Color(0xcfd6d2);
      const colText = new THREE.Color(0xe8e9e4);
      const colCitron = new THREE.Color(0xc8d76a);
      const colInfo = new THREE.Color(0x7896ae);
      const colAmber = new THREE.Color(0xd4a05c);
      const colCrimson = new THREE.Color(0xd85d55);

      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      const tempVec = new THREE.Vector3();
      const tangentVec = new THREE.Vector3();

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const i3 = i * 3;
        const seed = ((i * 2654435761) >>> 0) / 4294967295;
        seeds[i] = seed;

        let pColor = colSilver;
        let pSize = 1.65 + seed * 1.35;

        if (i < 6800) {
          const y = 1 - (i / (6800 - 1)) * 2;
          const rAtY = Math.sqrt(Math.max(0, 1 - y * y));
          const theta = goldenAngle * i;
          const x = Math.cos(theta) * rAtY;
          const z = Math.sin(theta) * rAtY;

          const wave = Math.sin(x * 4.2 + y * 3.1) * Math.cos(z * 4.5 - y * 2.4) * 0.08;
          const radius = GLOBE_RADIUS * (1.0 + wave);
          tempVec.set(x, y, z).normalize().multiplyScalar(radius);

          if (seed > 0.86) {
            pColor = colCitron;
            pSize += 0.55;
          } else if (seed > 0.64) {
            pColor = colInfo;
          } else if (seed > 0.35) {
            pColor = colSilver;
          } else {
            pColor = colText;
          }
        } else if (i < 7900) {
          const hubIdx = i % THREAT_HUBS.length;
          const hub = THREAT_HUBS[hubIdx];
          const spreadAngle = seed * Math.PI * 2;
          const spreadDist = 0.04 + ((i * 17) % 100) / 450;

          tangentVec.set(-hub.z, hub.y * 0.2, hub.x).normalize();
          const biTangent = new THREE.Vector3().crossVectors(hub, tangentVec).normalize();

          tempVec
            .copy(hub)
            .addScaledVector(tangentVec, Math.cos(spreadAngle) * spreadDist)
            .addScaledVector(biTangent, Math.sin(spreadAngle) * spreadDist)
            .normalize()
            .multiplyScalar(GLOBE_RADIUS * (1.005 + seed * 0.045));

          pColor = hubIdx % 3 === 0 ? colCrimson : hubIdx % 2 === 0 ? colAmber : colCitron;
          pSize = 2.2 + seed * 1.4;
        } else {
          const ringIdx = i % 3;
          const angle = ((i - 7900) / 1100) * Math.PI * 2 * 5.0;
          const ringR = GLOBE_RADIUS * (1.08 + (ringIdx === 1 ? 0.1 : 0.03));

          if (ringIdx === 0) {
            tempVec.set(Math.cos(angle) * ringR, Math.sin(angle * 0.5) * 0.35, Math.sin(angle) * ringR);
            pColor = colCitron;
          } else if (ringIdx === 1) {
            tempVec.set(Math.cos(angle) * ringR, Math.sin(angle) * ringR * 0.85, Math.sin(angle) * 0.55);
            pColor = colInfo;
          } else {
            tempVec.set(Math.sin(angle) * 0.6, Math.cos(angle) * ringR, Math.sin(angle) * ringR * 0.88);
            pColor = colSilver;
          }
          pSize = 1.5 + seed * 1.1;
        }

        positions[i3] = tempVec.x;
        positions[i3 + 1] = tempVec.y;
        positions[i3 + 2] = tempVec.z;

        const swirl = new THREE.Vector3(-tempVec.z, tempVec.y * 0.45, tempVec.x).normalize();
        const dir = tempVec
          .clone()
          .normalize()
          .multiplyScalar(0.82)
          .addScaledVector(swirl, 0.58)
          .normalize();
        scatterDirs[i3] = dir.x;
        scatterDirs[i3 + 1] = dir.y;
        scatterDirs[i3 + 2] = dir.z;

        colors[i3] = pColor.r;
        colors[i3 + 1] = pColor.g;
        colors[i3 + 2] = pColor.b;
        sizes[i] = pSize;
      }

      const geometry = register(new THREE.BufferGeometry());
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('aScatterDir', new THREE.BufferAttribute(scatterDirs, 3));
      geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
      geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
      geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

      const uniforms = {
        uTime: { value: 0 },
        uHoverPoint: { value: new THREE.Vector3(999, 999, 999) },
        uHoverStrength: { value: 0 },
        uPulseOrigin: { value: new THREE.Vector3(0, 0, GLOBE_RADIUS) },
        uPulseAge: { value: 0 },
        uBurst: { value: 0 },
        uPixelRatio: { value: dpr },
      };

      const pointsMaterial = register(
        new THREE.ShaderMaterial({
          uniforms,
          vertexShader: VERTEX_SHADER,
          fragmentShader: FRAGMENT_SHADER,
          transparent: true,
          depthWrite: false,
          blending: THREE.NormalBlending,
        })
      );

      const globePoints = new THREE.Points(geometry, pointsMaterial);
      globeGroup.add(globePoints);

      const hitSphereGeo = register(new THREE.SphereGeometry(GLOBE_RADIUS * 1.12, 24, 18));
      const hitSphereMat = register(new THREE.MeshBasicMaterial({ visible: false }));
      const hitSphere = new THREE.Mesh(hitSphereGeo, hitSphereMat);
      globeGroup.add(hitSphere);

      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();

      let targetHoverStrength = 0;
      let isHovered = false;
      let isDragging = false;
      let dragMoved = false;
      let lastPointerX = 0;
      let lastPointerY = 0;
      let targetRotY = -0.3;
      let targetRotX = 0.16;
      let pulseActive = false;
      let pulseStart = 0;
      let burstActive = false;
      let burstStart = 0;
      let lastHudUpdate = 0;

      const updateRaycast = (clientX, clientY) => {
        const rect = mountEl.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return null;
        pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObject(hitSphere, false);
        if (hits.length > 0) {
          return globeGroup.worldToLocal(hits[0].point.clone());
        }
        return null;
      };

      const firePulseAt = (localOrigin) => {
        if (burstActive) return;
        uniforms.uPulseOrigin.value.copy(localOrigin || new THREE.Vector3(0.4, 0.3, GLOBE_RADIUS));
        pulseActive = true;
        pulseStart = performance.now();
        setScatterState('SHOCKWAVE PULSE');
      };

      triggerPulseRef.current = () => {
        const frontLocal = globeGroup.worldToLocal(new THREE.Vector3(0.2, 0.2, GLOBE_RADIUS));
        firePulseAt(frontLocal);
      };

      triggerBurstRef.current = () => {
        if (burstActive) return;
        if (prefersReduced) {
          onEnter();
          return;
        }
        burstActive = true;
        burstStart = performance.now();
        setEntering(true);
        setScatterState('SCATTER BURST -> ENTRY');
      };

      const onPointerDown = (e) => {
        if (burstActive) return;
        isDragging = true;
        dragMoved = false;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
      };

      const onPointerMove = (e) => {
        if (burstActive) return;
        if (isDragging) {
          const dx = e.clientX - lastPointerX;
          const dy = e.clientY - lastPointerY;
          if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragMoved = true;
          targetRotY += dx * 0.0075;
          targetRotX = THREE.MathUtils.clamp(targetRotX + dy * 0.0065, -0.95, 0.95);
          lastPointerX = e.clientX;
          lastPointerY = e.clientY;
        }

        const localHit = updateRaycast(e.clientX, e.clientY);
        if (localHit) {
          uniforms.uHoverPoint.value.copy(localHit);
          targetHoverStrength = 1.0;
          if (!isHovered) {
            isHovered = true;
            if (!pulseActive) setScatterState('LOCAL SCATTER');
          }
          const now = performance.now();
          if (now - lastHudUpdate > 90) {
            lastHudUpdate = now;
            const n = localHit.clone().normalize();
            const lat = (Math.asin(THREE.MathUtils.clamp(n.y, -1, 1)) * 180) / Math.PI;
            const lon = (Math.atan2(n.x, n.z) * 180) / Math.PI;
            setCoords({
              lat: `${lat >= 0 ? '+' : ''}${lat.toFixed(1)}`,
              lon: `${lon >= 0 ? '+' : ''}${lon.toFixed(1)}`,
            });
          }
        } else {
          targetHoverStrength = 0.0;
          if (isHovered) {
            isHovered = false;
            if (!pulseActive) setScatterState('COHERENT');
          }
        }
      };

      const onPointerUp = (e) => {
        if (isDragging && !dragMoved && !burstActive) {
          const localHit = updateRaycast(e.clientX, e.clientY);
          if (localHit) {
            firePulseAt(localHit);
          }
        }
        isDragging = false;
      };

      mountEl.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);

      resizeObserver = new ResizeObserver((entries) => {
        if (disposed || !renderer || !camera) return;
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(entry.contentRect.width, 300);
        const h = Math.max(entry.contentRect.height, 320);
        camera.aspect = w / h;
        camera.position.z = w < 640 ? 7.6 : 5.9;
        camera.updateProjectionMatrix();
        bgUniforms.uResolution.value.set(w, h);
        renderer.setSize(w, h, false);
      });
      resizeObserver.observe(mountEl);

      if (prefersReduced) {
        globeGroup.rotation.set(0.18, -0.35, 0);
        renderer.render(scene, camera);
        return () => {
          disposed = true;
          mountEl.removeEventListener('pointerdown', onPointerDown);
          window.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('pointerup', onPointerUp);
          if (resizeObserver) resizeObserver.disconnect();
          disposables.forEach((r) => r.dispose?.());
          if (renderer) renderer.dispose();
        };
      }

      const timer = new THREE.Timer();
      timer.connect(document);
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
        uniforms.uTime.value = elapsed;
        bgUniforms.uTime.value = elapsed;

        if (!isDragging && !burstActive) {
          targetRotY += 0.0018;
        }

        globeGroup.rotation.y += (targetRotY - globeGroup.rotation.y) * 0.07;
        globeGroup.rotation.x += (targetRotX - globeGroup.rotation.x) * 0.07;
        eqRing.rotation.z = elapsed * 0.14;

        uniforms.uHoverStrength.value += (targetHoverStrength - uniforms.uHoverStrength.value) * 0.12;

        if (pulseActive) {
          const pProgress = (now - pulseStart) / 920;
          if (pProgress >= 1) {
            pulseActive = false;
            uniforms.uPulseAge.value = 0;
            setScatterState(isHovered ? 'LOCAL SCATTER' : 'COHERENT');
          } else {
            uniforms.uPulseAge.value = pProgress;
          }
        }

        if (burstActive) {
          const bProgress = Math.min(1, (now - burstStart) / 680);
          uniforms.uBurst.value = bProgress;
          coreMesh.visible = bProgress < 0.35;
          wireMesh.visible = bProgress < 0.45;
          eqRing.visible = bProgress < 0.45;
          if (bProgress >= 1) {
            disposed = true;
            cancelAnimationFrame(rafId);
            onEnter();
            return;
          }
        }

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
        if (renderer) renderer.dispose();
      };
    } catch {
      setWebglReady(false);
      return undefined;
    }
  }, [onEnter, prefersReduced]);

  const handleEnterClick = () => {
    if (triggerBurstRef.current && webglReady) {
      triggerBurstRef.current();
    } else {
      onEnter();
    }
  };

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden tg-studio-bg text-[#E8E9E4]">
      {/* Full-Viewport Opaque WebGL Mount with Cyber-Topography Studio Backdrop */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full cursor-crosshair"
        aria-label="Interactive 9,000-particle TRUSTGAP threat intelligence globe"
      />

      {!webglReady && (
        <div className="absolute inset-0 flex items-center justify-center p-6">
          <pre className="tg-ascii-surface text-xs text-[#CFD6D2]">
{`            . - ~ ~ ~ - .
        . '  9,000 NODES  ' .
      /   *   *   *   *   *   \\
     |  *  [THREAT  GLOBE]  *  |
      \\   *   *   *   *   *   /
        ' .  TRUSTGAP HUD . '
            ' - . . . - '`}
          </pre>
        </div>
      )}

      {/* Unboxed Top-Left Hairline Coordinate Telemetry */}
      <div className="pointer-events-none absolute top-5 left-5 z-10 sm:top-7 sm:left-8 font-mono-tabular text-[11px] leading-snug">
        <div className="flex items-center gap-5 border-b border-[#343832] pb-1.5 text-[#CFD6D2]">
          <span>GATE // GLOBE_9000</span>
          <span className="text-[#C8D76A]">{scatterState}</span>
        </div>
        <div className="mt-1.5 space-y-0.5 text-[#A1A59D]">
          <div>PARTICLES : 9,000 VECTORS</div>
          <div>
            SECTOR    : {coords.lat}° LAT · {coords.lon}° LON
          </div>
          <div className="hidden sm:block text-[#737970]">
            HOVER TO SCATTER · CLICK TO PULSE · DRAG TO ORBIT
          </div>
        </div>
      </div>

      {/* Top-Right Solid Pulse Action */}
      <div className="absolute top-5 right-5 z-10 flex items-center gap-3 sm:top-7 sm:right-8">
        <TgButton
          variant="secondary"
          size="sm"
          glyph="::"
          onClick={() => triggerPulseRef.current?.()}
        >
          Pulse Globe
        </TgButton>
      </div>

      {/* Bottom Unboxed Editorial Lockup */}
      <div className="pointer-events-none absolute inset-x-0 bottom-7 z-10 flex flex-col items-center px-5 text-center sm:bottom-10">
        <div className="pointer-events-auto flex flex-col items-center space-y-3.5">
          <TechnicalLabel tone="silver">
            DIGITAL FORENSICS · ATTACK-CHAIN INTELLIGENCE
          </TechnicalLabel>

          <h1 className="font-display text-4xl font-bold tracking-[0.08em] text-[#E8E9E4] sm:text-6xl">
            TRUST<span className="text-[#C8D76A]">GAP</span>
          </h1>

          <p className="max-w-md text-xs leading-relaxed text-[#A1A59D] sm:text-sm">
            9,000 threat-indicator vectors mapping social-engineering lures, lookalike domains,
            and financial payloads.
          </p>

          <div className="pt-1">
            <TgButton
              variant="primary"
              size="lg"
              glyph="->"
              onClick={handleEnterClick}
              disabled={entering}
            >
              {entering ? 'Scattering Topology...' : 'Enter Platform'}
            </TgButton>
          </div>
        </div>
      </div>
    </div>
  );
}
