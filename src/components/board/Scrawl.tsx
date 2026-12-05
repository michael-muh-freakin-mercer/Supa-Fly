// The marker layer (from SpinTrip v1's `src/components/Scrawl.tsx`). Printed type is the airport talking; everything
// here is us writing on it.

/**
 * One pass under the words and half a pass back.
 * @param props - The stroke.
 * @param props.className - Extra classes.
 * @returns The stroke.
 */
export const Underline = (props: { className?: string }) => (
  <svg
    className={`ink inset-x-0 -bottom-[0.22em] h-[0.3em] w-full ${props.className ?? ''}`}
    viewBox="0 0 100 12"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <path d="M2 6.5C22 3 55 8.5 98 2.5C80 6.5 52 9.5 30 10.5" />
  </svg>
);

/**
 * A remark in marker. Size it with a text class; it's real text, so screen readers hear it.
 * @param props - The remark.
 * @param props.children - What it says.
 * @param props.tilt - Degrees; scrawl never sits level with the printed type.
 * @param props.writeAfter - Write it on, left to right, after this many ms. Omit for ink that is already dry.
 * @param props.underline - Whether to underline it.
 * @param props.className - Extra classes.
 * @returns The remark.
 */
export const Scrawl = (props: {
  children: React.ReactNode;
  tilt?: number;
  writeAfter?: number;
  underline?: boolean;
  className?: string;
}) => {
  const writing = props.writeAfter !== undefined;

  return (
    <span
      className={`scrawl relative ${writing ? 'ink-write' : ''} ${props.className ?? ''}`}
      style={{
        '--tilt': `${props.tilt ?? -4}deg`,
        '--ink-delay': writing ? `${props.writeAfter}ms` : undefined,
      }}
    >
      {props.children}
      {props.underline && <Underline />}
    </span>
  );
};

/** A dark board housing: a hairline edge and a deep shadow. */
export const HOUSING =
  'rounded-[6px] border border-paper/10 shadow-[0_32px_80px_-24px_rgb(0_0_0/0.9)]';
