import { useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';

const THRESHOLD = 42;

interface Props {
  count: number;
  reduced: boolean;
  onAdvance: (steps: number) => void;
}

type Direction = 'right' | 'left';

function BeadArt({ variant }: { variant: 'green' | 'silver' }) {
  const isSilver = variant === 'silver';
  return (
    <svg viewBox="0 0 300 300" className="bead-svg" aria-hidden="true">
      <defs>
        <pattern id="malachiteBig" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(34)">
          <rect width="34" height="34" fill="#06281c" />
          <path d="M-6 7 C2 2 9 10 17 5 S28 2 40 7" stroke="#0f5238" strokeWidth="2.2" fill="none" opacity="0.32" />
          <path d="M-6 14 C4 9 8 18 18 13 S30 11 40 16" stroke="#03170f" strokeWidth="2.8" fill="none" opacity="0.6" />
          <path d="M-6 23 C3 19 10 27 19 22 S31 20 40 25" stroke="#125f42" strokeWidth="1.4" fill="none" opacity="0.28" />
          <path d="M-6 30 C5 26 9 33 20 29 S32 27 40 31" stroke="#02110b" strokeWidth="2.2" fill="none" opacity="0.7" />
          <path d="M6 -4 C10 4 4 9 9 16 S7 28 12 38" stroke="#0b3f2c" strokeWidth="1.4" fill="none" opacity="0.5" />
          <path d="M24 -4 C20 5 27 10 22 17 S25 29 20 38" stroke="#155f45" strokeWidth="1" fill="none" opacity="0.35" />
        </pattern>
        <radialGradient id="shadeBig" cx="32%" cy="24%" r="80%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.5)" />
          <stop offset="18%" stopColor="rgba(255,255,255,0.05)" />
          <stop offset="48%" stopColor="rgba(0,0,0,0.35)" />
          <stop offset="78%" stopColor="rgba(0,0,0,0.72)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.92)" />
        </radialGradient>
        <clipPath id="silverClip">
          <circle cx="150" cy="146" r="90" />
        </clipPath>
        <radialGradient id="silverWarm" cx="34%" cy="26%" r="82%">
          <stop offset="0%" stopColor="#fbfaf6" />
          <stop offset="30%" stopColor="#d9d7cf" />
          <stop offset="58%" stopColor="#c2c1ba" />
          <stop offset="82%" stopColor="#8d8d87" />
          <stop offset="100%" stopColor="#54554f" />
        </radialGradient>
        <radialGradient id="silverEdge" cx="34%" cy="26%" r="82%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.35)" />
          <stop offset="55%" stopColor="rgba(0,0,0,0)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.55)" />
        </radialGradient>
        <pattern id="engrave" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
          <path d="M0 6 q5 -7 10 0 t10 0" stroke="rgba(48,55,61,0.55)" strokeWidth="1.4" fill="none" />
          <path d="M0 12 q5 -5 10 0 t10 0" stroke="rgba(255,255,255,0.4)" strokeWidth="1" fill="none" />
          <path d="M0 17 q5 -4 10 0 t10 0" stroke="rgba(48,55,61,0.4)" strokeWidth="1.1" fill="none" />
          <circle cx="10" cy="2" r="1.5" fill="rgba(48,55,61,0.5)" />
        </pattern>
        <linearGradient id="silverBig" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#eef2f4" />
          <stop offset="30%" stopColor="#9aa2a8" />
          <stop offset="55%" stopColor="#d8dee2" />
          <stop offset="80%" stopColor="#7c848b" />
          <stop offset="100%" stopColor="#4b5359" />
        </linearGradient>
        <radialGradient id="silverShade" cx="32%" cy="24%" r="80%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.9)" />
          <stop offset="32%" stopColor="rgba(255,255,255,0.04)" />
          <stop offset="70%" stopColor="rgba(0,0,0,0.35)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.78)" />
        </radialGradient>
      </defs>

      <ellipse cx="150" cy="262" rx="92" ry="18" fill="rgba(0,0,0,0.55)" />

      <circle cx="150" cy="146" r="112" fill={isSilver ? 'url(#silverBig)' : 'url(#malachiteBig)'} />
      <circle cx="150" cy="146" r="112" fill={isSilver ? 'url(#silverShade)' : 'url(#shadeBig)'} />

      {isSilver ? (
        <g>
          {/* a spacer, not a bead: smaller, turned metal, fluted rim */}
          <circle cx="150" cy="146" r="90" fill="url(#silverWarm)" />
          <g clipPath="url(#silverClip)">
            {Array.from({ length: 72 }, (_, index) => {
              const angle = (index / 72) * Math.PI * 2;
              const x1 = 150 + Math.cos(angle) * 58;
              const y1 = 146 + Math.sin(angle) * 58;
              const x2 = 150 + Math.cos(angle) * 90;
              const y2 = 146 + Math.sin(angle) * 90;
              return (
                <line
                  key={`rib-${index}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={index % 2 === 0 ? 'rgba(74,80,86,0.55)' : 'rgba(255,255,255,0.45)'}
                  strokeWidth="1.1"
                />
              );
            })}
            {/* raised polished rims and the darker centre band */}
            <circle cx="150" cy="146" r="89" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="3" />
            <circle cx="150" cy="146" r="84" fill="none" stroke="rgba(58,64,70,0.55)" strokeWidth="1.6" />
            <circle cx="150" cy="146" r="59" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="2" />
            <circle cx="150" cy="146" r="40" fill="rgba(112,118,124,0.55)" />
            <circle cx="150" cy="146" r="40" fill="none" stroke="rgba(52,58,64,0.5)" strokeWidth="1.4" />
            {Array.from({ length: 10 }, (_, index) => {
              const angle = (index / 10) * Math.PI * 2;
              return (
                <circle
                  key={`dot-${index}`}
                  cx={150 + Math.cos(angle) * 50}
                  cy={146 + Math.sin(angle) * 50}
                  r="2.2"
                  fill="rgba(48,54,60,0.6)"
                />
              );
            })}
            <circle cx="150" cy="146" r="90" fill="url(#silverEdge)" />
          </g>
          <circle cx="150" cy="146" r="90" fill="none" stroke="rgba(36,40,44,0.65)" strokeWidth="1.6" />
          <ellipse cx="116" cy="106" rx="15" ry="9" fill="rgba(255,255,255,0.5)" transform="rotate(-30 116 106)" />
        </g>
      ) : (
        <g>
          <ellipse cx="106" cy="88" rx="13" ry="8" fill="rgba(255,255,255,0.42)" transform="rotate(-28 106 88)" />
          <ellipse cx="96" cy="106" rx="30" ry="20" fill="rgba(255,255,255,0.06)" transform="rotate(-28 96 106)" />
          <ellipse cx="198" cy="212" rx="46" ry="28" fill="rgba(0,0,0,0.3)" transform="rotate(-24 198 212)" />
        </g>
      )}

      {isSilver ? null : (
        <circle cx="150" cy="146" r="112" fill="none" stroke="rgba(212,175,55,0.35)" strokeWidth="1.4" />
      )}
    </svg>
  );
}

/**
 * One bead at a time, as on a real misbaha held in the hand.
 *
 * Drag right or left (or tap) and the next bead slides in from that side with a
 * single count. Only horizontal movement is captured (`touch-action: pan-y`),
 * so vertical page scrolling still belongs to the browser.
 */
function Chain({ count }: { count: number }) {
  const beads: {
    key: string;
    x: number;
    y: number;
    scale: number;
    blur: number;
    opacity: number;
    silver: boolean;
  }[] = [];

  for (const side of [-1, 1] as const) {
    for (let step = 1; step <= 7; step += 1) {
      const ordinal = count + side * step;
      const depth = (step - 1) / 6;
      beads.push({
        key: `${side}-${step}`,
        x: 150 + side * (86 + step * 19),
        y: 148 - step * 15 - Math.sin(step * 0.7) * 6,
        scale: 0.6 - depth * 0.26,
        blur: 0.7 + depth * 2.4,
        opacity: 0.78 - depth * 0.5,
        silver: ((ordinal % 11) + 11) % 11 === 10,
      });
    }
  }

  return (
    <svg viewBox="0 0 300 300" className="chain-svg" aria-hidden="true">
      <defs>
        <radialGradient id="chainGreen" cx="34%" cy="26%" r="80%">
          <stop offset="0%" stopColor="#1a5c43" />
          <stop offset="60%" stopColor="#0a3527" />
          <stop offset="100%" stopColor="#03130d" />
        </radialGradient>
        <linearGradient id="chainSilver" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#cfd6da" />
          <stop offset="60%" stopColor="#8b9399" />
          <stop offset="100%" stopColor="#565e64" />
        </linearGradient>
      </defs>
      {[-1, 1].map((side) => (
        <path
          key={`string-${side}`}
          d={`M150 150 C ${150 + side * 40} 140, ${150 + side * 110} 120, ${150 + side * 210} 30`}
          fill="none"
          stroke="rgba(160,140,90,0.45)"
          strokeWidth="2"
          style={{ filter: 'blur(1.2px)' }}
        />
      ))}
      {beads.map((bead) => (
        <g
          key={bead.key}
          transform={`translate(${bead.x} ${bead.y}) scale(${bead.scale})`}
          opacity={bead.opacity}
          style={{ filter: `blur(${bead.blur.toFixed(2)}px)` }}
        >
          <circle r="30" fill={bead.silver ? 'url(#chainSilver)' : 'url(#chainGreen)'} />
          <circle r="30" fill="none" stroke={bead.silver ? 'rgba(255,255,255,0.4)' : 'rgba(212,175,55,0.22)'} strokeWidth="2" />
          {bead.silver ? <circle r="19" fill="none" stroke="rgba(50,58,64,0.55)" strokeWidth="2" strokeDasharray="2 3" /> : null}
          <ellipse cx={-9} cy={-10} rx={8} ry={5} fill="rgba(255,255,255,0.28)" transform="rotate(-28 -9 -10)" />
        </g>
      ))}
      {/* imam bead and tassel at the far end of the right-hand chain, out of focus */}
      <g transform="translate(268 40) scale(0.34)" opacity="0.24" style={{ filter: 'blur(4px)' }}>
        <ellipse rx="16" ry="26" fill="url(#chainSilver)" />
        <circle cy="40" r="6" fill="none" stroke="#b9c0c6" strokeWidth="3" />
        <path d="M-2 52 C6 62 18 64 26 60 C18 70 4 70 -2 52 Z" fill="#a8b0b6" />
      </g>
    </svg>
  );
}

export default function SingleBead({ count, reduced, onAdvance }: Props) {
  const [direction, setDirection] = useState<Direction>('right');

  const slot = count % 11;
  const variant: 'green' | 'silver' = slot === 10 ? 'silver' : 'green';

  const advance = (dir: Direction) => {
    setDirection(dir);
    onAdvance(1);
  };

  /**
   * One gesture, one count. Listeners are attached to the window for the length
   * of the gesture, so a drag that leaves the bead still ends correctly, and a
   * vertical gesture (page scroll) never counts.
   */
  const startGesture = (event: React.PointerEvent<HTMLDivElement>) => {
    const startX = event.clientX;
    const startY = event.clientY;
    let handled = false;

    const onMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX;
      if (Math.abs(dx) >= THRESHOLD && !handled) {
        handled = true;
        advance(dx > 0 ? 'right' : 'left');
        cleanup();
      }
    };

    const onUp = (upEvent: PointerEvent) => {
      cleanup();
      if (handled) return;
      const dx = upEvent.clientX - startX;
      const dy = upEvent.clientY - startY;
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
        advance(dx >= 0 ? 'right' : 'left');
      }
    };

    const onCancel = () => cleanup();

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onCancel, { passive: true });
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      advance('right');
    }
  };

  const anim = reduced ? '' : `bead-in-${direction}`;

  return (
    <div
      className={`single-bead ${reduced ? 'is-reduced' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={`الحبة ${slot + 1} من 11 — اضغط أو اسحب لتسبيحة`}
      onPointerDown={startGesture}
      onKeyDown={onKeyDown}
    >
      <div className="chain-wrap" aria-hidden="true">
        <Chain count={count} />
      </div>
      <div className="bead-layer" key={count}>
        <div className={anim}>
          <BeadArt variant={variant} />
        </div>
      </div>
    </div>
  );
}
