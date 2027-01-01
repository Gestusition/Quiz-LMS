'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowRight, EyeOff, FileInput, KeyRound, TriangleAlert, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from '@/lib/router';
import { toast } from 'sonner';
import { CodesDialog } from '@/components/app/codes';
import { Avatar, CourseIcon, Ring } from '@/components/app/glyphs';
import { Facts, GroupHead, Page, PanelSection } from '@/components/app/page';
import { AccountButton } from '@/components/app/shell';
import { Failed, Loading } from '@/components/app/state';
import { Button } from '@/components/ui/button';
import { api, messageOf, refresh } from '@/lib/api';
import { ago, due, readDay, shortDay, weekday } from '@/lib/time';
import type { ActivityPage, Overview, SignInCodes } from '@/lib/types';
import { cn } from '@/lib/utils';
import { sentence } from './activity';

const fail = (error: unknown) => {
  toast.error(messageOf(error));
};
const ROLE = {
  student: ['student', 'students'],
  teacher: ['teacher', 'teachers'],
  admin: ['admin', 'admins']
} as const;

/** What was handed in on each day, quizzes below and worksheets on top. The day under the pointer is written out. */
function Days({ days }: { days: Overview['days'] }) {
  const [at, setAt] = useState<number | null>(null);
  const most = Math.max(4, ...days.map(day => day.quizzes + day.sheets));
  const total = days.reduce((sum, day) => sum + day.quizzes + day.sheets, 0);
  const day = at === null ? null : days[at]!;
  return (
    <section className="mx-5 mt-4">
      <p className="flex min-h-9 flex-wrap items-baseline gap-x-2">
        <span className="text-[30px] leading-9 font-semibold tracking-[-0.03em]">
          {day ? day.quizzes + day.sheets : total}
        </span>
        <span className="text-muted-foreground">
          {day
            ? `handed in on ${weekday(readDay(day.day))} ${shortDay(readDay(day.day))}`
            : 'handed in during the last four weeks'}
        </span>
        <span className="flex items-center gap-3 text-muted-foreground max-md:w-full md:ml-auto">
          <span className="flex items-center gap-1.5">
            <i className="size-2 rounded-[2px] bg-brand" />
            Quizzes{day && ` ${day.quizzes}`}
          </span>
          <span className="flex items-center gap-1.5">
            <i className="size-2 rounded-[2px] bg-foreground/70" />
            Worksheets{day && ` ${day.sheets}`}
          </span>
        </span>
      </p>
      <div className="mt-2 flex h-28 items-stretch border-b border-input" onPointerLeave={() => setAt(null)}>
        {days.map((row, index) => (
          <button
            key={row.day}
            tabIndex={-1}
            aria-label={`${shortDay(readDay(row.day))}: ${row.quizzes} quizzes, ${row.sheets} worksheets`}
            onPointerEnter={() => setAt(index)}
            onClick={() => setAt(index)}
            className={cn(
              'flex flex-1 flex-col justify-end gap-[2px] px-[2px] outline-none md:px-[3px]',
              at === index && 'bg-muted'
            )}
          >
            {row.sheets > 0 && (
              <i
                className="w-full rounded-t-[3px] bg-foreground/70"
                style={{ height: `${(row.sheets / most) * 100}%` }}
              />
            )}
            {row.quizzes > 0 && (
              <i
                className={cn('w-full bg-brand', !row.sheets && 'rounded-t-[3px]')}
                style={{ height: `${(row.quizzes / most) * 100}%` }}
              />
            )}
          </button>
        ))}
      </div>
      <p aria-hidden className="mt-1 flex justify-between text-xs text-muted-foreground">
        <span>{shortDay(readDay(days[0]!.day))}</span>
        <span>Today</span>
      </p>
    </section>
  );
}

export function OverviewPage() {
  const { data, error, refetch } = useQuery<Overview>({ queryKey: ['/overview'], refetchInterval: 30_000 });
  const { data: log } = useQuery<ActivityPage>({ queryKey: ['/activity?'] });
  const [codes, setCodes] = useState<SignInCodes | null>(null);
  const [hidden, setHidden] = useState(false);
  const code = useMutation({
    mutationFn: (id: number) => api.post<SignInCodes>('/people/codes', { ids: [id], days: 1 }),
    onSuccess: made => {
      setCodes(made);
      void refresh('/overview', '/inbox', '/people');
    },
    onError: fail
  });
  const ignore = useMutation({
    mutationFn: (body: { key: string; ignore: boolean }) => api.post('/overview/ignore', body),
    onSuccess: () => refresh('/overview'),
    onError: fail
  });
  if (error)
    return (
      <Page title="Overview">
        <Failed error={error} retry={refetch} />
      </Page>
    );
  if (!data)
    return (
      <Page title="Overview">
        <Loading rows={10} />
      </Page>
    );
  const marks = data.attendance.reduce((sum, row) => sum + row.count, 0);
  const finding = (row: Overview['findings'][number], out: boolean) => (
    <div
      key={row.key}
      className="group relative mx-2 flex min-h-[60px] items-center gap-3.5 rounded-md px-3 py-1.5 hover:bg-muted md:min-h-[41px] md:gap-3"
    >
      <TriangleAlert
        aria-label={row.level === 'wrong' ? 'Wrong' : 'Worth a look'}
        className={cn('size-[18px] shrink-0 md:size-[15px]', row.level === 'wrong' ? 'text-destructive' : 'text-warn')}
      />
      <div className="min-w-0 flex-1 md:flex md:gap-3">
        <Link
          to={row.to}
          className="block shrink-0 font-medium outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          {row.title}
        </Link>
        <span className="block text-[13px] text-muted-foreground md:truncate md:text-ui">{row.detail}</span>
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="relative z-10 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
        title={out ? 'Show it again' : 'This is fine, hide it'}
        aria-label={out ? `Show again: ${row.title}` : `Hide: ${row.title}`}
        onClick={() => ignore.mutate({ key: row.key, ignore: !out })}
      >
        {out ? <Undo2 /> : <EyeOff />}
      </Button>
    </div>
  );
  return (
    <Page
      title="Overview"
      note={<span className="max-md:hidden">{data.term?.name}</span>}
      actions={
        <>
          <Button variant="secondary" asChild className="max-md:hidden">
            <Link to="/import">
              <FileInput />
              Read in a table
            </Link>
          </Button>
          <AccountButton />
        </>
      }
      panel={{
        title: 'School',
        content: (
          <>
            {(['student', 'teacher', 'admin'] as const).map(role => {
              const row = data.people.find(item => item.role === role);
              return (
                <Link
                  key={role}
                  to={`/people?role=${role}`}
                  className="-mx-2 flex min-h-12 items-baseline gap-2 rounded-md px-2 py-2 hover:bg-accent/60"
                >
                  <span className="text-[22px] leading-7 font-semibold tracking-[-0.03em]">{row?.total ?? 0}</span>
                  <span className="text-soft">{ROLE[role][row?.total === 1 ? 0 : 1]}</span>
                  <span className="ml-auto text-muted-foreground">{row?.week ?? 0} this week</span>
                </Link>
              );
            })}
            {data.term && (
              <PanelSection title={data.term.name}>
                <p className="text-muted-foreground">
                  {shortDay(readDay(data.term.startsOn))} to {shortDay(readDay(data.term.endsOn))}, {data.term.courses}{' '}
                  {data.term.courses === 1 ? 'course' : 'courses'}
                </p>
              </PanelSection>
            )}
            {marks > 0 && (
              <PanelSection title="Attendance">
                <Facts
                  items={(
                    [
                      ['present', 'Here'],
                      ['late', 'Late'],
                      ['excused', 'Excused'],
                      ['absent', 'Absent']
                    ] as const
                  ).map(([status, label]) => {
                    const number = data.attendance.find(row => row.status === status)?.count ?? 0;
                    return [label, `${number}, ${Math.round((number / marks) * 100)}%`];
                  })}
                />
              </PanelSection>
            )}
            {log && log.items.length > 0 && (
              <PanelSection title="Lately">
                {log.items.slice(0, 7).map(row => (
                  <p key={row.id} className="flex gap-2 py-1 leading-5">
                    <span className="min-w-0 flex-1 text-muted-foreground">
                      <span className="text-foreground">{row.actor ?? 'Somebody who left'}</span> {sentence(row)}
                    </span>
                    <span className="text-muted-foreground">{ago(row.at)}</span>
                  </p>
                ))}
                <Link
                  to="/activity"
                  className="mt-1 flex min-h-9 items-center gap-1.5 font-medium text-soft hover:text-foreground"
                >
                  Everything
                  <ArrowRight className="size-3.5" />
                </Link>
              </PanelSection>
            )}
          </>
        )
      }}
    >
      <div className="pb-8">
        <Days days={data.days} />
        {data.help.length > 0 && (
          <>
            <GroupHead title="Cannot sign in" count={data.help.length} now />
            {data.help.map(row => (
              <div
                key={row.id}
                className="relative mx-2 flex min-h-[60px] items-center gap-3 rounded-md px-3 hover:bg-muted md:min-h-[41px]"
              >
                <Avatar name={row.name} picture={row.picture} className="md:size-5 md:text-[8.5px]" />
                <Link
                  to={`/inbox/${row.id}`}
                  className="truncate font-medium outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
                >
                  {row.name}
                </Link>
                <span className="truncate text-muted-foreground max-md:hidden">
                  {row.number}
                  {row.year && `, ${row.year}${row.section}`}
                </span>
                <span className="ml-auto text-muted-foreground">{ago(row.lastAt)}</span>
                <Button
                  variant="secondary"
                  className="relative z-10"
                  disabled={code.isPending}
                  onClick={() => code.mutate(row.personId!)}
                >
                  <KeyRound />
                  Code
                </Button>
              </div>
            ))}
          </>
        )}
        {data.running.length > 0 && (
          <>
            <GroupHead title="Running now" count={data.running.length} />
            {data.running.map(quiz => (
              <div
                key={quiz.id}
                className="relative mx-2 flex min-h-[60px] items-center gap-3 rounded-md px-3 hover:bg-muted md:min-h-[41px]"
              >
                <Ring state="half" label="Running" />
                <Link
                  to={`/work/${quiz.id}/live`}
                  className="truncate font-medium outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
                >
                  {quiz.title}
                </Link>
                <span className="flex items-center gap-1.5 truncate text-muted-foreground max-md:hidden">
                  <CourseIcon course={quiz} className="size-3.5" />
                  {quiz.course}
                </span>
                <span className="ml-auto shrink-0 text-muted-foreground">
                  {quiz.writing} writing
                  {quiz.closesAt && <span className="max-md:hidden">, closes {due(quiz.closesAt)}</span>}
                </span>
              </div>
            ))}
          </>
        )}
        <GroupHead
          title="Worth a look"
          count={data.findings.length}
          aside={
            data.ignored.length > 0 && (
              <Button variant="ghost" className="-mr-4 md:-mr-3.5" onClick={() => setHidden(!hidden)}>
                {hidden ? 'Hide' : 'Show'} {data.ignored.length} hidden
              </Button>
            )
          }
        />
        {data.findings.length ? (
          data.findings.map(row => finding(row, false))
        ) : (
          <p className="flex h-12 items-center gap-3 px-5 text-muted-foreground">
            <Ring state="ok" />
            Everything is in order.
          </p>
        )}
        {hidden && <div className="opacity-60">{data.ignored.map(row => finding(row, true))}</div>}
      </div>
      {codes && <CodesDialog made={codes} onClose={() => setCodes(null)} />}
    </Page>
  );
}
