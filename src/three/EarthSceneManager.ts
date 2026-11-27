import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  MONUMENT_MAP,
  MONUMENTS,
  MonumentContinent,
  MonumentId,
} from '../data/monuments';
import { createEarthTextures, EarthTextures, latLonToVector3 } from './earthMap';
import { detectSoftwareGl } from './glCapability';

const GLOBE_RADIUS = 4.2;
const CLOUD_RADIUS = 4.26;
const ATMO_RADIUS = 4.52;

const _scratchPos = new THREE.Vector3();
const _scratchTip = new THREE.Vector3();
const _scratchNormal = new THREE.Vector3();
const _scratchUp = new THREE.Vector3(0, 1, 0);
const _scratchCamPos = new THREE.Vector3();
const _scratchCamDir = new THREE.Vector3();
const _scratchProj = new THREE.Vector3();
const _scratchQuat = new THREE.Quaternion();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();

interface PinEntry {
  id: MonumentId;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  stemMesh: THREE.Mesh;
  beaconMesh: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
  surfacePos: THREE.Vector3;
  normal: THREE.Vector3;
  baseStemHeight: number;
  matched: boolean;
}

export interface EarthSceneCallbacks {
  onSelectPin: (id: MonumentId) => void;
  onActivatePin: (id: MonumentId) => void;
  onHoverPin: (id: MonumentId | null) => void;
  onContextLost?: (lost: boolean) => void;
}

export class EarthSceneManager {
  private container: HTMLElement;
  private callbacks: EarthSceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private earthTextures: EarthTextures;
  private isSoftwareGl: boolean;
  private prefersReducedMotion: boolean;

  private earthMesh: THREE.Mesh;
  private cloudMesh: THREE.Mesh;
  private atmoMesh: THREE.Mesh;
  private starPoints: THREE.Points;
  private arcLines: THREE.Line[] = [];

  private pins = new Map<MonumentId, PinEntry>();
  private hitMeshes: THREE.Object3D[] = [];
  private labelElements = new Map<MonumentId, HTMLElement>();

  private activeMonumentId: MonumentId;
  private hoveredMonumentId: MonumentId | null = null;
  private autoRotate = false;
  private isTransitioning = false;
  private desiredCamDir = new THREE.Vector3();
  private desiredCamDist = 11.4;

  private pointerDownPos = { x: 0, y: 0 };
  private frameId = 0;
  private disposed = false;
  private timer = new THREE.Timer();

  constructor(
    container: HTMLElement,
    initialMonument: MonumentId,
    callbacks: EarthSceneCallbacks,
  ) {
    this.container = container;
    this.activeMonumentId = initialMonument;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();
    this.prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.disposed = true;
      this.renderer = null as unknown as THREE.WebGLRenderer;
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(40, width / height, 0.2, 220);
      this.controls = null as unknown as OrbitControls;
      this.earthTextures = null as unknown as EarthTextures;
      this.earthMesh = null as unknown as THREE.Mesh;
      this.cloudMesh = null as unknown as THREE.Mesh;
      this.atmoMesh = null as unknown as THREE.Mesh;
      this.starPoints = null as unknown as THREE.Points;
      this.callbacks.onContextLost?.(true);
      return;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(width, height);
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070a10);

    // Camera & OrbitControls
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.2, 220);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = false;
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 6.6;
    this.controls.maxDistance = 18.5;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.85;
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 0.35;
    this.controls.addEventListener('start', () => {
      this.isTransitioning = false;
    });

    // Space Lighting Rig (Solar key + gentle Earthshine fill + limb rim)
    const ambient = new THREE.AmbientLight(0x8aa4cc, 0.35);
    this.scene.add(ambient);
    const hemi = new THREE.HemisphereLight(0x88b0e6, 0x162238, 0.65);
    this.scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xfff3de, 2.5);
    sunLight.position.set(14, 9, 14);
    this.scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x5b91db, 0.9);
    rimLight.position.set(-14, -4, -12);
    this.scene.add(rimLight);

    // 3D Starfield Backdrop
    const starCount = 900;
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const u = (((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1;
      const v = (((Math.sin(i * 78.233) * 23421.631) % 1) + 1) % 1;
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = 46 + (i % 7) * 4;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const tint = i % 5 === 0 ? 0.85 : 1.0;
      starColors[i * 3] = tint;
      starColors[i * 3 + 1] = 0.94;
      starColors[i * 3 + 2] = i % 3 === 0 ? 1.0 : 0.88;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    this.starPoints = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        size: 0.22,
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    this.scene.add(this.starPoints);

    // Procedural Earth Globe
    this.earthTextures = createEarthTextures(
      this.renderer.capabilities.getMaxAnisotropy(),
      this.isSoftwareGl,
    );
    const earthSegW = this.isSoftwareGl ? 40 : 64;
    const earthSegH = this.isSoftwareGl ? 28 : 48;
    const earthGeo = new THREE.SphereGeometry(GLOBE_RADIUS, earthSegW, earthSegH);
    const earthMat = new THREE.MeshStandardMaterial({
      map: this.earthTextures.albedoMap,
      bumpMap: this.earthTextures.bumpMap,
      bumpScale: 0.055,
      roughnessMap: this.earthTextures.roughnessMap,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.06,
    });
    this.earthMesh = new THREE.Mesh(earthGeo, earthMat);
    this.scene.add(this.earthMesh);

    // Cloud Shell
    const cloudGeo = new THREE.SphereGeometry(
      CLOUD_RADIUS,
      this.isSoftwareGl ? 32 : 48,
      this.isSoftwareGl ? 24 : 36,
    );
    const cloudMat = new THREE.MeshStandardMaterial({
      map: this.earthTextures.cloudMap,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      roughness: 0.95,
      envMapIntensity: 0.05,
    });
    this.cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    this.scene.add(this.cloudMesh);

    // Rayleigh Atmospheric Limb Glow
    const atmoGeo = new THREE.SphereGeometry(ATMO_RADIUS, 48, 36);
    const atmoMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPos = viewMatrix * wp;
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(clamp(0.72 + dot(vNormal, vViewDir), 0.0, 1.0), 3.4);
          gl_FragColor = vec4(0.32, 0.62, 0.96, 1.0) * rim * 0.65;
        }
      `,
    });
    this.atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    this.scene.add(this.atmoMesh);

    // Great-Circle Geodesic Connection Arcs + 3D Landmark Pins
    this.buildMonumentNetwork();

    // Point camera directly toward initial monument
    this.focusMonument(initialMonument, true);

    window.addEventListener('resize', this.handleResize);
    this.startLoop();
  }

  private buildMonumentNetwork(): void {
    // Subtle great-circle arcs linking monuments along global corridors
    const pairs: Array<[MonumentId, MonumentId]> = [
      ['eiffel-tower', 'colosseum'],
      ['colosseum', 'parthenon'],
      ['parthenon', 'taj-mahal'],
      ['taj-mahal', 'horyuji-pagoda'],
      ['horyuji-pagoda', 'sydney-opera-house'],
    ];

    pairs.forEach(([aId, bId]) => {
      const a = MONUMENT_MAP[aId];
      const b = MONUMENT_MAP[bId];
      const vA = latLonToVector3(a.lat, a.lon, GLOBE_RADIUS + 0.03);
      const vB = latLonToVector3(b.lat, b.lon, GLOBE_RADIUS + 0.03);
      const steps = 44;
      const pts: THREE.Vector3[] = [];
      const angle = vA.angleTo(vB);
      const maxLift = 0.25 + (angle / Math.PI) * 0.7;

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const p = new THREE.Vector3().lerpVectors(vA, vB, t).normalize();
        const lift = Math.sin(t * Math.PI) * maxLift;
        p.multiplyScalar(GLOBE_RADIUS + 0.03 + lift);
        pts.push(p);
      }

      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: 0xe2a856,
        transparent: true,
        opacity: 0.26,
      });
      const line = new THREE.Line(geo, mat);
      this.scene.add(line);
      this.arcLines.push(line);
    });

    // 3-Part Landmark Pins (Surface Ring + Tapered Mast + Emissive Beacon + Hit Proxy)
    const ringGeo = new THREE.TorusGeometry(0.11, 0.018, 10, 24);
    ringGeo.rotateX(Math.PI / 2);
    const stemGeo = new THREE.CylinderGeometry(0.014, 0.024, 1, 10);
    stemGeo.translate(0, 0.5, 0);
    const beaconGeo = new THREE.SphereGeometry(0.085, 16, 12);
    const hitGeo = new THREE.SphereGeometry(0.32, 10, 10);

    MONUMENTS.forEach((m) => {
      const surfacePos = latLonToVector3(m.lat, m.lon, GLOBE_RADIUS + 0.01);
      const normal = surfacePos.clone().normalize();

      const group = new THREE.Group();
      group.position.copy(surfacePos);
      _scratchQuat.setFromUnitVectors(_scratchUp, normal);
      group.quaternion.copy(_scratchQuat);

      const accent = new THREE.Color(m.accentHex);

      const ringMat = new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 0.35,
        roughness: 0.32,
        metalness: 0.65,
        transparent: true,
        opacity: 0.92,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      group.add(ringMesh);

      const stemMesh = new THREE.Mesh(stemGeo, ringMat);
      const baseStemHeight = 0.28;
      stemMesh.scale.y = baseStemHeight;
      group.add(stemMesh);

      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0xfff5e0,
        emissive: accent,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.15,
        transparent: true,
        opacity: 1,
      });
      const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
      beaconMesh.position.y = baseStemHeight + 0.05;
      group.add(beaconMesh);

      const hitMesh = new THREE.Mesh(
        hitGeo,
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitMesh.position.y = baseStemHeight * 0.7;
      hitMesh.userData.monumentId = m.id;
      group.add(hitMesh);

      this.scene.add(group);
      this.hitMeshes.push(hitMesh);
      this.pins.set(m.id, {
        id: m.id,
        group,
        hitMesh,
        ringMesh,
        stemMesh,
        beaconMesh,
        beaconMat,
        ringMat,
        surfacePos,
        normal,
        baseStemHeight,
        matched: true,
      });
    });
  }

  public setLabelElement(id: MonumentId, el: HTMLElement | null): void {
    if (el) {
      this.labelElements.set(id, el);
      if (!this.disposed && this.camera) {
        this.updatePinsAndLabels(0, this.timer.getElapsed());
      }
    } else {
      this.labelElements.delete(id);
    }
  }

  public setActiveMonument(id: MonumentId): void {
    this.activeMonumentId = id;
  }

  public setHoveredMonument(id: MonumentId | null): void {
    this.hoveredMonumentId = id;
  }

  public setFilter(continent: MonumentContinent | 'All', query: string): void {
    const q = query.trim().toLowerCase();
    MONUMENTS.forEach((m) => {
      const pin = this.pins.get(m.id);
      if (!pin) return;
      const matchesContinent = continent === 'All' || m.continent === continent;
      const matchesQuery =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.nativeTitle.toLowerCase().includes(q) ||
        m.city.toLowerCase().includes(q) ||
        m.country.toLowerCase().includes(q) ||
        m.style.toLowerCase().includes(q) ||
        m.primaryMaterial.toLowerCase().includes(q);
      pin.matched = matchesContinent && matchesQuery;
    });
    if (!this.disposed && this.camera) {
      this.updatePinsAndLabels(0, this.timer.getElapsed());
    }
  }

  public focusMonument(id: MonumentId, instant = false): void {
    this.activeMonumentId = id;
    if (!this.camera || !this.controls) return;
    const spec = MONUMENT_MAP[id];
    latLonToVector3(spec.lat, spec.lon, 1, this.desiredCamDir).normalize();
    const currentDist = this.camera.position.length();
    this.desiredCamDist =
      currentDist > 6.5 && currentDist < 17 ? Math.min(currentDist, 11.8) : 11.4;

    if (instant) {
      this.camera.position.copy(this.desiredCamDir).multiplyScalar(this.desiredCamDist);
      this.controls.target.set(0, 0, 0);
      this.controls.update();
      this.isTransitioning = false;
      this.updatePinsAndLabels(0, this.timer.getElapsed());
    } else {
      this.isTransitioning = true;
    }
  }

  public setAutoRotate(enabled: boolean): void {
    this.autoRotate = enabled;
    if (!this.controls) return;
    this.controls.autoRotate =
      enabled && !this.isSoftwareGl && !this.prefersReducedMotion && !this.isTransitioning;
  }

  private pickMonumentFromEvent(e: PointerEvent): MonumentId | null {
    if (!this.renderer) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointerNdc, this.camera);
    const hits = _raycaster.intersectObjects(this.hitMeshes, false);
    if (hits.length === 0) return null;

    // Ignore backside hits beyond globe horizon and filtered-out pins
    _scratchCamDir.copy(this.camera.position).normalize();
    for (let i = 0; i < hits.length; i++) {
      const id = hits[i].object.userData.monumentId as MonumentId | undefined;
      if (!id) continue;
      const pin = this.pins.get(id);
      if (
        pin &&
        (pin.matched || pin.id === this.activeMonumentId) &&
        pin.normal.dot(_scratchCamDir) > 0.08
      ) {
        return id;
      }
    }
    return null;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const picked = this.pickMonumentFromEvent(e);
    if (picked !== this.hoveredMonumentId) {
      this.hoveredMonumentId = picked;
      this.renderer.domElement.style.cursor = picked ? 'pointer' : 'grab';
      this.callbacks.onHoverPin(picked);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 36) return; // Dragged globe, not a pin click

    const picked = this.pickMonumentFromEvent(e);
    if (!picked) return;

    if (picked === this.activeMonumentId) {
      this.callbacks.onActivatePin(picked);
    } else {
      this.focusMonument(picked, false);
      this.callbacks.onSelectPin(picked);
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost?.(true);
  };

  private handleContextRestored = (): void => {
    this.callbacks.onContextLost?.(false);
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private updatePinsAndLabels(dt: number, elapsed: number): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    _scratchCamDir.copy(this.camera.position).normalize();

    this.pins.forEach((pin) => {
      const isActive = pin.id === this.activeMonumentId;
      const isHovered = pin.id === this.hoveredMonumentId;
      const emphasized = isActive || isHovered;

      const targetStem = emphasized ? 0.44 : pin.matched ? 0.28 : 0.14;
      pin.stemMesh.scale.y = THREE.MathUtils.damp(pin.stemMesh.scale.y, targetStem, 8, dt);
      const pulse = emphasized ? 1 + Math.sin(elapsed * 3.2) * 0.08 : 1;
      const beaconScale = (emphasized ? 1.45 : pin.matched ? 1.0 : 0.6) * pulse;
      pin.beaconMesh.scale.setScalar(beaconScale);
      pin.beaconMesh.position.y = pin.stemMesh.scale.y + 0.05;

      pin.ringMesh.scale.setScalar(emphasized ? 1.4 : pin.matched ? 1.0 : 0.65);

      const targetEmissive = isActive ? 1.9 : isHovered ? 1.5 : pin.matched ? 0.85 : 0.15;
      pin.beaconMat.emissiveIntensity = THREE.MathUtils.damp(
        pin.beaconMat.emissiveIntensity,
        targetEmissive,
        8,
        dt,
      );
      pin.beaconMat.opacity = pin.matched || emphasized ? 1.0 : 0.35;
      pin.ringMat.opacity = pin.matched || emphasized ? 0.92 : 0.28;

      // Project tip position to HTML label overlay
      const el = this.labelElements.get(pin.id);
      if (!el) return;

      const facingDot = pin.normal.dot(_scratchCamDir);
      const visible = facingDot > 0.12 && (pin.matched || emphasized);

      if (!visible) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }

      _scratchTip
        .copy(pin.normal)
        .multiplyScalar(GLOBE_RADIUS + pin.stemMesh.scale.y + 0.18);
      _scratchProj.copy(_scratchTip).project(this.camera);

      const px = (_scratchProj.x * 0.5 + 0.5) * width;
      const py = (-_scratchProj.y * 0.5 + 0.5) * height;
      const edgeFade = THREE.MathUtils.smoothstep(facingDot, 0.12, 0.35);

      el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -100%)`;
      el.style.opacity = `${edgeFade.toFixed(2)}`;
      el.style.pointerEvents = 'auto';
    });
  }

  private startLoop(): void {
    const afterDraw = (cb: () => void) => {
      const idleDelayMs = this.isTransitioning || this.autoRotate ? 85 : 320;
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = typeof gl.fenceSync === 'function'
        ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
        : null;
      gl.flush();
      if (!sync) {
        this.frameId = window.setTimeout(cb, idleDelayMs);
        return;
      }
      let attempts = 0;
      const poll = () => {
        if (this.disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED && attempts++ < 24) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, idleDelayMs);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed) return;
      this.timer.update();
      const dt = Math.min(this.timer.getDelta(), 0.1);
      const elapsed = this.timer.getElapsed();

      if (!this.prefersReducedMotion) {
        this.cloudMesh.rotation.y = elapsed * 0.008;
        this.starPoints.rotation.y = -elapsed * 0.004;
      }

      if (this.isTransitioning) {
        // Spherically rotate camera direction toward target landmark
        const curDist = this.camera.position.length();
        const nextDist = THREE.MathUtils.damp(curDist, this.desiredCamDist, 5.5, dt);
        _scratchPos.copy(this.camera.position).normalize();
        const slerpAlpha = 1 - Math.exp(-5.5 * dt);
        _scratchPos.lerp(this.desiredCamDir, slerpAlpha).normalize();
        _scratchCamPos.copy(_scratchPos).multiplyScalar(nextDist);
        this.camera.position.copy(_scratchCamPos);

        if (_scratchPos.angleTo(this.desiredCamDir) < 0.006 && Math.abs(nextDist - this.desiredCamDist) < 0.05) {
          this.camera.position.copy(this.desiredCamDir).multiplyScalar(this.desiredCamDist);
          this.isTransitioning = false;
        }
      }

      this.controls.autoRotate =
        this.autoRotate &&
        !this.isSoftwareGl &&
        !this.prefersReducedMotion &&
        !this.isTransitioning;
      this.controls.update();

      this.updatePinsAndLabels(dt, elapsed);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.updatePinsAndLabels(0.016, 0);
      this.renderer.render(this.scene, this.camera);
      afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.timer.dispose();

    if (!this.renderer) return;

    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);

    this.controls?.dispose();
    this.earthMesh?.geometry.dispose();
    (this.earthMesh?.material as THREE.Material | undefined)?.dispose();
    this.cloudMesh?.geometry.dispose();
    (this.cloudMesh?.material as THREE.Material | undefined)?.dispose();
    this.atmoMesh?.geometry.dispose();
    (this.atmoMesh?.material as THREE.Material | undefined)?.dispose();
    this.starPoints?.geometry.dispose();
    (this.starPoints?.material as THREE.Material | undefined)?.dispose();
    this.arcLines.forEach((l) => {
      l.geometry.dispose();
      (l.material as THREE.Material).dispose();
    });
    this.pins.forEach((p) => {
      p.ringMesh.geometry.dispose();
      p.stemMesh.geometry.dispose();
      p.beaconMesh.geometry.dispose();
      p.hitMesh.geometry.dispose();
      p.ringMat.dispose();
      p.beaconMat.dispose();
      (p.hitMesh.material as THREE.Material).dispose();
    });
    this.earthTextures?.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
