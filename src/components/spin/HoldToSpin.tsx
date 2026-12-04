'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { SPIN_TIMING } from '@/utils/SpinMotion';

const RADIUS = 82;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const isHoldKey = (key: string) => key === ' ' || key === 'Enter';

// How long an early let-go lasted, rounded down so it never claims the full 1.5.
const heldSeconds = (ms: number) =>
  Math.min(1.4, Math.max(0.1, Math.floor(ms / 100) / 10)).toFixed(1);

// The sticker: press and hold for 1.5 s while the marker ring closes round it; letting go early cancels. Space or
// Enter held on it works the same. The one pink thing on the site (from SpinTrip's `HoldToSpin.tsx`).
export const HoldToSpin = (props: {
  onComplete: () => void;
  disabled: boolean;
  statusId: string;
}) => {
  const t = useTranslations('HoldToSpin');
  const ring = useRef<SVGCircleElement>(null);
  const frame = useRef(0);
  const holding = useRef(false);
  const startedAt = useRef(0);
  const [pressed, setPressed] = useState(false);
  const [letGoMs, setLetGoMs] = useState<number | undefined>();

  const paint = (progress: number, animate: boolean) => {
    if (ring.current) {
      ring.current.style.transition = animate ? 'stroke-dashoffset 280ms ease-out' : 'none';
      ring.current.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - progress));
    }
  };

  const begin = () => {
    if (holding.current || props.disabled) {
      return;
    }

    holding.current = true;
    startedAt.current = performance.now();
    setPressed(true);
    setLetGoMs(undefined);
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt.current) / SPIN_TIMING.holdMs);
      paint(progress, false);

      if (progress < 1) {
        frame.current = requestAnimationFrame(tick);

        return;
      }

      holding.current = false;
      setPressed(false);
      paint(0, true);
      props.onComplete();
    };
    frame.current = requestAnimationFrame(tick);
  };

  const release = () => {
    if (!holding.current) {
      return;
    }

    holding.current = false;
    cancelAnimationFrame(frame.current);
    setPressed(false);
    setLetGoMs(performance.now() - startedAt.current);
    paint(0, true);
  };

  const restingStatus =
    letGoMs === undefined ? t('idle') : t('let_go', { seconds: heldSeconds(letGoMs) });
  const status = pressed ? t('holding') : restingStatus;

  return (
    <div className="flex flex-col items-center">
      <div className="relative grid size-44 place-items-center">
        <div className="absolute inset-0 rounded-full bg-board" />
        <svg viewBox="0 0 176 176" className="absolute inset-0 -rotate-90" aria-hidden="true">
          <circle
            cx="88"
            cy="88"
            r={RADIUS}
            fill="none"
            stroke="var(--color-rule)"
            strokeWidth="5"
          />
          <circle
            ref={ring}
            cx="88"
            cy="88"
            r={RADIUS}
            fill="none"
            stroke="var(--color-marker)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE}
          />
        </svg>
        <button
          type="button"
          aria-label={t('label')}
          aria-describedby={props.statusId}
          aria-disabled={props.disabled}
          className={`sticker relative grid size-36 touch-none place-items-center font-display text-5xl font-bold tracking-wider uppercase select-none focus-visible:outline-offset-[18px] ${pressed ? 'scale-95' : ''}`}
          style={{ rotate: '-7deg' }}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            begin();
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onLostPointerCapture={release}
          onContextMenu={(event) => {
            event.preventDefault();
          }}
          onKeyDown={(event) => {
            if (isHoldKey(event.key)) {
              event.preventDefault();

              if (!event.repeat) {
                begin();
              }
            }
          }}
          onKeyUp={(event) => {
            if (isHoldKey(event.key)) {
              release();
            }
          }}
          onBlur={release}
        >
          {t('sticker')}
        </button>
      </div>
      <p
        id={props.statusId}
        className="mt-2 min-h-6 text-center text-sm text-dim"
        aria-live="polite"
      >
        {status}
      </p>
    </div>
  );
};
