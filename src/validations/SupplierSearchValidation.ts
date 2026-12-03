import * as z from 'zod';

const airport = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/u);

export const SupplierSearchValidation = z
  .object({
    from: airport,
    to: airport,
    depart: z.iso.date(),
    return: z.iso.date(),
    adults: z.coerce.number().int().min(1).max(6),
    margin: z.coerce.number().min(0).max(30),
  })
  .refine((search) => search.from !== search.to, { path: ['to'] })
  .refine((search) => search.return > search.depart, { path: ['return'] });

export type SupplierSearch = z.infer<typeof SupplierSearchValidation>;
