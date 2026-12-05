'use client';

import { useEffect, useState } from 'react';
import { FlapBoard } from '@/components/board/FlapBoard';
import { HOUSING, Scrawl } from '@/components/board/Scrawl';
import { boardRows } from '@/utils/Flap';

const ROTATE_MS = 5600;
const CANCEL_AFTER_MS = 900;
const ROWS_SHOWN = 4;

/**
 * The home page's departures board: real catalog places, four at a time, then SOMEDAY getting canceled in marker.
 * @param props - The board.
 * @param props.places - Place names that fit the board, in the order they rotate.
 * @param props.statuses - One status per row.
 * @param props.labels - The board's printed labels and the marker remark.
 * @param props.labels.departures - The board's title.
 * @param props.labels.gate - Its top-right corner.
 * @param props.labels.destination - The first column's heading.
 * @param props.labels.status - The second column's heading.
 * @param props.labels.someday - The row that gets canceled.
 * @param props.labels.boarding - What that row says before.
 * @param props.labels.canceled - What it says after.
 * @param props.labels.remark - The marker remark under the board.
 * @returns The board.
 */
export const DepartureHero = (props: {
  places: string[];
  statuses: string[];
  labels: {
    departures: string;
    gate: string;
    destination: string;
    status: string;
    someday: string;
    boarding: string;
    canceled: string;
    remark: string;
  };
}) => {
  const [turn, setTurn] = useState({ index: 0, since: 0 });
  const [cancel, setCancel] = useState({ done: false, since: 0 });
  const groups = Math.max(1, Math.ceil(props.places.length / ROWS_SHOWN));

  // The board turns over every few seconds and cancels SOMEDAY once. Reduced motion cancels it at once and holds still.
  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cancelTimer = window.setTimeout(
      () => {
        setCancel({ done: true, since: still ? 0 : performance.now() });
      },
      still ? 0 : CANCEL_AFTER_MS,
    );
    const rotateTimer = still
      ? 0
      : window.setInterval(() => {
          setTurn((previous) => ({
            index: (previous.index + 1) % groups,
            since: performance.now(),
          }));
        }, ROTATE_MS);

    return () => {
      window.clearTimeout(cancelTimer);
      window.clearInterval(rotateTimer);
    };
  }, [groups]);

  const start = turn.index * ROWS_SHOWN;
  const shown = Array.from(
    { length: ROWS_SHOWN },
    (_, i) => props.places[(start + i) % props.places.length] ?? '',
  );
  const width = Math.max(...props.places.map((place) => place.length), props.labels.someday.length);
  const [canceledRow = ''] = boardRows([props.labels.canceled, props.labels.boarding]);
  const [boardingRow = ''] = boardRows([props.labels.boarding, props.labels.canceled]);

  return (
    <div className={`bg-board/90 p-4 backdrop-blur-[2px] sm:p-6 ${HOUSING}`}>
      <div className="mb-3 flex items-center justify-between border-b border-rule pb-3">
        <div className="flex items-center gap-2.5">
          <span className="size-2.5 rounded-full bg-spin shadow-[0_0_12px_var(--color-spin)]" />
          <span className="field-label text-paper">{props.labels.departures}</span>
        </div>
        <span className="data text-xs tracking-[0.08em] text-dim uppercase">
          {props.labels.gate}
        </span>
      </div>

      <div className="mb-2 flex justify-between px-1">
        <span className="field-label">{props.labels.destination}</span>
        <span className="field-label">{props.labels.status}</span>
      </div>

      <div className="space-y-2.5">
        {shown.map((place, i) => (
          <div
            key={`${start}-${place}`}
            className="flex items-center justify-between gap-3 rounded-[4px] border border-paper/5 bg-panel/70 px-2.5 py-2"
          >
            <div className="[container-type:inline-size] min-w-0 flex-1">
              <FlapBoard
                rows={[place.padEnd(width, ' ')]}
                mode={turn.since === 0 ? 'static' : 'settle'}
                since={turn.since + i * 140}
                label={place}
                maxTile="1.9rem"
                inset="0px"
              />
            </div>
            <span className="data hidden rounded-[3px] border border-rule bg-flap px-2 py-1 text-xs font-bold tracking-[0.08em] text-dim uppercase sm:inline-block">
              {props.statuses[i % props.statuses.length]}
            </span>
          </div>
        ))}

        <div className="flex items-center justify-between gap-3 rounded-[4px] border border-spin/40 bg-flap/70 px-2.5 py-2.5">
          <div className="[container-type:inline-size] min-w-0 flex-1">
            <div className="relative w-fit">
              <FlapBoard
                rows={[props.labels.someday.padEnd(width, ' ')]}
                mode="static"
                label={props.labels.someday}
                maxTile="1.9rem"
                inset="0px"
                ink="var(--color-dim)"
              />
              <svg
                viewBox="0 0 220 44"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-y-0 left-0 h-full w-[82%] overflow-visible"
                aria-hidden="true"
              >
                <path
                  d="M2 28 C 58 20, 144 25, 218 14"
                  pathLength={1}
                  className={`marker-strike ${cancel.done ? 'marker-strike-on' : ''}`}
                />
              </svg>
            </div>
          </div>
          <div className="[container-type:inline-size] w-36 shrink-0 sm:w-42">
            <FlapBoard
              rows={[cancel.done ? canceledRow : boardingRow]}
              mode={cancel.since === 0 ? 'static' : 'settle'}
              since={cancel.since}
              label={cancel.done ? props.labels.canceled : props.labels.boarding}
              maxTile="1.35rem"
              inset="0px"
              ink="var(--color-spin)"
            />
          </div>
        </div>
      </div>

      <div className="mt-4 flex justify-end">
        <Scrawl tilt={-4} writeAfter={1250} className="text-2xl sm:text-[28px]">
          {props.labels.remark}
        </Scrawl>
      </div>
    </div>
  );
};
