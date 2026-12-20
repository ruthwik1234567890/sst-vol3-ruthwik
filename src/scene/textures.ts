import * as THREE from 'three';

function finalizeTexture(
  canvas: HTMLCanvasElement,
  options: { repeatX?: number; repeatY?: number; mipmaps?: boolean } = {},
): THREE.CanvasTexture {
  const { repeatX = 1, repeatY = 1, mipmaps = false } = options;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (!mipmaps) {
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.anisotropy = 1;
  } else {
    tex.anisotropy = 2;
  }
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create 2D canvas context');
  }
  return [canvas, ctx];
}

export function createSkyscraperFacadeTexture(variant: 'cool' | 'warm' = 'cool'): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 512);

  ctx.fillStyle = '#090e18';
  ctx.fillRect(0, 0, 256, 512);

  const cols = 8;
  const rows = 20;
  const padX = 5;
  const padY = 5;
  const cellW = (256 - padX * (cols + 1)) / cols;
  const cellH = (512 - padY * (rows + 1)) / rows;

  let seed = variant === 'cool' ? 1337 : 4242;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = padX + c * (cellW + padX);
      const y = padY + r * (cellH + padY);
      const roll = rand();

      if (roll < 0.42) {
        ctx.fillStyle = '#0f1828';
      } else if (roll < 0.72) {
        ctx.fillStyle = variant === 'warm' ? '#f3be6b' : '#96c8ff';
      } else if (roll < 0.9) {
        ctx.fillStyle = variant === 'warm' ? '#ffdca3' : '#d6ebff';
      } else {
        ctx.fillStyle = '#ffd166';
      }

      ctx.fillRect(x, y, cellW, cellH);

      if (roll >= 0.42) {
        ctx.fillStyle = 'rgba(10, 16, 26, 0.28)';
        ctx.fillRect(x, y + cellH * 0.55, cellW, cellH * 0.45);
      }
    }
  }

  return finalizeTexture(canvas, { mipmaps: true });
}

export function createCorrugatedTinTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);

  ctx.fillStyle = '#4c5258';
  ctx.fillRect(0, 0, 256, 256);

  const ribs = 20;
  const ribW = 256 / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * ribW;
    const grad = ctx.createLinearGradient(x, 0, x + ribW, 0);
    grad.addColorStop(0, '#2e3338');
    grad.addColorStop(0.35, '#6d747c');
    grad.addColorStop(0.55, '#828991');
    grad.addColorStop(1, '#2a2e33');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, ribW, 256);
  }

  let seed = 9001;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < 55; i++) {
    const rx = rand() * 256;
    const ry = rand() * 256;
    const rw = 6 + rand() * 28;
    const rh = 4 + rand() * 18;
    ctx.fillStyle = `rgba(${105 + Math.floor(rand() * 35)}, ${58 + Math.floor(rand() * 25)}, 32, ${0.12 + rand() * 0.2})`;
    ctx.fillRect(rx, ry, rw, rh);
  }

  ctx.fillStyle = 'rgba(20, 22, 24, 0.45)';
  ctx.fillRect(0, 127, 256, 2);

  return finalizeTexture(canvas, { repeatX: 2, repeatY: 1, mipmaps: true });
}

export function createMallBillboardTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);

  const bg = ctx.createLinearGradient(0, 0, 512, 256);
  bg.addColorStop(0, '#131722');
  bg.addColorStop(1, '#242b3d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#d4a64a';
  ctx.lineWidth = 7;
  ctx.strokeRect(10, 10, 492, 236);

  ctx.strokeStyle = 'rgba(212, 166, 74, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 32; x < 490; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x, 242);
    ctx.stroke();
  }
  for (let y = 32; y < 240; y += 24) {
    ctx.beginPath();
    ctx.moveTo(14, y);
    ctx.lineTo(498, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#d4a64a';
  ctx.font = 'bold 14px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('COMING SOON · PHASE I CONSTRUCTION', 256, 65);

  ctx.fillStyle = '#f8f5ee';
  ctx.font = 'bold 37px "Space Grotesk", sans-serif';
  ctx.fillText('ROHAN PLAZA', 256, 122);

  ctx.fillStyle = '#e5b95c';
  ctx.font = '600 22px "Space Grotesk", sans-serif';
  ctx.fillText('LUXURY MALL & TOWERS', 256, 162);

  ctx.fillStyle = '#9aa5bc';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText('DEVELOPER: ROHAN HOLDINGS', 256, 210);

  return finalizeTexture(canvas);
}

export function createEvidenceBoardTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);

  ctx.fillStyle = '#18202c';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#3c4d66';
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, 502, 246);

  ctx.fillStyle = '#101620';
  ctx.fillRect(12, 12, 488, 34);
  ctx.fillStyle = '#7cd1ff';
  ctx.font = 'bold 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('INVESTIGATIVE DESK // VERIFICATION BOARD', 23, 33);

  const drawCard = (x: number, y: number, w: number, h: number, title: string, body: string, stamp?: string): void => {
    ctx.fillStyle = '#f2efe6';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#1b1d22';
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.fillText(title, x + 8, y + 18);
    ctx.fillStyle = '#383d47';
    ctx.font = '8px Inter, sans-serif';
    ctx.fillText(body, x + 8, y + 34);

    if (stamp) {
      ctx.save();
      ctx.translate(x + w - 47, y + h - 18);
      ctx.rotate(-0.14);
      ctx.strokeStyle = '#c82829';
      ctx.lineWidth = 2;
      ctx.strokeRect(-35, -11, 70, 18);
      ctx.fillStyle = '#c82829';
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(stamp, 0, 2);
      ctx.restore();
      ctx.textAlign = 'left';
    }
  };

  drawCard(24, 60, 215, 78, 'RTI LAND RECORD #402', 'ZONE: PROTECTED HOUSING', 'VERIFIED');
  drawCard(273, 60, 215, 78, 'MUNICIPAL ORDER #88-B', 'SIGNATURE MISMATCH · 02:14', 'FORGED');
  drawCard(85, 158, 342, 75, 'EYE-WITNESS & RAW TAPE LOG', '4K CAMERA FEED + LEGAL INJUNCTION FILED', 'LOCKED');

  ctx.strokeStyle = '#d9383a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(130, 65);
  ctx.lineTo(375, 65);
  ctx.lineTo(256, 162);
  ctx.lineTo(130, 65);
  ctx.stroke();

  return finalizeTexture(canvas);
}

export function createStudioLedTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);

  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#071022');
  grad.addColorStop(0.5, '#0d1f3d');
  grad.addColorStop(1, '#071022');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = 'rgba(79, 168, 255, 0.16)';
  ctx.lineWidth = 1;
  for (let y = 20; y < 240; y += 20) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#d92626';
  ctx.fillRect(29, 26, 65, 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('● LIVE', 61, 43);

  ctx.fillStyle = '#8ec5ff';
  ctx.font = '600 15px "Space Grotesk", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THE FOURTH ESTATE · PRIME TIME', 107, 43);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 27px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SPECIAL INVESTIGATION', 256, 118);

  ctx.fillStyle = '#c81e1e';
  ctx.fillRect(24, 165, 464, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px "Space Grotesk", sans-serif';
  ctx.fillText('BREAKING: ILLEGAL SLUM DEMOLITION EXPOSED', 256, 197);

  return finalizeTexture(canvas);
}

export function createCourtBarricadeTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 128);

  ctx.fillStyle = '#f5f4f0';
  ctx.fillRect(0, 0, 512, 128);

  const stripeW = 24;
  ctx.fillStyle = '#c92323';
  for (let x = -128; x < 640; x += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + stripeW, 0);
    ctx.lineTo(x + stripeW - 22, 22);
    ctx.lineTo(x - 22, 22);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x, 106);
    ctx.lineTo(x + stripeW, 106);
    ctx.lineTo(x + stripeW - 22, 128);
    ctx.lineTo(x - 22, 128);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#14171c';
  ctx.font = 'bold 23px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('COURT STAY ORDER — DEMOLITION HALTED', 256, 72);

  return finalizeTexture(canvas);
}

export function createFundingBoardTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);

  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#0f1b2d');
  grad.addColorStop(1, '#1a2d44');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#4fa8ff';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = '#0b1422';
  ctx.fillRect(16, 16, 480, 34);
  ctx.fillStyle = '#7cd1ff';
  ctx.font = 'bold 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('INDEPENDENT FUNDING MODEL // PUBLIC TRUST', 26, 38);

  // Rising bar chart
  const bars = [26, 42, 64, 92, 124, 152];
  const barW = 42;
  const baseY = 205;
  bars.forEach((h, i) => {
    const x = 44 + i * 72;
    const isLast = i === bars.length - 1;
    ctx.fillStyle = isLast ? '#f5b041' : '#4fa8ff';
    ctx.fillRect(x, baseY - h, barW, h);
    ctx.fillStyle = '#a8c2de';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`0${i + 1}`, x + barW * 0.5, baseY + 14);
  });

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px "Space Grotesk", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('40,000+ VIEWERS · PUBLIC SUPPORT', 26, 78);

  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 12px "JetBrains Mono", monospace';
  ctx.fillText('NO SPONSOR CONTROL · FREE NEWSROOM', 26, 98);

  return finalizeTexture(canvas);
}

export function createSignPlaqueTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 128);
  ctx.fillStyle = '#101520';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#c89d4c';
  ctx.lineWidth = 4;
  ctx.strokeRect(5, 5, 246, 118);
  ctx.fillStyle = '#f5f2ea';
  ctx.font = 'bold 18px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 56);
  ctx.fillStyle = '#c89d4c';
  ctx.font = '500 10px "JetBrains Mono", monospace';
  ctx.fillText(subtitle, 128, 86);
  return finalizeTexture(canvas);
}

export function createEditBayScreenTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 128);
  ctx.fillStyle = '#0b1524';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#3b7dd8';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = '#6ec1ff';
  ctx.font = 'bold 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('RAW TAPE // TIMECODE 04:12:19', 14, 26);

  // Waveform tracks
  const colors = ['#4fa8ff', '#ffd166', '#5be3a0'];
  colors.forEach((col, row) => {
    const y = 44 + row * 24;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(14, y, 228, 16);
    ctx.fillStyle = col;
    for (let x = 18; x < 236; x += 8) {
      const h = 4 + ((x * (row + 3)) % 11);
      ctx.fillRect(x, y + (16 - h) * 0.5, 4, h);
    }
  });

  return finalizeTexture(canvas);
}

export interface RoadTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export function createWeatheredAsphaltTextures(repeatX = 1, repeatY = 28): RoadTextureSet {
  const size = 512;
  const [cCanvas, cCtx] = createCanvas(size, size);
  const [bCanvas, bCtx] = createCanvas(size, size);
  const [rCanvas, rCtx] = createCanvas(size, size);

  cCtx.fillStyle = '#1d2129';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);

  let seed = 88421;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  // Subtle tire wear lanes
  for (const laneX of [size * 0.3, size * 0.7]) {
    const grad = cCtx.createLinearGradient(laneX - 52, 0, laneX + 52, 0);
    grad.addColorStop(0, 'rgba(10,12,16,0)');
    grad.addColorStop(0.5, 'rgba(10,12,16,0.28)');
    grad.addColorStop(1, 'rgba(10,12,16,0)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(laneX - 52, 0, 104, size);

    const rGrad = rCtx.createLinearGradient(laneX - 52, 0, laneX + 52, 0);
    rGrad.addColorStop(0, 'rgba(120,120,120,0)');
    rGrad.addColorStop(0.5, 'rgba(120,120,120,0.45)');
    rGrad.addColorStop(1, 'rgba(120,120,120,0)');
    rCtx.fillStyle = rGrad;
    rCtx.fillRect(laneX - 52, 0, 104, size);
  }

  // Asphalt mineral aggregate grain
  for (let i = 0; i < 16000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 1 + rand() * 2.2;
    const lum = 22 + Math.floor(rand() * 26);
    cCtx.fillStyle = `rgb(${lum},${lum + 2},${lum + 6})`;
    cCtx.fillRect(x, y, s, s);

    const bv = 90 + Math.floor(rand() * 76);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, s, s);

    const rv = 155 + Math.floor(rand() * 78);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, s, s);
  }

  // Hairline weathered tar cracks
  cCtx.strokeStyle = 'rgba(12, 14, 18, 0.55)';
  bCtx.strokeStyle = 'rgba(40, 40, 40, 0.65)';
  cCtx.lineWidth = 1.4;
  bCtx.lineWidth = 1.6;
  for (let k = 0; k < 6; k++) {
    let cx = rand() * size;
    let cy = rand() * size;
    cCtx.beginPath();
    bCtx.beginPath();
    cCtx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);
    for (let s = 0; s < 10; s++) {
      cx += (rand() - 0.5) * 34;
      cy += rand() * 26;
      cCtx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
    }
    cCtx.stroke();
    bCtx.stroke();
  }

  // Subtle faded edge lines & center dashed markings
  cCtx.fillStyle = 'rgba(210, 206, 192, 0.14)';
  cCtx.fillRect(16, 0, 6, size);
  cCtx.fillRect(size - 22, 0, 6, size);
  cCtx.fillStyle = 'rgba(218, 178, 92, 0.18)';
  for (let y = 18; y < size; y += 128) {
    cCtx.fillRect(size * 0.5 - 3, y, 6, 56);
  }

  const map = finalizeTexture(cCanvas, { repeatX, repeatY, mipmaps: true });
  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);
  bumpMap.anisotropy = 2;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.anisotropy = 2;
  roughnessMap.needsUpdate = true;

  return { map, bumpMap, roughnessMap };
}

export function createConcreteSidewalkTextures(repeatX = 1, repeatY = 38): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const [cCanvas, cCtx] = createCanvas(size, size);
  const [bCanvas, bCtx] = createCanvas(size, size);

  cCtx.fillStyle = '#3a404c';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#848484';
  bCtx.fillRect(0, 0, size, size);

  let seed = 44219;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 1 + rand() * 2;
    const v = 48 + Math.floor(rand() * 26);
    cCtx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    cCtx.fillRect(x, y, s, s);
    const bv = 104 + Math.floor(rand() * 48);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, s, s);
  }

  // Expansion joints
  cCtx.fillStyle = 'rgba(18, 21, 26, 0.55)';
  bCtx.fillStyle = 'rgba(42, 42, 42, 0.75)';
  for (const y of [0, 128]) {
    cCtx.fillRect(0, y, size, 3);
    bCtx.fillRect(0, y, size, 3);
  }

  const map = finalizeTexture(cCanvas, { repeatX, repeatY, mipmaps: true });
  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);
  bumpMap.anisotropy = 2;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}
