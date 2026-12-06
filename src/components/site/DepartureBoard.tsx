/**
 * One row of the departures board: a label, a value and where it stands.
 */
export type BoardRow = {
  key: string;
  label: string;
  value: string;
  status: string;
  done: boolean;
};

// The departures board: rows that flip as each step lands. Used while holding a trip and while building one.
export const DepartureBoard = (props: { rows: BoardRow[]; caption: string }) => (
  <output
    aria-live="polite"
    className="block rounded border border-rule bg-panel p-3 font-data text-sm uppercase"
  >
    <p className="sr-only">{props.caption}</p>
    {props.rows.map((row) => (
      <div
        key={`${row.key}-${row.status}`}
        className="flip-in grid grid-cols-[5rem_1fr_auto] gap-x-3 border-b border-rule bg-flap px-2 py-2 last:border-b-0"
      >
        <span className="text-dim">{row.label}</span>
        <span className="truncate text-paper">{row.value}</span>
        <span className={row.done ? 'text-spin' : 'text-dim'}>{row.status}</span>
      </div>
    ))}
  </output>
);
