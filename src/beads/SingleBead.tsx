import { Suspense, lazy } from 'react';

const Misbaha3D = lazy(() => import('../three/Misbaha3D'));

interface Props {
  count: number;
  reduced: boolean;
  onAdvance: (steps: number) => void;
}

/**
 * The home visual: a real 3D misbaha (three.js / R3F), loaded on demand so the
 * first paint never waits for the WebGL bundle.
 */
export default function SingleBead({ count, reduced, onAdvance }: Props) {
  return (
    <div className="bead-stage">
      <Suspense fallback={<div className="bead-fallback" aria-hidden="true" />}>
        <Misbaha3D count={count} reduced={reduced} onAdvance={onAdvance} />
      </Suspense>
    </div>
  );
}
