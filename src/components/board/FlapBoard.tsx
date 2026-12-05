'use client';

import { useEffect, useState } from 'react';
import type { FlapMode } from '@/utils/Flap';
import { boardChars, FLAP_SETTLE_MS, FLAP_TICK_MS } from '@/utils/Flap';

const show = (char: string) => (char === ' ' ? ' ' : char);

/**
 * One split-flap tile. Whenever its character changes, the top leaf folds down onto the new one.
 * @param props - The tile.
 * @param props.char - The character it shows.
 * @returns The tile.
 */
const FlapTile = (props: { char: string }) => {
  const [leaf, setLeaf] = useState({ now: props.char, was: props.char, turn: 0 });

  if (leaf.now !== props.char) {
    setLeaf({ now: props.char, was: leaf.now, turn: leaf.turn + 1 });
  }

  return (
    <span className="flap">
      <span className="flap-half flap-top">
        <span>{show(leaf.now)}</span>
      </span>
      <span className="flap-half flap-bot">
        <span>{show(leaf.was)}</span>
      </span>
      {leaf.turn > 0 && (
        <>
          <span key={`top${leaf.turn}`} className="flap-half flap-top flap-fold-top">
            <span>{show(leaf.was)}</span>
          </span>
          <span key={`bot${leaf.turn}`} className="flap-half flap-bot flap-fold-bot">
            <span>{show(leaf.now)}</span>
          </span>
        </>
      )}
    </span>
  );
};

/**
 * A rectangle of split-flap tiles that shuffles, then lands its letters left to right. Screen readers hear the label,
 * never the tiles.
 * @param props - The board.
 * @param props.rows - Lines of equal length (see `boardRows`).
 * @param props.mode - How it moves.
 * @param props.since - `performance.now()` when the settle began.
 * @param props.label - What a screen reader hears instead of the tiles.
 * @param props.maxTile - The widest a tile may get.
 * @param props.inset - How much horizontal room the board leaves free.
 * @param props.ink - The letters' colour, when not paper.
 * @param props.className - Extra classes.
 * @returns The board.
 */
export const FlapBoard = (props: {
  rows: string[];
  mode: FlapMode;
  since?: number;
  label: string;
  maxTile?: string;
  inset?: string;
  ink?: string;
  className?: string;
}) => {
  const since = props.since ?? 0;
  const key = props.rows.join('\n');
  const stamp = `${key}|${props.mode}|${since}`;
  const moving = props.mode === 'shuffle' || props.mode === 'settle';
  const [live, setLive] = useState({ stamp: '', chars: props.rows });

  // The tiles run off the animation clock while the board moves; a static board never starts it.
  useEffect(() => {
    let raf = 0;

    if (moving) {
      const rows = key.split('\n');
      let last = '';
      const frame = () => {
        const now = performance.now();
        const done = props.mode === 'settle' && now - since > FLAP_SETTLE_MS;
        const chars = boardChars({ rows, mode: done ? 'static' : props.mode, now, since });
        const joined = chars.join('\n');

        if (joined !== last) {
          last = joined;
          setLive({ stamp: `${key}|${props.mode}|${since}`, chars });
        }

        if (!done) {
          raf = requestAnimationFrame(frame);
        }
      };
      raf = requestAnimationFrame(frame);
    }

    return () => {
      cancelAnimationFrame(raf);
    };
  }, [key, props.mode, since, moving]);

  // For the one frame before the clock has painted this exact board, show a fixed mid-shuffle state.
  const chars =
    moving && live.stamp === stamp
      ? live.chars
      : boardChars({
          rows: props.rows,
          mode: props.mode === 'settle' ? 'shuffle' : props.mode,
          now: 0,
        });
  const width = props.rows[0]?.length ?? 1;
  const maxTile = props.maxTile ?? '3.5rem';
  const inset = props.inset ?? '2.5rem';

  return (
    <div
      className={`flex w-fit flex-col gap-[3px] ${props.className ?? ''}`}
      style={{
        '--flap-w': `min(${maxTile}, calc((100cqw - ${inset} - ${(width - 1) * 3}px) / ${width}))`,
        '--flap-ms': `${FLAP_TICK_MS}ms`,
        '--flap-ink': props.ink,
      }}
    >
      <span className="sr-only">{props.label}</span>
      {/* A board's rows and tiles never reorder, so their place is their identity. */}
      {chars.map((row, r) => (
        <div key={r} className="flex gap-[3px]" aria-hidden="true">
          {Array.from(row, (char, c) => (
            <FlapTile key={c} char={char} />
          ))}
        </div>
      ))}
    </div>
  );
};
