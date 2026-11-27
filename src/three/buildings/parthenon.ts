import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TextureBundle } from '../textures';
import {
  MonumentBuildResult,
  createContinuousGround,
  createOrganicTrees,
  registerExplode,
} from './shared';

/**
 * Generates a true 20-fluted Doric column with entasis taper, concave flutes,
 * flared echinus cushion, and square abacus block.
 */
function createFlutedDoricColumnGeometry(): THREE.BufferGeometry {
  const flutes = 20;
  const radialSegs = flutes * 3; // 3 segments per flute for crisp concave channels
  const heightSegs = 14;
  const shaftHeight = 3.12;
  const rBase = 0.285;
  const rTop = 0.222;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs;
    const y = v * shaftHeight;
    // Classical Greek entasis curvature (slight convex swelling at ~1/3 height)
    const entasis = Math.sin(v * Math.PI) * 0.014;
    const baseR = THREE.MathUtils.lerp(rBase, rTop, v) + entasis;

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2;
      // Concave flute scallop (stops just below the hypotrachelion necking groove)
      const flutePhase = (ix % 3) / 3;
      const fluteDepth = v < 0.96 ? Math.sin(flutePhase * Math.PI) * 0.018 : 0;
      const r = baseR - fluteDepth;

      positions.push(Math.cos(theta) * r, y, Math.sin(theta) * r);
      uvs.push(u * 2, v * 3);
    }
  }

  const stride = radialSegs + 1;
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const shaftGeo = new THREE.BufferGeometry();
  shaftGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shaftGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  shaftGeo.setIndex(indices);
  shaftGeo.computeVertexNormals();

  // Echinus (flared cushion capital)
  const echinusPts: THREE.Vector2[] = [
    new THREE.Vector2(rTop, 0),
    new THREE.Vector2(rTop * 1.12, 0.05),
    new THREE.Vector2(rTop * 1.46, 0.16),
    new THREE.Vector2(rTop * 1.48, 0.2),
    new THREE.Vector2(0, 0.2),
  ];
  const echinusGeo = new THREE.LatheGeometry(echinusPts, 24);
  echinusGeo.translate(0, shaftHeight, 0);

  // Square Abacus Block
  const abacusGeo = new THREE.BoxGeometry(0.68, 0.14, 0.68);
  abacusGeo.translate(0, shaftHeight + 0.27, 0);

  const nonIndexedShaft = shaftGeo.toNonIndexed();
  const nonIndexedEchinus = echinusGeo.toNonIndexed();
  const nonIndexedAbacus = abacusGeo.toNonIndexed();

  const merged = mergeGeometries([nonIndexedShaft, nonIndexedEchinus, nonIndexedAbacus], false);
  shaftGeo.dispose();
  echinusGeo.dispose();
  abacusGeo.dispose();
  nonIndexedShaft.dispose();
  nonIndexedEchinus.dispose();
  nonIndexedAbacus.dispose();
  return merged;
}

export function buildParthenon(textures: TextureBundle): MonumentBuildResult {
  const group = new THREE.Group();
  const explodeEntries: MonumentBuildResult['explodeEntries'] = [];
  const emissiveAccents: MonumentBuildResult['emissiveAccents'] = [];
  const pointLights: THREE.PointLight[] = [];
  const waterMeshes: MonumentBuildResult['waterMeshes'] = [];

  // Continuous Acropolis Plateau Ground
  const stage = createContinuousGround(textures, {
    horizonColor: 0x6f685c,
    plazaRadius: 15.5,
    plazaTint: 0x8d8578,
    plazaMap: textures.travertineMap,
    plazaBump: textures.travertineBump,
  });
  group.add(stage);

  // Rugged Acropolis Limestone Bedrock Terraces
  const bedrockMat = new THREE.MeshStandardMaterial({
    color: 0x8a8275,
    map: textures.travertineMap,
    bumpMap: textures.travertineBump,
    bumpScale: 0.075,
    roughness: 0.94,
    metalness: 0.02,
    flatShading: true,
  });

  const mainRock = new THREE.Mesh(
    new THREE.CylinderGeometry(9.6, 11.4, 0.95, 18),
    bedrockMat,
  );
  mainRock.position.y = 0.45;
  mainRock.receiveShadow = true;
  mainRock.castShadow = true;
  stage.add(mainRock);

  // Scattered limestone crag outcrops around the plateau
  const rockDummy = new THREE.Object3D();
  const cragGeo = new THREE.DodecahedronGeometry(1.1, 1);
  const cragInst = new THREE.InstancedMesh(cragGeo, bedrockMat, 14);
  cragInst.castShadow = true;
  cragInst.receiveShadow = true;
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + 0.2;
    const rad = 10.2 + (i % 3) * 1.4;
    rockDummy.position.set(Math.cos(ang) * rad, 0.15, Math.sin(ang) * rad);
    rockDummy.rotation.set(i * 0.6, i * 1.1, 0);
    rockDummy.scale.set(1.2 + (i % 3) * 0.4, 0.45, 1.0 + (i % 2) * 0.5);
    rockDummy.updateMatrix();
    cragInst.setMatrixAt(i, rockDummy.matrix);
  }
  cragInst.instanceMatrix.needsUpdate = true;
  cragInst.computeBoundingSphere();
  stage.add(cragInst);

  // Mediterranean Olive & Cypress Trees around the Acropolis slope
  const oliveCoords: Array<[number, number, number]> = [
    [-9.8, 0.02, -5.2],
    [-10.6, 0.02, 3.6],
    [9.8, 0.02, -4.4],
    [10.4, 0.02, 4.8],
  ];
  stage.add(createOrganicTrees(oliveCoords, 0x6b7c54, 'broadleaf', 1.1));

  const cypressCoords: Array<[number, number, number]> = [
    [-11.8, 0.02, -1.0],
    [11.6, 0.02, 0.5],
  ];
  stage.add(createOrganicTrees(cypressCoords, 0x354d31, 'cypress', 1.15));

  // Honey-Ochre Patinated Pentelic Marble Materials
  const pentelicMarbleMat = new THREE.MeshStandardMaterial({
    color: 0xdfd0b6,
    map: textures.travertineMap,
    bumpMap: textures.travertineBump,
    bumpScale: 0.04,
    roughness: 0.85,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });

  const cellaStoneMat = new THREE.MeshStandardMaterial({
    color: 0xcab698,
    map: textures.travertineMap,
    bumpMap: textures.travertineBump,
    bumpScale: 0.045,
    roughness: 0.89,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });

  const goldStatuaryMat = new THREE.MeshStandardMaterial({
    color: 0xdfb962,
    roughness: 0.25,
    metalness: 0.88,
  });

  const sanctuaryGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffdf9e,
    emissive: 0xffa73c,
    emissiveIntensity: 0,
    roughness: 0.3,
  });
  emissiveAccents.push({ material: sanctuaryGlowMat, maxIntensity: 1.8 });

  // --- LAYER 0: Three-Stepped Crepidoma / Stylobate & Inner Ruined Cella Sanctuary ---
  const stylobateGroup = new THREE.Group();
  stylobateGroup.position.y = 0.9;

  [
    { w: 7.75, d: 14.3, h: 0.26, y: 0.13 },
    { w: 7.3, d: 13.85, h: 0.26, y: 0.39 },
    { w: 6.85, d: 13.4, h: 0.26, y: 0.65 },
  ].forEach((s) => {
    const step = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), pentelicMarbleMat);
    step.position.y = s.y;
    step.castShadow = true;
    step.receiveShadow = true;
    stylobateGroup.add(step);
  });

  // Inner Cella Naos Walls (stepped historical ruin silhouette)
  const westCellWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.75, 7.6), cellaStoneMat);
  westCellWall.position.set(-1.75, 2.15, 0);
  westCellWall.castShadow = true;
  westCellWall.receiveShadow = true;

  const eastCellWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.35, 6.2), cellaStoneMat);
  eastCellWall.position.set(1.75, 1.95, 0.3);
  eastCellWall.castShadow = true;
  eastCellWall.receiveShadow = true;

  const rearCellWall = new THREE.Mesh(new THREE.BoxGeometry(3.85, 2.85, 0.36), cellaStoneMat);
  rearCellWall.position.set(0, 2.2, -3.75);
  rearCellWall.castShadow = true;
  stylobateGroup.add(westCellWall, eastCellWall, rearCellWall);

  // Pedestal & Statue Silhouette of Athena Parthenos
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.55, 1.15), pentelicMarbleMat);
  plinth.position.set(0, 1.05, -1.65);
  plinth.castShadow = true;
  const statueBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.32, 1.65, 14),
    goldStatuaryMat,
  );
  statueBody.position.set(0, 2.12, -1.65);
  statueBody.castShadow = true;
  const statueHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), goldStatuaryMat);
  statueHead.position.set(0, 3.08, -1.65);
  stylobateGroup.add(plinth, statueBody, statueHead);

  const cellaGlow = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.15, 5.4), sanctuaryGlowMat);
  cellaGlow.position.set(0, 0.85, 0);
  stylobateGroup.add(cellaGlow);

  const templeLight = new THREE.PointLight(0xffb457, 0, 18, 1.5);
  templeLight.position.set(0, 2.6, 0);
  stylobateGroup.add(templeLight);
  pointLights.push(templeLight);

  group.add(stylobateGroup);

  // --- LAYER 1: 46 Fluted Doric Perimeter Columns + Pronaos/Opisthodomos Columns ---
  const colonnadeGroup = new THREE.Group();
  colonnadeGroup.position.y = 1.68;

  const flutedColGeo = createFlutedDoricColumnGeometry();
  const colPositions: Array<[number, number]> = [];
  const colsX = 8;
  const colsZ = 17;
  const spanX = 5.9;
  const spanZ = 12.35;

  for (let ix = 0; ix < colsX; ix++) {
    for (let iz = 0; iz < colsZ; iz++) {
      if (ix === 0 || ix === colsX - 1 || iz === 0 || iz === colsZ - 1) {
        const px = -spanX / 2 + (ix / (colsX - 1)) * spanX;
        const pz = -spanZ / 2 + (iz / (colsZ - 1)) * spanZ;
        colPositions.push([px, pz]);
      }
    }
  }
  // Inner Hexastyle Pronaos (Front) & Opisthodomos (Rear) Columns
  [-1.5, -0.5, 0.5, 1.5].forEach((px) => {
    colPositions.push([px, 4.75]);
    colPositions.push([px, -4.75]);
  });

  const colInst = new THREE.InstancedMesh(flutedColGeo, pentelicMarbleMat, colPositions.length);
  const dummy = new THREE.Object3D();
  colPositions.forEach(([px, pz], idx) => {
    dummy.position.set(px, 0, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    colInst.setMatrixAt(idx, dummy.matrix);
  });
  colInst.instanceMatrix.needsUpdate = true;
  colInst.computeBoundingSphere();
  colInst.castShadow = true;
  colInst.receiveShadow = true;
  colonnadeGroup.add(colInst);

  group.add(colonnadeGroup);
  registerExplode(explodeEntries, colonnadeGroup, 0.95);

  // --- LAYER 2: Doric Entablature, Triglyph-Metope Frieze & Sculpted Marble Pediments ---
  const entablatureGroup = new THREE.Group();
  entablatureGroup.position.y = 5.14;

  // Hollow rectangular Architrave + Frieze Frame (open to sky in the center like the real Parthenon)
  const frameOuter = new THREE.Shape();
  frameOuter.moveTo(-3.32, -6.58);
  frameOuter.lineTo(3.32, -6.58);
  frameOuter.lineTo(3.32, 6.58);
  frameOuter.lineTo(-3.32, 6.58);
  frameOuter.closePath();

  const frameInner = new THREE.Path();
  frameInner.moveTo(-2.55, -5.8);
  frameInner.lineTo(-2.55, 5.8);
  frameInner.lineTo(2.55, 5.8);
  frameInner.lineTo(2.55, -5.8);
  frameInner.closePath();
  frameOuter.holes.push(frameInner);

  const entabGeo = new THREE.ExtrudeGeometry(frameOuter, {
    depth: 0.72,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 1,
  });
  entabGeo.rotateX(-Math.PI / 2);
  const entabMesh = new THREE.Mesh(entabGeo, pentelicMarbleMat);
  entabMesh.castShadow = true;
  entabMesh.receiveShadow = true;
  entablatureGroup.add(entabMesh);

  // Taenia horizontal molding band
  const taeniaGeo = new THREE.BoxGeometry(6.78, 0.08, 13.3);
  const taenia = new THREE.Mesh(taeniaGeo, cellaStoneMat);
  taenia.position.y = 0.34;
  entablatureGroup.add(taenia);

  // Grooved Triglyphs arrayed around all 4 sides (InstancedMesh)
  const triglyphGeo = new THREE.BoxGeometry(0.18, 0.34, 0.08);
  const triglyphMats: THREE.Matrix4[] = [];
  // Long flanks
  for (let i = -8; i <= 8; i++) {
    dummy.position.set(-3.35, 0.54, i * 0.76);
    dummy.rotation.set(0, Math.PI / 2, 0);
    dummy.updateMatrix();
    triglyphMats.push(dummy.matrix.clone());
    dummy.position.set(3.35, 0.54, i * 0.76);
    dummy.updateMatrix();
    triglyphMats.push(dummy.matrix.clone());
  }
  // Front & Rear facades
  for (let i = -4; i <= 4; i++) {
    dummy.position.set(i * 0.74, 0.54, 6.61);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    triglyphMats.push(dummy.matrix.clone());
    dummy.position.set(i * 0.74, 0.54, -6.61);
    dummy.updateMatrix();
    triglyphMats.push(dummy.matrix.clone());
  }
  const triglyphInst = new THREE.InstancedMesh(triglyphGeo, cellaStoneMat, triglyphMats.length);
  triglyphMats.forEach((m, i) => triglyphInst.setMatrixAt(i, m));
  triglyphInst.instanceMatrix.needsUpdate = true;
  triglyphInst.computeBoundingSphere();
  entablatureGroup.add(triglyphInst);

  // Front & Rear Triangular Marble Pediments with Recessed Tympanum & Sculptural Silhouettes
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-3.45, 0);
  pedShape.lineTo(3.45, 0);
  pedShape.lineTo(0, 1.15);
  pedShape.closePath();

  const pedGeo = new THREE.ExtrudeGeometry(pedShape, {
    depth: 0.65,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });

  [6.05, -6.7].forEach((pz, pIdx) => {
    const pedGroup = new THREE.Group();
    pedGroup.position.set(0, 0.74, pz);

    const pedMesh = new THREE.Mesh(pedGeo, pentelicMarbleMat);
    pedMesh.castShadow = true;
    pedMesh.receiveShadow = true;
    pedGroup.add(pedMesh);

    // Sculpted marble pediment figure reliefs along the tympanum shelf
    const shelfZ = pIdx === 0 ? 0.68 : -0.05;
    [-1.4, -0.75, 0, 0.75, 1.4].forEach((fx, fi) => {
      const fh = 0.62 - Math.abs(fx) * 0.25;
      const fig = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.14, fh, 8),
        cellaStoneMat,
      );
      fig.position.set(fx, fh * 0.5 + 0.08, shelfZ);
      fig.rotation.z = (fi - 2) * 0.12;
      pedGroup.add(fig);
    });

    entablatureGroup.add(pedGroup);
  });

  // Partial Porch Ceiling Marble Coffer Beams at Front & Back (keeping central sky open!)
  [-5.4, 5.4].forEach((bz) => {
    const porchBeam = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.22, 1.65), cellaStoneMat);
    porchBeam.position.set(0, 0.75, bz);
    porchBeam.castShadow = true;
    entablatureGroup.add(porchBeam);
  });

  group.add(entablatureGroup);
  registerExplode(explodeEntries, entablatureGroup, 2.3);

  return { group, explodeEntries, emissiveAccents, pointLights, waterMeshes };
}
