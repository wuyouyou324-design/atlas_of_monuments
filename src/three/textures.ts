import * as THREE from 'three';

export interface TextureBundle {
  travertineMap: THREE.CanvasTexture;
  travertineBump: THREE.CanvasTexture;
  marbleMap: THREE.CanvasTexture;
  marbleBump: THREE.CanvasTexture;
  pietraDuraMap: THREE.CanvasTexture;
  ironLatticeMap: THREE.CanvasTexture;
  ironLatticeBump: THREE.CanvasTexture;
  operaTileMap: THREE.CanvasTexture;
  operaTileBump: THREE.CanvasTexture;
  plazaStoneMap: THREE.CanvasTexture;
  plazaStoneBump: THREE.CanvasTexture;
  kawaraRoofMap: THREE.CanvasTexture;
  kawaraRoofBump: THREE.CanvasTexture;
  zenGravelMap: THREE.CanvasTexture;
  zenGravelBump: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function createProceduralTextures(maxAnisotropy: number): TextureBundle {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 16));
  const textures: THREE.CanvasTexture[] = [];

  // 1. Weathered Roman Travertine / Pentelic Ashlar Stone (1024x1024)
  const [travColorC, travColorCtx] = makeCanvas(1024, 1024);
  const [travBumpC, travBumpCtx] = makeCanvas(1024, 1024);
  travColorCtx.fillStyle = '#c8b89d';
  travColorCtx.fillRect(0, 0, 1024, 1024);
  travBumpCtx.fillStyle = '#888888';
  travBumpCtx.fillRect(0, 0, 1024, 1024);

  const rows = 12;
  const cols = 6;
  const rowH = 1024 / rows;
  const colW = 1024 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const n = hash2d(c + 11, r + 7);
      const n2 = hash2d(c * 3 + 5, r * 7 + 2);
      const rCol = Math.floor(204 + n * 28 - n2 * 10);
      const gCol = Math.floor(rCol - 16 - n * 6);
      const bCol = Math.floor(gCol - 22 - n2 * 8);
      travColorCtx.fillStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
      travColorCtx.fillRect(c * colW + offset + 3, r * rowH + 3, colW - 6, rowH - 6);

      const bumpTone = Math.floor(132 + n * 62);
      travBumpCtx.fillStyle = `rgb(${bumpTone}, ${bumpTone}, ${bumpTone})`;
      travBumpCtx.fillRect(c * colW + offset + 3, r * rowH + 3, colW - 6, rowH - 6);

      // Subtle beveled mortar shadow
      travColorCtx.strokeStyle = 'rgba(84, 70, 54, 0.55)';
      travColorCtx.lineWidth = 3;
      travColorCtx.strokeRect(c * colW + offset + 1.5, r * rowH + 1.5, colW - 3, rowH - 3);

      travBumpCtx.strokeStyle = '#282828';
      travBumpCtx.lineWidth = 4;
      travBumpCtx.strokeRect(c * colW + offset + 1.5, r * rowH + 1.5, colW - 3, rowH - 3);
    }
  }
  // Natural limestone sedimentary horizontal pits + subtle vertical weathering streaks
  for (let i = 0; i < 4200; i++) {
    const px = hash2d(i, 1) * 1024;
    const py = hash2d(i, 2) * 1024;
    const w = 2 + hash2d(i, 3) * 12;
    const h = 1 + hash2d(i, 4) * 2.5;
    travColorCtx.fillStyle =
      i % 4 === 0 ? 'rgba(92, 78, 60, 0.16)' : 'rgba(245, 236, 220, 0.12)';
    travColorCtx.fillRect(px, py, w, h);
    travBumpCtx.fillStyle = i % 4 === 0 ? 'rgba(35, 35, 35, 0.38)' : 'rgba(210, 210, 210, 0.18)';
    travBumpCtx.fillRect(px, py, w, h);
  }
  for (let s = 0; s < 48; s++) {
    const sx = hash2d(s, 77) * 1024;
    const sw = 6 + hash2d(s, 88) * 18;
    const grad = travColorCtx.createLinearGradient(sx, 0, sx, 1024);
    grad.addColorStop(0, 'rgba(65, 55, 42, 0.14)');
    grad.addColorStop(0.5, 'rgba(65, 55, 42, 0.04)');
    grad.addColorStop(1, 'rgba(65, 55, 42, 0.12)');
    travColorCtx.fillStyle = grad;
    travColorCtx.fillRect(sx, 0, sw, 1024);
  }

  const travertineMap = configureTexture(travColorC, true, aniso, 2, 2);
  const travertineBump = configureTexture(travBumpC, false, aniso, 2, 2);
  textures.push(travertineMap, travertineBump);

  // 2. Translucent Makrana White Marble (1024x1024)
  const [marbColorC, marbColorCtx] = makeCanvas(1024, 1024);
  const [marbBumpC, marbBumpCtx] = makeCanvas(1024, 1024);
  marbColorCtx.fillStyle = '#ebe4d8';
  marbColorCtx.fillRect(0, 0, 1024, 1024);
  marbBumpCtx.fillStyle = '#c8c8c8';
  marbBumpCtx.fillRect(0, 0, 1024, 1024);

  // Organic layered marble mineral veins
  for (let v = 0; v < 48; v++) {
    marbColorCtx.beginPath();
    let x = hash2d(v, 9) * 1024;
    let y = 0;
    marbColorCtx.moveTo(x, y);
    for (let step = 0; step < 18; step++) {
      x += (hash2d(v, step + 20) - 0.5) * 95;
      y += 1024 / 18;
      marbColorCtx.lineTo(x, y);
    }
    marbColorCtx.strokeStyle =
      v % 3 === 0
        ? 'rgba(176, 164, 148, 0.24)'
        : v % 3 === 1
          ? 'rgba(206, 194, 176, 0.26)'
          : 'rgba(156, 150, 144, 0.16)';
    marbColorCtx.lineWidth = 1.5 + hash2d(v, 40) * 4.5;
    marbColorCtx.stroke();
  }
  // Fine dressed ashlar slab seams
  marbColorCtx.strokeStyle = 'rgba(164, 152, 136, 0.32)';
  marbColorCtx.lineWidth = 2;
  marbBumpCtx.strokeStyle = '#707070';
  marbBumpCtx.lineWidth = 2.5;
  for (let y = 0; y < 1024; y += 128) {
    marbColorCtx.beginPath();
    marbColorCtx.moveTo(0, y);
    marbColorCtx.lineTo(1024, y);
    marbColorCtx.stroke();
    marbBumpCtx.beginPath();
    marbBumpCtx.moveTo(0, y);
    marbBumpCtx.lineTo(1024, y);
    marbBumpCtx.stroke();
  }
  for (let x = 0; x < 1024; x += 256) {
    marbColorCtx.beginPath();
    marbColorCtx.moveTo(x, 0);
    marbColorCtx.lineTo(x, 1024);
    marbColorCtx.stroke();
    marbBumpCtx.beginPath();
    marbBumpCtx.moveTo(x, 0);
    marbBumpCtx.lineTo(x, 1024);
    marbBumpCtx.stroke();
  }
  const marbleMap = configureTexture(marbColorC, true, aniso, 2, 2);
  const marbleBump = configureTexture(marbBumpC, false, aniso, 2, 2);
  textures.push(marbleMap, marbleBump);

  // 3. Mughal Pietra Dura & Calligraphic Frame Marble (Taj Mahal Pishtaq trim)
  const [pietraC, pietraCtx] = makeCanvas(512, 512);
  pietraCtx.fillStyle = '#e9e2d5';
  pietraCtx.fillRect(0, 0, 512, 512);
  // Dark inlaid geometric border bands
  pietraCtx.strokeStyle = '#2d2b2a';
  pietraCtx.lineWidth = 8;
  pietraCtx.strokeRect(18, 18, 476, 476);
  pietraCtx.strokeStyle = '#8b6e4e';
  pietraCtx.lineWidth = 3;
  pietraCtx.strokeRect(30, 30, 452, 452);
  // Stylized calligraphic strokes & floral arabesques along border
  for (let i = 0; i < 36; i++) {
    const pos = 44 + i * 12;
    pietraCtx.fillStyle = i % 2 === 0 ? '#2b2928' : '#7a4b3a';
    pietraCtx.fillRect(pos, 8, 5, 8);
    pietraCtx.fillRect(pos, 496, 5, 8);
    pietraCtx.fillRect(8, pos, 8, 5);
    pietraCtx.fillRect(496, pos, 8, 5);
  }
  const pietraDuraMap = configureTexture(pietraC, true, aniso, 1, 1);
  textures.push(pietraDuraMap);

  // 4. Eiffel Puddled Wrought Iron Painted Finish (1024x1024)
  const [ironColorC, ironColorCtx] = makeCanvas(512, 512);
  const [ironBumpC, ironBumpCtx] = makeCanvas(512, 512);
  ironColorCtx.fillStyle = '#5c493b';
  ironColorCtx.fillRect(0, 0, 512, 512);
  ironBumpCtx.fillStyle = '#808080';
  ironBumpCtx.fillRect(0, 0, 512, 512);

  // Riveted plate bands
  for (let y = 0; y < 512; y += 64) {
    ironColorCtx.fillStyle = y % 128 === 0 ? '#655041' : '#564336';
    ironColorCtx.fillRect(0, y, 512, 62);
    ironColorCtx.fillStyle = '#3f3026';
    ironColorCtx.fillRect(0, y + 60, 512, 4);
    ironBumpCtx.fillStyle = '#383838';
    ironBumpCtx.fillRect(0, y + 60, 512, 4);

    for (let x = 16; x < 512; x += 32) {
      ironColorCtx.fillStyle = '#7b6352';
      ironColorCtx.beginPath();
      ironColorCtx.arc(x, y + 10, 2.5, 0, Math.PI * 2);
      ironColorCtx.arc(x, y + 52, 2.5, 0, Math.PI * 2);
      ironColorCtx.fill();

      ironBumpCtx.fillStyle = '#dedede';
      ironBumpCtx.beginPath();
      ironBumpCtx.arc(x, y + 10, 3, 0, Math.PI * 2);
      ironBumpCtx.arc(x, y + 52, 3, 0, Math.PI * 2);
      ironBumpCtx.fill();
    }
  }
  const ironLatticeMap = configureTexture(ironColorC, true, aniso, 1, 3);
  const ironLatticeBump = configureTexture(ironBumpC, false, aniso, 1, 3);
  textures.push(ironLatticeMap, ironLatticeBump);

  // 5. Sydney Opera House Chevron Ceramic Tiles (1024x1024)
  const [tileColorC, tileColorCtx] = makeCanvas(1024, 1024);
  const [tileBumpC, tileBumpCtx] = makeCanvas(1024, 1024);
  tileColorCtx.fillStyle = '#e5dfd3';
  tileColorCtx.fillRect(0, 0, 1024, 1024);
  tileBumpCtx.fillStyle = '#b4b4b4';
  tileBumpCtx.fillRect(0, 0, 1024, 1024);

  // Diagonal chevron matte/satin stoneware tile grid + precast concrete rib lines
  const tStep = 16;
  for (let y = 0; y < 1024; y += tStep) {
    for (let x = 0; x < 1024; x += tStep) {
      const band = Math.floor(x / 64);
      const chevron = Math.floor((x + (band % 2 === 0 ? y : -y)) / tStep) % 3;
      tileColorCtx.fillStyle =
        chevron === 0 ? '#ebe5d9' : chevron === 1 ? '#dbd4c5' : '#e4ddd0';
      tileColorCtx.fillRect(x + 1, y + 1, tStep - 2, tStep - 2);
      tileBumpCtx.fillStyle = chevron === 0 ? '#d8d8d8' : '#b8b8b8';
      tileBumpCtx.fillRect(x + 1, y + 1, tStep - 2, tStep - 2);
    }
  }
  // Major structural rib joints every 128px
  tileColorCtx.strokeStyle = 'rgba(130, 122, 110, 0.48)';
  tileColorCtx.lineWidth = 3;
  tileBumpCtx.strokeStyle = '#404040';
  tileBumpCtx.lineWidth = 4;
  for (let x = 0; x <= 1024; x += 128) {
    tileColorCtx.beginPath();
    tileColorCtx.moveTo(x, 0);
    tileColorCtx.lineTo(x, 1024);
    tileColorCtx.stroke();
    tileBumpCtx.beginPath();
    tileBumpCtx.moveTo(x, 0);
    tileBumpCtx.lineTo(x, 1024);
    tileBumpCtx.stroke();
  }
  const operaTileMap = configureTexture(tileColorC, true, aniso, 2, 2);
  const operaTileBump = configureTexture(tileBumpC, false, aniso, 2, 2);
  textures.push(operaTileMap, operaTileBump);

  // 6. Architectural Plaza Stone Paving (1024x1024)
  const [plazaColorC, plazaColorCtx] = makeCanvas(1024, 1024);
  const [plazaBumpC, plazaBumpCtx] = makeCanvas(1024, 1024);
  plazaColorCtx.fillStyle = '#42444a';
  plazaColorCtx.fillRect(0, 0, 1024, 1024);
  plazaBumpCtx.fillStyle = '#8a8a8a';
  plazaBumpCtx.fillRect(0, 0, 1024, 1024);

  const pTile = 64;
  for (let y = 0; y < 1024; y += pTile) {
    for (let x = 0; x < 1024; x += pTile) {
      const n = hash2d(x * 0.5, y * 0.5);
      const base = Math.floor(82 + n * 24);
      plazaColorCtx.fillStyle = `rgb(${base + 4}, ${base + 2}, ${base - 2})`;
      plazaColorCtx.fillRect(x + 2, y + 2, pTile - 4, pTile - 4);
      const bVal = Math.floor(124 + n * 52);
      plazaBumpCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      plazaBumpCtx.fillRect(x + 2, y + 2, pTile - 4, pTile - 4);
    }
  }
  const plazaStoneMap = configureTexture(plazaColorC, true, aniso, 8, 8);
  const plazaStoneBump = configureTexture(plazaBumpC, false, aniso, 8, 8);
  textures.push(plazaStoneMap, plazaStoneBump);

  // 7. Traditional Japanese Kawara Clay Roof Tiles (1024x1024)
  const [roofColorC, roofColorCtx] = makeCanvas(1024, 1024);
  const [roofBumpC, roofBumpCtx] = makeCanvas(1024, 1024);
  roofColorCtx.fillStyle = '#2d3239';
  roofColorCtx.fillRect(0, 0, 1024, 1024);
  roofBumpCtx.fillStyle = '#606060';
  roofBumpCtx.fillRect(0, 0, 1024, 1024);

  const ribW = 32;
  for (let x = 0; x < 1024; x += ribW) {
    // Concave pan tile + convex ridge rib
    const grad = roofColorCtx.createLinearGradient(x, 0, x + ribW, 0);
    grad.addColorStop(0, '#20242a');
    grad.addColorStop(0.35, '#3b414b');
    grad.addColorStop(0.55, '#4b535f');
    grad.addColorStop(0.75, '#333942');
    grad.addColorStop(1, '#20242a');
    roofColorCtx.fillStyle = grad;
    roofColorCtx.fillRect(x, 0, ribW, 1024);

    const bGrad = roofBumpCtx.createLinearGradient(x, 0, x + ribW, 0);
    bGrad.addColorStop(0, '#2e2e2e');
    bGrad.addColorStop(0.5, '#f2f2f2');
    bGrad.addColorStop(1, '#2e2e2e');
    roofBumpCtx.fillStyle = bGrad;
    roofBumpCtx.fillRect(x, 0, ribW, 1024);
  }
  for (let y = 0; y < 1024; y += 48) {
    roofColorCtx.strokeStyle = 'rgba(14, 16, 20, 0.65)';
    roofColorCtx.lineWidth = 3;
    roofColorCtx.beginPath();
    roofColorCtx.moveTo(0, y);
    roofColorCtx.lineTo(1024, y);
    roofColorCtx.stroke();

    roofBumpCtx.strokeStyle = '#181818';
    roofBumpCtx.lineWidth = 4;
    roofBumpCtx.beginPath();
    roofBumpCtx.moveTo(0, y);
    roofBumpCtx.lineTo(1024, y);
    roofBumpCtx.stroke();
  }
  const kawaraRoofMap = configureTexture(roofColorC, true, aniso, 3, 2);
  const kawaraRoofBump = configureTexture(roofBumpC, false, aniso, 3, 2);
  textures.push(kawaraRoofMap, kawaraRoofBump);

  // 8. Raked Zen Temple Courtyard Gravel
  const [zenC, zenCtx] = makeCanvas(512, 512);
  const [zenBC, zenBCtx] = makeCanvas(512, 512);
  zenCtx.fillStyle = '#b9b4a8';
  zenCtx.fillRect(0, 0, 512, 512);
  zenBCtx.fillStyle = '#808080';
  zenBCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 16) {
    const grad = zenCtx.createLinearGradient(0, y, 0, y + 16);
    grad.addColorStop(0, '#9d988c');
    grad.addColorStop(0.5, '#cac5b9');
    grad.addColorStop(1, '#9d988c');
    zenCtx.fillStyle = grad;
    zenCtx.fillRect(0, y, 512, 16);

    const bGrad = zenBCtx.createLinearGradient(0, y, 0, y + 16);
    bGrad.addColorStop(0, '#3e3e3e');
    bGrad.addColorStop(0.5, '#dcdcdc');
    bGrad.addColorStop(1, '#3e3e3e');
    zenBCtx.fillStyle = bGrad;
    zenBCtx.fillRect(0, y, 512, 16);
  }
  for (let i = 0; i < 2400; i++) {
    const gx = hash2d(i, 51) * 512;
    const gy = hash2d(i, 52) * 512;
    zenCtx.fillStyle = i % 2 === 0 ? 'rgba(70,65,58,0.18)' : 'rgba(245,242,235,0.22)';
    zenCtx.fillRect(gx, gy, 2, 2);
  }
  const zenGravelMap = configureTexture(zenC, true, aniso, 12, 12);
  const zenGravelBump = configureTexture(zenBC, false, aniso, 12, 12);
  textures.push(zenGravelMap, zenGravelBump);

  // 9. Soft Radial Contact Shadow
  const [shadowC, shadowCtx] = makeCanvas(256, 256);
  const rad = shadowCtx.createRadialGradient(128, 128, 14, 128, 128, 126);
  rad.addColorStop(0, 'rgba(0, 0, 0, 0.68)');
  rad.addColorStop(0.5, 'rgba(0, 0, 0, 0.32)');
  rad.addColorStop(0.82, 'rgba(0, 0, 0, 0.08)');
  rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shadowCtx.fillStyle = rad;
  shadowCtx.fillRect(0, 0, 256, 256);
  const contactShadowMap = new THREE.CanvasTexture(shadowC);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;
  contactShadowMap.needsUpdate = true;
  textures.push(contactShadowMap);

  return {
    travertineMap,
    travertineBump,
    marbleMap,
    marbleBump,
    pietraDuraMap,
    ironLatticeMap,
    ironLatticeBump,
    operaTileMap,
    operaTileBump,
    plazaStoneMap,
    plazaStoneBump,
    kawaraRoofMap,
    kawaraRoofBump,
    zenGravelMap,
    zenGravelBump,
    contactShadowMap,
    dispose: () => {
      textures.forEach((t) => t.dispose());
    },
  };
}
