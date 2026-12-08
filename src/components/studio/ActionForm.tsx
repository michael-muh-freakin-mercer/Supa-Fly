'use client';

import { useActionState } from 'react';

// A form for a design tab action. Its button greys out while the action runs, so a slow GitHub call can't be sent
// twice. The action ends by going back to the tab with its outcome.
export const ActionForm = (props: {
  action: (formData: FormData) => Promise<void>;
  label: string;
  pendingLabel: string;
  tone?: 'primary' | 'quiet';
  className?: string;
  children: React.ReactNode;
}) => {
  const [, formAction, isPending] = useActionState(async (_state: null, formData: FormData) => {
    await props.action(formData);

    return null;
  }, null);

  return (
    <form action={formAction} className={props.className}>
      {props.children}
      <button
        type="submit"
        disabled={isPending}
        className={`min-h-10 self-start rounded-full border px-4 text-sm disabled:opacity-50 ${props.tone === 'primary' ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/20' : 'border-white/10 bg-zinc-900 hover:bg-zinc-800'}`}
      >
        {isPending ? props.pendingLabel : props.label}
      </button>
    </form>
  );
};
