import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { IMPORT_COLUMNS, type ImportKind } from '../../../../shared/import';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { api, messageOf, refresh } from '@/lib/api';
import { ago } from '@/lib/time';
import type { ImportDetail, ImportList } from '@/lib/types';
import { Failed, Loading } from './state';

const NOUN: Record<string, string> = {
  people: 'People',
  courses: 'Courses',
  members: 'Course members',
  questions: 'Questions'
};
const rowsLeft = (count: number) => `${count} ${count === 1 ? 'row' : 'rows'} left out`;

function Left({
  id,
  onClose,
  onCorrect
}: {
  id: number;
  onClose: () => void;
  onCorrect: (table: ImportDetail) => void;
}) {
  const { data, error, refetch } = useQuery<ImportDetail>({ queryKey: [`/imports/${id}`] });
  const done = useMutation({
    mutationFn: () => api.post(`/imports/${id}/done`),
    onSuccess: () => {
      void refresh('/imports');
      onClose();
    },
    onError: problem => toast.error(messageOf(problem))
  });
  const columns = IMPORT_COLUMNS[data?.kind as ImportKind] ?? [];
  const labels = Object.fromEntries(columns.map(column => [column.key, column.label]));
  return (
    <Dialog
      open
      onOpenChange={next => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="grid-cols-[minmax(0,1fr)] gap-3">
        <DialogTitle className="truncate pr-8 text-[17px] font-semibold">
          {data ? data.fileName || NOUN[data.kind] : 'Table'}
        </DialogTitle>
        <DialogDescription>
          {data
            ? `${data.added} new, ${data.changed} changed, ${data.same} known already, ${rowsLeft(data.left.length)}.`
            : 'One moment.'}
        </DialogDescription>
        {error ? (
          <Failed error={error} retry={refetch} />
        ) : !data ? (
          <Loading className="p-0" />
        ) : (
          data.left.length > 0 && (
            <>
              <ul className="max-h-[46dvh] overflow-y-auto border-y">
                {data.left.map(row => (
                  <li key={row.row} className="border-b py-2 last:border-0">
                    <p className="truncate">
                      <span className="mr-2 font-mono text-xs text-muted-foreground">{row.row}</span>
                      {columns
                        .map(column => row.cells[column.key])
                        .filter(Boolean)
                        .join(', ') || 'An empty row'}
                    </p>
                    {Object.entries(row.problems).map(([key, text]) => (
                      <p key={key} className="text-destructive">
                        {labels[key] ? `${labels[key]}: ` : ''}
                        {text}
                      </p>
                    ))}
                  </li>
                ))}
              </ul>
              <div className="flex justify-end gap-1.5">
                <Button variant="secondary" disabled={done.isPending} onClick={() => done.mutate()}>
                  Forget them
                </Button>
                <Button
                  onClick={() => {
                    onCorrect(data);
                    onClose();
                  }}
                >
                  Correct them
                </Button>
              </div>
            </>
          )
        )}
      </DialogContent>
    </Dialog>
  );
}

/** The tables that were read in before. Rows that were left out can be corrected from here. */
export function Imports({ onCorrect }: { onCorrect: (table: ImportDetail) => void }) {
  const { data } = useQuery<ImportList>({ queryKey: ['/imports'] });
  const [open, setOpen] = useState<number | null>(null);
  if (!data) return null;
  if (!data.length) return <p className="text-muted-foreground">None yet.</p>;
  return (
    <>
      <ul className="-mx-2">
        {data.map(row => (
          <li key={row.id}>
            <button
              type="button"
              onClick={() => setOpen(row.id)}
              className="w-full rounded-md px-2 py-1.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex gap-2">
                <span className="min-w-0 flex-1 truncate">{row.fileName || NOUN[row.kind]}</span>
                <span className="shrink-0 text-muted-foreground">{ago(row.createdAt)}</span>
              </span>
              <span className="block truncate text-[13px] text-muted-foreground md:text-xs">
                {row.left > 0 ? (
                  <span className="text-destructive">{rowsLeft(row.left)}</span>
                ) : (
                  `${row.added} new, ${row.changed} changed`
                )}
                {row.by && `, ${row.by}`}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {open !== null && <Left id={open} onClose={() => setOpen(null)} onCorrect={onCorrect} />}
    </>
  );
}
