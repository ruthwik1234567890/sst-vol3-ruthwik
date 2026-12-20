import * as THREE from 'three';

type MapKind =
  | 'fabricWeave'
  | 'skinGrain'
  | 'leatherGrain'
  | 'brushedMetal'
  | 'paintedMachinery'
  | 'hairStrands'
  | 'woodPaper';

interface PbrMapPair {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

const mapCache = new Map<MapKind, PbrMapPair>();

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D context for PBR map');
  }
  return [canvas, ctx];
}

function finalizeMap(canvas: HTMLCanvasElement, repeat = 4): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}

function buildPair(
  kind: MapKind,
  painter: (
    bCtx: CanvasRenderingContext2D,
    rCtx: CanvasRenderingContext2D,
    size: number,
  ) => void,
  repeat = 4,
): PbrMapPair {
  const existing = mapCache.get(kind);
  if (existing) return existing;

  const size = 256;
  const [bCanvas, bCtx] = makeCanvas(size);
  const [rCanvas, rCtx] = makeCanvas(size);
  painter(bCtx, rCtx, size);

  const pair: PbrMapPair = {
    bumpMap: finalizeMap(bCanvas, repeat),
    roughnessMap: finalizeMap(rCanvas, repeat),
  };
  mapCache.set(kind, pair);
  return pair;
}

function getPbrPair(kind: MapKind): PbrMapPair {
  switch (kind) {
    case 'fabricWeave':
      return buildPair(
        'fabricWeave',
        (bCtx, rCtx, s) => {
          bCtx.fillStyle = '#808080';
          bCtx.fillRect(0, 0, s, s);
          rCtx.fillStyle = '#d4d4d4';
          rCtx.fillRect(0, 0, s, s);
          const rand = mulberry32(101);
          const step = 4;
          for (let y = 0; y < s; y += step) {
            for (let x = 0; x < s; x += step) {
              const warp = ((x / step + y / step) & 1) === 0;
              const n = (rand() - 0.5) * 18;
              const bv = Math.max(0, Math.min(255, Math.round((warp ? 148 : 108) + n)));
              const rv = Math.max(0, Math.min(255, Math.round((warp ? 205 : 228) + n * 0.5)));
              bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
              bCtx.fillRect(x, y, step, step);
              rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
              rCtx.fillRect(x, y, step, step);
            }
          }
          // Subtle diagonal twill sheen lines
          bCtx.strokeStyle = 'rgba(255,255,255,0.08)';
          bCtx.lineWidth = 1;
          for (let i = -s; i < s * 2; i += 8) {
            bCtx.beginPath();
            bCtx.moveTo(i, 0);
            bCtx.lineTo(i + s, s);
            bCtx.stroke();
          }
        },
        6,
      );

    case 'skinGrain':
      return buildPair(
        'skinGrain',
        (bCtx, rCtx, s) => {
          bCtx.fillStyle = '#808080';
          bCtx.fillRect(0, 0, s, s);
          rCtx.fillStyle = '#9c9c9c';
          rCtx.fillRect(0, 0, s, s);
          const rand = mulberry32(202);
          for (let i = 0; i < 650; i++) {
            const x = rand() * s;
            const y = rand() * s;
            const rad = 1.0 + rand() * 2.2;
            const dark = rand() > 0.35;
            bCtx.fillStyle = dark ? 'rgba(92,92,92,0.28)' : 'rgba(162,162,162,0.22)';
            bCtx.fillRect(x, y, rad, rad);

            const rv = dark ? 142 : 172;
            rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.22)`;
            rCtx.fillRect(x, y, rad * 1.2, rad * 1.2);
          }
        },
        5,
      );

    case 'leatherGrain':
      return buildPair(
        'leatherGrain',
        (bCtx, rCtx, s) => {
          bCtx.fillStyle = '#5c5c5c';
          bCtx.fillRect(0, 0, s, s);
          rCtx.fillStyle = '#8a8a8a';
          rCtx.fillRect(0, 0, s, s);
          const rand = mulberry32(303);
          for (let i = 0; i < 420; i++) {
            const x = rand() * s;
            const y = rand() * s;
            const rad = 2.5 + rand() * 5.0;
            const bv = 128 + Math.round((rand() - 0.3) * 70);
            bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.42)`;
            bCtx.fillRect(x, y, rad, rad * (0.65 + rand() * 0.5));

            const rv = 98 + Math.round(rand() * 58);
            rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.35)`;
            rCtx.fillRect(x, y, rad, rad);
          }
        },
        4,
      );

    case 'brushedMetal':
      return buildPair(
        'brushedMetal',
        (bCtx, rCtx, s) => {
          bCtx.fillStyle = '#808080';
          bCtx.fillRect(0, 0, s, s);
          rCtx.fillStyle = '#5e5e5e';
          rCtx.fillRect(0, 0, s, s);
          const rand = mulberry32(404);
          for (let y = 0; y < s; y++) {
            const bv = 104 + Math.round(rand() * 48);
            const rv = 64 + Math.round(rand() * 56);
            bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.55)`;
            bCtx.fillRect(0, y, s, 1);
            rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.55)`;
            rCtx.fillRect(0, y, s, 1);
          }
          for (let i = 0; i < 180; i++) {
            const y = rand() * s;
            const w = 40 + rand() * 160;
            const x = rand() * s;
            bCtx.fillStyle = rand() > 0.5 ? 'rgba(200,200,200,0.22)' : 'rgba(60,60,60,0.22)';
            bCtx.fillRect(x, y, w, 1);
          }
        },
        3,
      );

    case 'paintedMachinery':
      return buildPair(
        'paintedMachinery',
        (bCtx, rCtx, s) => {
          bCtx.fillStyle = '#808080';
          bCtx.fillRect(0, 0, s, s);
          rCtx.fillStyle = '#7e7e7e';
          rCtx.fillRect(0, 0, s, s);
          const rand = mulberry32(505);
          // Orange-peel subtle paint coat
          for (let i = 0; i < 420; i++) {
            const x = rand() * s;
            const y = rand() * s;
            const rad = 1.5 + rand() * 4.0;
            const bv = 114 + Math.round(rand() * 28);
            bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.28)`;
            bCtx.fillRect(x, y, rad, rad);
          }
          // Subtle micro-scuffs & weather grime
          for (let i = 0; i < 90; i++) {
            const x = rand() * s;
            const y = rand() * s;
            const len = 8 + rand() * 44;
            const ang = rand() * Math.PI;
            rCtx.strokeStyle = rand() > 0.4 ? 'rgba(185,185,185,0.28)' : 'rgba(85,85,85,0.28)';
            rCtx.lineWidth = 1 + rand() * 1.5;
            rCtx.beginPath();
            rCtx.moveTo(x, y);
            rCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
            rCtx.stroke();
          }
        },
        3,
      );

    case 'hairStrands':
      return buildPair(
        'hairStrands',
        (bCtx, rCtx, s) => {
          bCtx.fillStyle = '#707070';
          bCtx.fillRect(0, 0, s, s);
          rCtx.fillStyle = '#a0a0a0';
          rCtx.fillRect(0, 0, s, s);
          const rand = mulberry32(606);
          for (let x = 0; x < s; x += 2) {
            const bv = 80 + Math.round(rand() * 120);
            const rv = 110 + Math.round(rand() * 88);
            bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
            bCtx.fillRect(x, 0, 2, s);
            rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
            rCtx.fillRect(x, 0, 2, s);
          }
        },
        4,
      );

    case 'woodPaper':
      return buildPair(
        'woodPaper',
        (bCtx, rCtx, s) => {
          bCtx.fillStyle = '#808080';
          bCtx.fillRect(0, 0, s, s);
          rCtx.fillStyle = '#c4c4c4';
          rCtx.fillRect(0, 0, s, s);
          const rand = mulberry32(707);
          for (let y = 0; y < s; y += 2) {
            const wave = Math.sin(y * 0.11) * 16 + (rand() - 0.5) * 14;
            const bv = Math.max(0, Math.min(255, Math.round(128 + wave)));
            const rv = Math.max(0, Math.min(255, Math.round(178 + wave * 0.8)));
            bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
            bCtx.fillRect(0, y, s, 2);
            rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
            rCtx.fillRect(0, y, s, 2);
          }
          // Fine fiber flecks
          for (let i = 0; i < 650; i++) {
            const x = rand() * s;
            const y = rand() * s;
            bCtx.fillStyle = rand() > 0.5 ? 'rgba(170,170,170,0.2)' : 'rgba(90,90,90,0.2)';
            bCtx.fillRect(x, y, 2 + rand() * 8, 1);
          }
        },
        3,
      );
  }
}

export function computeBoxUVs(geometry: THREE.BufferGeometry): void {
  const pos = geometry.getAttribute('position');
  if (!pos) return;
  if (!geometry.getAttribute('normal')) {
    geometry.computeVertexNormals();
  }
  const norm = geometry.getAttribute('normal');
  const count = pos.count;
  const uvs = new Float32Array(count * 2);

  const posArr = pos.array as ArrayLike<number>;
  const normArr = norm ? (norm.array as ArrayLike<number>) : null;
  const posStride = pos.itemSize || 3;
  const normStride = norm ? norm.itemSize || 3 : 3;

  for (let i = 0, p = 0, u = 0; i < count; i++, p += posStride, u += 2) {
    const x = posArr[p];
    const y = posArr[p + 1];
    const z = posArr[p + 2];

    const ni = i * normStride;
    const nx = normArr ? Math.abs(normArr[ni]) : 0;
    const ny = normArr ? Math.abs(normArr[ni + 1]) : 1;
    const nz = normArr ? Math.abs(normArr[ni + 2]) : 0;

    if (nx >= ny && nx >= nz) {
      uvs[u] = z;
      uvs[u + 1] = y;
    } else if (ny >= nx && ny >= nz) {
      uvs[u] = x;
      uvs[u + 1] = z;
    } else {
      uvs[u] = x;
      uvs[u + 1] = y;
    }
  }

  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function classifyMaterial(
  mat: THREE.MeshStandardMaterial,
  meshName: string,
): { kind: MapKind | null; bumpScale: number; envMapIntensity: number } {
  if (mat.name.toLowerCase().startsWith('rbx_')) {
    return { kind: null, bumpScale: 0, envMapIntensity: 0.9 };
  }
  const key = `${mat.name} ${meshName}`.toLowerCase();

  // Glass / translucent lenses & bulbs — keep crisp reflection, no heavy bump
  if (
    key.includes('glass') ||
    key.includes('lens') ||
    key.includes('dome') ||
    key.includes('visor') ||
    key.includes('eyeball') ||
    key.includes('catchlight') ||
    mat.transparent
  ) {
    return { kind: null, bumpScale: 0, envMapIntensity: 1.6 };
  }

  // Brushed / polished metals & gold accents
  if (
    key.includes('gold') ||
    key.includes('brass') ||
    key.includes('chrome') ||
    key.includes('silver') ||
    key.includes('steel') ||
    key.includes('alum') ||
    key.includes('metal') ||
    key.includes('iron') ||
    key.includes('buckle') ||
    key.includes('cuff') ||
    key.includes('watch') ||
    key.includes('pin') ||
    key.includes('trim') ||
    key.includes('bangle') ||
    key.includes('earring') ||
    key.includes('rivet') ||
    key.includes('hinge') ||
    key.includes('latch') ||
    key.includes('gear') ||
    key.includes('sprocket') ||
    key.includes('rim') ||
    key.includes('frame') ||
    mat.metalness > 0.65
  ) {
    return { kind: 'brushedMetal', bumpScale: 0.008, envMapIntensity: 1.6 };
  }

  // Hair strands
  if (key.includes('hair') || key.includes('brow') || key.includes('bun')) {
    return { kind: 'hairStrands', bumpScale: 0.012, envMapIntensity: 0.72 };
  }

  // Skin
  if (
    key.includes('skin') ||
    key.includes('face') ||
    key.includes('neck') ||
    key.includes('ear') ||
    key.includes('hand') ||
    key.includes('finger') ||
    key.includes('lip') ||
    key.includes('nose')
  ) {
    return { kind: 'skinGrain', bumpScale: 0.005, envMapIntensity: 0.65 };
  }

  // Leather / shoes / belt / briefcase / rubber
  if (
    key.includes('leather') ||
    key.includes('shoe') ||
    key.includes('boot') ||
    key.includes('sandal') ||
    key.includes('belt') ||
    key.includes('briefcase') ||
    key.includes('rubber') ||
    key.includes('tire') ||
    key.includes('grip')
  ) {
    return { kind: 'leatherGrain', bumpScale: 0.012, envMapIntensity: 1.2 };
  }

  // Painted machinery / vehicles / industrial housings
  if (
    key.includes('yellow') ||
    key.includes('cat') ||
    key.includes('chassis') ||
    key.includes('blade') ||
    key.includes('hood') ||
    key.includes('crane') ||
    key.includes('cabin') ||
    key.includes('body') ||
    key.includes('camera') ||
    key.includes('console') ||
    key.includes('beacon') ||
    key.includes('shelter') ||
    key.includes('tin') ||
    key.includes('rust') ||
    key.includes('barricade') ||
    key.includes('lamp') ||
    key.includes('drum')
  ) {
    return { kind: 'paintedMachinery', bumpScale: 0.01, envMapIntensity: 1.2 };
  }

  // Wood / paper / parchment / concrete / dossier
  if (
    key.includes('wood') ||
    key.includes('walnut') ||
    key.includes('paper') ||
    key.includes('scroll') ||
    key.includes('parchment') ||
    key.includes('page') ||
    key.includes('dossier') ||
    key.includes('cover') ||
    key.includes('concrete') ||
    key.includes('brick') ||
    key.includes('wax')
  ) {
    return { kind: 'woodPaper', bumpScale: 0.011, envMapIntensity: 0.78 };
  }

  // Default clothing fabric weave
  return { kind: 'fabricWeave', bumpScale: 0.01, envMapIntensity: 0.65 };
}

export function enrichGltfMaterials(root: THREE.Object3D): void {
  const seenMats = new Set<THREE.MeshStandardMaterial>();

  root.traverse((node) => {
    if (!(node as THREE.Mesh).isMesh) return;
    const mesh = node as THREE.Mesh;

    if (mesh.geometry && !mesh.geometry.getAttribute('uv')) {
      computeBoxUVs(mesh.geometry);
    }

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const rawMat of mats) {
      if (!(rawMat instanceof THREE.MeshStandardMaterial)) continue;
      if (seenMats.has(rawMat)) continue;
      seenMats.add(rawMat);

      const { kind, bumpScale, envMapIntensity } = classifyMaterial(rawMat, mesh.name || '');
      rawMat.envMapIntensity = envMapIntensity;

      if (!kind) continue;
      const pair = getPbrPair(kind);

      if (!rawMat.bumpMap) {
        rawMat.bumpMap = pair.bumpMap;
        rawMat.bumpScale = bumpScale;
      }
      if (!rawMat.roughnessMap) {
        rawMat.roughnessMap = pair.roughnessMap;
      }
      rawMat.needsUpdate = true;
    }
  });
}
