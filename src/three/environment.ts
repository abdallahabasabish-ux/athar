import * as THREE from 'three';

/**
 * A generated photographic-style studio environment (equirectangular).
 *
 * No external HDRI, so it works offline. Deliberately built from soft radial
 * gradients instead of rectangular lightformers: rectangular emitters show up
 * as hard boxes in the sphere's reflection, which reads as plastic.
 *
 * Layout: broad warm key from top-left with a gentle falloff, a soft rim from
 * behind right, a dim warm bounce from below, and a near-black surround.
 */
export function makeStudioEnvironment(): THREE.Texture {
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.Texture();

  // base: deep charcoal with a slightly warmer horizon
  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#0a0908');
  base.addColorStop(0.42, '#141110');
  base.addColorStop(0.52, '#1c1712');
  base.addColorStop(0.62, '#0f0d0b');
  base.addColorStop(1, '#070606');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  const softEllipse = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    inner: string,
    mid: string,
  ) => {
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rx, ry));
    grad.addColorStop(0, inner);
    grad.addColorStop(0.35, mid);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
    ctx.translate(-cx, -cy);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(rx, ry), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  ctx.globalCompositeOperation = 'lighter';

  // broad soft key, top-left
  softEllipse(W * 0.24, H * 0.2, W * 0.36, H * 0.42, 'rgba(255,250,236,0.98)', 'rgba(255,240,206,0.34)');
  // gentle secondary fill so the highlight has a falloff rather than a hotspot
  softEllipse(W * 0.3, H * 0.3, W * 0.5, H * 0.55, 'rgba(255,238,200,0.22)', 'rgba(210,180,120,0.08)');
  // soft rim from behind right
  softEllipse(W * 0.84, H * 0.34, W * 0.22, H * 0.3, 'rgba(255,214,150,0.75)', 'rgba(255,196,120,0.16)');
  // dim warm bounce from below
  softEllipse(W * 0.5, H * 0.96, W * 0.55, H * 0.26, 'rgba(150,108,42,0.5)', 'rgba(110,78,30,0.14)');
  // cool counter-fill, far left edge, keeps the shadow side from going flat black
  softEllipse(W * 0.02, H * 0.55, W * 0.14, H * 0.4, 'rgba(120,130,150,0.22)', 'rgba(80,90,110,0.06)');

  ctx.globalCompositeOperation = 'source-over';

  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
