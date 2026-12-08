/**
 * A white marker line drawn by hand across the page, to separate sections.
 * @returns The divider.
 */
export const InkDivider = () => (
  <div className="relative h-6" aria-hidden="true">
    <svg
      className="ink inset-0 h-full w-full"
      style={{ '--ink-w': '4px' }}
      viewBox="0 0 1000 24"
      preserveAspectRatio="none"
    >
      <path d="M4 14C90 8 170 17 270 12C380 6 470 17 580 12C690 7 790 16 880 11C930 9 970 13 996 10" />
    </svg>
  </div>
);
