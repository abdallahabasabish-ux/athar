import * as THREE from 'three';

const TAU = Math.PI * 2;

function hash(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Procedural malachite: dark emerald base with banded, tileable marbling and fine
 * grain. Generated once in the browser, so there is no bitmap to ship or download.
 * Returns a colour map and a matching roughness map (veins polish slightly duller).
 */
export function malachiteMaps(seed: number, size = 256): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const colour = document.createElement('canvas');
  const rough = document.createElement('canvas');
  colour.width = colour.height = size;
  rough.width = rough.height = size;
  const cctx = colour.getContext('2d');
  const rctx = rough.getContext('2d');
  if (!cctx || !rctx) throw new Error('2d context unavailable');

  const cImage = cctx.createImageData(size, size);
  const rImage = rctx.createImageData(size, size);
  const data = cImage.data;
  const rdata = rImage.data;

  const base = [4, 30, 21];
  const mid = [10, 72, 49];
  const light = [122, 214, 172];

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const ax = (x / size) * TAU;
      const ay = (y / size) * TAU;
      // integer frequencies keep the pattern seamless when it wraps
      const v1 = Math.sin(ax * 5 + 1.8 * Math.sin(ay * 3 + seed));
      const v2 = Math.sin(ay * 7 + 1.5 * Math.sin(ax * 5 + 0.7 + seed * 0.5));
      const v3 = Math.sin(ax * 11 + ay * 6 + 2.2 * Math.sin(ax * 3 - ay * 4));
      const band = 0.5 * v1 + 0.32 * v2 + 0.18 * v3;

      const grain = (hash(x, y, seed) - 0.5) * 0.05;
      const vein = Math.pow(Math.max(0, Math.abs(band) - 0.45) / 0.55, 1.8);
      const body = Math.min(1, Math.max(0, 0.5 + band * 0.5 + grain));

      const i = (y * size + x) * 4;
      for (let c = 0; c < 3; c += 1) {
        const midMix = base[c] + (mid[c] - base[c]) * body;
        data[i + c] = Math.round(midMix + (light[c] - midMix) * vein * 0.95);
      }
      data[i + 3] = 255;

      const roughValue = Math.round(255 * Math.min(0.55, 0.1 + vein * 0.14 + Math.abs(grain) * 0.5));
      rdata[i] = roughValue;
      rdata[i + 1] = roughValue;
      rdata[i + 2] = roughValue;
      rdata[i + 3] = 255;
    }
  }

  cctx.putImageData(cImage, 0, 0);
  rctx.putImageData(rImage, 0, 0);

  const map = new THREE.CanvasTexture(colour);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(rough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, roughnessMap };
}
