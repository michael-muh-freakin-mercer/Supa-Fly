import { getTranslations } from 'next-intl/server';
import type { SupplierSearch } from '@/validations/SupplierSearchValidation';

export const SupplierSearchForm = async (props: { defaults: SupplierSearch }) => {
  const t = await getTranslations('SupplierSearchForm');
  const fields = [
    { name: 'from', type: 'text', value: props.defaults.from, maxLength: 3 },
    { name: 'to', type: 'text', value: props.defaults.to, maxLength: 3 },
    { name: 'depart', type: 'date', value: props.defaults.depart },
    { name: 'return', type: 'date', value: props.defaults.return },
    { name: 'adults', type: 'number', value: String(props.defaults.adults), min: 1, max: 6 },
    { name: 'margin', type: 'number', value: String(props.defaults.margin), min: 0, max: 30 },
  ] as const;

  return (
    <form
      method="get"
      className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-[5rem_5rem_1fr_1fr_5rem_7rem_auto]"
    >
      {fields.map((field) => (
        <label key={field.name} className="text-sm font-medium text-slate-700">
          {t(`${field.name}_label`)}
          <input
            name={field.name}
            type={field.type}
            defaultValue={field.value}
            required
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 uppercase"
            {...('maxLength' in field ? { maxLength: field.maxLength } : {})}
            {...('min' in field ? { min: field.min, max: field.max } : {})}
          />
        </label>
      ))}
      <button
        type="submit"
        className="self-end rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
      >
        {t('submit')}
      </button>
    </form>
  );
};
