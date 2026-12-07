// A near-black panel with a quiet title and an optional control on the right.
export const DashboardCard = (props: {
  title: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) => (
  <section
    className={`flex flex-col rounded-2xl border border-white/5 bg-[#121214] p-5 text-zinc-100 ${props.className ?? ''}`}
  >
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-sm text-zinc-300">{props.title}</h2>
      {props.action}
    </div>
    {props.children}
  </section>
);
