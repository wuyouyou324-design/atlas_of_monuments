import * as THREE from 'three';
import { TextureBundle } from '../textures';
import {
  MonumentBuildResult,
  createAnimatedWaterMaterial,
  createContinuousGround,
  makeStrutMatrix,
  registerExplode,
} from './shared';

/**
 * Generates a mathematically sculpted Utzon spherical-ribbed shell with inner & outer faces
 * and crisp pointed ridge spine.
 */
function createUtzonShellGeometry(
  maxWidth: number,
  maxHeight: number,
  depth: number,
  thickness = 0.14,
): THREE.BufferGeometry {
  const segU = 22; // cross-arch segments (even so u=0 is exact ridge!)
  const segV = 16; // pedestal-to-mouth longitudinal segments

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  function sampleSurface(u: number, v: number, offsetOut: number): THREE.Vector3 {
    const absU = Math.abs(u);
    // Spherical flare from narrow pedestal (v=0) to wide vault mouth (v=1)
    const widthAtV = maxWidth * (0.12 + 0.88 * Math.sin(v * Math.PI * 0.5));
    // Pointed arch profile across u (Utzon spherical triangle rib)
    const archCurve = Math.pow(Math.max(0, 1 - absU), 0.68);
    // Longitudinal spherical rise
    const spineRise = Math.sin(v * Math.PI * 0.52);

    const x = u * widthAtV * 0.5;
    const y = maxHeight * spineRise * (0.12 + 0.88 * archCurve) + offsetOut * 0.65;
    // Slight forward overhang at the ridge crown
    const z = depth * Math.pow(v, 0.88) + archCurve * v * (depth * 0.16) + offsetOut * 0.35;
    return new THREE.Vector3(x, y, z);
  }

  // Outer shell vertices (layer 0) & Inner shell vertices (layer 1)
  const stride = segU + 1;
  const layerVerts = (segV + 1) * stride;

  for (let layer = 0; layer < 2; layer++) {
    const off = layer === 0 ? 0 : -thickness;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const u = (iu / segU) * 2 - 1;
        const p = sampleSurface(u, v, off);
        positions.push(p.x, p.y, p.z);
        uvs.push(iu / segU, v);
      }
    }
  }

  // Outer surface faces
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  // Inner surface faces (reversed winding)
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = layerVerts + iv * stride + iu;
      const b = a + 1;
      const c = layerVerts + (iv + 1) * stride + iu;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Front arch lip rim connecting outer and inner surfaces at v = 1
  const frontRowOuter = segV * stride;
  const frontRowInner = layerVerts + segV * stride;
  for (let iu = 0; iu < segU; iu++) {
    const o0 = frontRowOuter + iu;
    const o1 = frontRowOuter + iu + 1;
    const i0 = frontRowInner + iu;
    const i1 = frontRowInner + iu + 1;
    indices.push(o0, o1, i0, o1, i1, i0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildSydneyOperaHouse(textures: TextureBundle): MonumentBuildResult {
  const group = new THREE.Group();
  const explodeEntries: MonumentBuildResult['explodeEntries'] = [];
  const emissiveAccents: MonumentBuildResult['emissiveAccents'] = [];
  const pointLights: THREE.PointLight[] = [];
  const waterMeshes: MonumentBuildResult['waterMeshes'] = [];

  // Bennelong Point Foundation + Expansive Sydney Harbour Water Horizon
  const stage = createContinuousGround(textures, {
    horizonColor: 0x1e465c,
    plazaRadius: 12.6,
    plazaTint: 0x5c534c,
    isWaterHorizon: true,
  });
  group.add(stage);

  // Vast Continuous Sydney Harbour Water Plane extending to horizon fog
  const waterMat = createAnimatedWaterMaterial(0x1b4b64);
  const harbourWater = new THREE.Mesh(
    new THREE.CircleGeometry(190, 72),
    waterMat,
  );
  harbourWater.rotation.x = -Math.PI / 2;
  harbourWater.position.y = 0.02;
  harbourWater.receiveShadow = true;
  stage.add(harbourWater);
  waterMeshes.push({ material: waterMat, mesh: harbourWater, baseY: 0.02 });

  // Distant North Shore headland silhouette far across the harbour
  const headlandGeo = new THREE.CylinderGeometry(8, 12, 3.5, 16);
  const headlandMat = new THREE.MeshStandardMaterial({ color: 0x3b4942, roughness: 0.95 });
  [-45, 0, 52].forEach((hx, idx) => {
    const hill = new THREE.Mesh(headlandGeo, headlandMat);
    hill.position.set(hx, 1.2, -72 - idx * 8);
    hill.scale.set(2.8, 1.0, 1.2);
    stage.add(hill);
  });

  // Materials
  const graniteMat = new THREE.MeshStandardMaterial({
    color: 0x997867,
    map: textures.travertineMap,
    bumpMap: textures.travertineBump,
    bumpScale: 0.035,
    roughness: 0.84,
    metalness: 0.0,
    envMapIntensity: 0.24,
  });

  const shellTileMat = new THREE.MeshStandardMaterial({
    color: 0xe8e2d5,
    map: textures.operaTileMap,
    bumpMap: textures.operaTileBump,
    bumpScale: 0.045,
    roughness: 0.66,
    metalness: 0.0,
    envMapIntensity: 0.26,
    side: THREE.DoubleSide,
  });

  const bronzeMullionMat = new THREE.MeshStandardMaterial({
    color: 0x5d4c3b,
    roughness: 0.35,
    metalness: 0.75,
  });

  const glassCurtainMat = new THREE.MeshPhysicalMaterial({
    color: 0x263a45,
    roughness: 0.1,
    metalness: 0.22,
    transparent: true,
    opacity: 0.74,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
  });

  const foyerWarmMat = new THREE.MeshStandardMaterial({
    color: 0xffe4ad,
    emissive: 0xffb34d,
    emissiveIntensity: 0,
    roughness: 0.25,
  });
  emissiveAccents.push({ material: foyerWarmMat, maxIntensity: 2.2 });

  // --- LAYER 0: Monumental Red-Granite Seawall Podium & Ceremonial Steps ---
  const podiumGroup = new THREE.Group();

  // Bennelong Point Seawall Apron
  const seawall = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.56, 17.2), graniteMat);
  seawall.position.set(0, 0.28, 0.2);
  seawall.castShadow = true;
  seawall.receiveShadow = true;
  podiumGroup.add(seawall);

  // Upper Granite Podium Deck
  const upperPodium = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.68, 13.4), graniteMat);
  upperPodium.position.set(0, 0.9, -0.4);
  upperPodium.castShadow = true;
  upperPodium.receiveShadow = true;
  podiumGroup.add(upperPodium);

  // Broad Monumental Southern Forecourt Steps (Mayan-inspired ascent)
  for (let s = 0; s < 6; s++) {
    const stair = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 0.12, 0.44),
      graniteMat,
    );
    stair.position.set(0, 0.62 + s * 0.115, 7.15 - s * 0.38);
    stair.castShadow = true;
    stair.receiveShadow = true;
    podiumGroup.add(stair);
  }

  // Interior Acoustic Concert Hall & Opera Theatre Timber Auditoriums (revealed when Section Lift is used)
  const acousticWoodMat = new THREE.MeshStandardMaterial({
    color: 0x855236,
    roughness: 0.64,
    metalness: 0.04,
  });
  const hallA = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.55, 5.0), acousticWoodMat);
  hallA.position.set(-2.15, 2.0, -1.0);
  hallA.castShadow = true;
  const hallB = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.35, 4.1), acousticWoodMat);
  hallB.position.set(2.15, 1.9, -1.3);
  hallB.castShadow = true;
  podiumGroup.add(hallA, hallB);

  // Warm illuminated harbourside foyer interiors
  const foyerGlowA = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.15, 0.2), foyerWarmMat);
  foyerGlowA.position.set(-2.15, 1.85, -4.7);
  const foyerGlowB = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.0, 0.2), foyerWarmMat);
  foyerGlowB.position.set(2.15, 1.78, -4.4);
  podiumGroup.add(foyerGlowA, foyerGlowB);

  group.add(podiumGroup);

  // Helper: Assembles a single Utzon sail vault + fanned bronze-mullioned glass curtain wall
  function createSailUnit(
    width: number,
    height: number,
    depth: number,
    flipZ: boolean,
    withGlassCurtain: boolean,
  ): THREE.Group {
    const unit = new THREE.Group();

    const shellGeo = createUtzonShellGeometry(width, height, depth, 0.14);
    const shellMesh = new THREE.Mesh(shellGeo, shellTileMat);
    shellMesh.castShadow = true;
    shellMesh.receiveShadow = true;
    if (flipZ) shellMesh.rotation.y = Math.PI;
    unit.add(shellMesh);

    if (withGlassCurtain) {
      // Fanning glass arch closing the open mouth
      const glassShape = new THREE.Shape();
      glassShape.moveTo(-width * 0.44, 0);
      glassShape.quadraticCurveTo(-width * 0.25, height * 0.82, 0, height * 0.92);
      glassShape.quadraticCurveTo(width * 0.25, height * 0.82, width * 0.44, 0);
      glassShape.closePath();

      const glassGeo = new THREE.ShapeGeometry(glassShape, 16);
      const glassMesh = new THREE.Mesh(glassGeo, glassCurtainMat);
      glassMesh.position.z = flipZ ? -depth * 0.95 : depth * 0.95;
      glassMesh.rotation.x = flipZ ? 0.14 : -0.14;
      unit.add(glassMesh);

      // Radial bronze mullions across the glass wall
      const mullionGeo = new THREE.BoxGeometry(1, 1, 1);
      const mullionMatrices: THREE.Matrix4[] = [];
      const zMouth = flipZ ? -depth * 0.95 : depth * 0.95;
      const origin = new THREE.Vector3(0, 0.02, zMouth);
      for (let m = -3; m <= 3; m++) {
        const u = m / 3.2;
        const topY = height * 0.9 * Math.pow(Math.max(0.05, 1 - Math.abs(u)), 0.72);
        const topX = u * width * 0.44;
        const end = new THREE.Vector3(topX, topY, zMouth + (flipZ ? 0.12 : -0.12));
        mullionMatrices.push(makeStrutMatrix(origin, end, 0.032));
      }
      const mullionInst = new THREE.InstancedMesh(
        mullionGeo,
        bronzeMullionMat,
        mullionMatrices.length,
      );
      mullionMatrices.forEach((mat, i) => mullionInst.setMatrixAt(i, mat));
      mullionInst.instanceMatrix.needsUpdate = true;
      mullionInst.computeBoundingSphere();
      unit.add(mullionInst);
    }

    return unit;
  }

  // --- LAYER 1: Three Interlocking Utzon Sail Vault Clusters ---
  const shellsGroup = new THREE.Group();
  shellsGroup.position.y = 1.24;

  // Cluster 1 (West - Concert Hall: 4 soaring overlapping shells)
  const clusterA = new THREE.Group();
  clusterA.position.set(-2.15, 0, -0.6);
  const a1 = createSailUnit(3.5, 4.95, 2.75, false, true);
  a1.position.set(0, 0, -2.2);
  const a2 = createSailUnit(3.15, 4.15, 2.35, false, false);
  a2.position.set(0, 0, -0.35);
  const a3 = createSailUnit(2.75, 3.25, 1.95, false, false);
  a3.position.set(0, 0, 1.35);
  const a4 = createSailUnit(3.05, 3.65, 2.35, true, true);
  a4.position.set(0, 0, -2.8);
  clusterA.add(a1, a2, a3, a4);
  shellsGroup.add(clusterA);

  // Cluster 2 (East - Joan Sutherland Theatre: 4 interlocking shells)
  const clusterB = new THREE.Group();
  clusterB.position.set(2.15, 0, -1.0);
  const b1 = createSailUnit(3.05, 4.2, 2.4, false, true);
  b1.position.set(0, 0, -1.85);
  const b2 = createSailUnit(2.7, 3.4, 2.0, false, false);
  b2.position.set(0, 0, -0.2);
  const b3 = createSailUnit(2.35, 2.65, 1.7, false, false);
  b3.position.set(0, 0, 1.25);
  const b4 = createSailUnit(2.7, 3.05, 2.05, true, true);
  b4.position.set(0, 0, -2.4);
  clusterB.add(b1, b2, b3, b4);
  shellsGroup.add(clusterB);

  // Cluster 3 (Bennelong Waterfront Restaurant Shells)
  const clusterC = new THREE.Group();
  clusterC.position.set(1.75, 0, 4.4);
  clusterC.rotation.y = -0.22;
  const c1 = createSailUnit(2.1, 2.25, 1.65, false, true);
  const c2 = createSailUnit(1.75, 1.68, 1.35, true, true);
  c2.position.set(0, 0, -0.9);
  clusterC.add(c1, c2);
  shellsGroup.add(clusterC);

  // Architectural dusk floodlights grazing the ceramic vaults
  const foyerLight = new THREE.PointLight(0xffb45a, 0, 20, 1.4);
  foyerLight.position.set(0, 3.4, -3.8);
  shellsGroup.add(foyerLight);
  pointLights.push(foyerLight);

  group.add(shellsGroup);
  registerExplode(explodeEntries, shellsGroup, 2.25);

  return { group, explodeEntries, emissiveAccents, pointLights, waterMeshes };
}
