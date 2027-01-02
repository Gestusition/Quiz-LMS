import { cn } from '@/lib/utils';

/** A white field with a thin edge, in which things stand that belong together. */
export const Box = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <section className={cn('overflow-hidden rounded-xl bg-card shadow-[0_0_0_1px_var(--border)]', className)}>
    {children}
  </section>
);
export const BoxHead = ({ title, aside }: { title: string; aside?: React.ReactNode }) => (
  <h2 className="flex min-h-11 items-center gap-3 border-b px-4 font-medium">
    {title}
    <span className="ml-auto font-normal text-muted-foreground">{aside}</span>
  </h2>
);
