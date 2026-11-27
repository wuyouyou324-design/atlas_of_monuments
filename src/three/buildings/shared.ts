import * as THREE from 'three';
import { TextureBundle } from '../textures';

export interface ExplodeEntry {
  object: THREE.Object3D;
  baseY: number;
  offsetY: number;
}

export interface EmissiveAccent {
  material: THREE.MeshStandardMaterial;
  maxIntensity: number;
}

export interface AnimatedWater {
  material: THREE.MeshPhysicalMaterial;
  mesh: THREE.Mesh;
  baseY: number;
}

export interface MonumentBuildResult {
  group: THREE.Group;
  explodeEntries: ExplodeEntry[];
  emissiveAccents: EmissiveAccent[];
  pointLights: THREE.PointLight[];
  waterMeshes: AnimatedWater[];
}

export function registerExplode(
  entries: ExplodeEntry[],
  object: THREE.Object3D,
  offsetY: number,
): void {
  entries.push({
    object,
    baseY: object.position.y,
    offsetY,
  });
}

/**
 * Creates a continuous terrain extending smoothly to the horizon fog
 * plus an architectural courtyard apron and soft contact shadow beneath the monument.
 */
export function createContinuousGround(
  textures: TextureBundle,
  options: {
    horizonColor: number;
    plazaRadius?: number;
    plazaTint?: number;
    plazaMap?: THREE.Texture;
    plazaBump?: THREE.Texture;
    isWaterHorizon?: boolean;
  },
): THREE.Group {
  const stage = new THREE.Group();
  const plazaRadius = options.plazaRadius ?? 13.5;

  // Vast continuous horizon ground plane (y = -0.06) so world never floats in a void
  if (!options.isWaterHorizon) {
    const horizonGeo = new THREE.CircleGeometry(190, 64);
    horizonGeo.rotateX(-Math.PI / 2);
    const horizonMat = new THREE.MeshStandardMaterial({
      color: options.horizonColor,
      roughness: 0.96,
      metalness: 0.0,
    });
    const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
    horizonMesh.position.y = -0.06;
    horizonMesh.receiveShadow = true;
    stage.add(horizonMesh);
  }

  // Architectural courtyard pavement apron (y = -0.02..0.0)
  const apronGeo = new THREE.CylinderGeometry(plazaRadius, plazaRadius + 0.35, 0.12, 64);
  const apronMat = new THREE.MeshStandardMaterial({
    color: options.plazaTint ?? 0x5c5b56,
    map: options.plazaMap ?? textures.plazaStoneMap,
    bumpMap: options.plazaBump ?? textures.plazaStoneBump,
    bumpScale: 0.035,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });
  const apronMesh = new THREE.Mesh(apronGeo, apronMat);
  apronMesh.position.y = -0.05;
  apronMesh.receiveShadow = true;
  stage.add(apronMesh);

  // Subtle carved stone curb perimeter
  const curbGeo = new THREE.TorusGeometry(plazaRadius, 0.09, 8, 72);
  curbGeo.rotateX(Math.PI / 2);
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x878177,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });
  const curbMesh = new THREE.Mesh(curbGeo, curbMat);
  curbMesh.position.y = 0.01;
  curbMesh.receiveShadow = true;
  stage.add(curbMesh);

  // Soft radial contact shadow directly beneath the monument footprint
  const shadowGeo = new THREE.PlaneGeometry(plazaRadius * 1.4, plazaRadius * 1.4);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.012;
  stage.add(shadowPlane);

  return stage;
}

/**
 * Animated reflective PBR water material using onBeforeCompile gentle wave normals.
 */
export function createAnimatedWaterMaterial(
  baseColor: number,
  deepTint = true,
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: baseColor,
    roughness: 0.09,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 0.95,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    mat.userData.shader = shader;

    shader.vertexShader =
      `uniform float uTime;\nvarying vec3 vWorldPos;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vec4 wp = modelMatrix * vec4(transformed, 1.0);
      float w1 = sin(wp.x * 1.6 + uTime * 1.4) * cos(wp.z * 1.4 - uTime * 1.1);
      float w2 = sin((wp.x + wp.z) * 3.1 - uTime * 2.1);
      transformed.y += (w1 * 0.018 + w2 * 0.008);
      vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
      `,
    );

    shader.fragmentShader =
      `uniform float uTime;\nvarying vec3 vWorldPos;\n` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `
      #include <normal_fragment_maps>
      float rx = cos(vWorldPos.x * 2.8 + uTime * 1.7) * 0.045 + cos((vWorldPos.x - vWorldPos.z) * 5.2 - uTime * 2.4) * 0.025;
      float rz = sin(vWorldPos.z * 2.5 - uTime * 1.5) * 0.045 + sin((vWorldPos.x + vWorldPos.z) * 4.8 + uTime * 2.0) * 0.025;
      normal = normalize(normal + vec3(rx, 0.0, rz));
      `,
    );

    if (deepTint) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        float rippleShade = sin(vWorldPos.x * 2.1 + uTime) * cos(vWorldPos.z * 2.1 - uTime * 0.8) * 0.04;
        diffuseColor.rgb += vec3(rippleShade * 0.6, rippleShade * 0.8, rippleShade);
        `,
      );
    }
  };

  return mat;
}

/**
 * Multi-crown organic trees or sculpted Mughal cypresses via InstancedMesh.
 */
export function createOrganicTrees(
  positions: Array<[number, number, number]>,
  foliageColorHex: number,
  style: 'broadleaf' | 'cypress' | 'pine' | 'sakura' = 'broadleaf',
  scaleMultiplier = 1.0,
): THREE.Group {
  const treeGroup = new THREE.Group();
  if (positions.length === 0) return treeGroup;

  const trunkH = style === 'cypress' ? 0.4 : style === 'pine' ? 1.15 : 0.72;
  const trunkGeo = new THREE.CylinderGeometry(0.055, 0.095, trunkH, 8);
  trunkGeo.translate(0, trunkH * 0.5, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x4b3b2e,
    roughness: 0.92,
    metalness: 0.0,
  });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, positions.length);
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const baseColor = new THREE.Color(foliageColorHex);
  const tint = new THREE.Color();

  if (style === 'cypress') {
    // Tapered organic Mughal/Mediterranean cypress (Lathe profile with slight organic undulation)
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.04, 0),
      new THREE.Vector2(0.32, 0.25),
      new THREE.Vector2(0.35, 0.7),
      new THREE.Vector2(0.28, 1.35),
      new THREE.Vector2(0.18, 1.95),
      new THREE.Vector2(0.06, 2.45),
      new THREE.Vector2(0.0, 2.65),
    ];
    const cyGeo = new THREE.LatheGeometry(pts, 12);
    cyGeo.translate(0, trunkH - 0.08, 0);
    cyGeo.computeVertexNormals();
    const cyMat = new THREE.MeshStandardMaterial({
      color: foliageColorHex,
      roughness: 0.88,
      metalness: 0.0,
    });
    const cyInst = new THREE.InstancedMesh(cyGeo, cyMat, positions.length);
    cyInst.castShadow = true;
    cyInst.receiveShadow = true;

    positions.forEach(([x, y, z], idx) => {
      const s = scaleMultiplier * (0.9 + ((idx * 37) % 100) / 400);
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, idx * 1.1, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);
      cyInst.setMatrixAt(idx, dummy.matrix);
      tint.copy(baseColor).offsetHSL(((idx % 5) - 2) * 0.01, 0, ((idx % 3) - 1) * 0.025);
      cyInst.setColorAt(idx, tint);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    cyInst.instanceMatrix.needsUpdate = true;
    if (cyInst.instanceColor) cyInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    cyInst.computeBoundingSphere();
    treeGroup.add(trunkInst, cyInst);
    return treeGroup;
  }

  // Broadleaf / Pine / Sakura: 3 overlapping sculpted foliage puffs per tree for natural asymmetry
  const crownGeo = new THREE.IcosahedronGeometry(0.42, 2);
  const crownMat = new THREE.MeshStandardMaterial({
    color: foliageColorHex,
    roughness: 0.86,
    metalness: 0.0,
  });

  const crownCount = positions.length * 3;
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, crownCount);
  crownInst.castShadow = true;
  crownInst.receiveShadow = true;

  const crownOffsets: Array<[number, number, number, number]> =
    style === 'pine'
      ? [
          [0, trunkH + 0.35, 0, 1.35],
          [0.28, trunkH + 0.22, 0.15, 1.0],
          [-0.25, trunkH + 0.28, -0.18, 1.05],
        ]
      : [
          [0, trunkH + 0.36, 0, 1.2],
          [0.24, trunkH + 0.18, 0.14, 0.92],
          [-0.22, trunkH + 0.22, -0.18, 0.95],
        ];

  positions.forEach(([x, y, z], idx) => {
    const s = scaleMultiplier * (0.86 + ((idx * 29) % 100) / 340);
    const rotY = (idx * 1.618) % (Math.PI * 2);
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    crownOffsets.forEach(([ox, oy, oz, cs], cIdx) => {
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const rx = (ox * cosR - oz * sinR) * s;
      const rz = (ox * sinR + oz * cosR) * s;
      dummy.position.set(x + rx, y + oy * s, z + rz);
      dummy.rotation.set(cIdx * 0.4, rotY + cIdx, 0);
      const flatY = style === 'pine' ? 0.62 : 0.86;
      dummy.scale.set(s * cs, s * cs * flatY, s * cs);
      dummy.updateMatrix();
      const instanceIdx = idx * 3 + cIdx;
      crownInst.setMatrixAt(instanceIdx, dummy.matrix);

      tint
        .copy(baseColor)
        .offsetHSL(((idx + cIdx) % 5 - 2) * 0.012, 0, ((cIdx % 3) - 1) * 0.035);
      crownInst.setColorAt(instanceIdx, tint);
    });
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();

  treeGroup.add(trunkInst, crownInst);
  return treeGroup;
}

/**
 * Helper to create a matrix aligning a unit Y-cylinder/box between p1 and p2 with thickness `radius`.
 */
const _strutDir = new THREE.Vector3();
const _strutMid = new THREE.Vector3();
const _strutQuat = new THREE.Quaternion();
const _strutScale = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);

export function makeStrutMatrix(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  thickness: number,
): THREE.Matrix4 {
  _strutDir.subVectors(p2, p1);
  const len = _strutDir.length();
  _strutMid.addVectors(p1, p2).multiplyScalar(0.5);
  if (len > 1e-5) {
    _strutDir.divideScalar(len);
    _strutQuat.setFromUnitVectors(_upAxis, _strutDir);
  } else {
    _strutQuat.identity();
  }
  _strutScale.set(thickness, len, thickness);
  return new THREE.Matrix4().compose(_strutMid, _strutQuat, _strutScale);
}

export function disposeObject3DTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.InstancedMesh ||
      obj instanceof THREE.LineSegments
    ) {
      if (obj.geometry) geometries.add(obj.geometry);
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => materials.add(m));
      } else if (obj.material) {
        materials.add(obj.material);
      }
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}
