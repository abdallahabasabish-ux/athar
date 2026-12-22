import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useSyncExternalStore } from 'react';
import { useSettings } from '../ui/SettingsProvider';
import * as THREE from 'three';
import { malachiteMaps } from './malachite';
import { quality } from './quality';
import {
  BEAD_RADIUS,
  SLOTS,
  SPACING,
  beadSlots,
  bottomU,
  curve,
  imamGeometry,
  sepGeometry,
  sepSlots,
  slotArcDistance,
  stringWarp,
} from './necklace';

interface Props {
  count: number;
  reduced: boolean;
  onAdvance: (steps: number) => void;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/**
 * Frame-exact capture mode (?manual). The sandbox that records the demo videos has
 * no GPU, so the scene is stepped one fixed 1/30 s frame at a time and the frames are
 * encoded afterwards. Not used in normal playback.
 */
const MANUAL = typeof window !== 'undefined' && window.location.search.includes('manual');
let pendingSteps = 0;
if (MANUAL && typeof window !== 'undefined') {
  (window as unknown as { __atharStep?: () => void }).__atharStep = () => {
    pendingSteps += 1;
  };
}

/** Studio environment, generated in memory: no HDR download, works offline. */
function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.3, '#eef1f2');
    grad.addColorStop(0.46, '#8f9599');
    grad.addColorStop(0.62, '#33383c');
    grad.addColorStop(1, '#191d20');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    const softbox = (x: number, y: number, rx: number, ry: number, alpha: number) => {
      ctx.save();
      ctx.filter = 'blur(46px)';
      ctx.fillStyle = `rgba(255,253,246,${alpha})`;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    softbox(300, 120, 170, 78, 0.95);
    softbox(760, 150, 120, 62, 0.7);
    softbox(520, 40, 240, 44, 0.85);
    softbox(120, 250, 90, 40, 0.35);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(texture).texture;
  pmrem.dispose();
  texture.dispose();
  return env;
}

function glowTexture(): THREE.Texture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,244,214,0.95)');
    grad.addColorStop(0.22, 'rgba(232,200,120,0.5)');
    grad.addColorStop(0.55, 'rgba(212,175,55,0.16)');
    grad.addColorStop(1, 'rgba(212,175,55,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const HERO_R = 0.36;
const DEBUG_CLAMP = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug');
const HERO_Z = 1.2;
const STRAND_N = 3;
const STRAND_GAP = 0.25;
const STRAND_COLORS = ['#1f6b47', '#1d3f7a', '#8a3b2a', '#a8791f', '#2b2b33', '#cbbf98', '#3f7d6b', '#6b2f4a', '#245f5a', '#7a5a1f'];

interface DragState {
  pointerId: number;
  bead: number;
  lastU: number;
  travel: number;
  counted: number;
  moved: boolean;
  startedAt: number;
  startX: number;
  startY: number;
}

function Scene({ count, reduced, onAdvance }: Props) {
  const { camera, gl, scene, size: sizePx } = useThree();
  const beadsRef = useRef<THREE.InstancedMesh>(null);
  const sepsRef = useRef<THREE.InstancedMesh>(null);
  const haloRef = useRef<THREE.Sprite>(null);
  const tasselRef = useRef<THREE.Group>(null);
  const groupRef = useRef<THREE.Group>(null);

  const offset = useRef(new Float32Array(SLOTS));
  const velocity = useRef(new Float32Array(SLOTS));
  const press = useRef(new Float32Array(SLOTS));
  const pressTarget = useRef(new Float32Array(SLOTS));
  const pulse = useRef(new Float32Array(SLOTS));

  const strandMats = useMemo(
    () =>
      STRAND_COLORS.map(
        (c) =>
          new THREE.MeshStandardMaterial({
            color: new THREE.Color(c),
            roughness: 0.36,
            metalness: 0.16,
            envMapIntensity: 1.05,
          }),
      ),
    [],
  );

  const drag = useRef<DragState | null>(null);
  const warp = useRef({ u: 0, slide: 0 });
  const advanceRef = useRef(onAdvance);
  advanceRef.current = onAdvance;

  const activeRef = useRef(0);
  const countRef = useRef(count);
  const lastInput = useRef(0);
  const swipe = useRef(0);

  const rig = useRef({ theta: 0, phi: 0.05, radius: 3.45, tTheta: 0, tPhi: 0.05, tRadius: 3.45 });
  const rotate = useRef<{ id: number; x: number; y: number } | null>(null);
  const pinch = useRef<{ ids: number[]; start: number; radius: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  const glow = useMemo(glowTexture, []);
  const { map: stoneMap, roughnessMap: stoneRoughness } = useMemo(() => malachiteMaps(3, 256), []);
  const stoneMaterial = useMemo(() => {
    const material = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: stoneMap,
      roughnessMap: stoneRoughness,
      roughness: 1,
      metalness: 0.34,
      envMapIntensity: 1.25,
    });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = `attribute vec2 aUvOffset;\n${shader.vertexShader}`;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
#ifdef USE_MAP
  vMapUv += aUvOffset;
#endif
#ifdef USE_ROUGHNESSMAP
  vRoughnessMapUv += aUvOffset;
#endif`,
      );
    };
    return material;
  }, [stoneMap, stoneRoughness]);

  // focus mode: one bead in front, the strand behind it
  const heroRef = useRef<THREE.Mesh>(null);
  const linkRef = useRef<THREE.Mesh>(null);
  const trailRef = useRef<THREE.Group>(null);
  const strandBeads = useRef<THREE.Mesh[]>([]);
  const strandPhys = useRef({ d: new Float32Array(STRAND_N * 2), v: new Float32Array(STRAND_N * 2) });
  const pxPerBead = useRef(60);
  const SHOW_STRAND = false; // the strand is off by request; the ghost trail carries the object
  const trailMat = useRef<THREE.MeshStandardMaterial[]>([]);
  const heroHalo = useRef<THREE.Sprite>(null);
  const heroMotion = useRef({ x: 0, v: 0, tx: 0, ty: 0, ox: 0, oy: 0 });
  const uvOffsets = useRef<Float32Array>(new Float32Array(beadSlots.length * 2));
  // the focused bead gets its own, coarser stone so the banding reads at full size
  const heroStone = useMemo(() => malachiteMaps(9, 512, true), []);
  const heroMap = heroStone.map;
  const heroRoughness = heroStone.roughnessMap;
  const heroMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: heroMap,
        roughnessMap: heroRoughness,
        roughness: 1,
        metalness: 0.34,
        envMapIntensity: 1.35,
      }),
    [heroMap, heroRoughness],
  );

  // every bead samples a different patch of the stone, so no two look alike
  useEffect(() => {
    const mesh = beadsRef.current;
    if (!mesh) return;
    const offsets = new Float32Array(beadSlots.length * 2);
    beadSlots.forEach((_slot, k) => {
      offsets[k * 2] = Math.random();
      offsets[k * 2 + 1] = Math.random();
    });
    uvOffsets.current = offsets;
    mesh.geometry.setAttribute('aUvOffset', new THREE.InstancedBufferAttribute(offsets, 2));
  }, []);

  // the string is one tube whose vertices are re-warped while a bead is pulled,
  // so it visibly bends toward the bead and springs back with it
  const makeTube = useMemo(
    () => (segments: number) => {
      const geometry = new THREE.TubeGeometry(curve, segments, 0.017, 6, true);
      const pos = geometry.attributes.position as THREE.BufferAttribute;
      const count = pos.count;
      const base = new Float32Array(count * 3);
      const us = new Float32Array(count);
      const ring = 7; // radialSegments + 1
      const tmp = new THREE.Vector3();
      for (let v = 0; v < count; v += 1) {
        const u = Math.floor(v / ring) / segments;
        us[v] = u;
        curve.getPointAt(u, tmp);
        base[v * 3] = pos.getX(v) - tmp.x;
        base[v * 3 + 1] = pos.getY(v) - tmp.y;
        base[v * 3 + 2] = pos.getZ(v) - tmp.z;
      }
      return { geometry, base, us };
    },
    [],
  );
  const tubeFull = useMemo(() => makeTube(300), [makeTube]);
  const tubeLight = useMemo(() => makeTube(110), [makeTube]);
  const tier = useSyncExternalStore(quality.subscribe, quality.get, quality.get);
  const tube = tier >= 3 ? tubeLight : tubeFull;
  const tubeGeo = tube.geometry;
  const tubeBase = tube;
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const hitPoint = useMemo(() => new THREE.Vector3(), []);

  const { settings } = useSettings();

  // degrade instead of stuttering: measure, then step down one tier at a time
  const perf = useRef({ frames: 0, time: 0, settled: false });

  useEffect(() => {
    if (tier >= 1) gl.setPixelRatio(1);
  }, [gl, tier]);

  useEffect(() => {
    if (tier >= 2) {
      stoneMaterial.roughnessMap = null;
      stoneMaterial.roughness = 0.16;
      stoneMaterial.needsUpdate = true;
    }
  }, [stoneMaterial, tier]);

  useEffect(() => {
    const env = studioEnvironment(gl);
    scene.environment = env;
    scene.environmentIntensity = 1.15;
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene]);

  // base per-bead colours, plus a warmer tint on the bead waiting to be counted
  useEffect(() => {
    const mesh = beadsRef.current;
    if (!mesh) return;
    const gold = new THREE.Color('#d8b45c');
    beadSlots.forEach((slot, k) => {
      // the stone texture carries the colour; per-bead tint only nudges brightness
      const v = 0.82 + ((slot.index * 7) % 5) * 0.055;
      const c = new THREE.Color(v * 0.97, v, v * 0.95);
      if (slot.index === activeRef.current) c.lerp(gold, 0.45);
      mesh.setColorAt(k, c);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [count]);

  // interaction: one gesture, one completed count per bead crossed
  useEffect(() => {
    const el = gl.domElement;

    const onDown = (event: PointerEvent) => {
      lastInput.current = performance.now();
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

      if (pointers.current.size === 2) {
        const [a, b] = [...pointers.current.values()];
        pinch.current = {
          ids: [...pointers.current.keys()],
          start: Math.hypot(a.x - b.x, a.y - b.y),
          radius: rig.current.tRadius,
        };
        drag.current = null;
        rotate.current = null;
        return;
      }
      if (pointers.current.size > 2) return;

      // in focus mode the big bead is the target: a press anywhere on the stage grabs it
      const bead = beadSlots[activeRef.current]?.index ?? 0;
      drag.current = {
        pointerId: event.pointerId,
        bead,
        lastU: 0,
        travel: 0,
        counted: 0,
        moved: false,
        startedAt: performance.now(),
        startX: event.clientX,
        startY: event.clientY,
      };
      pressTarget.current[bead] = 1;
      rotate.current = null;
    };

    const onMove = (event: PointerEvent) => {
      if (pointers.current.has(event.pointerId)) {
        pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      }
      lastInput.current = performance.now();

      if (pinch.current && pointers.current.size >= 2) {
        const [a, b] = [...pointers.current.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch.current.start > 0) {
          rig.current.tRadius = clamp(pinch.current.radius * (pinch.current.start / Math.max(1, dist)), 3.6, 6.4);
        }
        return;
      }

      const current = drag.current;
      if (current && event.pointerId === current.pointerId) {
        const dx = event.clientX - current.startX;
        const dy = event.clientY - current.startY;
        // a clearly vertical swipe belongs to the page, not to the bead
        if (event.pointerType !== 'mouse' && Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx) * 1.5) {
          pressTarget.current[current.bead] = 0;
          drag.current = null;
          return;
        }
        // one bead of on-screen spacing per neighbour, measured from the projected strand
        current.travel = (dx / Math.max(16, pxPerBead.current)) * STRAND_GAP;
        if (Math.abs(current.travel) > STRAND_GAP * 0.28) current.moved = true;

        const steps = Math.floor(Math.abs(current.travel) / STRAND_GAP + 0.12);
        if (steps > current.counted) {
          const added = steps - current.counted;
          current.counted = steps;
          pulse.current[current.bead] = 1;
          swipe.current = Math.sign(current.travel) * 0.9;
          advanceRef.current(added);
        }
        return;
      }

      const cam = rotate.current;
      if (cam && event.pointerId === cam.id) {
        const dx = event.clientX - cam.x;
        const dy = event.clientY - cam.y;
        cam.x = event.clientX;
        cam.y = event.clientY;
        rig.current.tTheta -= dx * 0.006;
        rig.current.tPhi = clamp(rig.current.tPhi + dy * 0.004, -0.5, 0.5);
      }
    };

    const onUp = (event: PointerEvent) => {
      pointers.current.delete(event.pointerId);
      if (pinch.current && pointers.current.size < 2) pinch.current = null;

      const current = drag.current;
      if (current && event.pointerId === current.pointerId) {
        drag.current = null;
        pressTarget.current[current.bead] = 0;
        const still = performance.now() - current.startedAt < 500;
        const tiny = Math.abs(event.clientX - current.startX) < 12 && Math.abs(event.clientY - current.startY) < 12;
        if (!current.moved && still && tiny) {
          pulse.current[current.bead] = 1;
          advanceRef.current(1);
        }
      }
      if (rotate.current && event.pointerId === rotate.current.id) rotate.current = null;
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      lastInput.current = performance.now();
      rig.current.tRadius = clamp(rig.current.tRadius + event.deltaY * 0.0022, 3.6, 6.4);
    };

    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      el.removeEventListener('wheel', onWheel);
    };
  }, [camera, gl, ndc, plane, raycaster, hitPoint]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const vec = useMemo(() => new THREE.Vector3(), []);
  const tangent = useMemo(() => new THREE.Vector3(), []);
  const quat = useMemo(() => new THREE.Quaternion(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  // test-only projection helper, enabled with ?debug (used by tools/beads3d.mjs)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.location.search.includes('debug')) return;
    const el = gl.domElement;
    (window as unknown as { __atharProject?: (u: number) => { x: number; y: number } }).__atharProject = (u: number) => {
      const rect = el.getBoundingClientRect();
      const local = curve.getPointAt(u).clone();
      const group = groupRef.current;
      const p = (group ? group.localToWorld(local) : local).project(camera);
      return { x: rect.left + (p.x * 0.5 + 0.5) * rect.width, y: rect.top + (-p.y * 0.5 + 0.5) * rect.height };
    };
    (window as unknown as { __atharHero?: () => unknown }).__atharHero = () => {
      if (!heroRef.current) return null;
      const rect = el.getBoundingClientRect();
      const wp = new THREE.Vector3();
      heroRef.current.getWorldPosition(wp);
      const p = wp.clone().project(camera);
      return {
        world: { x: wp.x, y: wp.y, z: wp.z },
        screen: { x: rect.left + (p.x * 0.5 + 0.5) * rect.width, y: rect.top + (-p.y * 0.5 + 0.5) * rect.height },
        canvasCentreX: rect.left + rect.width / 2,
      };
    };
    (window as unknown as { __atharDrag?: () => unknown }).__atharDrag = () =>
      drag.current
        ? { travel: drag.current.travel, counted: drag.current.counted, bead: drag.current.bead }
        : null;
  }, [camera, gl]);

  useEffect(() => {
    const mesh = beadsRef.current;
    if (!mesh) return;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const sep = sepsRef.current;
    if (sep) sep.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }, []);

  useEffect(() => {
    const next = count % beadSlots.length;
    if (next !== activeRef.current) {
      activeRef.current = next;
      pulse.current[beadSlots[next].index] = 0.85;
    }
    countRef.current = count;
  }, [count]);

  const simTime = useRef(0);
  const started = useRef(false);

  useFrame((_state, delta) => {
    let dt = Math.min(delta, 0.05);
    if (MANUAL) {
      if (started.current && pendingSteps <= 0) return;
      if (pendingSteps > 0) pendingSteps -= 1;
      dt = 1 / 30;
    }
    started.current = true;

    if (!MANUAL && settings.autoQuality && tier < 3 && !perf.current.settled) {
      perf.current.frames += 1;
      if (perf.current.frames > 40) {
        perf.current.time += delta;
        if (perf.current.time >= 1) {
          const measured = perf.current.time / (perf.current.frames - 40);
          perf.current.frames = 0;
          perf.current.time = 0;
          if (measured > 1 / 30) quality.set((tier + 1) as 1 | 2 | 3);
          else perf.current.settled = true;
        }
      }
    }

    simTime.current += dt;
    const time = simTime.current;

    const cam = rig.current;
    if (!MANUAL && !reduced && !drag.current && !rotate.current && performance.now() - lastInput.current > 6000) {
      cam.tTheta += dt * 0.09;
    }
    cam.theta += (cam.tTheta - cam.theta) * Math.min(1, dt * 6);
    cam.phi += (cam.tPhi - cam.phi) * Math.min(1, dt * 6);
    cam.radius += (cam.tRadius - cam.radius) * Math.min(1, dt * 6);
    camera.position.set(
      cam.radius * Math.cos(cam.phi) * Math.sin(cam.theta),
      cam.radius * Math.sin(cam.phi),
      cam.radius * Math.cos(cam.phi) * Math.cos(cam.theta),
    );
    camera.lookAt(0, -0.14, 0);

    if (groupRef.current) {
      groupRef.current.rotation.z = reduced ? 0 : Math.sin(time * 0.7) * 0.012;
      groupRef.current.rotation.x = reduced ? 0 : Math.sin(time * 0.52 + 1.1) * 0.01;
    }

    swipe.current *= Math.max(0, 1 - dt * 3.2);

    const current = drag.current;
    for (let i = 0; i < SLOTS; i += 1) {
      let target = 0;
      if (current) {
        const slide = clamp(current.travel, -SPACING * 1.15, SPACING * 1.15);
        target = stringWarp(slotArcDistance(i, current.bead), slide);
      }
      const v = velocity.current[i] + ((target - offset.current[i]) * 160 - velocity.current[i] * 18) * dt;
      velocity.current[i] = v;
      offset.current[i] = clamp(offset.current[i] + v * dt, -SPACING * 1.4, SPACING * 1.4);
      press.current[i] += (pressTarget.current[i] - press.current[i]) * Math.min(1, dt * 14);
      pulse.current[i] *= Math.max(0, 1 - dt * 2.6);
    }

    // string: warp the tube with the same falloff the beads use
    const dragging = drag.current;
    const warpState = warp.current;
    if (dragging) {
      warpState.u = dragging.bead / SLOTS;
      warpState.slide = clamp(dragging.travel, -SPACING * 1.15, SPACING * 1.15);
    } else if (Math.abs(warpState.slide) > 0.00002) {
      warpState.slide *= Math.max(0, 1 - dt * 3.6);
    }
    let maxOffset = 0;
    for (let i = 0; i < SLOTS; i += 1) maxOffset = Math.max(maxOffset, Math.abs(offset.current[i]));
    if (Math.abs(warpState.slide) > 0.00002 || maxOffset > 0.0002) {
      const pos = tubeGeo.attributes.position as THREE.BufferAttribute;
      const slide = warpState.slide;
      const centreU = warpState.u;
      for (let v = 0; v < tubeBase.us.length; v += 1) {
        const u = tubeBase.us[v];
        let arc = Math.abs(u - centreU);
        if (arc > 0.5) arc = 1 - arc;
        const settled = stringWarp(arc, slide);
        const targetU = (u + settled + 1) % 1;
        curve.getPointAt(targetU, vec);
        pos.setXYZ(
          v,
          vec.x + tubeBase.base[v * 3],
          vec.y + tubeBase.base[v * 3 + 1],
          vec.z + tubeBase.base[v * 3 + 2],
        );
      }
      pos.needsUpdate = true;
    }

    // focus bead: follows the finger, springs back, and swaps stone as the count advances
    const motion = heroMotion.current;

    // clamp from the projected radius: the bead plus a margin must stay inside the stage
    const projPx = (wx: number) => {
      vec.set(wx, 0, HERO_Z).project(camera);
      return (vec.x * sizePx.width) / 2;
    };
    const pxRadius = (Math.abs(projPx(HERO_R) - projPx(0)) || 1) * 1.55;
    const halfW = Math.max(40, sizePx.width / 2 - 8);
    const maxWorld = Math.max(0.04, ((halfW - pxRadius) / pxRadius) * HERO_R);
    const heroLimit = maxWorld * 0.96;
    if (DEBUG_CLAMP) {
      (window as unknown as { __atharClamp?: unknown }).__atharClamp = {
        pxRadius, halfW, maxWorld, heroLimit,
        pxPerBead: pxPerBead.current,
        mx: motion.x, mv: motion.v,
        travel: drag.current ? drag.current.travel : 0,
      };
    }

    // solve for the world x that projects to the middle of the stage, so the bead
    // and the strand are centred whatever the rig is doing
    const px0 = projPx(0);
    const slope = projPx(1) - px0;
    const centreWorldX = Math.abs(slope) > 1e-3 ? -px0 / slope : 0;

    const heroTarget = drag.current ? clamp((drag.current.travel / STRAND_GAP) * 0.12, -heroLimit, heroLimit) : 0;
    motion.v += ((heroTarget - motion.x) * 150 - motion.v * 17) * dt;
    motion.x = clamp(motion.x + motion.v * dt, -heroLimit, heroLimit);
    if (heroRef.current) {
      heroRef.current.position.x = motion.x + centreWorldX;
      heroRef.current.rotation.z = -motion.x * 0.16;
      heroRef.current.rotation.y = motion.x * 0.1;
    }

    // strand: 1D spring chain along the line, driven by the focused bead
    {
      const phys = strandPhys.current;
      const total = STRAND_N * 2;
      const sub = 3;
      const h = dt / sub;
      for (let step = 0; step < sub; step += 1) {
        for (let i = 0; i < total; i += 1) {
          const side = i < STRAND_N ? -1 : 1;
          const k = i < STRAND_N ? STRAND_N - i : i - STRAND_N + 1;
          const target = clamp(motion.x * Math.exp(-k * 0.4), -maxWorld * 0.85, maxWorld * 0.85);
          const prev = i > 0 ? phys.d[i - 1] : phys.d[i];
          const next = i < total - 1 ? phys.d[i + 1] : phys.d[i];
          const tension = ((prev + next) * 0.5 - phys.d[i]) * 420;
          const acc = (target - phys.d[i]) * 260 + tension - phys.v[i] * 26;
          phys.v[i] += acc * h;
          phys.d[i] = clamp(phys.d[i] + phys.v[i] * h, -maxWorld, maxWorld);
          void side;
          void k;
        }
      }
      const beadsArr = strandBeads.current;
      for (let i = 0; i < total; i += 1) {
        const mesh = beadsArr[i];
        if (!mesh) continue;
        const side = i < STRAND_N ? -1 : 1;
        const k = i < STRAND_N ? STRAND_N - i : i - STRAND_N + 1;
        const rest = side * k * STRAND_GAP;
        mesh.position.x = rest + phys.d[i] + centreWorldX;
        mesh.position.y = -Math.abs(phys.d[i]) * 0.12;
        mesh.rotation.z = -phys.v[i] * 0.05;
      }
    }
    if (heroHalo.current) heroHalo.current.position.x = motion.x + centreWorldX;

    // the cord runs from the bead in your hand back into the strand
    if (linkRef.current && heroRef.current && groupRef.current) {
      const anchor = groupRef.current.localToWorld(vec.set(bottom.x, bottom.y - 0.2, bottom.z));
      const start = heroRef.current.position.clone();
      start.y -= 0.42;
      const mid = start.clone().add(anchor).multiplyScalar(0.5);
      const dir = anchor.clone().sub(start);
      const length = dir.length();
      linkRef.current.position.copy(mid);
      linkRef.current.quaternion.setFromUnitVectors(up, dir.normalize());
      linkRef.current.scale.set(1, length, 1);

      // translucent motion trail: the strand dissolving behind the bead
      const trail = trailRef.current;
      if (trail) {
        const stretch = current ? Math.min(1, Math.abs(current.travel) / (SPACING * 2) + 0.25) : 0;
        const count = trail.children.length;
        for (let i = 0; i < count; i += 1) {
          const t = (i + 1) / count;
          const child = trail.children[i] as THREE.Mesh;
          const reach = 1.5 + stretch * 1.0;
          child.position.set(
            start.x - 0.34 - t * reach,
            start.y - 0.02 + t * 0.34 - t * t * 0.18,
            start.z - 0.35 - t * 0.5,
          );
          child.scale.setScalar(0.155 - t * 0.05);
          const mat = trailMat.current[i];
          if (mat) mat.opacity = (1 - t * 0.75) * (0.42 + stretch * 0.2);
        }
      }
    }

    // drag sensitivity comes from the real projected pitch of two neighbouring
    // strand beads, and is frozen while a drag is in flight so the count cannot
    // accelerate as the chain compresses under the finger
    {
      const sb = strandBeads.current;
      const a = sb[STRAND_N - 1];
      const b = sb[STRAND_N];
      if (!drag.current && a && b) {
        a.getWorldPosition(vec).project(camera);
        const ax = vec.x;
        const ay = vec.y;
        b.getWorldPosition(vec).project(camera);
        const dxpx = ((ax - vec.x) * sizePx.width) / 2;
        const dypx = ((ay - vec.y) * sizePx.height) / 2;
        const dist = Math.hypot(dxpx, dypx);
        if (Number.isFinite(dist) && dist > 2) {
          pxPerBead.current += (Math.min(140, Math.max(18, dist)) - pxPerBead.current) * Math.min(1, dt * 4);
        }
      }
    }

    const activeBeadIndex = activeRef.current;
    const targetU = uvOffsets.current[activeBeadIndex * 2] ?? 0;
    const targetV = uvOffsets.current[activeBeadIndex * 2 + 1] ?? 0;
    motion.ox += (targetU - motion.ox) * Math.min(1, dt * 5);
    motion.oy += (targetV - motion.oy) * Math.min(1, dt * 5);
    heroMap.offset.set(motion.ox, motion.oy);

    const beads = beadsRef.current;
    const activeIndex = beadSlots[activeRef.current]?.index ?? -1;
    if (beads) {
      for (let k = 0; k < beadSlots.length; k += 1) {
        const slot = beadSlots[k];
        const u = (slot.u + offset.current[slot.index] + 1) % 1;
        curve.getPointAt(u, vec);
        const p = Math.max(press.current[slot.index], pulse.current[slot.index] * 0.55);
        vec.z += p * 0.075;
        dummy.position.copy(vec);
        dummy.scale.setScalar(slot.scale * (1 - p * 0.13));
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        beads.setMatrixAt(k, dummy.matrix);
        if (slot.index === activeIndex && haloRef.current) {
          haloRef.current.position.copy(vec);
        }
      }
      beads.instanceMatrix.needsUpdate = true;
    }

    const seps = sepsRef.current;
    if (seps) {
      for (let k = 0; k < sepSlots.length; k += 1) {
        const slot = sepSlots[k];
        const u = (slot.u + offset.current[slot.index] + 1) % 1;
        curve.getPointAt(u, vec);
        curve.getTangentAt(u, tangent).normalize();
        quat.setFromUnitVectors(up, tangent);
        dummy.position.copy(vec);
        dummy.quaternion.copy(quat);
        dummy.scale.setScalar(1.05);
        dummy.updateMatrix();
        seps.setMatrixAt(k, dummy.matrix);
      }
      seps.instanceMatrix.needsUpdate = true;
    }

    if (haloRef.current) {
      const p = 0.42 + Math.sin(time * 2.2) * 0.08 + pulse.current[activeIndex] * 0.5;
      (haloRef.current.material as THREE.SpriteMaterial).opacity = clamp(p, 0.2, 0.95);
      const s = 0.92 + pulse.current[activeIndex] * 0.22;
      haloRef.current.scale.set(s, s, s);
    }

    if (tasselRef.current) {
      tasselRef.current.rotation.z = (reduced ? 0 : Math.sin(time * 0.9) * 0.045) + swipe.current * 0.22;
      tasselRef.current.rotation.x = (reduced ? 0 : Math.sin(time * 0.66 + 0.4) * 0.03) + swipe.current * 0.12;
    }
  });

  const bottom = useMemo(() => curve.getPointAt(bottomU), []);
  const strands = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        return {
          key: i,
          x: Math.cos(a) * 0.035,
          z: Math.sin(a) * 0.035,
          tiltX: Math.cos(a) * 0.13,
          tiltZ: Math.sin(a) * 0.13,
          len: 0.26 + ((i * 5) % 4) * 0.028,
        };
      }),
    [],
  );

  return (
    <>
      <fog attach="fog" args={['#0b0b0b', 6.6, 13]} />
      <ambientLight intensity={0.3} />
      <directionalLight position={[3.4, 5, 4.2]} intensity={1.9} color="#fffaf0" />
      <directionalLight position={[-4.2, -1.8, 2.4]} intensity={0.5} color="#9fd6bb" />
      <pointLight position={[0, 0.5, 4.2]} intensity={0.9} color="#fff2d2" distance={11} />
      <pointLight position={[2.6, 3.4, 5.2]} intensity={14} decay={2} color="#ffffff" />
      <pointLight position={[-3, -1.4, -3.6]} intensity={7} decay={2} color="#e8c878" />
      <pointLight position={[0, 1.6, -1.2]} intensity={9} decay={2} color="#fff4e2" />

      <group ref={groupRef} visible={SHOW_STRAND} position={[0, 0.62, -2.15]} scale={0.74} rotation={[-0.12, 0, 0]}>

      <mesh geometry={tubeGeo}>
        <meshStandardMaterial color="#2b2419" roughness={0.85} metalness={0.05} />
      </mesh>

      <instancedMesh ref={beadsRef} args={[undefined as never, undefined as never, beadSlots.length]} frustumCulled={false}>
        <sphereGeometry args={[BEAD_RADIUS, 26, 20]} />
        <primitive object={stoneMaterial} attach="material" />
      </instancedMesh>

      <instancedMesh ref={sepsRef} args={[undefined as never, undefined as never, sepSlots.length]} frustumCulled={false}>
        <primitive object={sepGeometry} attach="geometry" />
        <meshStandardMaterial color="#8e8d86" roughness={0.34} metalness={0.9} envMapIntensity={0.85} />
      </instancedMesh>

      <group ref={tasselRef} visible={SHOW_STRAND} position={[bottom.x, bottom.y - 0.1, bottom.z]}>
        <mesh position={[0, -0.16, 0]} scale={[1.05, 1.05, 1.05]}>
          <primitive object={imamGeometry} attach="geometry" />
          <meshStandardMaterial color="#9c9a92" roughness={0.28} metalness={0.95} envMapIntensity={1.1} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={`link-${i}`} position={[0, -0.46 - i * 0.085, 0]} rotation={[i % 2 ? Math.PI / 2 : 0, 0, 0]}>
            <torusGeometry args={[0.042, 0.012, 8, 18]} />
            <meshStandardMaterial color="#9c9a92" roughness={0.28} metalness={0.95} envMapIntensity={1.1} />
          </mesh>
        ))}
        <mesh position={[0, -0.72, 0]}>
          <cylinderGeometry args={[0.052, 0.042, 0.07, 18]} />
          <meshStandardMaterial color="#9c9a92" roughness={0.3} metalness={0.94} envMapIntensity={1.05} />
        </mesh>
        {strands.map((strand) => (
          <mesh
            key={strand.key}
            position={[strand.x * 1.5, -0.78 - strand.len / 2, strand.z * 1.5]}
            rotation={[strand.tiltX, 0, strand.tiltZ]}
          >
            <cylinderGeometry args={[0.008, 0.005, strand.len, 5]} />
            <meshStandardMaterial color="#b9b7ae" roughness={0.45} metalness={0.7} envMapIntensity={0.9} />
          </mesh>
        ))}
      </group>

      <sprite ref={haloRef} visible={SHOW_STRAND} scale={[0.46, 0.46, 0.46]}>
        <spriteMaterial
          map={glow}
          transparent
          opacity={0.32}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      </group>

      {/* the bead in your hand: one stone, close to the camera */}
      <sprite ref={heroHalo} position={[0, -0.42, 0.85]} scale={[2.6, 2.6, 2.6]}>
        <spriteMaterial
          map={glow}
          transparent
          opacity={0.32}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <group position={[0, 0, 0.55]}>
        {Array.from({ length: STRAND_N * 2 }).map((_, i) => {
          const side = i < STRAND_N ? -1 : 1;
          const k = i < STRAND_N ? STRAND_N - i : i - STRAND_N + 1;
          const r = 0.16 * (1 - k * 0.09);
          return (
            <mesh
              key={`strand-${i}`}
              ref={(m) => {
                if (m) strandBeads.current[i] = m as THREE.Mesh;
              }}
              position={[side * k * STRAND_GAP, 0, 0]}
            >
              <sphereGeometry args={[r, 26, 20]} />
              <primitive object={strandMats[i % strandMats.length]} attach="material" />
            </mesh>
          );
        })}
      </group>
      <mesh ref={heroRef} position={[0, 0, HERO_Z]}>
        <sphereGeometry args={[HERO_R, 48, 36]} />
        <primitive object={heroMaterial} attach="material" />
      </mesh>
      <mesh ref={linkRef} visible={SHOW_STRAND}>
        <cylinderGeometry args={[0.03, 0.03, 1, 8]} />
        <meshStandardMaterial color="#332b1e" roughness={0.8} metalness={0.05} />
      </mesh>
      <group ref={trailRef} visible={false}>
        {Array.from({ length: 4 }).map((_, i) => (
          <mesh key={`trail-${i}`}>
            <sphereGeometry args={[1, 14, 10]} />
            <meshStandardMaterial
              ref={(m) => {
                if (m) trailMat.current[i] = m as THREE.MeshStandardMaterial;
              }}
              color="#1f6b47"
              emissive="#0b2e1e"
              emissiveIntensity={0.35}
              roughness={0.35}
              metalness={0.1}
              transparent
              opacity={0.3}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
    </>
  );
}

export default function Misbaha3D({ count, reduced, onAdvance }: Props) {
  return (
    <Canvas
      dpr={[1, 2]}
      gl={{ antialias: false, alpha: true, powerPreference: 'high-performance' }}
      camera={{ fov: 38, position: [0, 0.4, 7.5], near: 0.1, far: 40 }}
      style={{ touchAction: 'pan-y' }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        if (typeof window !== 'undefined' && window.location.search.includes('debug')) {
          (window as unknown as { __atharGL?: THREE.WebGLRenderer }).__atharGL = gl;
        }
      }}
    >
      <Scene count={count} reduced={reduced} onAdvance={onAdvance} />
    </Canvas>
  );
}
