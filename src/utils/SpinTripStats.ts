/** Funnel steps on the main path, in the order a visitor usually reaches them. */
export const FUNNEL_STEPS = [
  'landing_view',
  'demo_click',
  'app_open',
  'guardrails_done',
  'spin_start',
  'reveal',
  'waitlist_join',
] as const;

export type FunnelStep = (typeof FUNNEL_STEPS)[number];

/**
 * Counts waitlist sign-ups per US state, most sign-ups first.
 * @param rows - Waitlist rows with a two-letter state.
 * @returns Each state with its sign-up count.
 */
export const countByState = (rows: { state: string }[]) => {
  const counts = new Map<string, number>();

  for (const row of rows) {
    counts.set(row.state, (counts.get(row.state) ?? 0) + 1);
  }

  return [...counts]
    .map(([state, count]) => ({ state, count }))
    .toSorted((a, b) => b.count - a.count || a.state.localeCompare(b.state));
};

/**
 * Counts rows per UTC day over the last few days, oldest first, with empty days as zero.
 * @param rows - Rows with an ISO `created_at` timestamp.
 * @param options - How many days to cover, ending on `today`.
 * @returns Each day as `YYYY-MM-DD` with its row count.
 */
export const countByDay = (
  rows: { created_at: string }[],
  options: { days: number; today: Date },
) => {
  const counts = new Map<string, number>();

  for (let offset = options.days - 1; offset >= 0; offset -= 1) {
    const day = new Date(options.today.getTime() - offset * 86_400_000);
    counts.set(day.toISOString().slice(0, 10), 0);
  }

  for (const row of rows) {
    const day = new Date(row.created_at).toISOString().slice(0, 10);
    const count = counts.get(day);

    if (count !== undefined) {
      counts.set(day, count + 1);
    }
  }

  return [...counts].map(([day, count]) => ({ day, count }));
};

/**
 * Counts distinct visitors per funnel step, with each step's share of landing page visitors.
 * @param rows - Funnel events, one per visitor action.
 * @returns Each main-path step with its visitor count and share of landing page visitors.
 */
export const countFunnelVisitors = (rows: { name: string; visitor: string }[]) => {
  const visitors = new Map<string, Set<string>>();

  for (const row of rows) {
    const set = visitors.get(row.name) ?? new Set<string>();
    set.add(row.visitor);
    visitors.set(row.name, set);
  }

  const landing = visitors.get('landing_view')?.size ?? 0;

  return FUNNEL_STEPS.map((step: FunnelStep) => {
    const count = visitors.get(step)?.size ?? 0;

    return {
      step,
      visitors: count,
      shareOfLanding: landing > 0 ? count / landing : null,
    };
  });
};
