import * as z from 'zod';

// What the Suppliers page sends to the booking page: the offers picked, and how many travelers.
export const TripSelectionValidation = z.object({
  flight: z.string().min(1).optional(),
  hotel: z.string().min(1).optional(),
  adults: z.coerce.number().int().min(1).max(6).default(1),
});
