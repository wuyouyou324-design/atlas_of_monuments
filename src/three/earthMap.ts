import * as THREE from 'three';

export interface EarthTextures {
  albedoMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  cloudMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Converts geographic latitude/longitude (degrees) to Three.js SphereGeometry Cartesian coordinates.
 */
export function latLonToVector3(
  lat: number,
  lon: number,
  radius: number,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  out.set(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
  return out;
}

type LonLatRing = Array<[number, number]>;

// Detailed world landmass polygons ([lon, lat]) for recognizable continents & major islands
const LANDMASSES: Array<{ name: string; biome: 'forest' | 'arid' | 'polar' | 'tropical'; ring: LonLatRing }> = [
  // Mainland Europe (incl. Iberia, France, Italy boot, Balkans, Greece, Scandinavia)
  {
    name: 'Europe',
    biome: 'forest',
    ring: [
      [-9.3, 38.7], [-9.0, 37.0], [-5.6, 36.0], [-2.0, 36.7], [0.2, 38.7], [3.2, 42.4],
      [5.4, 43.3], [7.4, 43.7], [9.0, 44.4], [10.3, 43.7], [12.3, 41.8], [14.1, 40.8],
      [15.6, 38.1], [16.5, 38.9], [18.4, 40.1], [16.2, 41.9], [13.8, 43.6], [12.4, 45.4],
      [13.8, 45.6], [15.4, 43.5], [19.4, 41.3], [20.9, 38.9], [22.4, 36.8], [24.0, 38.0],
      [23.0, 40.5], [26.2, 40.9], [29.0, 41.2], [27.9, 43.2], [29.6, 45.2], [33.5, 44.6],
      [36.5, 45.3], [39.0, 47.0], [41.5, 43.5], [40.0, 50.0], [32.0, 60.0], [28.0, 60.5],
      [21.4, 61.5], [25.0, 65.5], [21.0, 65.5], [17.5, 62.5], [18.1, 59.3], [14.8, 56.2],
      [12.7, 56.0], [11.9, 57.7], [10.6, 59.9], [7.8, 58.1], [5.2, 60.4], [10.0, 64.0],
      [18.0, 69.5], [28.0, 71.0], [31.0, 69.5], [44.0, 67.5], [58.0, 69.5], [60.0, 58.0],
      [50.0, 46.0], [42.0, 42.0], [29.0, 41.0], [27.0, 41.5], [19.0, 54.4], [14.2, 54.0],
      [10.2, 54.3], [9.5, 57.1], [8.2, 55.5], [5.0, 53.0], [2.4, 51.0], [-1.8, 49.6],
      [-4.6, 48.4], [-1.5, 46.2], [-1.8, 43.4], [-7.5, 43.6], [-9.3, 42.0],
    ],
  },
  // Great Britain & Ireland
  {
    name: 'GreatBritain',
    biome: 'forest',
    ring: [
      [-5.5, 50.1], [-2.0, 50.6], [1.4, 51.1], [1.7, 52.5], [0.2, 53.5], [-1.5, 55.5],
      [-2.0, 57.6], [-5.2, 58.5], [-6.1, 56.5], [-4.8, 54.8], [-3.2, 53.4], [-4.8, 52.0],
      [-3.5, 51.2], [-5.2, 50.2],
    ],
  },
  {
    name: 'Ireland',
    biome: 'forest',
    ring: [
      [-10.2, 51.6], [-8.0, 51.8], [-6.1, 52.3], [-5.8, 54.7], [-7.6, 55.3], [-9.9, 54.1],
      [-9.8, 52.6],
    ],
  },
  {
    name: 'Sicily',
    biome: 'arid',
    ring: [[12.4, 37.8], [15.6, 38.2], [15.1, 36.7], [12.5, 37.5]],
  },
  {
    name: 'Iceland',
    biome: 'polar',
    ring: [[-24.0, 65.5], [-18.0, 66.3], [-13.6, 65.0], [-18.5, 63.6], [-23.0, 64.2]],
  },
  // Asia (Anatolia, Arabia, India, SE Asia, China, Korea, Siberia)
  {
    name: 'Asia',
    biome: 'forest',
    ring: [
      [26.2, 39.8], [29.0, 41.2], [41.5, 41.6], [48.5, 41.8], [53.0, 38.0], [50.0, 46.0],
      [60.0, 58.0], [58.0, 69.5], [73.0, 73.0], [104.0, 77.5], [135.0, 72.0], [170.0, 69.0],
      [178.0, 66.0], [162.0, 59.0], [156.5, 51.0], [160.0, 56.0], [142.0, 54.0], [135.0, 44.0],
      [129.0, 40.0], [129.2, 35.1], [126.5, 34.8], [126.0, 37.5], [122.0, 40.0], [118.0, 39.0],
      [122.5, 37.0], [120.0, 34.0], [121.8, 31.2], [120.5, 27.0], [114.2, 22.3], [108.0, 21.5],
      [109.2, 13.0], [105.0, 8.6], [100.5, 13.5], [103.8, 1.3], [100.2, 5.4], [98.2, 8.0],
      [96.5, 16.5], [92.2, 21.0], [88.5, 22.0], [82.0, 16.5], [80.2, 13.0], [77.5, 8.1],
      [75.0, 12.8], [72.8, 19.0], [68.8, 23.0], [66.5, 25.0], [60.0, 25.3], [56.3, 26.5],
      [51.5, 25.2], [48.5, 29.8], [56.2, 25.8], [59.8, 22.5], [54.0, 17.0], [45.0, 12.8],
      [43.3, 12.7], [39.0, 21.5], [34.8, 29.5], [35.4, 33.8], [36.0, 36.8], [30.0, 36.3],
      [27.0, 38.4],
    ],
  },
  // Japan Archipelago (Kyushu, Shikoku, Honshu, Hokkaido)
  {
    name: 'JapanMain',
    biome: 'forest',
    ring: [
      [130.3, 31.4], [131.6, 32.6], [131.0, 33.9], [133.5, 34.6], [135.5, 34.4], [136.8, 34.7],
      [139.8, 35.5], [140.9, 36.2], [141.6, 39.5], [141.3, 41.3], [140.0, 41.0], [139.8, 39.0],
      [137.0, 37.0], [133.0, 35.5], [130.0, 33.5],
    ],
  },
  {
    name: 'Hokkaido',
    biome: 'forest',
    ring: [
      [140.2, 41.5], [143.2, 42.0], [145.6, 43.3], [144.2, 44.4], [141.9, 45.4], [141.3, 43.3],
    ],
  },
  // Sri Lanka, Sumatra, Java, Borneo, Philippines, Taiwan
  {
    name: 'SriLanka',
    biome: 'tropical',
    ring: [[79.8, 9.6], [81.8, 7.6], [80.6, 6.0], [79.8, 7.5]],
  },
  {
    name: 'Sumatra',
    biome: 'tropical',
    ring: [[95.3, 5.5], [99.5, 3.0], [104.5, -1.5], [105.8, -5.8], [102.2, -4.0], [97.5, 1.5]],
  },
  {
    name: 'Java',
    biome: 'tropical',
    ring: [[105.4, -6.2], [114.4, -7.8], [114.2, -8.6], [106.5, -7.2]],
  },
  {
    name: 'Borneo',
    biome: 'tropical',
    ring: [[109.2, 1.5], [115.5, 5.8], [118.8, 5.0], [117.5, -3.5], [111.5, -3.2]],
  },
  {
    name: 'Philippines',
    biome: 'tropical',
    ring: [[120.0, 18.4], [122.4, 16.5], [126.2, 7.2], [122.0, 6.8], [120.2, 14.5]],
  },
  // Africa & Madagascar
  {
    name: 'Africa',
    biome: 'arid',
    ring: [
      [-5.8, 35.8], [3.0, 36.8], [10.5, 37.2], [11.5, 33.0], [20.0, 32.0], [32.4, 31.2],
      [34.2, 27.5], [38.5, 20.0], [43.2, 12.5], [51.3, 11.9], [45.0, 2.0], [40.2, -3.5],
      [40.5, -11.0], [35.5, -19.5], [32.8, -26.0], [28.0, -33.0], [20.0, -34.8], [18.3, -34.0],
      [14.5, -23.0], [12.0, -15.5], [12.3, -6.0], [9.4, 0.5], [9.2, 4.0], [3.5, 6.4],
      [-7.5, 4.4], [-13.5, 8.5], [-17.5, 14.7], [-16.0, 21.0], [-13.0, 27.5], [-7.5, 33.6],
    ],
  },
  {
    name: 'Madagascar',
    biome: 'tropical',
    ring: [[49.3, -12.0], [50.4, -15.5], [47.5, -25.0], [44.0, -25.2], [44.3, -18.0], [47.8, -14.0]],
  },
  // Australia, New Zealand & New Guinea
  {
    name: 'Australia',
    biome: 'arid',
    ring: [
      [113.5, -22.0], [122.2, -18.0], [129.0, -14.5], [132.5, -11.5], [136.8, -12.4],
      [136.0, -15.5], [140.8, -17.5], [142.5, -10.7], [145.5, -15.5], [150.5, -22.5],
      [153.6, -28.2], [151.3, -33.9], [149.9, -37.5], [145.0, -38.5], [138.5, -35.5],
      [135.5, -34.8], [129.0, -31.8], [122.0, -33.9], [115.1, -34.3], [115.8, -31.9],
      [114.1, -27.5],
    ],
  },
  {
    name: 'Tasmania',
    biome: 'forest',
    ring: [[144.8, -40.8], [148.2, -41.0], [147.8, -43.4], [145.2, -42.6]],
  },
  {
    name: 'NewZealand',
    biome: 'forest',
    ring: [[172.8, -34.5], [178.5, -37.7], [175.2, -41.5], [168.5, -46.6], [166.5, -45.5], [173.8, -40.5]],
  },
  {
    name: 'NewGuinea',
    biome: 'tropical',
    ring: [[131.0, -1.5], [141.0, -2.5], [150.5, -10.2], [143.0, -9.0], [136.0, -5.0]],
  },
  // North America & Greenland
  {
    name: 'NorthAmerica',
    biome: 'forest',
    ring: [
      [-168.0, 65.5], [-161.0, 70.5], [-141.0, 69.8], [-126.0, 70.5], [-108.0, 68.5],
      [-94.0, 69.5], [-82.0, 64.0], [-93.0, 58.0], [-79.0, 52.0], [-77.0, 62.5],
      [-64.0, 60.0], [-55.6, 52.0], [-60.0, 46.5], [-66.5, 44.5], [-70.5, 41.8],
      [-75.5, 35.5], [-80.2, 25.8], [-82.6, 28.0], [-89.0, 30.0], [-97.2, 26.0],
      [-96.0, 19.0], [-90.5, 21.2], [-87.0, 21.4], [-83.5, 10.0], [-78.0, 8.5],
      [-80.0, 7.5], [-85.5, 10.5], [-92.5, 14.5], [-105.5, 20.5], [-110.0, 23.0],
      [-114.5, 31.5], [-117.1, 32.5], [-122.4, 37.8], [-124.5, 48.3], [-131.0, 54.5],
      [-139.0, 59.5], [-151.0, 60.0], [-162.0, 55.0], [-166.0, 60.5],
    ],
  },
  {
    name: 'Greenland',
    biome: 'polar',
    ring: [
      [-52.0, 60.0], [-42.0, 60.2], [-34.0, 68.0], [-18.0, 76.5], [-28.0, 83.0],
      [-55.0, 82.0], [-72.0, 77.0], [-56.0, 70.0],
    ],
  },
  {
    name: 'Cuba',
    biome: 'tropical',
    ring: [[-84.9, 21.8], [-79.5, 23.0], [-74.2, 20.2], [-77.8, 19.9]],
  },
  // South America
  {
    name: 'SouthAmerica',
    biome: 'tropical',
    ring: [
      [-78.0, 9.0], [-72.0, 12.0], [-62.0, 10.6], [-51.0, 1.5], [-42.0, -2.8],
      [-34.8, -6.8], [-38.5, -13.0], [-41.0, -22.0], [-48.5, -27.5], [-53.5, -33.8],
      [-58.0, -38.5], [-65.0, -43.0], [-68.0, -52.5], [-67.0, -55.2], [-73.5, -54.0],
      [-74.5, -45.5], [-71.6, -33.0], [-70.5, -18.5], [-77.2, -12.0], [-81.3, -4.8],
      [-79.8, 2.0],
    ],
  },
  // Antarctica Shelf
  {
    name: 'Antarctica',
    biome: 'polar',
    ring: [
      [-180, -74], [-140, -74], [-100, -72], [-62, -64], [-40, -76], [0, -70],
      [45, -67], [90, -66], [135, -66], [170, -72], [180, -74], [180, -90], [-180, -90],
    ],
  },
];

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  ring: LonLatRing,
  w: number,
  h: number,
): void {
  ctx.beginPath();
  ring.forEach(([lon, lat], idx) => {
    const x = ((lon + 180) / 360) * w;
    const y = ((90 - lat) / 180) * h;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

export function createEarthTextures(maxAnisotropy: number, compact = false): EarthTextures {
  const W = compact ? 1024 : 2048;
  const H = compact ? 512 : 1024;
  const scale = W / 2048;
  const aniso = Math.max(1, Math.min(maxAnisotropy, 16));

  // 1. Albedo Canvas
  const albedoC = document.createElement('canvas');
  albedoC.width = W;
  albedoC.height = H;
  const aCtx = albedoC.getContext('2d')!;

  // 2. Bump Canvas (0 = sea level, >128 = raised continents & terrain noise)
  const bumpC = document.createElement('canvas');
  bumpC.width = W;
  bumpC.height = H;
  const bCtx = bumpC.getContext('2d')!;

  // 3. Roughness Canvas (dark = glossy ocean, bright = matte land)
  const roughC = document.createElement('canvas');
  roughC.width = W;
  roughC.height = H;
  const rCtx = roughC.getContext('2d')!;

  // Ocean Bathymetry Base Gradient
  const oceanGrad = aCtx.createLinearGradient(0, 0, 0, H);
  oceanGrad.addColorStop(0.0, '#1e3c54');
  oceanGrad.addColorStop(0.14, '#0d253c');
  oceanGrad.addColorStop(0.5, '#0b2238');
  oceanGrad.addColorStop(0.86, '#0d253c');
  oceanGrad.addColorStop(1.0, '#1e3c54');
  aCtx.fillStyle = oceanGrad;
  aCtx.fillRect(0, 0, W, H);

  bCtx.fillStyle = '#141414';
  bCtx.fillRect(0, 0, W, H);

  rCtx.fillStyle = '#9a9a9a'; // Subtle ocean sheen without harsh studio reflections
  rCtx.fillRect(0, 0, W, H);

  // Subtle Ocean Trench / Current Contours
  aCtx.strokeStyle = 'rgba(72, 134, 178, 0.08)';
  aCtx.lineWidth = 2;
  for (let lat = -75; lat <= 75; lat += 15) {
    const y = ((90 - lat) / 180) * H;
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.lineTo(W, y);
    aCtx.stroke();
  }
  for (let lon = -165; lon <= 180; lon += 15) {
    const x = ((lon + 180) / 360) * W;
    aCtx.beginPath();
    aCtx.moveTo(x, 0);
    aCtx.lineTo(x, H);
    aCtx.stroke();
  }

  // Shallow Continental Shelf Halo beneath landmasses
  LANDMASSES.forEach(({ ring }) => {
    drawPolygon(aCtx, ring, W, H);
    aCtx.strokeStyle = 'rgba(42, 114, 148, 0.36)';
    aCtx.lineWidth = 14;
    aCtx.lineJoin = 'round';
    aCtx.stroke();
  });

  // Draw Continents with Natural Biome Shading
  LANDMASSES.forEach(({ biome, ring }) => {
    drawPolygon(aCtx, ring, W, H);
    const landGrad = aCtx.createLinearGradient(0, 0, 0, H);
    if (biome === 'polar') {
      landGrad.addColorStop(0, '#dfe5ea');
      landGrad.addColorStop(1, '#cdd6de');
    } else if (biome === 'arid') {
      landGrad.addColorStop(0.25, '#8c8364');
      landGrad.addColorStop(0.45, '#b89f72');
      landGrad.addColorStop(0.65, '#8f7d58');
      landGrad.addColorStop(1, '#586948');
    } else if (biome === 'tropical') {
      landGrad.addColorStop(0.35, '#466c42');
      landGrad.addColorStop(0.55, '#3b5f38');
      landGrad.addColorStop(0.8, '#536c45');
    } else {
      landGrad.addColorStop(0.1, '#a9b3a8');
      landGrad.addColorStop(0.22, '#4c6648');
      landGrad.addColorStop(0.42, '#5c724d');
      landGrad.addColorStop(0.62, '#697c52');
      landGrad.addColorStop(0.85, '#4e6343');
    }
    aCtx.fillStyle = landGrad;
    aCtx.fill();

    // Crisp cartographic coastline stroke
    aCtx.strokeStyle = '#c5b89a';
    aCtx.lineWidth = 2.2;
    aCtx.lineJoin = 'round';
    aCtx.stroke();

    // Bump height for land
    drawPolygon(bCtx, ring, W, H);
    bCtx.fillStyle = biome === 'polar' ? '#d4d4d4' : '#969696';
    bCtx.fill();
    bCtx.strokeStyle = '#606060';
    bCtx.lineWidth = 3;
    bCtx.stroke();

    // Matte roughness for land
    drawPolygon(rCtx, ring, W, H);
    rCtx.fillStyle = '#dcdcdc';
    rCtx.fill();
  });

  // Add subtle desert/mountain topographic highlights (Sahara, Arabia, Himalayas, Rockies, Andes)
  const topoSpots: Array<{ lon: number; lat: number; rx: number; ry: number; color: string }> = [
    { lon: 14, lat: 23, rx: 140, ry: 48, color: 'rgba(205, 176, 126, 0.55)' }, // Sahara
    { lon: 46, lat: 23, rx: 56, ry: 34, color: 'rgba(198, 168, 120, 0.5)' }, // Arabia
    { lon: 84, lat: 33, rx: 88, ry: 36, color: 'rgba(195, 190, 180, 0.55)' }, // Tibetan Plateau / Himalayas
    { lon: 133, lat: -25, rx: 64, ry: 30, color: 'rgba(190, 134, 88, 0.55)' }, // Australian Outback
    { lon: -108, lat: 42, rx: 40, ry: 60, color: 'rgba(165, 152, 132, 0.4)' }, // Rockies
    { lon: -69, lat: -22, rx: 20, ry: 95, color: 'rgba(170, 158, 140, 0.45)' }, // Andes
  ];
  topoSpots.forEach((s) => {
    const cx = ((s.lon + 180) / 360) * W;
    const cy = ((90 - s.lat) / 180) * H;
    const rx = s.rx * scale;
    const ry = s.ry * scale;
    const g = aCtx.createRadialGradient(cx, cy, 4 * scale, cx, cy, Math.max(rx, ry));
    g.addColorStop(0, s.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    aCtx.fillStyle = g;
    aCtx.beginPath();
    aCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    aCtx.fill();
  });

  // 4. Soft Wispy Global Cloud Layer (1024x512 alpha)
  const cloudC = document.createElement('canvas');
  cloudC.width = 1024;
  cloudC.height = 512;
  const cCtx = cloudC.getContext('2d')!;
  cCtx.clearRect(0, 0, 1024, 512);
  for (let i = 0; i < 240; i++) {
    const cx = ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1 * 1024;
    const cy = (((Math.sin(i * 19.913) * 23421.631) % 1 + 1) % 1 * 0.8 + 0.1) * 512;
    const rw = 22 + (i % 7) * 14;
    const rh = 6 + (i % 5) * 4;
    const grad = cCtx.createRadialGradient(cx, cy, 1, cx, cy, rw);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    cCtx.fillStyle = grad;
    cCtx.beginPath();
    cCtx.ellipse(cx, cy, rw, rh, ((i % 9) - 4) * 0.08, 0, Math.PI * 2);
    cCtx.fill();
  }

  const albedoMap = new THREE.CanvasTexture(albedoC);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = aniso;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.anisotropy = aniso;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.anisotropy = aniso;

  const cloudMap = new THREE.CanvasTexture(cloudC);
  cloudMap.colorSpace = THREE.SRGBColorSpace;
  cloudMap.wrapS = THREE.RepeatWrapping;
  cloudMap.anisotropy = aniso;

  return {
    albedoMap,
    bumpMap,
    roughnessMap,
    cloudMap,
    dispose: () => {
      albedoMap.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
      cloudMap.dispose();
    },
  };
}
