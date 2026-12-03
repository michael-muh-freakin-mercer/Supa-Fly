'use server';

import { getLocale } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/libs/Admin';
import { redirect } from '@/libs/I18nNavigation';
import { getNuitee } from '@/libs/NuiteeConnect';
import { bookTrip, cancelTripItem } from '@/libs/TripBooking';
import { readTripBookingForm, TripBookingValidation } from '@/validations/TripBookingValidation';

export type TripBookingFormState = {
  error?: 'invalid' | 'mode_changed' | 'hold_failed' | 'price_changed';
  detail?: string;
  // What was typed, so a refused form keeps it. The confirmation box is left out on purpose: it must be ticked again.
  values: Record<string, string>;
};

/**
 * Books the trip on the booking form, then opens it. Returns the form's state when nothing was booked.
 * @param _previous - The form's last state.
 * @param formData - The booking form.
 * @returns Why nothing was booked; on success it redirects instead.
 */
export const submitTripBooking = async (
  _previous: TripBookingFormState,
  formData: FormData,
): Promise<TripBookingFormState> => {
  const userId = await requireAdmin();
  const values = Object.fromEntries(
    [...formData.entries()].flatMap(([name, value]) =>
      typeof value === 'string' && name !== 'confirm' && !name.startsWith('$')
        ? [[name, value]]
        : [],
    ),
  );
  const parsed = TripBookingValidation.safeParse(readTripBookingForm(formData));

  if (!parsed.success) {
    return {
      error: 'invalid',
      detail: [...new Set(parsed.error.issues.map((issue) => issue.path.join('.')))].join(', '),
      values,
    };
  }

  const nuitee = getNuitee();

  if (!nuitee || nuitee.state !== parsed.data.mode) {
    return { error: 'mode_changed', values };
  }

  const result = await bookTrip({ nuitee, input: parsed.data, userId });

  if (result.outcome === 'hold_failed') {
    return { error: 'hold_failed', detail: result.message, values };
  }

  if (result.outcome === 'price_changed') {
    return {
      error: 'price_changed',
      values: {
        ...values,
        ...(result.flightTotal === undefined ? {} : { flightTotal: String(result.flightTotal) }),
        ...(result.hotelTotal === undefined ? {} : { hotelTotal: String(result.hotelTotal) }),
      },
    };
  }

  revalidatePath('/[locale]/dashboard/bookings', 'layout');

  return redirect({ href: `/dashboard/bookings/${result.tripId}`, locale: await getLocale() });
};

/**
 * Cancels one booked flight or hotel at Nuitee. The outcome, or the error, is saved on the item.
 * @param formData - Carries `itemId` and the ticked `confirm` box.
 */
export const cancelTripBookingItem = async (formData: FormData) => {
  await requireAdmin();
  const itemId = Number(formData.get('itemId'));

  if (!Number.isInteger(itemId) || formData.get('confirm') !== 'on') {
    return;
  }

  await cancelTripItem({ nuitee: getNuitee(), itemId });
  revalidatePath('/[locale]/dashboard/bookings', 'layout');
};
