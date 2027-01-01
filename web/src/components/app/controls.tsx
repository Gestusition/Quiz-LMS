import { Check, CloudOff, LoaderCircle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import type { DraftStatus } from '@/hooks/use-draft';
import { fromField, toField } from '@/lib/time';
import { cn } from '@/lib/utils';

/** A choice from a short list. `null` is a value like any other here. */
export function Choice<T extends string | number | null>({
  value,
  onChange,
  items,
  label,
  id,
  className,
  disabled
}: {
  value: T;
  onChange: (value: T) => void;
  items: { value: T; label: React.ReactNode }[];
  label?: string;
  id?: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <Select
      value={String(value)}
      disabled={disabled}
      onValueChange={next => {
        const item = items.find(other => String(other.value) === next);
        if (item) onChange(item.value);
      }}
    >
      <SelectTrigger
        id={id}
        aria-label={label}
        className={cn(
          'h-11 w-full min-w-0 border-0 bg-card px-3.5 text-base shadow-[inset_0_0_0_1px_var(--input)] data-[size=default]:h-11 md:px-3 md:text-ui md:data-[size=default]:h-9',
          className
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" className="max-h-80 border-0 bg-popover shadow-pop ring-0">
        {items.map(item => (
          <SelectItem
            key={String(item.value)}
            value={String(item.value)}
            className="min-h-10 text-[15px] md:min-h-8 md:text-ui"
          >
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export const WhenInput = ({
  value,
  onChange,
  ...props
}: { value: string | null; onChange: (value: string | null) => void } & Omit<
  React.ComponentProps<typeof Input>,
  'value' | 'onChange'
>) => (
  <Input
    {...props}
    type="datetime-local"
    value={toField(value)}
    onChange={event => onChange(fromField(event.target.value))}
    className={cn('dark:[color-scheme:dark]', props.className)}
  />
);

/** A number field that may be empty. An empty field is null and not zero. */
export const NumberInput = ({
  value,
  onChange,
  ...props
}: { value: number | null; onChange: (value: number | null) => void } & Omit<
  React.ComponentProps<typeof Input>,
  'value' | 'onChange'
>) => (
  <Input
    {...props}
    type="number"
    inputMode="decimal"
    value={value ?? ''}
    onChange={event => {
      const next = event.target.valueAsNumber;
      onChange(Number.isNaN(next) ? null : next);
    }}
    className={cn('[appearance:textfield]', props.className)}
  />
);

export const Toggle = ({
  label,
  hint,
  checked,
  onChange,
  disabled
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) => (
  <label className="flex min-h-11 cursor-pointer items-center gap-3 md:min-h-8">
    <span className="min-w-0 flex-1">
      {label}
      {hint && <span className="block text-[13px] text-muted-foreground md:text-xs">{hint}</span>}
    </span>
    <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} />
  </label>
);

export const DraftState = ({ status }: { status: DraftStatus }) => (
  <span
    role="status"
    className={cn(
      'flex min-w-0 items-center gap-1.5',
      status.state === 'failed' ? 'text-destructive' : 'text-muted-foreground'
    )}
  >
    {status.state === 'saving' ? (
      <LoaderCircle className="size-3.5 shrink-0 animate-spin" />
    ) : status.state === 'failed' ? (
      <CloudOff className="size-3.5 shrink-0" />
    ) : (
      <Check className="size-3.5 shrink-0" />
    )}
    <span className="truncate">
      {status.state === 'saving' ? 'Saving' : status.state === 'failed' ? `Not saved: ${status.message}` : 'Saved'}
    </span>
  </span>
);

/** Text that looks like the page and can be written in, for titles. */
export const Quiet = ({ className, ...props }: React.ComponentProps<'textarea'>) => (
  <textarea
    rows={1}
    {...props}
    onKeyDown={event => {
      if (event.key === 'Enter') event.preventDefault();
      props.onKeyDown?.(event);
    }}
    className={cn(
      'field-sizing-content block w-full resize-none rounded-md bg-transparent outline-none placeholder:text-faint hover:bg-muted focus:bg-muted focus:shadow-[0_0_0_6px_var(--muted)] hover:shadow-[0_0_0_6px_var(--muted)]',
      className
    )}
  />
);
