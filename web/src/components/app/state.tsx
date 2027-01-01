import { ApiError, messageOf } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export const Loading = ({ rows = 6, className }: { rows?: number; className?: string }) => (
  <div role="status" aria-label="Loading" className={cn('space-y-3 p-5', className)}>
    {Array.from({ length: rows }, (_, index) => (
      <Skeleton key={index} className="h-7 rounded-md" style={{ width: `${92 - ((index * 17) % 40)}%` }} />
    ))}
  </div>
);

export const Empty = ({
  title,
  children,
  action
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) => (
  <div className="mx-auto grid max-w-sm justify-items-center gap-1.5 px-6 py-16 text-center">
    <p className="font-medium">{title}</p>
    {children && <p className="text-muted-foreground">{children}</p>}
    {action && <div className="mt-3">{action}</div>}
  </div>
);

export const Failed = ({ error, retry }: { error: unknown; retry?: () => void }) => (
  <Empty
    title={error instanceof ApiError && error.status === 404 ? 'This is not here' : 'This did not load'}
    action={
      retry && (
        <Button variant="secondary" onClick={retry}>
          Try again
        </Button>
      )
    }
  >
    {messageOf(error)}
  </Empty>
);
