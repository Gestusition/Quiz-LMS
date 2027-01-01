import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from './controls';

export interface Step {
  letter: string;
  from: number;
}
/** Letter grades with the lowest percentage that earns each. */
export function Letters({ steps, onChange }: { steps: Step[]; onChange: (steps: Step[]) => void }) {
  const set = (index: number, patch: Partial<Step>) =>
    onChange(steps.map((step, at) => (at === index ? { ...step, ...patch } : step)));
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {steps.map((step, index) => (
        <div key={index} className="group flex items-center gap-1.5">
          <Input
            aria-label="Letter"
            value={step.letter}
            maxLength={6}
            onChange={event => set(index, { letter: event.target.value })}
            className="w-16 shrink-0"
          />
          <span className="text-muted-foreground">from</span>
          <NumberInput
            aria-label={`Lowest percentage for ${step.letter}`}
            min={0}
            max={100}
            value={step.from}
            onChange={from => set(index, { from: from ?? 0 })}
            className="w-[72px]"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100"
            aria-label={`Remove ${step.letter}`}
            disabled={steps.length < 2}
            onClick={() => onChange(steps.filter((_, at) => at !== index))}
          >
            <X />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="ghost"
        disabled={steps.length > 19}
        onClick={() => onChange([...steps, { letter: '', from: 0 }])}
      >
        <Plus />
        Letter
      </Button>
    </div>
  );
}
