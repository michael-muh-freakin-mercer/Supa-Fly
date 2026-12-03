/**
 * Converts an amount to whole cents, the way the hub stores money.
 * @param amount - The amount, such as 317.54.
 * @returns The amount in cents, such as 31754.
 */
export const toCents = (amount: number) => Math.round(amount * 100);

/**
 * Converts cents back to an amount for display.
 * @param cents - The amount in cents.
 * @returns The amount.
 */
export const fromCents = (cents: number) => cents / 100;

/**
 * Checks whether a hold costs more than the price the admin agreed to. A lower price goes through.
 * @param options - The agreed price and the held price, in the same currency.
 * @returns True when the hold costs at least a cent more.
 */
export const priceRose = (options: { agreed: number; held: number }) =>
  toCents(options.held) > toCents(options.agreed);
