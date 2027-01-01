import * as React from 'react';
import { cn } from '@/lib/utils';

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'min-h-24 py-2.5 leading-6 md:leading-5 field-sizing-content w-full min-w-0 rounded-md bg-card px-3.5 text-base text-foreground shadow-[inset_0_0_0_1px_var(--input)] transition-shadow outline-none placeholder:text-muted-foreground focus-visible:shadow-[inset_0_0_0_1.5px_var(--foreground)] disabled:opacity-50 aria-invalid:shadow-[inset_0_0_0_1.5px_var(--destructive)] md:px-3 md:text-ui',
        className
      )}
      {...props}
    />
  );
}

export { Textarea };
