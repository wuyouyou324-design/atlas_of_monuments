import * as THREE from 'three';
import { TextureBundle } from '../textures';
import {
  MonumentBuildResult,
  createContinuousGround,
  createOrganicTrees,
  registerExplode,
} from './shared';

/**
 * Builds a single Roman semicircular arched travertine bay (width 1.12, height 1.24, depth 0.52).
 */
function createRomanArchBayGeometry(
  bayWidth: number,
  bayHeight: number,
  depth: number,
  archRadius: number,
  springY: number,
): THREE.BufferGeometry {
  const hw = bayWidth * 0.5;
  const outer = new THREE.Shape();
  outer.moveTo(-hw, 0);
  outer.lineTo(hw, 0);
  outer.lineTo(hw, bayHeight);
  outer.lineTo(-hw, bayHeight);
  outer.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-archRadius, 0);
  hole.lineTo(-archRadius, springY);
  hole.absarc(0, springY, archRadius, Math.PI, 0, true);
  hole.lineTo(archRadius, 0);
  hole.closePath();
  outer.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

export function buildColosseum(textures: TextureBundle): MonumentBuildResult {
  const group = new THREE.Group();
  const explodeEntries: MonumentBuildResult['explodeEntries'] = [];
  const emissiveAccents: MonumentBuildResult['emissiveAccents'] = [];
  const pointLights: THREE.PointLight[] = [];
  const waterMeshes: MonumentBuildResult['waterMeshes'] = [];

  // Continuous Roman Forum Stone & Earth Ground
  const stage = createContinuousGround(textures, {
    horizonColor: 0x5c5548,
    plazaRadius: 15.5,
    plazaTint: 0x7c7365,
  });
  group.add(stage);

  // Mediterranean Stone Pines flanking the ancient piazza
  const pineCoords: Array<[number, number, number]> = [
    [-11.2, 0, -6.5],
    [-12.0, 0, 3.2],
    [11.4, 0, -5.8],
    [11.8, 0, 4.8],
    [-2.5, 0, -12.6],
    [3.8, 0, -12.2],
  ];
  stage.add(createOrganicTrees(pineCoords, 0x3b5732, 'pine', 1.25));

  // Materials
  const travertineMat = new THREE.MeshStandardMaterial({
    color: 0xd7c6aa,
    map: textures.travertineMap,
    bumpMap: textures.travertineBump,
    bumpScale: 0.06,
    roughness: 0.89,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });

  const innerStoneMat = new THREE.MeshStandardMaterial({
    color: 0xc0a98b,
    map: textures.travertineMap,
    bumpMap: textures.travertineBump,
    bumpScale: 0.045,
    roughness: 0.91,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });

  const romanBrickMat = new THREE.MeshStandardMaterial({
    color: 0x9b664b,
    map: textures.travertineMap,
    bumpMap: textures.travertineBump,
    bumpScale: 0.04,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });

  const arenaSandMat = new THREE.MeshStandardMaterial({
    color: 0xcab28b,
    roughness: 0.96,
    metalness: 0.0,
  });

  const arcadeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe0a8,
    emissive: 0xffa43b,
    emissiveIntensity: 0,
    roughness: 0.35,
  });
  emissiveAccents.push({ material: arcadeGlowMat, maxIntensity: 1.9 });

  const rxOuter = 8.1;
  const rzOuter = 6.45;
  const totalBays = 48;

  // --- LAYER 0: Travertine Apron Podium & Deep Hypogeum Labyrinth ---
  const arenaGroup = new THREE.Group();

  // Elliptical base podium
  const podiumGeo = new THREE.CylinderGeometry(1, 1, 0.34, 64);
  podiumGeo.scale(rxOuter + 0.85, 1, rzOuter + 0.85);
  const podium = new THREE.Mesh(podiumGeo, innerStoneMat);
  podium.position.y = 0.17;
  podium.receiveShadow = true;
  arenaGroup.add(podium);

  // Hypogeum sunken floor
  const hypoFloorGeo = new THREE.CylinderGeometry(1, 1, 0.14, 48);
  hypoFloorGeo.scale(4.95, 1, 3.65);
  const hypoFloor = new THREE.Mesh(hypoFloorGeo, arenaSandMat);
  hypoFloor.position.y = 0.38;
  hypoFloor.receiveShadow = true;
  arenaGroup.add(hypoFloor);

  // Brick longitudinal + curved hypogeum corridor walls
  for (let i = -4; i <= 4; i++) {
    const zOff = i * 0.68;
    const norm = Math.min(0.95, Math.abs(zOff) / 3.45);
    const len = Math.sqrt(Math.max(0.08, 1 - norm * norm)) * 8.9;
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(len, 0.72, 0.15),
      romanBrickMat,
    );
    wall.position.set(0, 0.78, zOff);
    wall.castShadow = true;
    wall.receiveShadow = true;
    arenaGroup.add(wall);
  }

  // Elliptical inner brick & travertine arena podium wall
  const arenaWallShape = new THREE.Shape();
  arenaWallShape.absellipse(0, 0, 5.15, 3.85, 0, Math.PI * 2, false, 0);
  const arenaWallHole = new THREE.Path();
  arenaWallHole.absellipse(0, 0, 4.82, 3.55, 0, Math.PI * 2, true, 0);
  arenaWallShape.holes.push(arenaWallHole);
  const arenaWallGeo = new THREE.ExtrudeGeometry(arenaWallShape, {
    depth: 1.05,
    bevelEnabled: false,
    curveSegments: 56,
  });
  arenaWallGeo.rotateX(-Math.PI / 2);
  const arenaWall = new THREE.Mesh(arenaWallGeo, innerStoneMat);
  arenaWall.position.y = 0.34;
  arenaWall.castShadow = true;
  arenaWall.receiveShadow = true;
  arenaGroup.add(arenaWall);

  // Partial Reconstructed Timber & Sand Arena Deck (East half)
  const deckShape = new THREE.Shape();
  deckShape.absellipse(0, 0, 4.8, 3.52, -Math.PI * 0.42, Math.PI * 0.42, false, 0);
  deckShape.lineTo(0, 0);
  deckShape.closePath();
  const arenaDeckGeo = new THREE.ExtrudeGeometry(deckShape, {
    depth: 0.14,
    bevelEnabled: false,
    curveSegments: 32,
  });
  arenaDeckGeo.rotateX(Math.PI / 2);
  const arenaDeck = new THREE.Mesh(arenaDeckGeo, arenaSandMat);
  arenaDeck.position.y = 1.24;
  arenaDeck.castShadow = true;
  arenaDeck.receiveShadow = true;
  arenaGroup.add(arenaDeck);

  const arenaLight = new THREE.PointLight(0xffac4b, 0, 20, 1.5);
  arenaLight.position.set(0, 2.4, 0);
  arenaGroup.add(arenaLight);
  pointLights.push(arenaLight);

  group.add(arenaGroup);

  // --- LAYER 1: Radial Vaulted Substructure Ribs & Stepped Cavea Seating ---
  const caveaGroup = new THREE.Group();
  const dummy = new THREE.Object3D();

  // Radial travertine & brick structural rib walls radiating from arena wall to outer ring
  const ribGeo = new THREE.BoxGeometry(2.55, 1.0, 0.22);
  const ribMatrices: THREE.Matrix4[] = [];
  for (let b = 0; b < totalBays; b++) {
    const theta = (b / totalBays) * Math.PI * 2;
    const midRx = 6.45;
    const midRz = 5.05;
    const x = Math.cos(theta) * midRx;
    const z = Math.sin(theta) * midRz;
    const radialAng = Math.atan2(z, x);

    // Lower radial pier
    dummy.position.set(x, 1.05, z);
    dummy.rotation.set(0, -radialAng, 0);
    dummy.scale.set(1, 1.4, 1);
    dummy.updateMatrix();
    ribMatrices.push(dummy.matrix.clone());

    // Upper radial pier on intact side
    if (!(theta > Math.PI * 0.92 && theta < Math.PI * 1.88)) {
      dummy.position.set(x * 1.04, 2.35, z * 1.04);
      dummy.rotation.set(0, -radialAng, 0);
      dummy.scale.set(0.85, 1.35, 1);
      dummy.updateMatrix();
      ribMatrices.push(dummy.matrix.clone());
    }
  }
  const ribInst = new THREE.InstancedMesh(ribGeo, romanBrickMat, ribMatrices.length);
  ribMatrices.forEach((m, i) => ribInst.setMatrixAt(i, m));
  ribInst.instanceMatrix.needsUpdate = true;
  ribInst.computeBoundingSphere();
  ribInst.castShadow = true;
  ribInst.receiveShadow = true;
  caveaGroup.add(ribInst);

  // Stepped marble/travertine Cavea seating tiers on the preserved southern arc
  for (let t = 0; t < 4; t++) {
    const rInX = 5.12 + t * 0.56;
    const rInZ = 3.82 + t * 0.48;
    const rOutX = rInX + 0.56;
    const rOutZ = rInZ + 0.48;

    const ringShape = new THREE.Shape();
    ringShape.absellipse(0, 0, rOutX, rOutZ, -Math.PI * 0.15, Math.PI * 0.95, false, 0);
    ringShape.absellipse(0, 0, rInX, rInZ, Math.PI * 0.95, -Math.PI * 0.15, true, 0);
    ringShape.closePath();

    const stepGeo = new THREE.ExtrudeGeometry(ringShape, {
      depth: 0.42,
      bevelEnabled: false,
      curveSegments: 48,
    });
    stepGeo.rotateX(-Math.PI / 2);
    const stepMesh = new THREE.Mesh(stepGeo, innerStoneMat);
    stepMesh.position.y = 1.35 + t * 0.46;
    stepMesh.castShadow = true;
    stepMesh.receiveShadow = true;
    caveaGroup.add(stepMesh);
  }

  group.add(caveaGroup);
  registerExplode(explodeEntries, caveaGroup, 1.35);

  // --- LAYER 2: Iconic 4-Story Outer Travertine Facade (True Arches + Engaged Columns + Attic Wall) ---
  const facadeGroup = new THREE.Group();

  // Arc length per bay around ellipse (~0.95 units wide)
  const archBayGeo = createRomanArchBayGeometry(1.06, 1.24, 0.54, 0.34, 0.68);
  const engagedColGeo = new THREE.CylinderGeometry(0.085, 0.1, 1.15, 10);
  const atticBayGeo = new THREE.BoxGeometry(1.06, 1.32, 0.48);
  const atticPilasterGeo = new THREE.BoxGeometry(0.14, 1.32, 0.56);
  const mastCorbelGeo = new THREE.BoxGeometry(0.14, 0.16, 0.64);
  const glowArchGeo = new THREE.BoxGeometry(0.46, 0.72, 0.14);

  const archBayMatrices: THREE.Matrix4[] = [];
  const colMatrices: THREE.Matrix4[] = [];
  const atticMatrices: THREE.Matrix4[] = [];
  const pilasterMatrices: THREE.Matrix4[] = [];
  const corbelMatrices: THREE.Matrix4[] = [];
  const glowMatrices: THREE.Matrix4[] = [];

  for (let b = 0; b < totalBays; b++) {
    const theta = (b / totalBays) * Math.PI * 2;
    const x = Math.cos(theta) * rxOuter;
    const z = Math.sin(theta) * rzOuter;
    const tangentAngle = Math.atan2(rzOuter * Math.cos(theta), -rxOuter * Math.sin(theta));

    // Pier midpoint angle for engaged columns
    const pierTheta = theta + (Math.PI * 2) / totalBays / 2;
    const px = Math.cos(pierTheta) * (rxOuter + 0.16);
    const pz = Math.sin(pierTheta) * (rzOuter + 0.16);
    const pAngle = Math.atan2(rzOuter * Math.cos(pierTheta), -rxOuter * Math.sin(pierTheta));

    // Tiers 0, 1, 2 (Arcaded stories)
    for (let tier = 0; tier < 3; tier++) {
      // Historical outer-wall ruin profile:
      // Tier 0 & 1 complete around ellipse; Tier 2 steps back along north-west ruined arc
      const isRuinedGap = tier === 2 && theta > Math.PI * 0.92 && theta < Math.PI * 1.88;
      if (isRuinedGap) continue;

      const tierY = 0.34 + tier * 1.28;
      dummy.position.set(x, tierY, z);
      dummy.rotation.set(0, -tangentAngle, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      archBayMatrices.push(dummy.matrix.clone());

      // Engaged half-column on each pier
      dummy.position.set(px, tierY + 0.62, pz);
      dummy.rotation.set(0, -pAngle, 0);
      dummy.updateMatrix();
      colMatrices.push(dummy.matrix.clone());

      // Subtle warm glow deep inside arched corridors
      dummy.position.set(x * 0.95, tierY + 0.45, z * 0.95);
      dummy.rotation.set(0, -tangentAngle, 0);
      dummy.updateMatrix();
      glowMatrices.push(dummy.matrix.clone());
    }

    // Tier 3: Solid Attic Wall (surviving southern half + stepped ruin edge)
    const inAtticArc = !(theta > Math.PI * 0.85 && theta < Math.PI * 1.92);
    if (inAtticArc) {
      const atticY = 0.34 + 3 * 1.28 + 0.66;
      dummy.position.set(x, atticY, z);
      dummy.rotation.set(0, -tangentAngle, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      atticMatrices.push(dummy.matrix.clone());

      dummy.position.set(px * 0.985, atticY, pz * 0.985);
      dummy.rotation.set(0, -pAngle, 0);
      dummy.updateMatrix();
      pilasterMatrices.push(dummy.matrix.clone());

      // Velarium wooden-mast stone corbel brackets along top cornice
      dummy.position.set(x * 1.015, atticY + 0.42, z * 1.015);
      dummy.rotation.set(0, -tangentAngle, 0);
      dummy.updateMatrix();
      corbelMatrices.push(dummy.matrix.clone());
    }
  }

  const archBayInst = new THREE.InstancedMesh(archBayGeo, travertineMat, archBayMatrices.length);
  archBayMatrices.forEach((m, i) => archBayInst.setMatrixAt(i, m));
  archBayInst.instanceMatrix.needsUpdate = true;
  archBayInst.computeBoundingSphere();
  archBayInst.castShadow = true;
  archBayInst.receiveShadow = true;

  const colInst = new THREE.InstancedMesh(engagedColGeo, travertineMat, colMatrices.length);
  colMatrices.forEach((m, i) => colInst.setMatrixAt(i, m));
  colInst.instanceMatrix.needsUpdate = true;
  colInst.computeBoundingSphere();
  colInst.castShadow = true;

  const atticInst = new THREE.InstancedMesh(atticBayGeo, travertineMat, atticMatrices.length);
  atticMatrices.forEach((m, i) => atticInst.setMatrixAt(i, m));
  atticInst.instanceMatrix.needsUpdate = true;
  atticInst.computeBoundingSphere();
  atticInst.castShadow = true;
  atticInst.receiveShadow = true;

  const pilasterInst = new THREE.InstancedMesh(
    atticPilasterGeo,
    travertineMat,
    pilasterMatrices.length,
  );
  pilasterMatrices.forEach((m, i) => pilasterInst.setMatrixAt(i, m));
  pilasterInst.instanceMatrix.needsUpdate = true;
  pilasterInst.computeBoundingSphere();

  const corbelInst = new THREE.InstancedMesh(
    mastCorbelGeo,
    innerStoneMat,
    corbelMatrices.length,
  );
  corbelMatrices.forEach((m, i) => corbelInst.setMatrixAt(i, m));
  corbelInst.instanceMatrix.needsUpdate = true;
  corbelInst.computeBoundingSphere();

  const glowInst = new THREE.InstancedMesh(glowArchGeo, arcadeGlowMat, glowMatrices.length);
  glowMatrices.forEach((m, i) => glowInst.setMatrixAt(i, m));
  glowInst.instanceMatrix.needsUpdate = true;
  glowInst.computeBoundingSphere();

  facadeGroup.add(archBayInst, colInst, atticInst, pilasterInst, corbelInst, glowInst);

  // Continuous Elliptical Entablature String-Course Cornices between Tiers 1, 2, 3
  [1.6, 2.88].forEach((cy) => {
    const cShape = new THREE.Shape();
    cShape.absellipse(0, 0, rxOuter + 0.36, rzOuter + 0.36, 0, Math.PI * 2, false, 0);
    const cHole = new THREE.Path();
    cHole.absellipse(0, 0, rxOuter - 0.3, rzOuter - 0.3, 0, Math.PI * 2, true, 0);
    cShape.holes.push(cHole);
    const cGeo = new THREE.ExtrudeGeometry(cShape, {
      depth: 0.14,
      bevelEnabled: false,
      curveSegments: 64,
    });
    cGeo.rotateX(-Math.PI / 2);
    const cMesh = new THREE.Mesh(cGeo, travertineMat);
    cMesh.position.y = cy;
    cMesh.castShadow = true;
    cMesh.receiveShadow = true;
    facadeGroup.add(cMesh);
  });

  // Top Crown Cornice along the surviving southern Attic Wall
  const atticCrownShape = new THREE.Shape();
  atticCrownShape.absellipse(
    0,
    0,
    rxOuter + 0.42,
    rzOuter + 0.42,
    -Math.PI * 0.08,
    Math.PI * 0.85,
    false,
    0,
  );
  atticCrownShape.absellipse(
    0,
    0,
    rxOuter - 0.3,
    rzOuter - 0.3,
    Math.PI * 0.85,
    -Math.PI * 0.08,
    true,
    0,
  );
  atticCrownShape.closePath();
  const atticCrownGeo = new THREE.ExtrudeGeometry(atticCrownShape, {
    depth: 0.18,
    bevelEnabled: false,
    curveSegments: 48,
  });
  atticCrownGeo.rotateX(-Math.PI / 2);
  const atticCrownMesh = new THREE.Mesh(atticCrownGeo, travertineMat);
  atticCrownMesh.position.y = 5.46;
  atticCrownMesh.castShadow = true;
  facadeGroup.add(atticCrownMesh);

  group.add(facadeGroup);
  registerExplode(explodeEntries, facadeGroup, 2.75);

  return { group, explodeEntries, emissiveAccents, pointLights, waterMeshes };
}
