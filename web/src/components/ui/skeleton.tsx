import { cn } from '@/lib/utils';

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        'animate-bone rounded-md bg-foreground/10 dark:bg-foreground/12 motion-reduce:animate-none',
        className
      )}
      {...props}
    />
  );
}

export { Skeleton };
