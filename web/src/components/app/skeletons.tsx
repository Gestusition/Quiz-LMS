import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { Logo } from './glyphs';

/**
 * What stands on a page until its content is there. Each has the shape of what comes, so that nothing jumps. They wait
 * for a moment before they show up, because most pages are faster than that.
 */
export type Shape = 'rows' | 'home' | 'today' | 'overview' | 'cards' | 'course' | 'grades' | 'form' | 'text';

const LENGTHS = ['w-[46%]', 'w-[34%]', 'w-[52%]', 'w-[28%]', 'w-[40%]', 'w-[58%]', 'w-[31%]'];
const some = (count: number) => Array.from({ length: count }, (_, index) => index);

const Rows = ({ rows }: { rows: number }) =>
  some(rows).map(index => (
    <div key={index} className="flex h-[58px] items-center gap-3.5 md:h-[43px] md:gap-3">
      <Skeleton className="size-5 shrink-0 rounded-full md:size-4" />
      <div className="min-w-0 flex-1 space-y-2 md:space-y-0">
        <Skeleton className={cn('h-3.5', LENGTHS[index % LENGTHS.length])} />
        <Skeleton className="h-2.5 w-24 md:hidden" />
      </div>
      <Skeleton className="h-3 w-16 shrink-0" />
    </div>
  ));

const Card = () => (
  <div className="overflow-hidden rounded-xl bg-card shadow-[0_0_0_1px_var(--border)]">
    <div className="relative h-[124px] border-b bg-muted">
      <Skeleton className="absolute bottom-3 left-4 size-11 rounded-xl" />
    </div>
    <div className="px-4 pt-4 pb-4">
      <Skeleton className="h-4 w-[55%]" />
      <Skeleton className="mt-2.5 h-3 w-[38%]" />
      <Skeleton className="mt-4 h-1.5 w-full rounded-full" />
    </div>
  </div>
);

const Box = ({ children }: { children: React.ReactNode }) => (
  <div className="overflow-hidden rounded-xl bg-card shadow-[0_0_0_1px_var(--border)]">{children}</div>
);

/** The same measures as in the timeline, so that lines and dots stay where they are. */
const Dots = ({ rows }: { rows: number }) => (
  <div className="py-2">
    {some(rows).map(index => (
      <div key={index} className="relative flex min-h-[62px] items-start gap-3 py-3 pr-5 pl-12 md:pr-6 md:pl-[52px]">
        {index < rows - 1 && (
          <span className="absolute top-[29px] bottom-[-21px] left-[23px] w-px bg-border md:left-[27px]" />
        )}
        <Skeleton className="absolute top-[21px] left-5 size-[7px] rounded-full md:left-6" />
        <div className="min-w-0 flex-1 pt-1">
          <Skeleton className={cn('h-3.5', LENGTHS[(index + 2) % LENGTHS.length])} />
          <Skeleton className="mt-2 h-2.5 w-20" />
        </div>
        <Skeleton className="mt-1 h-3.5 w-14 shrink-0" />
      </div>
    ))}
  </div>
);
const Figure = () => (
  <div className="flex items-end justify-between pt-4 pb-5">
    <div>
      <Skeleton className="h-3.5 w-28" />
      <Skeleton className="mt-4 h-[38px] w-44" />
    </div>
    <Skeleton className="mb-2 h-3.5 w-48 max-md:hidden" />
  </div>
);

/** The top of a first page, without its drawing. */
const Top = () => (
  <div className="flex h-[380px] flex-col justify-end px-5 pb-3 md:h-[318px] md:px-7 md:pb-8 short:h-[214px] short:pb-5">
    <Skeleton className="h-3.5 w-36" />
    <Skeleton className="mt-4 h-10 w-64" />
    <Skeleton className="mt-4 h-3.5 w-56" />
    <Skeleton className="mt-6 h-11 w-24 rounded-full md:h-9" />
  </div>
);
const Lines = ({ rows, className }: { rows: number; className?: string }) => (
  <div className={className}>
    <Skeleton className="mb-4 h-4 w-28" />
    {some(rows).map(index => (
      <div key={index} className="flex min-h-[60px] items-center gap-3.5 border-t md:min-h-[54px]">
        <Skeleton className="size-4 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1">
          <Skeleton className={cn('h-3.5', LENGTHS[index % LENGTHS.length])} />
          <Skeleton className="mt-2 h-2.5 w-24" />
        </div>
        <Skeleton className="h-3.5 w-14 shrink-0" />
      </div>
    ))}
  </div>
);
const Framed = ({ rows }: { rows: number }) => (
  <div className="rounded-[14px] bg-card px-4 pt-3.5 pb-1 shadow-[0_0_0_1px_var(--border)] md:px-5">
    <Lines rows={rows} />
  </div>
);

const SHAPES: Record<Shape, (props: { rows: number }) => React.ReactNode> = {
  rows: Rows,
  cards: () => (
    <>
      <Skeleton className="mb-4 h-4 w-56" />
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
        {some(4).map(index => (
          <Card key={index} />
        ))}
      </div>
    </>
  ),
  course: ({ rows }) => (
    <>
      <div className="relative -mx-5 -mt-5 mb-4 h-[150px] border-b bg-muted md:h-[212px]">
        <div className="absolute bottom-4 left-5 flex items-center gap-4 md:bottom-6 md:left-8">
          <Skeleton className="size-11 rounded-xl md:size-[52px]" />
          <div>
            <Skeleton className="h-3 w-28" />
            <Skeleton className="mt-3 h-6 w-52" />
          </div>
        </div>
      </div>
      <div className="mb-5 flex gap-2.5">
        {some(5).map(index => (
          <Skeleton key={index} className="h-7 w-20 rounded-full max-md:last:hidden" />
        ))}
      </div>
      <Rows rows={rows} />
    </>
  ),
  home: () => (
    <>
      <Top />
      <div className="px-5 md:px-7">
        <div className="grid gap-5 border-t border-input pt-5 max-md:hidden md:grid-cols-7">
          {some(7).map(index => (
            <div key={index}>
              <Skeleton className="h-3.5 w-16" />
              <Skeleton className="mt-4 h-3 w-[80%]" />
              <Skeleton className="mt-2 h-2.5 w-[55%]" />
            </div>
          ))}
        </div>
        <div className="mt-10 grid gap-x-10 gap-y-5 lg:grid-cols-[1.35fr_1fr_1fr]">
          <Lines rows={4} />
          <Lines rows={4} />
          <Lines rows={4} />
        </div>
      </div>
    </>
  ),
  today: () => (
    <>
      <Top />
      <div className="grid gap-x-10 gap-y-5 px-4 pt-5 md:px-7 lg:grid-cols-2">
        <Framed rows={4} />
        <Lines rows={4} className="pt-3.5" />
      </div>
    </>
  ),
  overview: () => (
    <div className="flex flex-col">
      <div className="grid grid-cols-2 gap-x-5 gap-y-4 px-5 pt-3 md:grid-cols-[1.2fr_1fr_1fr_1fr] md:gap-7 md:px-7">
        {some(4).map(index => (
          <div key={index}>
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="mt-3 h-8 w-24" />
            <Skeleton className="mt-3 h-2.5 w-32" />
          </div>
        ))}
      </div>
      <div className="mt-4 flex h-[196px] items-end gap-[1.2%] px-5 pb-7 md:h-[264px] md:px-7 short:h-[150px]">
        {some(34).map(index => (
          <Skeleton key={index} className="flex-1" style={{ height: `${12 + ((index * 37) % 61)}%` }} />
        ))}
      </div>
      <div className="grid gap-4 px-4 pt-5 max-md:order-first max-md:pb-6 md:px-7 lg:grid-cols-[1.35fr_1fr]">
        <Framed rows={3} />
        <Framed rows={2} />
      </div>
    </div>
  ),
  // For the attendance as well, which has the same boxes.
  grades: () => (
    <>
      <Figure />
      <div className="grid gap-4 lg:grid-cols-2">
        {some(2).map(index => (
          <Box key={index}>
            <div className="flex h-[67px] items-center border-b px-5 md:px-6">
              <div>
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="mt-2 h-2.5 w-24" />
              </div>
              <Skeleton className="ml-auto h-6 w-14" />
            </div>
            <Dots rows={3} />
          </Box>
        ))}
      </div>
    </>
  ),
  form: ({ rows }) => (
    <div className="mx-auto max-w-[740px] space-y-6 pt-3">
      <div className="flex items-center gap-4">
        <Skeleton className="size-16 rounded-full" />
        <div>
          <Skeleton className="h-5 w-44" />
          <Skeleton className="mt-2.5 h-3 w-28" />
        </div>
      </div>
      {some(Math.min(rows, 4)).map(index => (
        <div key={index}>
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-2.5 h-9 w-full" />
        </div>
      ))}
    </div>
  ),
  text: () => (
    <div className="mx-auto max-w-[740px] pt-4">
      <Skeleton className="h-7 w-[60%]" />
      <Skeleton className="mt-4 h-3.5 w-[38%]" />
      <div className="mt-9 space-y-3.5">
        {['w-full', 'w-[94%]', 'w-[97%]', 'w-[62%]', 'w-[90%]', 'w-[96%]', 'w-[44%]'].map(width => (
          <Skeleton key={width} className={cn('h-3.5', width)} />
        ))}
      </div>
    </div>
  )
};

export function Loading({ rows = 6, shape = 'rows', className }: { rows?: number; shape?: Shape; className?: string }) {
  const Content = SHAPES[shape];
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn('animate-in p-5 delay-150 duration-300 fill-mode-backwards fade-in-0', className)}
    >
      <Content rows={rows} />
    </div>
  );
}

/**
 * The frame of Quiz LMS with nothing in it yet. The server sends it along with the page, so it is there before the
 * first script has run.
 */
export const Frame = () => (
  <div role="status" aria-label="Loading" className="flex h-dvh flex-col md:flex-row">
    <div className="hidden w-[206px] shrink-0 flex-col px-2 pt-1 pb-2 md:flex">
      <div className="flex h-12 items-center pl-2">
        <Logo />
      </div>
      <div className="mt-2 space-y-[18px] px-2">
        {['w-20', 'w-24', 'w-16', 'w-[72px]', 'w-20'].map((width, index) => (
          <div key={index} className="flex items-center gap-2.5">
            <Skeleton className="size-4 shrink-0" />
            <Skeleton className={cn('h-3', width)} />
          </div>
        ))}
      </div>
      <div className="mt-auto flex h-9 items-center gap-2.5 px-1.5">
        <Skeleton className="size-6 rounded-full" />
        <Skeleton className="h-3 w-24" />
      </div>
    </div>
    <div className="min-h-0 flex-1 md:py-2 md:pr-2">
      <div className="h-full overflow-hidden md:rounded-lg md:bg-card md:shadow-panel">
        <div className="flex h-14 items-center px-5 md:h-12 md:border-b md:px-4">
          <Skeleton className="h-6 w-32 md:h-3.5 md:w-24" />
          <Skeleton className="ml-auto size-9 rounded-full md:hidden" />
        </div>
        <div className="p-5">
          <Rows rows={8} />
        </div>
      </div>
    </div>
    <div className="grid h-[68px] shrink-0 grid-cols-5 items-start border-t border-input bg-card pt-3 md:hidden">
      {some(5).map(index => (
        <Skeleton key={index} className="mx-auto size-6" />
      ))}
    </div>
  </div>
);
