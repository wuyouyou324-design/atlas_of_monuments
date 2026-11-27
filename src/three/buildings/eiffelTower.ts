import * as THREE from 'three';
import { TextureBundle } from '../textures';
import {
  MonumentBuildResult,
  createAnimatedWaterMaterial,
  createContinuousGround,
  createOrganicTrees,
  makeStrutMatrix,
  registerExplode,
} from './shared';

/**
 * Computes the outer/center centerline coordinate of one corner of the Eiffel Tower
 * along Eiffel's exponential wind-resistance curve from y=0.55 to y=16.5.
 */
function towerCenterlineAtY(y: number): number {
  if (y <= 7.2) {
    const t = THREE.MathUtils.clamp((y - 0.55) / (7.2 - 0.55), 0, 1);
    // Exponential concave taper from 3.45 -> 1.12
    return 1.12 + 2.33 * Math.pow(1 - t, 1.52);
  }
  const t2 = THREE.MathUtils.clamp((y - 7.2) / (16.5 - 7.2), 0, 1);
  // Slender concave spire taper from 1.12 -> 0.34
  return 0.34 + 0.78 * Math.pow(1 - t2, 1.65);
}

function legHalfWidthAtY(y: number): number {
  const t = THREE.MathUtils.clamp((y - 0.55) / (7.2 - 0.55), 0, 1);
  return THREE.MathUtils.lerp(0.68, 0.25, t);
}

export function buildEiffelTower(textures: TextureBundle): MonumentBuildResult {
  const group = new THREE.Group();
  const explodeEntries: MonumentBuildResult['explodeEntries'] = [];
  const emissiveAccents: MonumentBuildResult['emissiveAccents'] = [];
  const pointLights: THREE.PointLight[] = [];
  const waterMeshes: MonumentBuildResult['waterMeshes'] = [];

  // Continuous Champ de Mars Parisian Parkland & Plaza
  const stage = createContinuousGround(textures, {
    horizonColor: 0x3b4838,
    plazaRadius: 14.5,
    plazaTint: 0x6b665d,
  });
  group.add(stage);

  // Manicured Parisian Grass Parterres
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x3f5839,
    roughness: 0.92,
    metalness: 0.0,
  });
  const leftLawn = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.05, 16), grassMat);
  leftLawn.position.set(-8.6, 0.025, 2.5);
  leftLawn.receiveShadow = true;
  const rightLawn = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.05, 16), grassMat);
  rightLawn.position.set(8.6, 0.025, 2.5);
  rightLawn.receiveShadow = true;
  stage.add(leftLawn, rightLawn);

  // Trocadero / Champ de Mars Reflecting Basin
  const poolStoneMat = new THREE.MeshStandardMaterial({
    color: 0xa49b8d,
    map: textures.travertineMap,
    bumpMap: textures.travertineBump,
    bumpScale: 0.03,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });
  const poolBasin = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 7.6), poolStoneMat);
  poolBasin.position.set(0, 0.07, 9.2);
  poolBasin.receiveShadow = true;
  stage.add(poolBasin);

  const waterMat = createAnimatedWaterMaterial(0x285468);
  const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 7.1, 24, 36), waterMat);
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(0, 0.15, 9.2);
  poolWater.receiveShadow = true;
  stage.add(poolWater);
  waterMeshes.push({ material: waterMat, mesh: poolWater, baseY: 0.15 });

  // Parisian Chestnut / Plane Tree Allées
  const treeCoords: Array<[number, number, number]> = [
    [-7.6, 0.03, -5.0],
    [-7.6, 0.03, -1.5],
    [-7.6, 0.03, 2.0],
    [-7.6, 0.03, 5.5],
    [-7.6, 0.03, 9.0],
    [7.6, 0.03, -5.0],
    [7.6, 0.03, -1.5],
    [7.6, 0.03, 2.0],
    [7.6, 0.03, 5.5],
    [7.6, 0.03, 9.0],
  ];
  stage.add(createOrganicTrees(treeCoords, 0x465d3d, 'broadleaf', 1.15));

  // Distant low-contrast Haussmann skyline blocks far out near fog horizon
  const skylineGeo = new THREE.BoxGeometry(1, 1, 1);
  const skylineMat = new THREE.MeshStandardMaterial({
    color: 0x6f6e6a,
    roughness: 0.9,
  });
  const skylineCount = 36;
  const skylineInst = new THREE.InstancedMesh(skylineGeo, skylineMat, skylineCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < skylineCount; i++) {
    const a = (i / skylineCount) * Math.PI * 2;
    const rad = 46 + (i % 5) * 6;
    const h = 2.2 + ((i * 13) % 7) * 0.45;
    dummy.position.set(Math.cos(a) * rad, h * 0.5 - 0.06, Math.sin(a) * rad);
    dummy.rotation.set(0, -a, 0);
    dummy.scale.set(5 + (i % 3) * 2, h, 3.2);
    dummy.updateMatrix();
    skylineInst.setMatrixAt(i, dummy.matrix);
  }
  skylineInst.instanceMatrix.needsUpdate = true;
  skylineInst.computeBoundingSphere();
  stage.add(skylineInst);

  // Materials
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x6b5647,
    map: textures.ironLatticeMap,
    bumpMap: textures.ironLatticeBump,
    bumpScale: 0.04,
    roughness: 0.46,
    metalness: 0.65,
  });

  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x48382d,
    roughness: 0.38,
    metalness: 0.76,
  });

  const stonePierMat = new THREE.MeshStandardMaterial({
    color: 0xbcae97,
    map: textures.travertineMap,
    bumpMap: textures.travertineBump,
    bumpScale: 0.05,
    roughness: 0.89,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });

  const warmBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xffebb8,
    emissive: 0xffae42,
    emissiveIntensity: 0,
    roughness: 0.2,
  });
  emissiveAccents.push({ material: warmBeaconMat, maxIntensity: 2.4 });

  const strutUnitGeo = new THREE.BoxGeometry(1, 1, 1);

  // --- LAYER 0: Four Battered Stone Hydraulic Piers ---
  const pierGroup = new THREE.Group();
  const signs: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const baseCenter = towerCenterlineAtY(0.55);
  signs.forEach(([sx, sz]) => {
    const px = sx * baseCenter;
    const pz = sz * baseCenter;
    // Stepped masonry foundation plinth
    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.3, 2.0), stonePierMat);
    basePlinth.position.set(px, 0.15, pz);
    basePlinth.castShadow = true;
    basePlinth.receiveShadow = true;
    pierGroup.add(basePlinth);

    const upperPier = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.25, 0.55, 4),
      stonePierMat,
    );
    upperPier.rotation.y = Math.PI / 4;
    upperPier.position.set(px, 0.52, pz);
    upperPier.castShadow = true;
    upperPier.receiveShadow = true;
    pierGroup.add(upperPier);

    // Iron anchor shoe brackets
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 1.42), darkIronMat);
    shoe.position.set(px, 0.78, pz);
    shoe.castShadow = true;
    pierGroup.add(shoe);
  });
  group.add(pierGroup);

  // Helper to build a true open-work 3D lattice section between yStart and yEnd
  function buildLatticeZone(
    yStart: number,
    yEnd: number,
    levels: number,
    includeFourLegs: boolean,
    chordThickness: number,
    braceThickness: number,
  ): THREE.InstancedMesh {
    const matrices: THREE.Matrix4[] = [];
    const dy = (yEnd - yStart) / levels;

    if (includeFourLegs) {
      signs.forEach(([sx, sz]) => {
        for (let i = 0; i < levels; i++) {
          const y0 = yStart + i * dy;
          const y1 = y0 + dy;
          const c0 = towerCenterlineAtY(y0);
          const c1 = towerCenterlineAtY(y1);
          const hw0 = legHalfWidthAtY(y0);
          const hw1 = legHalfWidthAtY(y1);

          // 4 corners of this leg box
          const corners0 = [
            new THREE.Vector3(sx * c0 - hw0, y0, sz * c0 - hw0),
            new THREE.Vector3(sx * c0 + hw0, y0, sz * c0 - hw0),
            new THREE.Vector3(sx * c0 + hw0, y0, sz * c0 + hw0),
            new THREE.Vector3(sx * c0 - hw0, y0, sz * c0 + hw0),
          ];
          const corners1 = [
            new THREE.Vector3(sx * c1 - hw1, y1, sz * c1 - hw1),
            new THREE.Vector3(sx * c1 + hw1, y1, sz * c1 - hw1),
            new THREE.Vector3(sx * c1 + hw1, y1, sz * c1 + hw1),
            new THREE.Vector3(sx * c1 - hw1, y1, sz * c1 + hw1),
          ];

          for (let k = 0; k < 4; k++) {
            const next = (k + 1) % 4;
            // Corner main girder chord
            matrices.push(makeStrutMatrix(corners0[k], corners1[k], chordThickness));
            // Horizontal ring tie
            matrices.push(makeStrutMatrix(corners1[k], corners1[next], braceThickness * 0.9));
            // X-brace diagonal 1 & 2 on each face
            matrices.push(makeStrutMatrix(corners0[k], corners1[next], braceThickness * 0.72));
            matrices.push(makeStrutMatrix(corners0[next], corners1[k], braceThickness * 0.72));
          }
        }
      });
    } else {
      // Single unified tapered 4-sided upper shaft
      for (let i = 0; i < levels; i++) {
        const y0 = yStart + i * dy;
        const y1 = y0 + dy;
        const r0 = towerCenterlineAtY(y0);
        const r1 = towerCenterlineAtY(y1);

        const ring0 = signs.map(([sx, sz]) => new THREE.Vector3(sx * r0, y0, sz * r0));
        const ring1 = signs.map(([sx, sz]) => new THREE.Vector3(sx * r1, y1, sz * r1));

        for (let k = 0; k < 4; k++) {
          const next = (k + 1) % 4;
          matrices.push(makeStrutMatrix(ring0[k], ring1[k], chordThickness));
          matrices.push(makeStrutMatrix(ring1[k], ring1[next], braceThickness * 0.88));
          matrices.push(makeStrutMatrix(ring0[k], ring1[next], braceThickness * 0.72));
          matrices.push(makeStrutMatrix(ring0[next], ring1[k], braceThickness * 0.72));
        }
      }
    }

    const inst = new THREE.InstancedMesh(strutUnitGeo, ironMat, matrices.length);
    matrices.forEach((m, idx) => inst.setMatrixAt(idx, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.castShadow = true;
    inst.receiveShadow = true;
    return inst;
  }

  // --- LAYER 1: Lower Open-Work Legs + Filigree Decorative Arches ---
  const lowerGroup = new THREE.Group();
  lowerGroup.add(buildLatticeZone(0.6, 3.65, 6, true, 0.125, 0.052));

  // Decorative Open-Work Semicircular Arches connecting legs below 1st Deck
  const archStruts: THREE.Matrix4[] = [];
  const archSegments = 16;
  const archBaseY = 0.95;
  const archRadiusOuter = 2.55;
  const archRadiusInner = 2.15;

  for (let side = 0; side < 4; side++) {
    const rotY = (side * Math.PI) / 2;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);

    const toSidePos = (u: number, v: number, depthOff: number) => {
      const lx = u;
      const lz = 2.55 + depthOff;
      return new THREE.Vector3(
        lx * cosR - lz * sinR,
        v,
        lx * sinR + lz * cosR,
      );
    };

    for (let s = 0; s < archSegments; s++) {
      const a0 = (s / archSegments) * Math.PI;
      const a1 = ((s + 1) / archSegments) * Math.PI;
      const xO0 = Math.cos(a0) * archRadiusOuter;
      const yO0 = archBaseY + Math.sin(a0) * archRadiusOuter;
      const xO1 = Math.cos(a1) * archRadiusOuter;
      const yO1 = archBaseY + Math.sin(a1) * archRadiusOuter;

      const xI0 = Math.cos(a0) * archRadiusInner;
      const yI0 = archBaseY + Math.sin(a0) * archRadiusInner;
      const xI1 = Math.cos(a1) * archRadiusInner;
      const yI1 = archBaseY + Math.sin(a1) * archRadiusInner;

      for (const dz of [-0.14, 0.14]) {
        const pO0 = toSidePos(xO0, yO0, dz);
        const pO1 = toSidePos(xO1, yO1, dz);
        const pI0 = toSidePos(xI0, yI0, dz);
        const pI1 = toSidePos(xI1, yI1, dz);
        archStruts.push(makeStrutMatrix(pO0, pO1, 0.07));
        archStruts.push(makeStrutMatrix(pI0, pI1, 0.065));
        archStruts.push(makeStrutMatrix(pO0, pI0, 0.045));
        archStruts.push(makeStrutMatrix(pO0, pI1, 0.038));
      }
    }
  }
  const archInst = new THREE.InstancedMesh(strutUnitGeo, darkIronMat, archStruts.length);
  archStruts.forEach((m, idx) => archInst.setMatrixAt(idx, m));
  archInst.instanceMatrix.needsUpdate = true;
  archInst.computeBoundingSphere();
  archInst.castShadow = true;
  lowerGroup.add(archInst);

  const lowerLight = new THREE.PointLight(0xffad4d, 0, 16, 1.5);
  lowerLight.position.set(0, 2.5, 0);
  lowerGroup.add(lowerLight);
  pointLights.push(lowerLight);

  group.add(lowerGroup);

  // --- LAYER 2: First Observation Deck (57m level) ---
  const deck1Group = new THREE.Group();
  deck1Group.position.y = 3.65;

  const d1Span = towerCenterlineAtY(3.65) * 2 + 1.1; // ~5.1
  const d1Belt = new THREE.Mesh(new THREE.BoxGeometry(d1Span, 0.36, d1Span), darkIronMat);
  d1Belt.position.y = 0.18;
  d1Belt.castShadow = true;
  d1Belt.receiveShadow = true;
  deck1Group.add(d1Belt);

  const d1Gallery = new THREE.Mesh(
    new THREE.BoxGeometry(d1Span * 0.92, 0.28, d1Span * 0.92),
    warmBeaconMat,
  );
  d1Gallery.position.y = 0.45;
  deck1Group.add(d1Gallery);

  const d1Roof = new THREE.Mesh(
    new THREE.BoxGeometry(d1Span + 0.24, 0.14, d1Span + 0.24),
    ironMat,
  );
  d1Roof.position.y = 0.62;
  d1Roof.castShadow = true;
  deck1Group.add(d1Roof);

  // Corner observation pavilions
  signs.forEach(([sx, sz]) => {
    const pav = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.68), ironMat);
    pav.position.set(sx * (d1Span * 0.45), 0.78, sz * (d1Span * 0.45));
    pav.castShadow = true;
    deck1Group.add(pav);
  });

  group.add(deck1Group);
  registerExplode(explodeEntries, deck1Group, 1.0);

  // --- LAYER 3: Mid-Section Lattice + Second Observation Deck (115m level) ---
  const midGroup = new THREE.Group();
  midGroup.add(buildLatticeZone(4.25, 7.2, 5, true, 0.1, 0.044));

  // Diagonal elevator cable track core
  const elevCore = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.0, 0.55), darkIronMat);
  elevCore.position.y = 5.7;
  midGroup.add(elevCore);

  // Second Deck
  const d2Span = towerCenterlineAtY(7.2) * 2 + 0.85; // ~3.1
  const d2Belt = new THREE.Mesh(new THREE.BoxGeometry(d2Span, 0.32, d2Span), darkIronMat);
  d2Belt.position.y = 7.36;
  d2Belt.castShadow = true;
  midGroup.add(d2Belt);

  const d2Gallery = new THREE.Mesh(
    new THREE.BoxGeometry(d2Span * 0.88, 0.24, d2Span * 0.88),
    warmBeaconMat,
  );
  d2Gallery.position.y = 7.62;
  midGroup.add(d2Gallery);

  const d2Cap = new THREE.Mesh(
    new THREE.BoxGeometry(d2Span + 0.18, 0.14, d2Span + 0.18),
    ironMat,
  );
  d2Cap.position.y = 7.78;
  d2Cap.castShadow = true;
  midGroup.add(d2Cap);

  group.add(midGroup);
  registerExplode(explodeEntries, midGroup, 2.2);

  // --- LAYER 4: Upper Spire Lattice, Summit Deck, Lighthouse & Broadcast Mast ---
  const spireGroup = new THREE.Group();
  spireGroup.add(buildLatticeZone(7.85, 16.4, 15, false, 0.088, 0.036));

  // Central elevator tube inside upper spire
  const upperLift = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.22, 8.4, 8),
    darkIronMat,
  );
  upperLift.position.y = 12.1;
  spireGroup.add(upperLift);

  // Third Level Summit Observation Deck (279m)
  const summitBase = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.34, 1.12), darkIronMat);
  summitBase.position.y = 16.55;
  summitBase.castShadow = true;
  spireGroup.add(summitBase);

  const summitGlass = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.32, 0.92), warmBeaconMat);
  summitGlass.position.y = 16.86;
  spireGroup.add(summitGlass);

  const summitCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.62, 0.32, 8),
    ironMat,
  );
  summitCap.position.y = 17.16;
  spireGroup.add(summitCap);

  // Lighthouse Beacon Gallery & Cupola
  const beaconGallery = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.32, 0.42, 12),
    warmBeaconMat,
  );
  beaconGallery.position.y = 17.52;
  spireGroup.add(beaconGallery);

  const cupola = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    darkIronMat,
  );
  cupola.position.y = 17.72;
  spireGroup.add(cupola);

  // Tapered Broadcast Antenna Mast (to 330m)
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.11, 2.0, 10),
    new THREE.MeshStandardMaterial({ color: 0xa69d92, roughness: 0.25, metalness: 0.85 }),
  );
  mast.position.y = 18.85;
  mast.castShadow = true;
  spireGroup.add(mast);

  const summitLight = new THREE.PointLight(0xffb85c, 0, 22, 1.4);
  summitLight.position.set(0, 17.5, 0);
  spireGroup.add(summitLight);
  pointLights.push(summitLight);

  group.add(spireGroup);
  registerExplode(explodeEntries, spireGroup, 3.8);

  return { group, explodeEntries, emissiveAccents, pointLights, waterMeshes };
}
