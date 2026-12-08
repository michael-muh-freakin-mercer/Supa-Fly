const TILES = ['S', 'P', 'I', 'N'];

// SpinTrip's wordmark: SPIN on four board tiles, then "trip" in marker with a pink sticker for the i's dot.
export const Wordmark = (props: { label: string }) => (
  <span className="wordmark inline-flex items-end">
    <span className="sr-only">{props.label}</span>
    <span className="wordmark-tiles flex gap-[2px]" aria-hidden="true">
      {TILES.map((char) => (
        <span key={char} className="wordmark-tile">
          {char}
        </span>
      ))}
    </span>
    <span className="scrawl -mb-0.5 ml-1.5 text-[26px] leading-none" aria-hidden="true">
      tr
      <span className="relative">
        ı<span className="wordmark-dot" />
      </span>
      p
    </span>
  </span>
);
