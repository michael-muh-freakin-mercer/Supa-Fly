import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';
import { NuiteeStatusPanel } from '@/components/NuiteeStatusPanel';
import { SupplierResults } from '@/components/SupplierResults';
import { SupplierSearchForm } from '@/components/SupplierSearchForm';
import { requireAdmin } from '@/libs/Admin';
import { getNuitee } from '@/libs/NuiteeConnect';
import { SupplierSearchValidation } from '@/validations/SupplierSearchValidation';

/**
 * Formats the date a number of days from today.
 * @param days - Days from today.
 * @returns The date as YYYY-MM-DD.
 */
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

export default async function SuppliersPage(props: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  await requireAdmin();
  const t = await getTranslations({
    locale,
    namespace: 'SuppliersPage',
  });

  const params = await props.searchParams;
  const hasSearch = params.to !== undefined;
  const search = SupplierSearchValidation.safeParse(params);
  const isConnected = getNuitee() !== null;

  return (
    <div className="space-y-6 py-8">
      <NuiteeStatusPanel />

      {isConnected && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="text-xl font-bold text-slate-900">{t('search_title')}</h3>
          <SupplierSearchForm
            defaults={
              search.success
                ? search.data
                : {
                    from: 'BNA',
                    to: 'LAS',
                    depart: daysFromNow(21),
                    return: daysFromNow(24),
                    adults: 1,
                    margin: 10,
                  }
            }
          />
          {hasSearch && !search.success && (
            <p className="mt-4 text-red-600">{t('invalid_search')}</p>
          )}
        </section>
      )}

      {isConnected && search.success && (
        <Suspense
          key={JSON.stringify(search.data)}
          fallback={<p className="text-slate-500">{t('searching')}</p>}
        >
          <SupplierResults search={search.data} />
        </Suspense>
      )}
    </div>
  );
}
