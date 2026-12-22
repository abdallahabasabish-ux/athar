import * as THREE from 'three';

/** Slots around the loop: 33 green beads plus a silver spacer every 11 beads. */
export const SLOTS = 36;
export const SPACING = 1 / SLOTS;
export const BEAD_RADIUS = 0.164;

export const GREEN_COLORS = ['#073a28', '#084a32', '#0a5638', '#052e1f', '#0b5f40', '#063f2a'];

function loopPoints(): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  const N = 28;
  for (let i = 0; i < N; i += 1) {
    const t = (i / N) * Math.PI * 2;
    points.push(
      new THREE.Vector3(
        1.70 * Math.cos(t),
        1.64 * Math.sin(t),
        0.40 * Math.sin(2 * t + 0.7),
      ),
    );
  }
  return points;
}

export const curve = new THREE.CatmullRomCurve3(loopPoints(), true, 'centripetal', 0.5);
curve.arcLengthDivisions = 1200;

export interface Slot {
  index: number;
  kind: 'bead' | 'sep';
  u: number;
  color: THREE.Color;
  scale: number;
}

export const slots: Slot[] = Array.from({ length: SLOTS }, (_, i) => {
  const kind: Slot['kind'] = (i + 1) % 12 === 0 ? 'sep' : 'bead';
  const base = new THREE.Color(GREEN_COLORS[i % GREEN_COLORS.length]);
  base.multiplyScalar(0.9 + ((i * 7) % 5) * 0.045);
  return {
    index: i,
    kind,
    u: i / SLOTS,
    color: base,
    scale: kind === 'sep' ? 1 : 0.95 + ((i * 5) % 7) * 0.016,
  };
});

export const beadSlots = slots.filter((slot) => slot.kind === 'bead');
export const sepSlots = slots.filter((slot) => slot.kind === 'sep');

/** Dense table of points on the loop, for finding the nearest point to a pointer. */
const SAMPLES = 320;
export const loopSamples = Array.from({ length: SAMPLES }, (_, i) => {
  const u = i / SAMPLES;
  const p = curve.getPointAt(u);
  return { u, x: p.x, y: p.y };
});

export function nearestU(x: number, y: number): { u: number; dist: number } {
  let bestU = 0;
  let bestD = Number.POSITIVE_INFINITY;
  for (const s of loopSamples) {
    const dx = s.x - x;
    const dy = s.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      bestU = s.u;
    }
  }
  return { u: bestU, dist: Math.sqrt(bestD) };
}

/** Shortest signed distance between two points on a unit loop. */
export function wrapDelta(d: number): number {
  if (d > 0.5) return d - 1;
  if (d < -0.5) return d + 1;
  return d;
}

/** The slot nearest a loop parameter. */
export function nearestSlot(u: number): number {
  return Math.round(u * SLOTS) % SLOTS;
}

export function slotArcDistance(a: number, b: number): number {
  const raw = Math.abs(a - b);
  return Math.min(raw, SLOTS - raw) * SPACING;
}

/** Lowest point of the loop, where the imam bead and tassel hang. */
export const bottomU = (() => {
  let u = 0.75;
  let lowest = Number.POSITIVE_INFINITY;
  for (const s of loopSamples) {
    const p = curve.getPointAt(s.u);
    if (p.y < lowest) {
      lowest = p.y;
      u = s.u;
    }
  }
  return u;
})();

const sepProfile: Array<[number, number]> = [
  [0.030, -0.052],
  [0.118, -0.052],
  [0.146, -0.044],
  [0.150, -0.030],
  [0.133, -0.014],
  [0.126, 0.0],
  [0.133, 0.014],
  [0.150, 0.030],
  [0.146, 0.044],
  [0.118, 0.052],
  [0.030, 0.052],
];

export const sepGeometry = new THREE.LatheGeometry(
  sepProfile.map(([x, y]) => new THREE.Vector2(x, y)),
  36,
);

const imamProfile: Array<[number, number]> = [
  [0.006, -0.30],
  [0.052, -0.285],
  [0.088, -0.235],
  [0.108, -0.155],
  [0.112, -0.06],
  [0.098, 0.04],
  [0.07, 0.13],
  [0.042, 0.215],
  [0.026, 0.285],
  [0.024, 0.335],
  [0.008, 0.355],
];

export const imamGeometry = new THREE.LatheGeometry(
  imamProfile.map(([x, y]) => new THREE.Vector2(x, y)),
  36,
);

/**
 * How far the string (and a bead at that arc distance) is pulled when the dragged
 * bead slides by `slide`. Continuous, so the beads and the tube never separate.
 */
export function stringWarp(arcDistance: number, slide: number): number {
  const a = Math.exp(-((arcDistance / SPACING) ** 2) * 0.85);
  const b = Math.exp(-((arcDistance / (SPACING * 0.5)) ** 2) * 1.2);
  return slide * (0.5 * a + 0.5 * b);
}
