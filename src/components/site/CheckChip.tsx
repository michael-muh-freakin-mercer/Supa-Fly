// A checkbox drawn as a chip, at least 44px tall. `context` names what it's about, for screen readers.
export const CheckChip = (props: {
  name: string;
  value: string;
  label: string;
  context?: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
}) => (
  <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded border border-rule bg-flap px-3 has-checked:border-spin has-checked:text-spin has-disabled:cursor-not-allowed has-disabled:opacity-50">
    <input
      type="checkbox"
      name={props.name}
      value={props.value}
      defaultChecked={props.checked}
      disabled={props.disabled}
      // Only in a client component: a server-rendered chip has no handler to pass.
      onChange={props.onChange && ((event) => props.onChange?.(event.target.checked))}
      className="size-5 accent-spin"
    />
    {props.context && <span className="sr-only">{`${props.context}: `}</span>}
    {props.label}
  </label>
);
