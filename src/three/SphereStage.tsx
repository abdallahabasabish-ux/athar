import { Canvas } from '@react-three/fiber';
import { Suspense, useMemo } from 'react';
import Scene from './Scene';

interface Props {
  tapSignal: number;
  milestone: number;
  reduced: boolean;
  pull: number;
}

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      canvas.getContext('webgl2') ||
        canvas.getContext('webgl') ||
        canvas.getContext('experimental-webgl'),
    );
  } catch {
    return false;
  }
}

export default function SphereStage({ tapSignal, milestone, reduced, pull }: Props) {
  const supported = useMemo(hasWebGL, []);

  if (!supported) {
    return (
      <div
        className="stage-fallback"
        key={tapSignal}
        style={{ animation: 'none', transform: `translateY(${-pull * 90}px)` }}
        aria-hidden="true"
      />
    );
  }

  return (
    <div className="stage-canvas">
      <Canvas
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        camera={{ position: [0, 1.0, 6.2], fov: 30, near: 0.1, far: 40 }}
        style={{ background: 'transparent' }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0);
          gl.setClearAlpha(0);
        }}
      >
        <Suspense fallback={null}>
          <Scene tapSignal={tapSignal} milestone={milestone} reduced={reduced} pull={pull} />
        </Suspense>
      </Canvas>
    </div>
  );
}
