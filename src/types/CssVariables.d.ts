/* oxlint-disable typescript/consistent-type-definitions, typescript/consistent-indexed-object-style -- augmenting React's CSSProperties needs an interface with an index signature */
import 'react';

// Lets components set CSS custom properties (`--tilt`, `--flap-w`) in `style` without casting.
declare module 'react' {
  interface CSSProperties {
    [key: `--${string}`]: string | number | undefined;
  }
}
