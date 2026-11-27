import * as THREE from 'three';
import { TextureBundle } from '../textures';
import {
  MonumentBuildResult,
  createContinuousGround,
  createOrganicTrees,
  registerExplode,
} from './shared';

/**
 * Generates an authentic concave Japanese pagoda roof with upturned corner eaves (sori)
 * and solid underside thickness.
 */
function createSweepingPagodaRoofGeometry(
  innerHalf: number,
  outerHalf: number,
  roofHeight: number,
): THREE.BufferGeometry {
  const seg = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  function sampleRoofY(x: number, z: number, thicknessOff: number): number {
    const ax = Math.abs(x);
    const az = Math.abs(z);
    const cheb = Math.max(ax, az);
    const t = THREE.MathUtils.clamp((cheb - innerHalf) / (outerHalf - innerHalf), 0, 1);

    // Concave downward catenary slope from ridge to eave
    const baseSlope = roofHeight * Math.pow(1 - t, 1.55);

    // Classic Japanese corner upturn (sori): strongest along the diagonal corners near the edge
    const diagFactor = cheb > 1e-4 ? Math.pow(Math.min(ax, az) / cheb, 1.6) : 0;
    const edgeFactor = Math.pow(t, 2.2);
    const sori = roofHeight * 0.28 * diagFactor * edgeFactor;

    return baseSlope + sori + thicknessOff;
  }

  // Generate 4 trapezoidal roof faces + top cap (clean grid per quadrant or full square grid)
  // Full square grid (u, v in [-1, 1]) mapped to top & bottom surfaces
  const stride = seg + 1;
  const layerVerts = stride * stride;

  for (let layer = 0; layer < 2; layer++) {
    const off = layer === 0 ? 0 : -0.11;
    for (let iz = 0; iz <= seg; iz++) {
      const fz = (iz / seg) * 2 - 1;
      for (let ix = 0; ix <= seg; ix++) {
        const fx = (ix / seg) * 2 - 1;
        const x = fx * outerHalf;
        const z = fz * outerHalf;
        const y = sampleRoofY(x, z, off);
        positions.push(x, y, z);
        uvs.push(ix / seg, iz / seg);
      }
    }
  }

  // Top faces
  for (let iz = 0; iz < seg; iz++) {
    for (let ix = 0; ix < seg; ix++) {
      const a = iz * stride + ix;
      const b = a + 1;
      const c = (iz + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  // Bottom faces
  for (let iz = 0; iz < seg; iz++) {
    for (let ix = 0; ix < seg; ix++) {
      const a = layerVerts + iz * stride + ix;
      const b = a + 1;
      const c = layerVerts + (iz + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  // 4 Outer eave fascia edges
  for (let i = 0; i < seg; i++) {
    // z = -outerHalf
    const t0 = i;
    const t1 = i + 1;
    const b0 = layerVerts + i;
    const b1 = layerVerts + i + 1;
    indices.push(t0, t1, b0, t1, b1, b0);

    // z = +outerHalf
    const t2 = seg * stride + i;
    const t3 = t2 + 1;
    const b2 = layerVerts + seg * stride + i;
    const b3 = b2 + 1;
    indices.push(t2, b2, t3, t3, b2, b3);

    // x = -outerHalf
    const t4 = i * stride;
    const t5 = (i + 1) * stride;
    const b4 = layerVerts + t4;
    const b5 = layerVerts + t5;
    indices.push(t4, b4, t5, t5, b4, b5);

    // x = +outerHalf
    const t6 = i * stride + seg;
    const t7 = (i + 1) * stride + seg;
    const b6 = layerVerts + t6;
    const b7 = layerVerts + t7;
    indices.push(t6, t7, b6, t7, b7, b6);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildHoryujiPagoda(textures: TextureBundle): MonumentBuildResult {
  const group = new THREE.Group();
  const explodeEntries: MonumentBuildResult['explodeEntries'] = [];
  const emissiveAccents: MonumentBuildResult['emissiveAccents'] = [];
  const pointLights: THREE.PointLight[] = [];
  const waterMeshes: MonumentBuildResult['waterMeshes'] = [];

  // Continuous Nara Temple Courtyard with Raked Zen Gravel
  const stage = createContinuousGround(textures, {
    horizonColor: 0x3b4938,
    plazaRadius: 14.5,
    plazaTint: 0xbbb6a8,
    plazaMap: textures.zenGravelMap,
    plazaBump: textures.zenGravelBump,
  });
  group.add(stage);

  // Nara Temple Black Pines & Sakura Trees
  const pineCoords: Array<[number, number, number]> = [
    [-8.6, 0, -6.6],
    [-9.8, 0, 2.8],
    [9.2, 0, -5.8],
    [9.4, 0, 4.6],
    [-4.5, 0, -10.8],
    [5.2, 0, -10.4],
  ];
  stage.add(createOrganicTrees(pineCoords, 0x2c472f, 'pine', 1.2));

  const sakuraCoords: Array<[number, number, number]> = [
    [-7.0, 0, 6.8],
    [7.2, 0, -7.8],
  ];
  stage.add(createOrganicTrees(sakuraCoords, 0xd999a6, 'broadleaf', 1.05));

  // Materials
  const stonePlinthMat = new THREE.MeshStandardMaterial({
    color: 0x9e988e,
    map: textures.travertineMap,
    bumpMap: textures.travertineBump,
    bumpScale: 0.04,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });

  const vermilionTimberMat = new THREE.MeshStandardMaterial({
    color: 0x9b3626,
    roughness: 0.64,
    metalness: 0.02,
    envMapIntensity: 0.3,
  });

  const darkTimberMat = new THREE.MeshStandardMaterial({
    color: 0x4f2a1d,
    roughness: 0.78,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });

  const plasterWallMat = new THREE.MeshStandardMaterial({
    color: 0xe3dcd0,
    roughness: 0.93,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });

  const kawaraRoofMat = new THREE.MeshStandardMaterial({
    color: 0x3a4049,
    map: textures.kawaraRoofMap,
    bumpMap: textures.kawaraRoofBump,
    bumpScale: 0.05,
    roughness: 0.62,
    metalness: 0.14,
  });

  const bronzeSpireMat = new THREE.MeshStandardMaterial({
    color: 0xc29a4b,
    roughness: 0.24,
    metalness: 0.88,
  });

  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a6,
    emissive: 0xff9f38,
    emissiveIntensity: 0,
    roughness: 0.28,
  });
  emissiveAccents.push({ material: lanternGlowMat, maxIntensity: 2.2 });

  // --- LAYER 0: Double-Tiered Stone Kidan Platform, Tōrō Lanterns & Central Shinbashira ---
  const kidanGroup = new THREE.Group();

  const lowerKidan = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.48, 8.4), stonePlinthMat);
  lowerKidan.position.y = 0.24;
  lowerKidan.castShadow = true;
  lowerKidan.receiveShadow = true;

  const upperKidan = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.36, 7.2), stonePlinthMat);
  upperKidan.position.y = 0.66;
  upperKidan.castShadow = true;
  upperKidan.receiveShadow = true;
  kidanGroup.add(lowerKidan, upperKidan);

  // Front stone approach steps
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.34), stonePlinthMat);
    step.position.set(0, 0.08 + s * 0.16, 4.65 - s * 0.3);
    step.castShadow = true;
    step.receiveShadow = true;
    kidanGroup.add(step);
  }

  // Traditional Carved Stone Tōrō Lanterns flanking the stairs
  [-2.8, 2.8].forEach((lx) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.18, 6), stonePlinthMat);
    base.position.set(lx, 0.09, 5.2);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.92, 8), stonePlinthMat);
    post.position.set(lx, 0.64, 5.2);
    post.castShadow = true;
    const firebox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.28), lanternGlowMat);
    firebox.position.set(lx, 1.22, 5.2);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.24, 6), stonePlinthMat);
    roof.position.set(lx, 1.46, 5.2);
    const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), stonePlinthMat);
    jewel.position.set(lx, 1.61, 5.2);
    kidanGroup.add(base, post, firebox, roof, jewel);
  });

  // Full-height Central Hinoki Cypress Shinbashira Pillar (seismic damper core!)
  const shinbashira = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.34, 9.6, 16),
    vermilionTimberMat,
  );
  shinbashira.position.y = 5.4;
  shinbashira.castShadow = true;
  kidanGroup.add(shinbashira);

  const courtyardLight = new THREE.PointLight(0xffa748, 0, 18, 1.5);
  courtyardLight.position.set(0, 1.8, 4.8);
  kidanGroup.add(courtyardLight);
  pointLights.push(courtyardLight);

  group.add(kidanGroup);

  // --- Helper: Complete Pagoda Roof with Sori Eaves, Hip Ridges & Exposed Taruki Rafters ---
  function createPagodaRoof(coreSize: number, roofSpan: number, roofHeight: number): THREE.Group {
    const roof = new THREE.Group();
    const innerHalf = coreSize * 0.24;
    const outerHalf = roofSpan * 0.5;

    const roofGeo = createSweepingPagodaRoofGeometry(innerHalf, outerHalf, roofHeight);
    const roofMesh = new THREE.Mesh(roofGeo, kawaraRoofMat);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    roof.add(roofMesh);

    // Four Diagonal Corner Hip Ridges (Kudarimune) accentuating the sweeping curve
    [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ].forEach(([sx, sz]) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * innerHalf * 0.9, roofHeight * 0.98, sz * innerHalf * 0.9),
        new THREE.Vector3(sx * outerHalf * 0.58, roofHeight * 0.42, sz * outerHalf * 0.58),
        new THREE.Vector3(sx * outerHalf * 0.98, roofHeight * 0.26, sz * outerHalf * 0.98),
      ]);
      const hipMesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 10, 0.055, 6, false),
        kawaraRoofMat,
      );
      hipMesh.castShadow = true;
      roof.add(hipMesh);
    });

    // Exposed Wooden Rafter Tails (Taruki) beneath the eaves
    const rafterGeo = new THREE.BoxGeometry(0.055, 0.055, outerHalf * 0.52);
    const rafterDummy = new THREE.Object3D();
    const perSide = 9;
    const rafterInst = new THREE.InstancedMesh(rafterGeo, darkTimberMat, perSide * 4);
    let idx = 0;
    for (let side = 0; side < 4; side++) {
      const rotY = (side * Math.PI) / 2;
      for (let i = 0; i < perSide; i++) {
        const u = ((i / (perSide - 1)) * 2 - 1) * (outerHalf * 0.8);
        const lx = u;
        const lz = outerHalf * 0.72;
        const rx = lx * Math.cos(rotY) - lz * Math.sin(rotY);
        const rz = lx * Math.sin(rotY) + lz * Math.cos(rotY);
        rafterDummy.position.set(rx, -0.02, rz);
        rafterDummy.rotation.set(0.18 * Math.cos(rotY), rotY, -0.18 * Math.sin(rotY));
        rafterDummy.updateMatrix();
        rafterInst.setMatrixAt(idx++, rafterDummy.matrix);
      }
    }
    rafterInst.instanceMatrix.needsUpdate = true;
    rafterInst.computeBoundingSphere();
    roof.add(rafterInst);

    return roof;
  }

  // --- LAYERS 1..5: Five Tapering Cypress-and-Plaster Stories ---
  let currentY = 0.84;
  const storySpecs = [
    { coreSize: 3.55, height: 1.56, roofSpan: 6.45, roofH: 0.95, explodeOffset: 0.45 },
    { coreSize: 3.05, height: 1.38, roofSpan: 5.65, roofH: 0.85, explodeOffset: 1.2 },
    { coreSize: 2.58, height: 1.24, roofSpan: 4.92, roofH: 0.78, explodeOffset: 2.0 },
    { coreSize: 2.16, height: 1.12, roofSpan: 4.25, roofH: 0.7, explodeOffset: 2.9 },
    { coreSize: 1.76, height: 1.02, roofSpan: 3.62, roofH: 0.64, explodeOffset: 3.9 },
  ];

  storySpecs.forEach((spec, idx) => {
    const storyGroup = new THREE.Group();
    storyGroup.position.y = currentY;

    // White shikkui plaster core
    const wallCore = new THREE.Mesh(
      new THREE.BoxGeometry(spec.coreSize, spec.height, spec.coreSize),
      plasterWallMat,
    );
    wallCore.position.y = spec.height * 0.5;
    wallCore.castShadow = true;
    wallCore.receiveShadow = true;
    storyGroup.add(wallCore);

    // Vermilion Structural Columns & Kumimono Cloud Bracket Complexes
    const half = spec.coreSize * 0.5 + 0.02;
    const colOffsets: Array<[number, number]> = [
      [-half, -half],
      [half, -half],
      [half, half],
      [-half, half],
      [-half * 0.38, half],
      [half * 0.38, half],
      [-half * 0.38, -half],
      [half * 0.38, -half],
      [half, -half * 0.38],
      [half, half * 0.38],
      [-half, -half * 0.38],
      [-half, half * 0.38],
    ];
    colOffsets.forEach(([cx, cz]) => {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.088, spec.height, 10),
        vermilionTimberMat,
      );
      col.position.set(cx, spec.height * 0.5, cz);
      col.castShadow = true;
      storyGroup.add(col);

      // Stepped Kumimono bracket block at top of column
      const bracket = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.14, 0.24),
        vermilionTimberMat,
      );
      bracket.position.set(cx * 1.06, spec.height - 0.02, cz * 1.06);
      bracket.castShadow = true;
      storyGroup.add(bracket);
    });

    // Horizontal Vermilion Tie Beams & Wrap-around Balconies (Kōran) on stories 2–5
    if (idx > 0) {
      const balcSpan = spec.coreSize + 0.56;
      const balcDeck = new THREE.Mesh(
        new THREE.BoxGeometry(balcSpan, 0.08, balcSpan),
        darkTimberMat,
      );
      balcDeck.position.y = 0.04;
      storyGroup.add(balcDeck);

      // Perimeter balustrade rail
      const railOffset = balcSpan * 0.5 - 0.04;
      [
        [0, railOffset, balcSpan, 0.06],
        [0, -railOffset, balcSpan, 0.06],
        [railOffset, 0, 0.06, balcSpan],
        [-railOffset, 0, 0.06, balcSpan],
      ].forEach(([rx, rz, rw, rd]) => {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(rw, 0.06, rd),
          vermilionTimberMat,
        );
        rail.position.set(rx, 0.26, rz);
        storyGroup.add(rail);
      });
    } else {
      // Ground floor illuminated central sanctuary lattice doors
      const doorGlow = new THREE.Mesh(
        new THREE.BoxGeometry(spec.coreSize * 0.32, spec.height * 0.64, spec.coreSize + 0.08),
        lanternGlowMat,
      );
      doorGlow.position.y = spec.height * 0.44;
      const doorGlowSide = new THREE.Mesh(
        new THREE.BoxGeometry(spec.coreSize + 0.08, spec.height * 0.64, spec.coreSize * 0.32),
        lanternGlowMat,
      );
      doorGlowSide.position.y = spec.height * 0.44;
      storyGroup.add(doorGlow, doorGlowSide);
    }

    // Sweeping Concave Kawara Roof
    const roof = createPagodaRoof(spec.coreSize, spec.roofSpan, spec.roofH);
    roof.position.y = spec.height + 0.06;
    storyGroup.add(roof);

    group.add(storyGroup);
    registerExplode(explodeEntries, storyGroup, spec.explodeOffset);

    currentY += spec.height + 0.46;
  });

  // --- LAYER 6: Sacred Bronze Sōrin Spire with Suien Water-Flame Filigree ---
  const sorinGroup = new THREE.Group();
  sorinGroup.position.y = currentY + 0.32;

  const robanBase = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.34, 0.9), bronzeSpireMat);
  robanBase.position.y = 0.17;
  robanBase.castShadow = true;
  sorinGroup.add(robanBase);

  const fukubachi = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    bronzeSpireMat,
  );
  fukubachi.position.y = 0.34;
  sorinGroup.add(fukubachi);

  const spireMast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.11, 2.85, 16),
    bronzeSpireMat,
  );
  spireMast.position.y = 1.8;
  spireMast.castShadow = true;
  sorinGroup.add(spireMast);

  // 9 Concentric Kurin Rings
  for (let r = 0; r < 9; r++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.19 - r * 0.008, 0.025, 8, 22),
      bronzeSpireMat,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.8 + r * 0.16;
    sorinGroup.add(ring);
  }

  // 4 Pierced Water-Flame Filigree Fins (Suien) near top of spire
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.quadraticCurveTo(0.22, 0.15, 0.18, 0.36);
  finShape.quadraticCurveTo(0.08, 0.52, 0, 0.58);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.02,
    bevelEnabled: false,
  });
  for (let f = 0; f < 4; f++) {
    const fin = new THREE.Mesh(finGeo, bronzeSpireMat);
    fin.position.y = 2.32;
    fin.rotation.y = (f * Math.PI) / 2;
    sorinGroup.add(fin);
  }

  // Hōju Sacred Jewel
  const hoju = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 1), bronzeSpireMat);
  hoju.position.y = 3.25;
  sorinGroup.add(hoju);

  group.add(sorinGroup);
  registerExplode(explodeEntries, sorinGroup, 4.9);

  return { group, explodeEntries, emissiveAccents, pointLights, waterMeshes };
}
