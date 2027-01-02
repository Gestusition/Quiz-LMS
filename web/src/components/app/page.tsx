import { ChevronLeft, ChevronRight, Info, PanelRight, X } from 'lucide-react';
import { createContext, useContext, useEffect, useState } from 'react';
import { Link } from '@/lib/router';
import { SWAP } from '@/components/app/motion';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useMedia, usePhone } from '@/hooks/use-media';
import { useStored } from '@/hooks/use-stored';
import { useAssistantBeside } from '@/lib/assistant';
import { cn } from '@/lib/utils';

/** Which course and week the page is about, so that the menu can open that course. */
export interface Place {
  courseId?: number;
  weekId?: number;
}
export const PlaceContext = createContext<(place: Place) => void>(() => undefined);
export const TabsContext = createContext<(hidden: boolean) => void>(() => undefined);
export const CrowdedContext = createContext<(crowded: boolean) => void>(() => undefined);
/** For pages with a list of their own next to the content: the menu starts small there. */
export function useCrowded() {
  const set = useContext(CrowdedContext);
  useEffect(() => {
    set(true);
    return () => set(false);
  }, [set]);
}

export interface Crumb {
  label: React.ReactNode;
  to?: string;
  icon?: React.ReactNode;
}

interface PageProps {
  /** For the browser tab and for the top of the page on a phone. */
  title: string;
  /** The path on a wide screen. Without it the title stands there. */
  crumbs?: Crumb[];
  /** Where the arrow on a phone leads. Without it the page is one of the main ones and shows a large title. */
  back?: string;
  note?: React.ReactNode;
  actions?: React.ReactNode;
  toolbar?: React.ReactNode;
  /** With `close`, the panel was opened for a moment, such as for filters. It shows even if the details are hidden. */
  panel?: { title: string; content: React.ReactNode; footer?: React.ReactNode; close?: () => void };
  /** Stands below the content on a phone, where the thumb is. */
  dock?: React.ReactNode;
  /** The page has something of its own at the lower edge of a phone, such as a field to write in. The bar makes room. */
  foot?: boolean;
  place?: Place;
  plain?: boolean;
  children: React.ReactNode;
}

/** The assistant takes the place of the details, unless the screen has room for both. */
function useBeside() {
  const wide = useMedia('(min-width: 1700px)');
  return Boolean(useAssistantBeside()?.open) && !wide;
}

/** Whether the details stand next to the page. On a narrow screen they open in a sheet instead. */
export function usePanelOpen() {
  const narrow = useMedia('(max-width: 1023px)');
  const [wanted] = useStored<boolean>('panel', true);
  const beside = useBeside();
  return wanted && !narrow && !beside;
}

export function Page({
  title,
  crumbs,
  back,
  note,
  actions,
  toolbar,
  panel,
  dock,
  foot,
  place,
  plain,
  children
}: PageProps) {
  const phone = usePhone();
  const narrow = useMedia('(max-width: 1023px)');
  const [stored, setWanted] = useStored<boolean>('panel', true);
  const beside = useBeside();
  const assistant = useAssistantBeside();
  const wanted = stored && !beside;
  const [sheet, setSheet] = useState(false);
  const setPlace = useContext(PlaceContext);
  const hideTabs = useContext(TabsContext);
  const { courseId, weekId } = place ?? {};
  useEffect(() => {
    setPlace({ courseId, weekId });
  }, [setPlace, courseId, weekId]);
  useEffect(() => {
    document.title = `${title} | Quiz LMS`;
  }, [title]);
  useEffect(() => {
    hideTabs(Boolean(dock || foot));
    return () => hideTabs(false);
  }, [hideTabs, dock, foot]);

  const close = panel?.close;
  const open = Boolean(panel) && !narrow && (wanted || Boolean(close));
  const panelButton = panel && !close && (narrow || !wanted) && (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Show ${panel.title.toLowerCase()}`}
      onClick={() => {
        if (narrow) setSheet(true);
        else {
          setWanted(true);
          if (beside) assistant?.setOpen(false);
        }
      }}
    >
      {phone ? <Info /> : <PanelRight />}
    </Button>
  );
  const body = plain ? children : <ScrollArea className={cn('min-h-0 flex-1', SWAP)}>{children}</ScrollArea>;

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <main className="flex min-w-0 flex-1 flex-col md:my-2 md:mr-2 md:overflow-hidden md:rounded-lg md:bg-card md:shadow-panel">
        {phone ? (
          back ? (
            <header className="flex h-[52px] shrink-0 items-center border-b px-1.5">
              <Button variant="ghost" size="icon" asChild>
                <Link to={back} aria-label="Back">
                  <ChevronLeft />
                </Link>
              </Button>
              <div className="min-w-0">
                <h1 className="truncate font-semibold">{title}</h1>
                {note && <div className="truncate text-[12.5px] leading-4 text-muted-foreground">{note}</div>}
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-1">
                {actions}
                {panelButton}
              </div>
            </header>
          ) : (
            <header className="flex h-14 shrink-0 items-center gap-2 pr-2.5 pl-5">
              <h1 className="truncate text-[26px] max-[389px]:text-[22px] max-[359px]:text-[20px] leading-8 font-medium tracking-[-0.03em]">
                {title}
              </h1>
              <div className="ml-auto flex shrink-0 items-center">
                {actions}
                {panelButton}
              </div>
            </header>
          )
        ) : (
          <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
            {crumbs ? (
              <nav aria-label="Path" className="flex min-w-0 items-center gap-2">
                {crumbs.map((crumb, index) => {
                  const last = index === crumbs.length - 1;
                  const content = (
                    <>
                      {crumb.icon}
                      <span className="truncate">{crumb.label}</span>
                    </>
                  );
                  return (
                    <span key={index} className={cn('flex min-w-0 items-center gap-2', last && 'shrink')}>
                      {index > 0 && <ChevronRight aria-hidden className="size-3.5 shrink-0 text-faint" />}
                      {crumb.to && !last ? (
                        <Link
                          to={crumb.to}
                          className="flex min-w-0 items-center gap-2 rounded-sm text-soft transition-colors hover:text-foreground"
                        >
                          {content}
                        </Link>
                      ) : (
                        <span
                          aria-current={last ? 'page' : undefined}
                          className={cn('flex min-w-0 items-center gap-2', last ? 'font-medium' : 'text-soft')}
                        >
                          {content}
                        </span>
                      )}
                    </span>
                  );
                })}
              </nav>
            ) : (
              <h1 className="truncate text-[13.5px] font-semibold">{title}</h1>
            )}
            {note && <span className="shrink-0 text-muted-foreground">{note}</span>}
            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              {actions}
              {panelButton}
            </div>
          </header>
        )}
        {toolbar && <div className="flex min-h-11 shrink-0 items-center gap-2 px-4 py-1.5">{toolbar}</div>}
        {body}
        {dock && phone && (
          <div className="flex shrink-0 items-center gap-2.5 border-t bg-card px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {dock}
          </div>
        )}
      </main>

      {panel && !narrow && (
        <aside
          aria-label={panel.title}
          aria-hidden={!open}
          inert={!open}
          className={cn(
            'overflow-hidden transition-[width,opacity] duration-300 ease-panel motion-reduce:transition-none',
            open ? 'w-[252px] opacity-100' : 'w-0 opacity-0'
          )}
        >
          <div className="flex h-full w-[252px] flex-col pt-2 pr-3.5 pl-1.5">
            <div className="flex h-12 shrink-0 items-center border-b border-dashed border-input">
              <h2 className="relative flex h-full items-center font-medium">
                {panel.title}
                <i className="absolute inset-x-0 -bottom-px h-[2px] rounded-full bg-brand" />
              </h2>
              <Button
                variant="ghost"
                size="icon"
                className="-mr-1 ml-auto"
                aria-label={`Hide ${panel.title.toLowerCase()}`}
                onClick={() => (close ? close() : setWanted(false))}
              >
                {close ? <X /> : <PanelRight />}
              </Button>
            </div>
            <ScrollArea className="-mr-3 min-h-0 flex-1 pr-3">
              <div
                key={panel.title}
                className="animate-in py-3.5 duration-200 ease-panel fade-in-0 slide-in-from-right-2 motion-reduce:animate-none"
              >
                {panel.content}
              </div>
            </ScrollArea>
            {panel.footer && <div className="shrink-0 pt-2 pb-4">{panel.footer}</div>}
          </div>
        </aside>
      )}
      {panel && narrow && (
        <Sheet
          open={sheet || Boolean(close)}
          onOpenChange={next => {
            setSheet(next);
            if (!next) close?.();
          }}
        >
          <SheetContent
            side={phone ? 'bottom' : 'right'}
            showCloseButton={false}
            aria-describedby={undefined}
            className="gap-0 data-[side=bottom]:max-h-[86dvh] data-[side=bottom]:rounded-t-[18px] data-[side=right]:w-[320px]"
          >
            {phone && <i aria-hidden className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-thumb" />}
            <div className="flex h-[52px] shrink-0 items-center pr-2.5 pl-5">
              <SheetTitle className="text-[18px] font-semibold">{panel.title}</SheetTitle>
              <Button
                variant="ghost"
                size="icon"
                className="ml-auto"
                aria-label="Close"
                onClick={() => {
                  setSheet(false);
                  close?.();
                }}
              >
                <X />
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">{panel.content}</div>
            {panel.footer && !dock && (
              <div className="shrink-0 border-t px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
                {panel.footer}
              </div>
            )}
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}

/** Name and value pairs of a details panel. */
export const Facts = ({
  items
}: {
  items: ([name: string, value: React.ReactNode] | null | false | '' | undefined)[];
}) => (
  <dl className="max-md:divide-y">
    {items
      .filter(item => Boolean(item))
      .map(item => {
        const [name, value] = item as [string, React.ReactNode];
        return (
          <div key={name} className="flex min-h-11 items-center md:min-h-[29px]">
            <dt className="w-[116px] shrink-0 text-muted-foreground md:w-[82px]">{name}</dt>
            <dd className="flex min-w-0 items-center gap-2 break-words">{value}</dd>
          </div>
        );
      })}
  </dl>
);

export const PanelSection = ({
  title,
  count,
  children
}: {
  title: string;
  count?: number;
  children: React.ReactNode;
}) => (
  <section className="mt-4 border-t pt-3">
    <h3 className="mb-1 font-semibold">
      {title}
      {count !== undefined && <span className="ml-2 font-normal text-muted-foreground">{count}</span>}
    </h3>
    {children}
  </section>
);

/** The head of a group in a list. The red mark stands for now. */
export const GroupHead = ({
  title,
  count,
  aside,
  now
}: {
  title: string;
  count?: number;
  aside?: React.ReactNode;
  now?: boolean;
}) => (
  <div className="relative mx-5 mt-2.5 flex h-10 items-center gap-2 border-t border-input md:h-9">
    {now && <i aria-hidden className="absolute -top-px left-0 h-[1.5px] w-6 bg-now" />}
    <h2 className="font-medium">{title}</h2>
    {count !== undefined && <span className="text-muted-foreground">{count}</span>}
    {aside && <span className="ml-auto text-muted-foreground">{aside}</span>}
  </div>
);
