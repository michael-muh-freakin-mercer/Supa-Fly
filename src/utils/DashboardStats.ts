/** Periods the sales card can show, in days. */
export const SALES_RANGES = { week: 7, month: 30, quarter: 90 } as const;

export type SalesRange = keyof typeof SALES_RANGES;

/** One booked flight or hotel. */
export type Sale = {
  tripId: number;
  totalCents: number;
  commissionCents: number | null;
  createdAt: Date;
  fromSite: boolean;
};

export type SalesSummary = ReturnType<typeof summarizeSales>;

/**
 * Totals the sales of the last few UTC days, per day and per trip, next to the period before.
 * @param sales - Booked legs, covering both periods.
 * @param options - How many days each period covers, the current one ending on `today`.
 * @returns The totals, the change as a fraction (null with nothing to compare), the days and the trips.
 */
export const summarizeSales = (sales: Sale[], options: { days: number; today: Date }) => {
  const dayOf = (offset: number) =>
    new Date(options.today.getTime() - offset * 86_400_000).toISOString().slice(0, 10);
  const perDay = new Map(
    Array.from({ length: options.days }, (_, index) => {
      const day = dayOf(options.days - 1 - index);

      return [day, { day, totalCents: 0, commissionCents: 0 }];
    }),
  );
  const previousStart = dayOf(options.days * 2 - 1);
  const currentStart = dayOf(options.days - 1);
  const trips = new Map<
    number,
    Omit<Sale, 'createdAt'> & { day: string; commissionCents: number }
  >();
  let previousTotalCents = 0;

  for (const sale of sales) {
    const day = sale.createdAt.toISOString().slice(0, 10);
    const bucket = perDay.get(day);
    const commissionCents = sale.commissionCents ?? 0;

    if (bucket) {
      bucket.totalCents += sale.totalCents;
      bucket.commissionCents += commissionCents;
      const trip = trips.get(sale.tripId);
      trips.set(sale.tripId, {
        tripId: sale.tripId,
        day: trip?.day ?? day,
        totalCents: (trip?.totalCents ?? 0) + sale.totalCents,
        commissionCents: (trip?.commissionCents ?? 0) + commissionCents,
        fromSite: sale.fromSite,
      });
    } else if (day >= previousStart && day < currentStart) {
      previousTotalCents += sale.totalCents;
    }
  }

  const days = [...perDay.values()];
  const totalCents = days.reduce((sum, day) => sum + day.totalCents, 0);

  return {
    perDay: days,
    trips: [...trips.values()],
    totalCents,
    commissionCents: days.reduce((sum, day) => sum + day.commissionCents, 0),
    previousTotalCents,
    change: previousTotalCents > 0 ? (totalCents - previousTotalCents) / previousTotalCents : null,
  };
};

/**
 * Rounds an axis maximum up to a clean number.
 * @param value - The largest value to plot.
 * @returns 1, 2, 2.5, 5 or 10 times a power of ten, never below 100.
 */
export const axisMax = (value: number) => {
  const floor = Math.max(value, 100);
  const power = 10 ** Math.floor(Math.log10(floor));
  const step = [1, 2, 2.5, 5, 10].find((multiple) => multiple * power >= floor) ?? 10;

  return step * power;
};
