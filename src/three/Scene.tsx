import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BouncePhysics } from '../physics/bounce';
import { makeStudioEnvironment } from './environment';
import { makePatternTexture, makeShadowTexture, makeSparkTexture } from './textures';

interface SceneProps {
  tapSignal: number;
  milestone: number;
  reduced: boolean;
  pull: number;
}

const SPARK_COUNT = 90;

function CameraRig() {
  const camera = useThree((state) => state.camera);
  useEffect(() => {
    camera.lookAt(0, 0.3, 0);
    camera.updateProjectionMatrix();
  }, [camera]);
  return null;
}

/** Generated studio lighting; no external HDRI, so it still works offline. */
function StudioEnvironment() {
  const scene = useThree((state) => state.scene);
  const environment = useMemo(() => makeStudioEnvironment(), []);

  useEffect(() => {
    scene.environment = environment;
    scene.environmentIntensity = 1.25;
    return () => {
      scene.environment = null;
      environment.dispose();
    };
  }, [scene, environment]);

  return null;
}

function MilestoneBurst({ trigger, reduced }: { trigger: number; reduced: boolean }) {
  const material = useRef<THREE.PointsMaterial>(null);
  const spark = useMemo(() => makeSparkTexture(), []);
  const clock = useRef(99);

  const { positions, velocities } = useMemo(() => {
    const pos = new Float32Array(SPARK_COUNT * 3);
    const vel = new Float32Array(SPARK_COUNT * 3);
    for (let i = 0; i < SPARK_COUNT; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.25 + Math.random() * 0.35;
      pos[i * 3] = Math.cos(angle) * radius;
      pos[i * 3 + 1] = -0.4 + Math.random() * 0.5;
      pos[i * 3 + 2] = Math.sin(angle) * radius;
      const speed = 0.7 + Math.random() * 1.5;
      vel[i * 3] = Math.cos(angle) * speed * 0.55;
      vel[i * 3 + 1] = 1.1 + Math.random() * 1.9;
      vel[i * 3 + 2] = Math.sin(angle) * speed * 0.55;
    }
    return { positions: pos, velocities: vel };
  }, []);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions.slice(), 3));
    return geo;
  }, [positions]);

  useEffect(() => {
    if (trigger <= 0) return;
    const attr = geometry.getAttribute('position') as THREE.BufferAttribute;
    attr.array.set(positions);
    attr.needsUpdate = true;
    clock.current = 0;
  }, [trigger, geometry, positions]);

  useFrame((_, delta) => {
    if (clock.current > 2.4) {
      if (material.current) material.current.opacity = 0;
      return;
    }
    clock.current += delta;
    const attr = geometry.getAttribute('position') as THREE.BufferAttribute;
    const array = attr.array as Float32Array;
    for (let i = 0; i < SPARK_COUNT; i += 1) {
      velocities[i * 3 + 1] -= 3.2 * delta;
      array[i * 3] += velocities[i * 3] * delta;
      array[i * 3 + 1] += velocities[i * 3 + 1] * delta;
      array[i * 3 + 2] += velocities[i * 3 + 2] * delta;
    }
    attr.needsUpdate = true;
    if (material.current) material.current.opacity = Math.max(0, 1 - clock.current / 2.2);
    if (material.current && clock.current === 0) material.current.opacity = 1;
  });

  if (reduced) return null;

  return (
    <points geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        ref={material}
        map={spark}
        size={0.11}
        transparent
        opacity={0}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        color="#f0d68a"
      />
    </points>
  );
}

function GoldSphere({ tapSignal, milestone, reduced, pull }: SceneProps) {
  const mesh = useRef<THREE.Mesh>(null);
  const material = useRef<THREE.MeshPhysicalMaterial>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const shadowMaterial = useRef<THREE.MeshBasicMaterial>(null);
  const physics = useRef(new BouncePhysics());
  const pullLift = useRef(0);
  const mounted = useRef(false);

  const pattern = useMemo(() => makePatternTexture(), []);
  const shadowTexture = useMemo(() => makeShadowTexture(), []);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    physics.current.jump(reduced ? 0.45 : 1);
  }, [tapSignal, reduced]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 30);
    const body = physics.current;
    body.update(dt);
    const time = state.clock.elapsedTime;
    const bob = reduced ? 0 : Math.sin(time * 0.9) * 0.012;
    // the finger's pull is smoothed so the ball follows without jitter
    pullLift.current += (pull * 1.3 - pullLift.current) * Math.min(1, dt * 18);
    const height = body.y + bob + pullLift.current;

    if (mesh.current) {
      mesh.current.position.y = height;
      mesh.current.rotation.x = body.spin * 0.45 + (reduced ? 0 : time * 0.04);
      mesh.current.rotation.y = body.spin * 0.22 + (reduced ? 0 : time * 0.07);
      const squashY = 1 - body.squash;
      const squashXZ = 1 + body.squash * 0.6;
      mesh.current.scale.set(squashXZ, squashY, squashXZ);
    }
    if (material.current) {
      material.current.emissiveIntensity = 0.1 + body.flash * 0.34;
    }
    if (shadow.current) {
      const scale = 1 - Math.min(0.4, height * 0.3);
      shadow.current.scale.setScalar(Math.max(0.6, scale));
    }
    if (shadowMaterial.current) {
      shadowMaterial.current.opacity = 0.5 * Math.max(0.2, 1 - height / 2.2);
    }
  });

  return (
    <group>
      <mesh ref={mesh}>
        <sphereGeometry args={[1, 128, 128]} />
        <meshPhysicalMaterial
          ref={material}
          color="#d8b23c"
          metalness={1}
          roughness={1}
          roughnessMap={pattern}
          bumpMap={pattern}
          bumpScale={0.0018}
          anisotropy={0.45}
          anisotropyRotation={0.65}
          clearcoat={0.22}
          clearcoatRoughness={0.4}
          envMapIntensity={1.3}
          emissive="#4a3608"
          emissiveIntensity={0.1}
        />
      </mesh>

      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.004, 0]}>
        <circleGeometry args={[2.1, 64]} />
        <meshBasicMaterial
          ref={shadowMaterial}
          map={shadowTexture}
          transparent
          depthWrite={false}
          opacity={0.46}
        />
      </mesh>

      <MilestoneBurst trigger={milestone} reduced={reduced} />
    </group>
  );
}

export default function Scene({ tapSignal, milestone, reduced, pull }: SceneProps) {
  return (
    <>
      <CameraRig />
      <StudioEnvironment />

      {/* broad soft key, warm, from the upper left */}
      <directionalLight position={[-4.5, 5.5, 5]} intensity={1.35} color="#fff4dc" />
      {/* warm rim from behind right, separates the sphere from the dark room */}
      <pointLight position={[3.4, 1.4, -4.2]} intensity={26} color="#ffc98a" distance={18} decay={2} />
      {/* dim warm bounce from below */}
      <pointLight position={[0, -3.2, 2.4]} intensity={6} color="#8a6a2a" distance={12} decay={2} />
      <ambientLight intensity={0.22} />

      <GoldSphere tapSignal={tapSignal} milestone={milestone} reduced={reduced} pull={pull} />
    </>
  );
}
