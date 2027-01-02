'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { ClipboardPaste, Download, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from '@/lib/router';
import { toast } from 'sonner';
import {
  IMPORT_COLUMNS,
  IMPORT_KINDS,
  matchColumns,
  readTable,
  type ImportKind,
  type ImportResult,
  type ImportRow
} from '../../../shared/import';
import { Choice } from '@/components/app/controls';
import { usePhone } from '@/hooks/use-media';
import { useMod } from '@/lib/keys';
import { Imports } from '@/components/app/imports';
import { Pills } from '@/components/app/field';
import { Facts, Page, PanelSection } from '@/components/app/page';
import { Button } from '@/components/ui/button';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { api, messageOf, refresh } from '@/lib/api';
import { downloadCsv } from '@/lib/csv';
import { useUser } from '@/lib/session';
import type { CourseList, School, ImportDetail } from '@/lib/types';
import { cn } from '@/lib/utils';

const LABEL: Record<ImportKind, string> = {
  people: 'People',
  courses: 'Courses',
  members: 'Course members',
  questions: 'Questions'
};
const TEXT: Record<ImportKind, string> = {
  people:
    'Somebody whose number is known already is brought up to date. New people get no password: choose them under People and make codes.',
  courses: 'A course whose code is known in this term is brought up to date. Separate several teachers with commas.',
  members: 'Numbers or emails, one in each row. People who are in the course already stay as they are.',
  questions:
    'The kind follows from the cells: A to F with a letter as the right answer, a number, a text, true or false. Without a right answer it is an essay.'
};
const DOES = {
  add: ['New', 'text-ok'],
  change: ['Changes', 'text-foreground'],
  same: ['Known', 'text-muted-foreground'],
  wrong: ['Wrong', 'text-destructive']
} as const;
const SHOWN = 200;

/** Spreadsheets in Turkey save files as Windows-1254. Anything that is not clean UTF-8 is read as that. */
const decode = (bytes: ArrayBuffer) => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1254').decode(bytes);
  }
};

export function ImportPage() {
  const mod = useMod();
  const phone = usePhone();
  const user = useUser();
  const [params, setParams] = useSearchParams();
  const kinds = user.role === 'admin' ? IMPORT_KINDS : (['members', 'questions'] as const);
  const kind = kinds.find(item => item === params.get('kind')) ?? kinds[0]!;
  const fixed = Number(params.get('course')) || null;
  const [courseId, setCourseId] = useState<number | null>(fixed);
  const [termId, setTermId] = useState<number | null>(null);
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [fileName, setFileName] = useState('');
  const [columns, setColumns] = useState<(string | null)[]>([]);
  const [cells, setCells] = useState<string[][]>([]);
  const [onlyWrong, setOnlyWrong] = useState(false);
  const [over, setOver] = useState(false);
  /** The earlier table whose left rows are on the screen. */
  const [from, setFrom] = useState<number | null>(null);
  const { data: courses = [] } = useQuery<CourseList>({ queryKey: ['/courses'] });
  const { data: school } = useQuery<School>({ queryKey: ['/school'] });
  const term = termId ?? school?.terms.find(row => row.current)?.id ?? null;
  const mine = courses.filter(course => user.role === 'admin' || course.role === 'teacher');
  const known = IMPORT_COLUMNS[kind];

  const take = (text: string, name = '') => {
    const table = readTable(text);
    if (!table.length) {
      toast.error('There is no table in this.');
      return;
    }
    const match = matchColumns(kind, table);
    const body = match.hasHead ? table.slice(1) : table;
    if (!body.length) {
      toast.error('There is only a first row with names.');
      return;
    }
    if (body.length > 5000) {
      toast.error('Read in at most 5000 rows at once.');
      return;
    }
    setFrom(null);
    setFileName(name);
    setColumns(match.columns);
    setCells(body);
    setOnlyWrong(false);
  };
  const correct = (table: ImportDetail) => {
    const keys = IMPORT_COLUMNS[table.kind as ImportKind]
      .map(column => column.key)
      .filter(key => table.left.some(row => row.cells[key] !== undefined || row.problems[key]));
    setParams(
      old => {
        const next = new URLSearchParams(old);
        next.set('kind', table.kind);
        return next;
      },
      { replace: true }
    );
    setCourseId(table.courseId);
    setFileName(table.fileName);
    setColumns(keys);
    setCells(table.left.map(row => keys.map(key => row.cells[key] ?? '')));
    setOnlyWrong(false);
    setFrom(table.id);
  };
  const takeFile = (file: File | undefined) => {
    if (!file) return;
    if (/\.xlsx?$/i.test(file.name)) {
      toast.error('Copy the cells in the spreadsheet and paste them here, or save it as CSV.');
      return;
    }
    void file.arrayBuffer().then(bytes => take(decode(bytes), file.name));
  };
  const rows = useMemo<ImportRow[]>(
    () =>
      cells.map(row =>
        Object.fromEntries(columns.flatMap((column, index) => (column ? [[column, row[index] ?? '']] : [])))
      ),
    [cells, columns]
  );
  const send = (check: boolean, skipWrong = false) =>
    api.post<ImportResult>('/import', {
      skipWrong,
      from,
      kind,
      rows,
      check,
      role,
      fileName,
      courseId: kind === 'questions' || kind === 'members' ? courseId : null,
      termId: kind === 'questions' ? null : term
    });
  const ready = rows.length > 0 && columns.some(Boolean) && (kind !== 'questions' || courseId !== null);
  const check = useMutation({ mutationFn: () => send(true) });
  const { mutate: runCheck, reset } = check;
  // Every change is checked again after a short pause, so the table always says what would happen.
  useEffect(() => {
    if (!ready) {
      reset();
      return;
    }
    const timer = setTimeout(() => runCheck(), 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, role, courseId, term, kind, ready]);
  const save = useMutation({
    mutationFn: (skipWrong: boolean) => send(false, skipWrong),
    onSuccess: result => {
      if (!result.written) {
        runCheck();
        return;
      }
      const count = (does: string) => result.rows.filter(row => row.does === does).length;
      toast.success(
        `${count('add')} new, ${count('change')} changed, ${count('same')} known already.${count('wrong') ? ` ${count('wrong')} left out, see Earlier tables.` : ''}`
      );
      setFrom(null);
      setCells([]);
      reset();
      void refresh('/imports', '/people', '/courses', '/school', '/overview', '/activity');
    },
    onError: error => toast.error(messageOf(error))
  });
  const result = check.data?.rows.length === rows.length ? check.data.rows : undefined;
  const count = (does: keyof typeof DOES) => result?.filter(row => row.does === does).length ?? 0;
  const wrong = count('wrong');
  const visible = cells.map((_, index) => index).filter(index => !onlyWrong || result?.[index]?.does === 'wrong');

  // Pasting works anywhere on the page, as long as nobody is in a field.
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea')) return;
      const text = event.clipboardData?.getData('text/plain');
      if (text?.trim()) {
        event.preventDefault();
        take(text);
      }
    };
    addEventListener('paste', onPaste);
    return () => removeEventListener('paste', onPaste);
  });

  const where = (
    <div className="space-y-3">
      {kind === 'people' && (
        <Choice
          label="Role"
          value={role}
          onChange={setRole}
          items={[
            { value: 'student', label: 'Without a role: student' },
            { value: 'teacher', label: 'Without a role: teacher' }
          ]}
        />
      )}
      {(kind === 'questions' || kind === 'members') && (
        <Choice
          label="Course"
          value={courseId}
          onChange={setCourseId}
          items={[
            ...(kind === 'questions'
              ? [{ value: null, label: 'Choose a course' }]
              : user.role === 'admin'
                ? [{ value: null, label: 'Course stands in the table' }]
                : [{ value: null, label: 'Choose a course' }]),
            ...mine.map(course => ({ value: course.id as number | null, label: course.title }))
          ]}
        />
      )}
      {(kind === 'courses' || (kind === 'members' && courseId === null)) && school && (
        <Choice
          label="Term"
          value={term}
          onChange={setTermId}
          items={school.terms.map(row => ({ value: row.id as number | null, label: row.name }))}
        />
      )}
    </div>
  );
  return (
    <Page
      title="Read in a table"
      back={fixed ? `/courses/${fixed}` : user.role === 'admin' ? '/people' : '/courses'}
      crumbs={[
        user.role === 'admin' && !fixed
          ? { label: 'People', to: '/people' }
          : {
              label: courses.find(course => course.id === fixed)?.title ?? 'Courses',
              to: fixed ? `/courses/${fixed}` : '/courses'
            },
        { label: 'Read in a table' }
      ]}
      place={{ courseId: fixed ?? undefined }}
      actions={
        cells.length > 0 && (
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setCells([]);
                reset();
              }}
            >
              Start again
            </Button>
            <Button
              disabled={!result || save.isPending || count('add') + count('change') === 0}
              onClick={() => save.mutate(wrong > 0)}
            >
              {save.isPending ? 'Reading in' : wrong > 0 ? `Read in without the ${wrong} wrong` : 'Read in'}
            </Button>
          </>
        )
      }
      toolbar={
        <Pills
          label="What"
          value={kind}
          onChange={next => {
            setParams(
              old => {
                const query = new URLSearchParams(old);
                query.set('kind', next);
                return query;
              },
              { replace: true }
            );
            setCells([]);
            reset();
          }}
          items={kinds.map(value => ({ value, label: LABEL[value] }))}
        />
      }
      panel={{
        title: 'Table',
        content: (
          <>
            {where}
            <p className="mt-4 text-muted-foreground">{TEXT[kind]}</p>
            {result && (
              <div className="mt-4">
                <Facts
                  items={[
                    ['Rows', rows.length],
                    ['New', count('add')],
                    ['Changes', count('change')],
                    ['Known', count('same')],
                    [
                      'Wrong',
                      <span key="w" className={cn(wrong > 0 && 'font-medium text-destructive')}>
                        {wrong}
                      </span>
                    ]
                  ]}
                />
                {wrong > 0 && (
                  <Button
                    variant="secondary"
                    className="mt-2"
                    aria-pressed={onlyWrong}
                    onClick={() => setOnlyWrong(!onlyWrong)}
                  >
                    {onlyWrong ? 'Show every row' : 'Show only the wrong rows'}
                  </Button>
                )}
              </div>
            )}
            <PanelSection title="Columns">
              <ul>
                {known.map(column => (
                  <li
                    key={column.key}
                    className={cn(
                      'flex min-h-9 items-center gap-2 md:min-h-7',
                      cells.length > 0 && !columns.includes(column.key) && 'text-muted-foreground'
                    )}
                  >
                    {column.label}
                    {column.required && <span className="text-destructive">*</span>}
                    <span className="ml-auto truncate text-muted-foreground">{column.example}</span>
                  </li>
                ))}
              </ul>
              <Button
                variant="ghost"
                className="mt-1 -ml-4 md:-ml-3.5"
                onClick={() =>
                  downloadCsv(`${LABEL[kind]} example`, [
                    known.map(column => column.label),
                    known.map(column => column.example)
                  ])
                }
              >
                <Download />
                Example
              </Button>
            </PanelSection>
            <PanelSection title="Earlier tables">
              <Imports onCorrect={correct} />
            </PanelSection>
          </>
        )
      }}
    >
      {!cells.length ? (
        <div className="p-5 md:p-8">
          <label
            onDragOver={event => {
              event.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={event => {
              event.preventDefault();
              setOver(false);
              takeFile(event.dataTransfer.files[0]);
            }}
            className={cn(
              'grid min-h-[300px] cursor-pointer place-items-center rounded-xl border border-dashed border-thumb p-8 text-center transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring',
              over ? 'border-foreground bg-accent' : 'hover:bg-muted/60'
            )}
          >
            <span>
              <ClipboardPaste
                aria-hidden
                strokeWidth={1.5}
                className={cn(
                  'mx-auto size-8 text-muted-foreground transition-transform duration-300 ease-spring',
                  over && '-translate-y-1 scale-110'
                )}
              />
              <b className="mt-3 block text-[17px] font-medium">
                {phone ? 'Choose a CSV file' : 'Copy the cells from your spreadsheet and paste them here'}
              </b>
              <span className="mt-1 block text-muted-foreground">
                {phone ? (
                  'Or paste the cells of a spreadsheet below.'
                ) : (
                  <>
                    With <kbd className="font-sans font-medium text-foreground">{mod} V</kbd>, or choose a CSV file.
                  </>
                )}{' '}
                You see everything before it is saved.
              </span>
            </span>
            <input
              type="file"
              accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values"
              className="sr-only"
              onChange={event => {
                takeFile(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
          </label>
          <div className="mt-5 lg:hidden">{where}</div>
          <textarea
            aria-label="Paste the table here"
            placeholder="Paste the cells here"
            className="mt-5 h-24 w-full rounded-md bg-card p-3 text-base shadow-[inset_0_0_0_1px_var(--input)] outline-none md:hidden"
            onChange={event => {
              if (event.target.value.includes('\n')) {
                take(event.target.value);
                event.target.value = '';
              }
            }}
          />
        </div>
      ) : (
        <ScrollArea className="w-full">
          <table className="w-full border-separate border-spacing-0 pb-4 text-left">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 w-10 bg-background md:bg-card" />
                <th className="min-w-20 px-2 font-normal text-muted-foreground">{check.isPending ? 'Checking' : ''}</th>
                {columns.map((column, index) => (
                  <th key={index} className="min-w-36 px-1 pt-2 pb-2 font-normal">
                    <Choice
                      label={`Column ${index + 1}`}
                      value={column}
                      onChange={next =>
                        setColumns(
                          columns.map((old, at) => (at === index ? next : old === next && next !== null ? null : old))
                        )
                      }
                      items={[
                        { value: null, label: 'Leave it out' },
                        ...known.map(item => ({ value: item.key as string | null, label: item.label }))
                      ]}
                      className={cn(
                        'h-10 data-[size=default]:h-10 md:h-8 md:data-[size=default]:h-8',
                        column === null && 'text-muted-foreground'
                      )}
                    />
                  </th>
                ))}
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {visible.slice(0, SHOWN).map(index => {
                const state = result?.[index];
                const problems = Object.entries(state?.problems ?? {});
                const loose = problems.filter(([key]) => !columns.includes(key));
                return (
                  <tr key={index} className="group align-top">
                    <td className="sticky left-0 border-b bg-background py-2 pl-5 text-right font-mono text-xs leading-5 text-muted-foreground md:bg-card">
                      {index + 1}
                    </td>
                    <td
                      className={cn(
                        'border-b px-2 py-2 leading-5 whitespace-nowrap',
                        state ? DOES[state.does][1] : 'text-faint'
                      )}
                    >
                      {state ? DOES[state.does][0] : '...'}
                    </td>
                    {columns.map((column, at) => {
                      const problem = column && state?.problems[column];
                      return (
                        <td key={at} className={cn('border-b px-1 py-1', column === null && 'opacity-40')}>
                          <input
                            aria-label={`Row ${index + 1}, ${known.find(item => item.key === column)?.label ?? 'left out'}`}
                            aria-invalid={problem ? true : undefined}
                            value={cells[index]![at] ?? ''}
                            onChange={event =>
                              setCells(old =>
                                old.map((row, line) =>
                                  line === index ? Object.assign([...row], { [at]: event.target.value }) : row
                                )
                              )
                            }
                            className={cn(
                              'h-10 w-full min-w-0 rounded-md bg-transparent px-2 outline-none hover:bg-muted focus:bg-muted max-md:text-base md:h-7',
                              problem && 'shadow-[inset_0_0_0_1px_var(--destructive)]'
                            )}
                          />
                          {problem && (
                            <span className="block px-2 pt-0.5 pb-1 text-[13px] text-destructive md:text-xs">
                              {problem}
                            </span>
                          )}
                        </td>
                      );
                    })}
                    <td className="border-b py-1 pr-4">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Leave out row ${index + 1}`}
                        className="md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                        onClick={() => setCells(cells.filter((_, line) => line !== index))}
                      >
                        <Trash2 />
                      </Button>
                      {loose.length > 0 && (
                        <span className="block max-w-44 text-xs text-destructive">
                          {loose
                            .map(([key, text]) => `${known.find(item => item.key === key)?.label ?? 'Row'}: ${text}`)
                            .join(' ')}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {visible.length > SHOWN && (
            <p className="px-5 pb-5 text-muted-foreground">
              And {visible.length - SHOWN} more rows, which are checked and read in as well.
            </p>
          )}
          {check.error && (
            <p role="alert" className="px-5 pb-5 text-destructive">
              {messageOf(check.error)}
            </p>
          )}
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      )}
    </Page>
  );
}
