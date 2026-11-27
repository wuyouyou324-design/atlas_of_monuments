import * as THREE from 'three';
import { TextureBundle } from '../textures';
import {
  MonumentBuildResult,
  createAnimatedWaterMaterial,
  createContinuousGround,
  createOrganicTrees,
  registerExplode,
} from './shared';

/**
 * Creates a pointed 4-centered Mughal / Persian iwan arch module with recessed dark niche backing.
 */
function createPointedArchFrame(
  width: number,
  height: number,
  archWidth: number,
  archHeight: number,
  depth: number,
  frameMat: THREE.Material,
  nicheBackMat: THREE.Material,
  glowMat?: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();

  const hw = width * 0.5;
  const ahw = archWidth * 0.5;
  const springY = archHeight * 0.58;

  const outer = new THREE.Shape();
  outer.moveTo(-hw, 0);
  outer.lineTo(hw, 0);
  outer.lineTo(hw, height);
  outer.lineTo(-hw, height);
  outer.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-ahw, 0);
  hole.lineTo(-ahw, springY);
  hole.quadraticCurveTo(-ahw * 0.65, archHeight * 0.92, 0, archHeight);
  hole.quadraticCurveTo(ahw * 0.65, archHeight * 0.92, ahw, springY);
  hole.lineTo(ahw, 0);
  hole.closePath();
  outer.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
    curveSegments: 16,
  });
  const frameMesh = new THREE.Mesh(geo, frameMat);
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  g.add(frameMesh);

  // Recessed shadowed niche interior
  const backMesh = new THREE.Mesh(
    new THREE.BoxGeometry(archWidth * 0.98, archHeight * 0.92, 0.08),
    nicheBackMat,
  );
  backMesh.position.set(0, archHeight * 0.46, 0.04);
  backMesh.receiveShadow = true;
  g.add(backMesh);

  if (glowMat) {
    const glow = new THREE.Mesh(
      new THREE.BoxGeometry(archWidth * 0.42, archHeight * 0.48, 0.04),
      glowMat,
    );
    glow.position.set(0, archHeight * 0.34, 0.09);
    g.add(glow);
  }

  return g;
}

export function buildTajMahal(textures: TextureBundle): MonumentBuildResult {
  const group = new THREE.Group();
  const explodeEntries: MonumentBuildResult['explodeEntries'] = [];
  const emissiveAccents: MonumentBuildResult['emissiveAccents'] = [];
  const pointLights: THREE.PointLight[] = [];
  const waterMeshes: MonumentBuildResult['waterMeshes'] = [];

  // Continuous Agra Yamuna Garden Ground
  const stage = createContinuousGround(textures, {
    horizonColor: 0x5c5347,
    plazaRadius: 15.5,
    plazaTint: 0x8e5645,
    plazaMap: textures.travertineMap,
    plazaBump: textures.travertineBump,
  });
  group.add(stage);

  // Materials
  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xece5d8,
    map: textures.marbleMap,
    bumpMap: textures.marbleBump,
    bumpScale: 0.03,
    roughness: 0.72,
    metalness: 0.0,
    envMapIntensity: 0.26,
  });

  const pishtaqInlayMat = new THREE.MeshStandardMaterial({
    color: 0xeae3d6,
    map: textures.pietraDuraMap,
    bumpMap: textures.marbleBump,
    bumpScale: 0.025,
    roughness: 0.76,
    metalness: 0.0,
    envMapIntensity: 0.24,
  });

  const recessedMarbleMat = new THREE.MeshStandardMaterial({
    color: 0xc5bcb0,
    map: textures.marbleMap,
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });

  const sandstoneMat = new THREE.MeshStandardMaterial({
    color: 0x994e3f,
    map: textures.travertineMap,
    bumpMap: textures.travertineBump,
    bumpScale: 0.045,
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.22,
  });

  const goldFinialMat = new THREE.MeshStandardMaterial({
    color: 0xe8bc54,
    roughness: 0.18,
    metalness: 0.94,
  });

  const interiorLanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe6b3,
    emissive: 0xffa73d,
    emissiveIntensity: 0,
    roughness: 0.25,
  });
  emissiveAccents.push({ material: interiorLanternMat, maxIntensity: 2.0 });

  // Charbagh Lawns & Central Al-Kawthar Reflecting Canal
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x3b5934, roughness: 0.92 });
  const leftLawn = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.05, 8.8), lawnMat);
  leftLawn.position.set(-5.2, 0.025, 9.2);
  leftLawn.receiveShadow = true;
  const rightLawn = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.05, 8.8), lawnMat);
  rightLawn.position.set(5.2, 0.025, 9.2);
  rightLawn.receiveShadow = true;
  stage.add(leftLawn, rightLawn);

  // Marble Reflecting Pool Border + Al-Kawthar Central Raised Tank
  const poolBorder = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 8.6), marbleMat);
  poolBorder.position.set(0, 0.08, 9.2);
  poolBorder.receiveShadow = true;
  stage.add(poolBorder);

  const centralTank = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 3.4), marbleMat);
  centralTank.position.set(0, 0.11, 9.8);
  centralTank.receiveShadow = true;
  stage.add(centralTank);

  const waterMat = createAnimatedWaterMaterial(0x2a5c70);
  const canalWater = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 8.2, 20, 40), waterMat);
  canalWater.rotation.x = -Math.PI / 2;
  canalWater.position.set(0, 0.17, 9.2);
  stage.add(canalWater);

  const tankWater = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.9, 20, 20), waterMat);
  tankWater.rotation.x = -Math.PI / 2;
  tankWater.position.set(0, 0.23, 9.8);
  stage.add(tankWater);
  waterMeshes.push(
    { material: waterMat, mesh: canalWater, baseY: 0.17 },
    { material: waterMat, mesh: tankWater, baseY: 0.23 },
  );

  // Mughal Cypress Allées along the reflecting pool
  const cypressCoords: Array<[number, number, number]> = [
    [-2.05, 0.03, 5.8],
    [-2.05, 0.03, 7.8],
    [-2.05, 0.03, 11.8],
    [-2.05, 0.03, 13.6],
    [2.05, 0.03, 5.8],
    [2.05, 0.03, 7.8],
    [2.05, 0.03, 11.8],
    [2.05, 0.03, 13.6],
  ];
  stage.add(createOrganicTrees(cypressCoords, 0x2a452d, 'cypress', 1.05));

  // Flanking Red Sandstone Mosque (West) & Jawab Guest House (East) Silhouettes
  [-13.5, 13.5].forEach((sx) => {
    const sideHall = new THREE.Group();
    sideHall.position.set(sx, 0, -1.5);
    const hallBody = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.6, 7.4), sandstoneMat);
    hallBody.position.y = 1.3;
    hallBody.castShadow = true;
    hallBody.receiveShadow = true;
    sideHall.add(hallBody);

    // 3 White Marble Domes on the Mosque / Jawab
    [-2.1, 0, 2.1].forEach((dz, i) => {
      const r = i === 1 ? 0.9 : 0.65;
      const d = new THREE.Mesh(
        new THREE.SphereGeometry(r, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
        marbleMat,
      );
      d.position.set(0, 2.65, dz);
      d.castShadow = true;
      sideHall.add(d);
    });
    stage.add(sideHall);
  });

  // --- LAYER 0: Sandstone Terrace, Marble Plinth & 4 Outward-Tilted Minarets ---
  const plinthGroup = new THREE.Group();

  const lowerSandstone = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.42, 13.2), sandstoneMat);
  lowerSandstone.position.set(0, 0.21, -1.2);
  lowerSandstone.receiveShadow = true;
  lowerSandstone.castShadow = true;
  plinthGroup.add(lowerSandstone);

  const marblePlinth = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.92, 11.6), marbleMat);
  marblePlinth.position.set(0, 0.88, -1.2);
  marblePlinth.receiveShadow = true;
  marblePlinth.castShadow = true;
  plinthGroup.add(marblePlinth);

  // Double-flight marble ceremonial steps on front plinth
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.34), marbleMat);
    step.position.set(0, 0.42 + s * 0.18, 5.2 - s * 0.26);
    step.castShadow = true;
    step.receiveShadow = true;
    plinthGroup.add(step);
  }

  // 4 Three-Story Minarets with authentic 1.8° outward seismic tilt
  const minaretOffsets: Array<[number, number]> = [
    [-4.95, -6.15],
    [4.95, -6.15],
    [-4.95, 3.75],
    [4.95, 3.75],
  ];
  minaretOffsets.forEach(([mx, mz]) => {
    const minaret = new THREE.Group();
    minaret.position.set(mx, 1.34, mz);
    // Outward lean away from central mausoleum
    const dirX = Math.sign(mx);
    const dirZ = Math.sign(mz + 1.2);
    minaret.rotation.z = -dirX * 0.028;
    minaret.rotation.x = dirZ * 0.028;

    const baseOct = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 0.52, 8), marbleMat);
    baseOct.position.y = 0.26;
    baseOct.castShadow = true;
    minaret.add(baseOct);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.43, 4.9, 24), marbleMat);
    shaft.position.y = 2.95;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    minaret.add(shaft);

    // 3 Cantilevered Chajja Balconies
    [1.85, 3.45, 5.05].forEach((by, idx) => {
      const r = 0.52 - idx * 0.055;
      const bracket = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.72, 0.18, 16), marbleMat);
      bracket.position.y = by;
      bracket.castShadow = true;
      minaret.add(bracket);

      const rail = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r * 0.96, 0.14, 16), recessedMarbleMat);
      rail.position.y = by + 0.14;
      minaret.add(rail);
    });

    // Top 8-column Chhatri Pavilion
    for (let c = 0; c < 8; c++) {
      const ang = (c / 8) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.58, 8), marbleMat);
      col.position.set(Math.cos(ang) * 0.25, 5.42, Math.sin(ang) * 0.25);
      minaret.add(col);
    }
    const minEave = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.12, 8), marbleMat);
    minEave.position.y = 5.72;
    minaret.add(minEave);

    const minDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.29, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.65),
      marbleMat,
    );
    minDome.position.y = 5.78;
    minaret.add(minDome);

    const minFinial = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.42, 8), goldFinialMat);
    minFinial.position.y = 6.22;
    minaret.add(minFinial);

    plinthGroup.add(minaret);
  });

  group.add(plinthGroup);

  // --- LAYER 1: Chamfered Octagonal Mausoleum, Grand Pishtaqs, Stacked Niches & Guldastas ---
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 1.34, -1.2);

  // Chamfered core volume (radius ~3.05, chamfer 0.85)
  const outerS = 3.05;
  const ch = 0.85;
  const coreShape = new THREE.Shape();
  coreShape.moveTo(-outerS + ch, -outerS);
  coreShape.lineTo(outerS - ch, -outerS);
  coreShape.lineTo(outerS, -outerS + ch);
  coreShape.lineTo(outerS, outerS - ch);
  coreShape.lineTo(outerS - ch, outerS);
  coreShape.lineTo(-outerS + ch, outerS);
  coreShape.lineTo(-outerS, outerS - ch);
  coreShape.lineTo(-outerS, -outerS + ch);
  coreShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(coreShape, {
    depth: 3.18,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  bodyGeo.rotateX(-Math.PI / 2);
  const mausoleumCore = new THREE.Mesh(bodyGeo, marbleMat);
  mausoleumCore.castShadow = true;
  mausoleumCore.receiveShadow = true;
  bodyGroup.add(mausoleumCore);

  // Luminous Octagonal Cenotaph Sanctuary inside (visible when Section Lift is raised)
  const innerSanctuary = new THREE.Mesh(
    new THREE.CylinderGeometry(1.45, 1.45, 2.35, 8),
    interiorLanternMat,
  );
  innerSanctuary.position.y = 1.2;
  bodyGroup.add(innerSanctuary);

  // Helper to add a slender lotus-topped Guldasta pinnacle
  function addGuldasta(x: number, y: number, z: number, height: number): void {
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.065, height, 8),
      marbleMat,
    );
    shaft.position.set(x, y + height * 0.5, z);
    shaft.castShadow = true;
    const lotus = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 8), marbleMat);
    lotus.position.set(x, y + height + 0.08, z);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.16, 6), goldFinialMat);
    tip.position.set(x, y + height + 0.24, z);
    bodyGroup.add(shaft, lotus, tip);
  }

  // 4 Cardinal Facades: Monumental Pishtaq + Flanking 2-Story Stacked Pointed Niches
  const cardinalAngles = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  cardinalAngles.forEach((rotY) => {
    const facade = new THREE.Group();
    facade.rotation.y = rotY;

    // Grand Central Pishtaq rising taller than main cornice (height 3.95)
    const pishtaq = createPointedArchFrame(
      2.35,
      3.95,
      1.62,
      3.25,
      0.42,
      pishtaqInlayMat,
      recessedMarbleMat,
      interiorLanternMat,
    );
    pishtaq.position.set(0, 0, 2.92);
    facade.add(pishtaq);

    // Guldasta pinnacles framing top corners of Pishtaq
    [-1.12, 1.12].forEach((gx) => {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.72, 8), marbleMat);
      shaft.position.set(gx, 4.3, 3.12);
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 8), goldFinialMat);
      fin.position.set(gx, 4.76, 3.12);
      facade.add(shaft, fin);
    });

    // Flanking Left & Right Two-Story Stacked Arched Alcoves
    [-1.68, 1.68].forEach((nx) => {
      const lowerNiche = createPointedArchFrame(
        0.9,
        1.52,
        0.56,
        1.24,
        0.22,
        marbleMat,
        recessedMarbleMat,
      );
      lowerNiche.position.set(nx, 0, 2.94);
      facade.add(lowerNiche);

      const upperNiche = createPointedArchFrame(
        0.9,
        1.56,
        0.56,
        1.28,
        0.22,
        marbleMat,
        recessedMarbleMat,
      );
      upperNiche.position.set(nx, 1.56, 2.94);
      facade.add(upperNiche);
    });

    bodyGroup.add(facade);
  });

  // 4 Chamfered Corner Faces (at 45°, 135°, 225°, 315°): Stacked Pointed Niches + Guldastas
  [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4].forEach((ang) => {
    const corner = new THREE.Group();
    corner.rotation.y = ang;

    const cLow = createPointedArchFrame(
      1.05,
      1.52,
      0.62,
      1.22,
      0.2,
      marbleMat,
      recessedMarbleMat,
    );
    cLow.position.set(0, 0, 3.55);
    const cHigh = createPointedArchFrame(
      1.05,
      1.56,
      0.62,
      1.26,
      0.2,
      marbleMat,
      recessedMarbleMat,
    );
    cHigh.position.set(0, 1.56, 3.55);
    corner.add(cLow, cHigh);
    bodyGroup.add(corner);

    addGuldasta(Math.sin(ang) * 3.68, 3.18, Math.cos(ang) * 3.68, 0.58);
  });

  // Roof Parapet Cornice
  const roofParapet = new THREE.Mesh(new THREE.BoxGeometry(6.15, 0.24, 6.15), marbleMat);
  roofParapet.position.y = 3.22;
  roofParapet.castShadow = true;
  roofParapet.receiveShadow = true;
  bodyGroup.add(roofParapet);

  const innerLight = new THREE.PointLight(0xffb45c, 0, 18, 1.5);
  innerLight.position.set(0, 1.8, 0);
  bodyGroup.add(innerLight);
  pointLights.push(innerLight);

  group.add(bodyGroup);
  registerExplode(explodeEntries, bodyGroup, 0.95);

  // --- LAYER 2: High Cylindrical Drum, Bulbous Onion Dome, Lotus Collar, Finial & 4 Chhatris ---
  const domeGroup = new THREE.Group();
  domeGroup.position.set(0, 4.65, -1.2);

  // Cylindrical Drum with decorative cornice rings
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.78, 1.48, 40), marbleMat);
  drum.position.y = 0.74;
  drum.castShadow = true;
  drum.receiveShadow = true;
  domeGroup.add(drum);

  const drumRing = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.06, 8, 40), recessedMarbleMat);
  drumRing.rotation.x = Math.PI / 2;
  drumRing.position.y = 1.46;
  domeGroup.add(drumRing);

  // Authentic Bulbous Mughal Onion Dome (neck constriction -> swelling belly -> pointed ogee)
  const domeProfile: THREE.Vector2[] = [
    new THREE.Vector2(1.72, 0.0),
    new THREE.Vector2(1.66, 0.22), // subtle neck constriction
    new THREE.Vector2(1.88, 0.65),
    new THREE.Vector2(2.04, 1.18), // widest bulbous swell
    new THREE.Vector2(1.96, 1.72),
    new THREE.Vector2(1.62, 2.28),
    new THREE.Vector2(1.06, 2.75),
    new THREE.Vector2(0.42, 3.08),
    new THREE.Vector2(0.0, 3.22),
  ];
  const domeGeo = new THREE.LatheGeometry(domeProfile, 56);
  domeGeo.computeVertexNormals();
  const onionDome = new THREE.Mesh(domeGeo, marbleMat);
  onionDome.position.y = 1.46;
  onionDome.castShadow = true;
  onionDome.receiveShadow = true;
  domeGroup.add(onionDome);

  // Inverted Carved Lotus Collar
  const lotusCollar = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.56, 20), marbleMat);
  lotusCollar.position.y = 4.65;
  lotusCollar.castShadow = true;
  domeGroup.add(lotusCollar);

  // Tall Gilded Kalash & Crescent Finial
  const finialPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0),
    new THREE.Vector2(0.16, 0.14),
    new THREE.Vector2(0.05, 0.42),
    new THREE.Vector2(0.2, 0.68),
    new THREE.Vector2(0.05, 0.96),
    new THREE.Vector2(0.13, 1.22),
    new THREE.Vector2(0.03, 1.55),
    new THREE.Vector2(0.0, 1.82),
  ];
  const finialMesh = new THREE.Mesh(new THREE.LatheGeometry(finialPts, 24), goldFinialMat);
  finialMesh.position.y = 4.92;
  finialMesh.castShadow = true;
  domeGroup.add(finialMesh);

  // Crescent at finial apex
  const crescent = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.024, 8, 18, Math.PI * 1.35),
    goldFinialMat,
  );
  crescent.rotation.z = -Math.PI * 0.18;
  crescent.position.y = 6.55;
  domeGroup.add(crescent);

  // 4 Open-Pillared Rooftop Chhatri Kiosks
  const chhatriCoords: Array<[number, number]> = [
    [-2.08, -2.08],
    [2.08, -2.08],
    [-2.08, 2.08],
    [2.08, 2.08],
  ];
  chhatriCoords.forEach(([cx, cz]) => {
    const chhatri = new THREE.Group();
    chhatri.position.set(cx, 0, cz);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.7, 0.16, 8), marbleMat);
    base.position.y = 0.08;
    chhatri.add(base);

    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.78, 8), marbleMat);
      col.position.set(Math.cos(a) * 0.5, 0.55, Math.sin(a) * 0.5);
      col.castShadow = true;
      chhatri.add(col);
    }

    // Overhanging Chhajja Eave
    const chhajja = new THREE.Mesh(new THREE.ConeGeometry(0.84, 0.18, 8), marbleMat);
    chhajja.position.y = 0.96;
    chhajja.castShadow = true;
    chhatri.add(chhajja);

    const cDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.58, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.65),
      marbleMat,
    );
    cDome.position.y = 1.05;
    cDome.castShadow = true;
    chhatri.add(cDome);

    const cFin = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.42, 8), goldFinialMat);
    cFin.position.y = 1.72;
    chhatri.add(cFin);

    domeGroup.add(chhatri);
  });

  group.add(domeGroup);
  registerExplode(explodeEntries, domeGroup, 3.1);

  return { group, explodeEntries, emissiveAccents, pointLights, waterMeshes };
}
