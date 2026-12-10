import * as THREE from 'three';

export interface ProceduralTextureSet {
  groundMap: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  plankMap: THREE.CanvasTexture;
  stoneMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Forest floor moss, soil, and pine needles
  const [gCanvas, gCtx] = makeCanvas(512);
  gCtx.fillStyle = '#1b261c';
  gCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 2 + Math.random() * 10;
    const pick = Math.random();
    if (pick < 0.45) gCtx.fillStyle = 'rgba(26, 44, 29, 0.35)';
    else if (pick < 0.8) gCtx.fillStyle = 'rgba(38, 30, 22, 0.3)';
    else gCtx.fillStyle = 'rgba(46, 66, 42, 0.25)';
    gCtx.beginPath();
    gCtx.arc(x, y, r, 0, Math.PI * 2);
    gCtx.fill();
  }

  // Scattered pine needles
  gCtx.lineWidth = 1.2;
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const a = Math.random() * Math.PI * 2;
    const len = 4 + Math.random() * 8;
    gCtx.strokeStyle = Math.random() > 0.5 ? 'rgba(65, 50, 32, 0.55)' : 'rgba(42, 58, 36, 0.55)';
    gCtx.beginPath();
    gCtx.moveTo(x, y);
    gCtx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    gCtx.stroke();
  }
  const groundMap = finalizeTexture(gCanvas, 28, 28, maxAnisotropy);

  // 2. Pine tree bark
  const [bCanvas, bCtx] = makeCanvas(256);
  bCtx.fillStyle = '#3b281c';
  bCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 6) {
    bCtx.fillStyle = Math.random() > 0.5 ? 'rgba(22, 14, 9, 0.45)' : 'rgba(78, 55, 39, 0.32)';
    bCtx.fillRect(x + Math.random() * 2, 0, 3 + Math.random() * 4, 256);
  }
  for (let i = 0; i < 180; i++) {
    bCtx.fillStyle = 'rgba(18, 11, 8, 0.5)';
    bCtx.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 4, 12 + Math.random() * 28);
  }
  const barkMap = finalizeTexture(bCanvas, 2, 3, maxAnisotropy);

  // 3. Timber planks (workbench, crates, walls)
  const [pCanvas, pCtx] = makeCanvas(256);
  pCtx.fillStyle = '#6b4b32';
  pCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    pCtx.fillStyle = row % 2 === 0 ? 'rgba(85, 58, 38, 0.35)' : 'rgba(54, 36, 22, 0.35)';
    pCtx.fillRect(0, y, 256, 62);
    pCtx.fillStyle = '#291a10';
    pCtx.fillRect(0, y + 61, 256, 3);
    for (let g = 0; g < 18; g++) {
      pCtx.fillStyle = 'rgba(35, 22, 12, 0.25)';
      pCtx.fillRect(0, y + Math.random() * 60, 256, 1.5);
    }
  }
  const plankMap = finalizeTexture(pCanvas, 1, 1, maxAnisotropy);

  // 4. Rough stone & coal ore texture
  const [sCanvas, sCtx] = makeCanvas(256);
  sCtx.fillStyle = '#474c52';
  sCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const v = 45 + Math.floor(Math.random() * 55);
    sCtx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 5}, 0.45)`;
    sCtx.beginPath();
    sCtx.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 10, 0, Math.PI * 2);
    sCtx.fill();
  }
  const stoneMap = finalizeTexture(sCanvas, 1, 1, maxAnisotropy);

  return {
    groundMap,
    barkMap,
    plankMap,
    stoneMap,
    dispose: () => {
      groundMap.dispose();
      barkMap.dispose();
      plankMap.dispose();
      stoneMap.dispose();
    },
  };
}
