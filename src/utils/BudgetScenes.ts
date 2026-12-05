// What the home page's budget dial shows as the number moves (from SpinTrip v1's `src/data/photos.ts` and
// `src/lib/voice.ts`): a photo of what the money buys, and a remark in marker. The words live in the locale files.

export type BudgetScene = {
  /** The first budget, in dollars, that moves on to the next scene. */
  under: number;
  /** Key under `HomeBudget.scenes`. */
  id: 'bus' | 'cleveland' | 'gate' | 'wing' | 'ocean' | 'beach';
  src: string;
  credit: string;
  /** Where to crop from when the window is wider than the photo. */
  focus?: string;
};

export const BUDGET_SCENES: BudgetScene[] = [
  { under: 450, id: 'bus', src: '/photos/budget/bus.webp', credit: 'SounderBruce, CC BY-SA 2.0' },
  {
    under: 700,
    id: 'cleveland',
    src: '/photos/budget/cleveland.webp',
    credit: 'Erik Drost, CC BY 2.0',
    focus: '50% 72%',
  },
  {
    under: 1200,
    id: 'gate',
    src: '/photos/budget/gate.webp',
    credit: 'Deniselmilne, Public domain',
  },
  { under: 2200, id: 'wing', src: '/photos/budget/wing.webp', credit: 'Brian Gaid, CC0' },
  { under: 3800, id: 'ocean', src: '/photos/budget/ocean.webp', credit: 'Famartin, CC BY-SA 4.0' },
  {
    under: Number.POSITIVE_INFINITY,
    id: 'beach',
    src: '/photos/dest/stjohn.webp',
    credit: 'Ben Whitney, Public domain',
  },
];

/** The dial's range and step, in dollars. */
export const DIAL = { min: 300, max: 5000, step: 50 } as const;

/** Where each remark's band ends. Remark `n` (`HomeBudget.remarks.rn`) covers budgets under `REMARK_BANDS[n]`. */
const REMARK_BANDS = [
  350,
  450,
  550,
  700,
  850,
  1000,
  1200,
  1500,
  1800,
  2200,
  2700,
  3200,
  3800,
  4400,
  5000,
  Number.POSITIVE_INFINITY,
] as const;

/**
 * Finds the scene a budget buys.
 * @param budget - Dollars.
 * @returns The index into `BUDGET_SCENES`.
 */
export const sceneIndex = (budget: number) =>
  Math.max(
    0,
    BUDGET_SCENES.findIndex((scene) => budget < scene.under),
  );

/**
 * Finds the remark for a budget.
 * @param budget - Dollars.
 * @returns The remark's band, 0 to 15.
 */
export const remarkBand = (budget: number) =>
  Math.max(
    0,
    REMARK_BANDS.findIndex((under) => budget < under),
  );

/**
 * Snaps a dial position to the step and keeps it in range.
 * @param dollars - Where the dial was dragged.
 * @returns The budget, in dollars.
 */
export const snapBudget = (dollars: number) =>
  Math.max(DIAL.min, Math.min(DIAL.max, Math.round(dollars / DIAL.step) * DIAL.step));
