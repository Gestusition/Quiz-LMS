import { Copy, Download, Printer } from 'lucide-react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { downloadCsv } from '@/lib/csv';
import { moment } from '@/lib/time';
import type { SignInCodes } from '@/lib/types';

/** Shown in two halves, which are easier to read aloud. The dash may be typed or left out. */
const halves = (code: string) => `${code.slice(0, 5)}-${code.slice(5)}`;

const Slip = ({ person }: { person: SignInCodes['codes'][number] }) => (
  <li className="break-inside-avoid rounded-lg px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--input)] print:border print:shadow-none">
    <p className="flex gap-2">
      <span className="truncate font-medium">{person.name}</span>
      <span className="ml-auto text-muted-foreground">{person.year ? `${person.year}${person.section}` : ''}</span>
    </p>
    <p className="mt-1 font-mono text-[19px] leading-6 font-medium">{halves(person.code)}</p>
    <p className="text-[13px] text-muted-foreground md:text-xs">Sign in with {person.number} and this code.</p>
  </li>
);

/** Codes are shown once. For a whole class they come as slips to cut out. */
export function CodesDialog({ made, onClose }: { made: SignInCodes; onClose: () => void }) {
  const one = made.codes.length === 1 ? made.codes[0]! : null;
  useEffect(() => {
    // While this is open, printing means the slips and not the page behind them.
    const root = document.getElementById('root');
    root?.classList.add('print:hidden');
    return () => root?.classList.remove('print:hidden');
  }, []);
  return (
    <>
      {createPortal(
        <ul className="hidden grid-cols-3 gap-3 bg-white p-2 text-black print:grid">
          {made.codes.map(person => (
            <Slip key={person.id} person={person} />
          ))}
        </ul>,
        document.body
      )}
      <Dialog
        open
        onOpenChange={next => {
          if (!next) onClose();
        }}
      >
        <DialogContent className="max-h-[86dvh] grid-rows-[auto_auto_1fr_auto] gap-3 sm:max-w-2xl">
          <DialogTitle className="text-[17px] font-semibold">
            {one ? `A code for ${one.name}` : `${made.codes.length} codes`}
          </DialogTitle>
          <DialogDescription>
            Each works once, until {moment(made.expiresAt)}. Nobody can see them again after you close this.
          </DialogDescription>
          {one ? (
            <p className="my-5 text-center font-mono text-[34px] leading-none font-medium tracking-[0.06em] md:text-[46px]">
              {halves(one.code)}
            </p>
          ) : (
            <ul className="-mx-1 grid gap-2 overflow-y-auto px-1 py-1 sm:grid-cols-2">
              {made.codes.map(person => (
                <Slip key={person.id} person={person} />
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            {one ? (
              <Button
                className="md:h-9"
                onClick={() =>
                  navigator.clipboard.writeText(halves(one.code)).then(
                    () => toast('Copied.'),
                    () => toast.error('The browser did not allow copying.')
                  )
                }
              >
                <Copy />
                Copy
              </Button>
            ) : (
              <Button className="md:h-9" onClick={() => print()}>
                <Printer />
                Print
              </Button>
            )}
            {!one && (
              <Button
                variant="secondary"
                className="md:h-9"
                onClick={() =>
                  downloadCsv('Sign-in codes', [
                    ['Number', 'Name', 'Code'],
                    ...made.codes.map(person => [person.number, person.name, halves(person.code)])
                  ])
                }
              >
                <Download />
                Export
              </Button>
            )}
            <Button variant="ghost" className="ml-auto md:h-9" onClick={onClose}>
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
