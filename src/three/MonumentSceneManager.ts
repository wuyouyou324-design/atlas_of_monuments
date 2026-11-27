import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CameraPresetKey, MONUMENT_MAP, MonumentId, TimeOfDay } from '../data/monuments';
import { buildMonumentModel, disposeObject3DTree, MonumentBuildResult } from './buildings';
import { detectSoftwareGl } from './glCapability';
import { createProceduralTextures, TextureBundle } from './textures';

interface AtmosphereConfig {
  skyTop: number;
  skyHorizon: number;
  sunDiscColor: number;
  cloudTint: number;
  starIntensity: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  accentFactor: number;
  exposure: number;
}

const ATMOSPHERES: Record<TimeOfDay, AtmosphereConfig> = {
  dawn: {
    skyTop: 0x2f436b,
    skyHorizon: 0xdfa084,
    sunDiscColor: 0xffd2a8,
    cloudTint: 0xf2baa0,
    starIntensity: 0.1,
    fogColor: 0xc99684,
    fogDensity: 0.0072,
    sunColor: 0xffcaa0,
    sunIntensity: 2.5,
    sunPos: [-26, 10, 18],
    hemiSky: 0xa4bae3,
    hemiGround: 0x5c473e,
    hemiIntensity: 0.78,
    rimColor: 0xa3c4f5,
    rimIntensity: 0.75,
    accentFactor: 0.52,
    exposure: 1.06,
  },
  noon: {
    skyTop: 0x356aa6,
    skyHorizon: 0xc4d8e8,
    sunDiscColor: 0xfff8eb,
    cloudTint: 0xffffff,
    starIntensity: 0.0,
    fogColor: 0xbed2e3,
    fogDensity: 0.0052,
    sunColor: 0xfff6e8,
    sunIntensity: 2.65,
    sunPos: [18, 30, 20],
    hemiSky: 0xd4e8ff,
    hemiGround: 0x695f52,
    hemiIntensity: 0.85,
    rimColor: 0xdeeeff,
    rimIntensity: 0.48,
    accentFactor: 0.0,
    exposure: 0.98,
  },
  golden: {
    skyTop: 0x23304c,
    skyHorizon: 0xe0894f,
    sunDiscColor: 0xffc073,
    cloudTint: 0xf7b07c,
    starIntensity: 0.08,
    fogColor: 0xc47e54,
    fogDensity: 0.0078,
    sunColor: 0xffb76b,
    sunIntensity: 2.65,
    sunPos: [26, 8.5, -16],
    hemiSky: 0x94a8d4,
    hemiGround: 0x5a3e2e,
    hemiIntensity: 0.68,
    rimColor: 0x82abde,
    rimIntensity: 0.72,
    accentFactor: 0.76,
    exposure: 1.04,
  },
  moonlight: {
    skyTop: 0x090e1a,
    skyHorizon: 0x1c2b45,
    sunDiscColor: 0xdbe8ff,
    cloudTint: 0x455a7d,
    starIntensity: 1.0,
    fogColor: 0x172338,
    fogDensity: 0.009,
    sunColor: 0xb2cbf5,
    sunIntensity: 1.65,
    sunPos: [-18, 24, -18],
    hemiSky: 0x4b689c,
    hemiGround: 0x1a1e26,
    hemiIntensity: 0.55,
    rimColor: 0x769cd4,
    rimIntensity: 0.85,
    accentFactor: 1.0,
    exposure: 1.16,
  },
};

// Module-level scratch objects (zero GC in animation loop)
const _scratchColor = new THREE.Color();
const _desiredCamPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _desiredSunPos = new THREE.Vector3();
const _sunDirScratch = new THREE.Vector3();

export class MonumentSceneManager {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: TextureBundle;
  private envMapTexture: THREE.Texture | null = null;
  private isSoftwareGl: boolean;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private skyMat: THREE.ShaderMaterial;
  private skyMesh: THREE.Mesh;
  private fog: THREE.FogExp2;

  private particles: THREE.Points;
  private particleBaseY: Float32Array;

  private currentMonumentId: MonumentId | null = null;
  private currentBuild: MonumentBuildResult | null = null;

  private targetTimeOfDay: TimeOfDay = 'golden';
  private currentAccentFactor = 0.76;
  private targetExplode = 0;
  private currentExplode = 0;

  private isTransitioningCamera = false;
  private autoRotate = true;
  private prefersReducedMotion = false;

  private frameId = 0;
  private disposed = false;
  private timer = new THREE.Timer();
  private onContextLostCallback?: (lost: boolean) => void;

  constructor(
    container: HTMLElement,
    initialMonument: MonumentId,
    initialTime: TimeOfDay,
    onContextLost?: (lost: boolean) => void,
  ) {
    this.container = container;
    this.onContextLostCallback = onContextLost;
    this.isSoftwareGl = detectSoftwareGl();
    this.prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // Renderer setup (guarded for environments with disabled/exhausted WebGL)
    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.disposed = true;
      this.renderer = null as unknown as THREE.WebGLRenderer;
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 320);
      this.controls = null as unknown as OrbitControls;
      this.textures = null as unknown as TextureBundle;
      this.envMapTexture = null as unknown as THREE.Texture;
      this.sunLight = null as unknown as THREE.DirectionalLight;
      this.hemiLight = null as unknown as THREE.HemisphereLight;
      this.rimLight = null as unknown as THREE.DirectionalLight;
      this.skyMat = null as unknown as THREE.ShaderMaterial;
      this.skyMesh = null as unknown as THREE.Mesh;
      this.fog = null as unknown as THREE.FogExp2;
      this.particles = null as unknown as THREE.Points;
      this.particleBaseY = new Float32Array(0);
      this.onContextLostCallback?.(true);
      return;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = ATMOSPHERES[initialTime].exposure;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    // Scene & Studio PMREM Environment (hardware GPUs; software WebGL uses Hemisphere + Rim lights)
    this.scene = new THREE.Scene();
    if (!this.isSoftwareGl) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envMapTexture = pmrem.fromScene(roomEnv, 0.04).texture;
      this.scene.environment = this.envMapTexture;
      roomEnv.dispose();
      pmrem.dispose();
    }

    const initAtm = ATMOSPHERES[initialTime];
    this.targetTimeOfDay = initialTime;
    this.currentAccentFactor = initAtm.accentFactor;

    this.fog = new THREE.FogExp2(initAtm.fogColor, initAtm.fogDensity);
    this.scene.fog = this.fog;

    // Atmospheric Scattering Sky Dome with Sun Disc, Mie Glow, Procedural Clouds & Stars
    const initSunDir = new THREE.Vector3(...initAtm.sunPos).normalize();
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(initAtm.skyTop) },
        bottomColor: { value: new THREE.Color(initAtm.skyHorizon) },
        sunDiscColor: { value: new THREE.Color(initAtm.sunDiscColor) },
        cloudTint: { value: new THREE.Color(initAtm.cloudTint) },
        sunDirection: { value: initSunDir },
        starIntensity: { value: initAtm.starIntensity },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform vec3 sunDiscColor;
        uniform vec3 cloudTint;
        uniform vec3 sunDirection;
        uniform float starIntensity;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 sky = mix(bottomColor, topColor, pow(h, 0.55));

          // Mie solar scattering halo & crisp sun/moon disc
          float sunDot = max(dot(dir, normalize(sunDirection)), 0.0);
          float halo = pow(sunDot, 7.0) * 0.36 + pow(sunDot, 48.0) * 0.45;
          float disc = smoothstep(0.9985, 0.9996, sunDot) * 1.1;
          sky += sunDiscColor * (halo + disc);

          // Soft high-altitude cirrus clouds above horizon
          if (dir.y > 0.04) {
            vec2 cloudUv = dir.xz / (dir.y + 0.18) * 1.35 + vec2(uTime * 0.008, uTime * 0.003);
            float c = fbm(cloudUv);
            float cloudMask = smoothstep(0.52, 0.84, c) * smoothstep(0.04, 0.25, dir.y) * 0.38;
            sky = mix(sky, cloudTint, cloudMask);
          }

          // Subtle stars during moonlight
          if (starIntensity > 0.01 && dir.y > 0.06) {
            vec2 starCell = floor(dir.xz / (dir.y + 0.3) * 160.0);
            float s = hash(starCell);
            if (s > 0.994) {
              float twinkle = 0.65 + 0.35 * sin(uTime * 2.2 + s * 80.0);
              sky += vec3(0.85, 0.9, 1.0) * starIntensity * twinkle * smoothstep(0.06, 0.35, dir.y);
            }
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 24), this.skyMat);
    this.scene.add(this.skyMesh);

    // Camera & OrbitControls
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 320);
    const heroCam = MONUMENT_MAP[initialMonument].cameras.hero;
    this.camera.position.set(...heroCam.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...heroCam.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 44;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minPolarAngle = 0.1;
    this.controls.autoRotate = !this.isSoftwareGl && !this.prefersReducedMotion;
    this.controls.autoRotateSpeed = 0.38;

    this.controls.addEventListener('start', () => {
      this.isTransitioningCamera = false;
    });

    // 3-Point Studio/Outdoor Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(
      initAtm.hemiSky,
      initAtm.hemiGround,
      initAtm.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(initAtm.sunColor, initAtm.sunIntensity);
    this.sunLight.position.set(...initAtm.sunPos);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 85;
    const d = 18;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(initAtm.rimColor, initAtm.rimIntensity);
    this.rimLight.position.set(-20, 14, -22);
    this.scene.add(this.rimLight);

    // Subtle Atmospheric Dust / Breeze Motes
    const moteCount = 120;
    const motePositions = new Float32Array(moteCount * 3);
    this.particleBaseY = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      const ang = (i / moteCount) * Math.PI * 2 * 5;
      const rad = 5 + ((i * 19) % 100) / 100 * 12;
      const y = 0.8 + ((i * 43) % 100) / 100 * 12;
      motePositions[i * 3] = Math.cos(ang) * rad;
      motePositions[i * 3 + 1] = y;
      motePositions[i * 3 + 2] = Math.sin(ang) * rad;
      this.particleBaseY[i] = y;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xf7ead4,
      size: 0.075,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    this.particles = new THREE.Points(moteGeo, moteMat);
    this.scene.add(this.particles);

    // Procedural Textures
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Build initial monument
    this.setMonument(initialMonument, true);

    // Post-processing composer on hardware GPUs (subtle filmic bloom + ACES output)
    if (!this.isSoftwareGl) {
      try {
        this.composer = new EffectComposer(this.renderer);
        this.composer.setSize(width, height);
        this.composer.addPass(new RenderPass(this.scene, this.camera));
        this.bloomPass = new UnrealBloomPass(
          new THREE.Vector2(width, height),
          0.16,
          0.45,
          1.04,
        );
        this.composer.addPass(this.bloomPass);
        this.composer.addPass(new OutputPass());
        this.renderer.compile(this.scene, this.camera);
      } catch {
        this.composer?.dispose();
        this.composer = null;
        this.bloomPass = null;
      }
    }

    window.addEventListener('resize', this.handleResize);
    this.startLoop();
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.onContextLostCallback?.(true);
  };

  private handleContextRestored = (): void => {
    this.onContextLostCallback?.(false);
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
  };

  public setMonument(id: MonumentId, instantCamera = false): void {
    if (this.disposed || !this.textures) return;
    if (this.currentMonumentId === id && this.currentBuild) return;

    if (this.currentBuild) {
      this.scene.remove(this.currentBuild.group);
      disposeObject3DTree(this.currentBuild.group);
      this.currentBuild = null;
    }

    this.currentMonumentId = id;
    this.currentBuild = buildMonumentModel(id, this.textures);
    this.scene.add(this.currentBuild.group);

    this.applyExplodeAndLighting(0);

    const spec = MONUMENT_MAP[id];
    const hero = spec.cameras.hero;
    _desiredCamPos.set(...hero.position);
    _desiredTarget.set(...hero.target);

    if (instantCamera) {
      this.camera.position.copy(_desiredCamPos);
      this.controls.target.copy(_desiredTarget);
      this.controls.update();
      this.isTransitioningCamera = false;
    } else {
      this.isTransitioningCamera = true;
    }
  }

  public setCameraPreset(preset: CameraPresetKey): void {
    if (!this.currentMonumentId) return;
    const cam = MONUMENT_MAP[this.currentMonumentId].cameras[preset];
    _desiredCamPos.set(...cam.position);
    _desiredTarget.set(...cam.target);
    this.isTransitioningCamera = true;
  }

  public setTimeOfDay(tod: TimeOfDay): void {
    this.targetTimeOfDay = tod;
  }

  public setExplodeAmount(amount: number): void {
    this.targetExplode = THREE.MathUtils.clamp(amount, 0, 1);
  }

  public setAutoRotate(enabled: boolean): void {
    this.autoRotate = enabled;
    if (!this.controls) return;
    this.controls.autoRotate = enabled && !this.isSoftwareGl && !this.prefersReducedMotion;
  }

  private applyExplodeAndLighting(elapsed: number): void {
    if (!this.currentBuild) return;

    for (let i = 0; i < this.currentBuild.explodeEntries.length; i++) {
      const entry = this.currentBuild.explodeEntries[i];
      entry.object.position.y = entry.baseY + entry.offsetY * this.currentExplode;
    }

    for (let i = 0; i < this.currentBuild.emissiveAccents.length; i++) {
      const item = this.currentBuild.emissiveAccents[i];
      item.material.emissiveIntensity = item.maxIntensity * this.currentAccentFactor;
    }
    for (let i = 0; i < this.currentBuild.pointLights.length; i++) {
      const pl = this.currentBuild.pointLights[i];
      pl.intensity = 4.5 * this.currentAccentFactor;
    }

    for (let i = 0; i < this.currentBuild.waterMeshes.length; i++) {
      const wm = this.currentBuild.waterMeshes[i];
      if (wm.material.userData.shader) {
        wm.material.userData.shader.uniforms.uTime.value = elapsed;
      }
    }
  }

  private startLoop(): void {
    const afterDraw = (cb: () => void) => {
      const idleDelayMs = this.isTransitioningCamera ? 120 : 450;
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
          this.frameId = window.setTimeout(poll, 8);
        } else {
          gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, idleDelayMs);
        }
      };
      this.frameId = window.setTimeout(poll, 8);
    };

    const tick = () => {
      if (this.disposed) return;
      this.timer.update();
      const dt = Math.min(this.timer.getDelta(), 0.1);
      const elapsed = this.timer.getElapsed();

      // 1. Smoothly damp atmosphere colors, sky sun/clouds/stars & lighting
      const atm = ATMOSPHERES[this.targetTimeOfDay];
      const dampLambda = this.isSoftwareGl ? 60 : 3.2;
      const alpha = this.isSoftwareGl ? 1 : 1 - Math.exp(-dampLambda * dt);

      _scratchColor.setHex(atm.skyTop);
      this.skyMat.uniforms.topColor.value.lerp(_scratchColor, alpha);

      _scratchColor.setHex(atm.skyHorizon);
      this.skyMat.uniforms.bottomColor.value.lerp(_scratchColor, alpha);

      _scratchColor.setHex(atm.sunDiscColor);
      this.skyMat.uniforms.sunDiscColor.value.lerp(_scratchColor, alpha);

      _scratchColor.setHex(atm.cloudTint);
      this.skyMat.uniforms.cloudTint.value.lerp(_scratchColor, alpha);

      this.skyMat.uniforms.starIntensity.value = THREE.MathUtils.damp(
        this.skyMat.uniforms.starIntensity.value,
        atm.starIntensity,
        dampLambda,
        dt,
      );
      this.skyMat.uniforms.uTime.value = elapsed;

      _scratchColor.setHex(atm.fogColor);
      this.fog.color.lerp(_scratchColor, alpha);
      this.fog.density = THREE.MathUtils.damp(this.fog.density, atm.fogDensity, dampLambda, dt);

      _scratchColor.setHex(atm.sunColor);
      this.sunLight.color.lerp(_scratchColor, alpha);
      this.sunLight.intensity = THREE.MathUtils.damp(
        this.sunLight.intensity,
        atm.sunIntensity,
        dampLambda,
        dt,
      );
      _desiredSunPos.set(...atm.sunPos);
      this.sunLight.position.lerp(_desiredSunPos, alpha);
      _sunDirScratch.copy(this.sunLight.position).normalize();
      this.skyMat.uniforms.sunDirection.value.copy(_sunDirScratch);

      _scratchColor.setHex(atm.hemiSky);
      this.hemiLight.color.lerp(_scratchColor, alpha);
      _scratchColor.setHex(atm.hemiGround);
      this.hemiLight.groundColor.lerp(_scratchColor, alpha);
      this.hemiLight.intensity = THREE.MathUtils.damp(
        this.hemiLight.intensity,
        atm.hemiIntensity,
        dampLambda,
        dt,
      );

      _scratchColor.setHex(atm.rimColor);
      this.rimLight.color.lerp(_scratchColor, alpha);
      this.rimLight.intensity = THREE.MathUtils.damp(
        this.rimLight.intensity,
        atm.rimIntensity,
        dampLambda,
        dt,
      );

      this.renderer.toneMappingExposure = THREE.MathUtils.damp(
        this.renderer.toneMappingExposure,
        atm.exposure,
        dampLambda,
        dt,
      );

      this.currentAccentFactor = THREE.MathUtils.damp(
        this.currentAccentFactor,
        atm.accentFactor,
        dampLambda,
        dt,
      );

      // 2. Smoothly damp exploded view separation & animated water ripples
      this.currentExplode = THREE.MathUtils.damp(this.currentExplode, this.targetExplode, dampLambda, dt);
      this.applyExplodeAndLighting(elapsed);

      // 3. Smoothly damp camera preset transitions
      if (this.isTransitioningCamera) {
        const camAlpha = this.isSoftwareGl ? 1 : 1 - Math.exp(-5.0 * dt);
        this.camera.position.lerp(_desiredCamPos, camAlpha);
        this.controls.target.lerp(_desiredTarget, camAlpha);
        if (
          this.isSoftwareGl ||
          (this.camera.position.distanceToSquared(_desiredCamPos) < 0.002 &&
            this.controls.target.distanceToSquared(_desiredTarget) < 0.002)
        ) {
          this.camera.position.copy(_desiredCamPos);
          this.controls.target.copy(_desiredTarget);
          this.isTransitioningCamera = false;
        }
      }

      // 4. Gentle atmospheric breeze motes
      if (!this.prefersReducedMotion) {
        const posAttr = this.particles.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < this.particleBaseY.length; i++) {
          posAttr.setY(i, this.particleBaseY[i] + Math.sin(elapsed * 0.65 + i * 0.7) * 0.28);
        }
        posAttr.needsUpdate = true;
        this.particles.rotation.y = elapsed * 0.015;
      }

      this.controls.autoRotate =
        this.autoRotate &&
        !this.isSoftwareGl &&
        !this.prefersReducedMotion &&
        !this.isTransitioningCamera;
      this.controls.update();

      if (this.composer && !this.isSoftwareGl) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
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

    this.controls?.dispose();
    if (this.currentBuild) {
      disposeObject3DTree(this.currentBuild.group);
    }
    this.skyMesh?.geometry.dispose();
    this.skyMat?.dispose();
    this.particles?.geometry.dispose();
    (this.particles?.material as THREE.Material | undefined)?.dispose();
    this.envMapTexture?.dispose();
    this.textures?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
