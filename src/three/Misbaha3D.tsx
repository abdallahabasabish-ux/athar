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
  nearestSlot,
  nearestU,
  sepGeometry,
  sepSlots,
  slotArcDistance,
  stringWarp,
  wrapDelta,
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
  const { camera, gl, scene } = useThree();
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

  const drag = useRef<DragState | null>(null);
  const warp = useRef({ u: 0, slide: 0 });
  const advanceRef = useRef(onAdvance);
  advanceRef.current = onAdvance;

  const activeRef = useRef(0);
  const countRef = useRef(count);
  const lastInput = useRef(0);
  const swipe = useRef(0);

  const rig = useRef({ theta: 0.14, phi: 0.15, radius: 6.38, tTheta: 0.14, tPhi: 0.15, tRadius: 6.38 });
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

  // every bead samples a different patch of the stone, so no two look alike
  useEffect(() => {
    const mesh = beadsRef.current;
    if (!mesh) return;
    const offsets = new Float32Array(beadSlots.length * 2);
    beadSlots.forEach((_slot, k) => {
      offsets[k * 2] = Math.random();
      offsets[k * 2 + 1] = Math.random();
    });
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

    const toWorld = (clientX: number, clientY: number): THREE.Vector3 | null => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      if (!raycaster.ray.intersectPlane(plane, hitPoint)) return null;
      // the necklace lives inside a moved and tilted group: test in its local space
      const group = groupRef.current;
      if (group) group.worldToLocal(hitPoint);
      return hitPoint;
    };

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

      const world = toWorld(event.clientX, event.clientY);
      if (!world) return;
      const near = nearestU(world.x, world.y);

      if (near.dist < 0.5) {
        const bead = nearestSlot(near.u);
        drag.current = {
          pointerId: event.pointerId,
          bead,
          lastU: near.u,
          travel: 0,
          counted: 0,
          moved: false,
          startedAt: performance.now(),
          startX: event.clientX,
          startY: event.clientY,
        };
        pressTarget.current[bead] = 1;
        rotate.current = null;
      } else {
        rotate.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        drag.current = null;
      }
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
          rig.current.tRadius = clamp(pinch.current.radius * (pinch.current.start / Math.max(1, dist)), 5.9, 9.6);
        }
        return;
      }

      const current = drag.current;
      if (current && event.pointerId === current.pointerId) {
        // a clearly vertical swipe belongs to the page, not to the string
        const dx = event.clientX - current.startX;
        const dy = event.clientY - current.startY;
        if (event.pointerType !== 'mouse' && Math.abs(current.travel) < SPACING * 2 && Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx) * 1.5) {
          pressTarget.current[current.bead] = 0;
          drag.current = null;
          return;
        }
        const world = toWorld(event.clientX, event.clientY);
        if (!world) return;
        const near = nearestU(world.x, world.y);
        if (near.dist > 0.5) {
          // the finger left the string: this is not a bead being pulled
          current.lastU = near.u;
          return;
        }
        const delta = wrapDelta(near.u - current.lastU);
        current.lastU = near.u;
        if (Math.abs(delta) > SPACING * 3) return; // a jump, not a pull
        current.travel += delta;

        if (Math.abs(current.travel) > SPACING * 0.28) current.moved = true;

        const steps = Math.floor(Math.abs(current.travel) / SPACING + 0.12);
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
      rig.current.tRadius = clamp(rig.current.tRadius + event.deltaY * 0.0022, 5.9, 9.6);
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
    camera.lookAt(0, 0, 0);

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
    <group ref={groupRef}>
      <ambientLight intensity={0.3} />
      <directionalLight position={[3.4, 5, 4.2]} intensity={1.9} color="#fffaf0" />
      <directionalLight position={[-4.2, -1.8, 2.4]} intensity={0.5} color="#9fd6bb" />
      <pointLight position={[0, 0.5, 4.2]} intensity={0.9} color="#fff2d2" distance={11} />
      <pointLight position={[2.6, 3.4, 5.2]} intensity={14} decay={2} color="#ffffff" />
      <pointLight position={[-3, -1.4, -3.6]} intensity={7} decay={2} color="#e8c878" />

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

      <group ref={tasselRef} position={[bottom.x, bottom.y - 0.1, bottom.z]}>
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

      <sprite ref={haloRef} scale={[0.92, 0.92, 0.92]}>
        <spriteMaterial
          map={glow}
          transparent
          opacity={0.5}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
    </group>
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
