import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { Slot } from 'radix-ui';

/** A ring opens around the button under the pointer and closes when it is pressed. */
const RING =
  'outline-2 outline-offset-0 outline-transparent [transition:outline-color_.2s,outline-offset_.45s_cubic-bezier(.34,1.56,.64,1),background-color_.15s] hover:outline-offset-3 hover:outline-foreground/20 active:outline-offset-1 active:outline-foreground active:duration-100 aria-expanded:outline-offset-3 aria-expanded:outline-foreground/20';

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-[550] whitespace-nowrap select-none focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 md:[&_svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      variant: {
        default: `bg-primary text-primary-foreground ${RING}`,
        secondary: `bg-card text-foreground shadow-[inset_0_0_0_1.5px_var(--input)] ${RING}`,
        ghost:
          'text-soft outline-transparent transition-colors hover:bg-accent hover:text-foreground aria-expanded:bg-accent aria-expanded:text-foreground',
        outline: `text-foreground shadow-[inset_0_0_0_1.5px_var(--input)] ${RING}`,
        destructive: `bg-card text-destructive shadow-[inset_0_0_0_1.5px_var(--input)] ${RING} hover:outline-destructive/25 active:outline-destructive`,
        link: 'text-brand underline-offset-4 outline-transparent hover:underline'
      },
      // Taller on a phone, where a finger has to hit it. A button is as wide as its words and never fills a row.
      size: {
        default: 'h-10 px-4 text-[15px] md:h-[30px] md:px-3.5 md:text-ui',
        lg: 'h-11 px-5 text-[15px] md:h-9 md:px-[18px] md:text-[13.5px]',
        icon: "size-10 md:size-[30px] [&_svg:not([class*='size-'])]:size-5 md:[&_svg:not([class*='size-'])]:size-[15px]"
      }
    },
    defaultVariants: { variant: 'default', size: 'default' }
  }
);

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : 'button';

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
