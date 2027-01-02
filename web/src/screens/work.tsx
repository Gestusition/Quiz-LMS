'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Calendar, Camera, CircleDot, FileText, Image, Paperclip, Plus, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, Navigate, useParams } from '@/lib/router';
import { toast } from 'sonner';
import { DotArt } from '@/components/app/dot-art';
import { CourseIcon, Ring } from '@/components/app/glyphs';
import { Facts, Page } from '@/components/app/page';
import { Prose } from '@/components/app/prose';
import { Failed, Loading } from '@/components/app/state';
import { points, RING, STATE, useStart } from '@/components/app/work-row';
import { Button } from '@/components/ui/button';
import { PictureTextarea } from '@/components/app/picture';
import { usePhone } from '@/hooks/use-media';
import { api, client, messageOf, refresh } from '@/lib/api';
import { due, left, moment } from '@/lib/time';
import type { Course, Work } from '@/lib/types';
import { cn } from '@/lib/utils';
import { size } from './week';
import { WorkEdit } from './work-edit';

type Mine = NonNullable<Work['mine']>;
const reload = (work: Work) => refresh(`/work/${work.id}`, '/my/', `/courses/${work.course.id}`);

/** The page before a quiz: what it is, what is allowed and how long it takes. */
function QuizFront({ work, mine, look }: { work: Work; mine: Mine; look: Pick<Course, 'art' | 'tone'> }) {
  const start = useStart();
  const quiz = work.quiz!;
  const facts: [string, string, string][] = [
    [
      'Time',
      quiz.minutes ? `${quiz.minutes} minutes` : 'No limit',
      quiz.minutes ? 'The clock starts with the first question and does not stop' : 'Take the time you need'
    ],
    [
      'Questions',
      `${quiz.questionCount} for ${points(work.points)} points`,
      quiz.penalty
        ? `A wrong guess costs ${Math.round(quiz.penalty * 100)}% of the points of a question`
        : 'Answer them in any order'
    ],
    [
      'You may use',
      quiz.allowed || 'Nothing else',
      quiz.tries === null
        ? 'You can take it as often as you like'
        : quiz.tries === 1
          ? 'You have one try'
          : `You have ${quiz.tries - mine.triesUsed} of ${quiz.tries} tries left`
    ],
    work.opensAt && mine.state === 'soon'
      ? ['Opens', due(work.opensAt), moment(work.opensAt)]
      : [
          'Open until',
          work.closesAt ? due(work.closesAt) : 'Any time',
          work.closesAt && quiz.minutes
            ? `Start before ${due(new Date(Date.parse(work.closesAt) - quiz.minutes * 60_000).toISOString())} to have the full time`
            : ''
        ]
  ];
  const label = mine.state === 'started' ? 'Go on' : mine.triesUsed ? 'Try again' : 'Start';
  return (
    <div className="relative flex min-h-full flex-col overflow-hidden">
      <DotArt
        art={look.art}
        calm
        tone={look.tone}
        color={work.course.color}
        fit="all"
        className="absolute top-2 right-0 h-[32dvh] w-full [mask-image:linear-gradient(#000_76%,transparent_98%)] md:-top-[2%] md:right-[-6%] md:h-[78%] md:w-[74%] md:[mask-image:linear-gradient(90deg,transparent_2%,#000_32%)]"
      />
      <div className="relative mt-auto px-5 pt-[34dvh] md:px-10">
        <p className="flex items-center gap-2 text-soft">
          <CourseIcon course={work.course} />
          {work.course.title}
        </p>
        <h2 className="mt-1 text-[38px] leading-[44px] font-medium tracking-[-0.035em] md:text-[48px] md:leading-[56px]">
          {work.title}
        </h2>
        {work.body && <Prose className="mt-2 max-w-xl text-[16px]">{work.body}</Prose>}
      </div>
      <dl className="relative mx-5 mt-6 rounded-xl bg-card px-4 shadow-panel md:mx-10 md:grid md:grid-cols-4 md:rounded-lg md:px-0">
        {facts.map(([name, value, note], index) => (
          <div
            key={name}
            className={cn('flex min-h-12 items-center md:block md:p-5', index && 'max-md:border-t md:border-l')}
          >
            <dt className="shrink-0 pr-3 text-muted-foreground">{name}</dt>
            <dd className="max-md:ml-auto max-md:text-right">
              <span className="font-medium md:mt-1 md:block md:text-[19px] md:leading-7 md:tracking-tight">
                {value}
              </span>
              <span className="hidden max-w-[230px] leading-[19px] text-soft md:mt-2 md:block">{note}</span>
            </dd>
          </div>
        ))}
      </dl>
      <div className="relative mx-5 mt-5 mb-8 flex flex-col gap-3 md:mx-10 md:mb-10 md:flex-row md:items-center md:gap-6">
        {mine.canStart ? (
          <Button
            size="lg"
            className="self-start md:self-auto"
            disabled={start.isPending}
            onClick={() => start.mutate(work.id)}
          >
            {label}
          </Button>
        ) : mine.attemptId && mine.triesUsed > 0 ? (
          <Button asChild size="lg" className="self-start md:self-auto">
            <Link to={`/attempts/${mine.attemptId}`}>See your result</Link>
          </Button>
        ) : null}
        <p className="text-soft max-md:order-first">
          {mine.canStart
            ? 'Your answers are saved as you go. If the page closes, open it again and go on.'
            : mine.state === 'missed'
              ? 'This quiz is closed, and you did not take it.'
              : mine.state === 'soon'
                ? 'You can start as soon as it opens.'
                : ''}
        </p>
        {mine.canStart && mine.triesUsed > 0 && mine.attemptId && mine.state !== 'started' && (
          <Link to={`/attempts/${mine.attemptId}`} className="underline underline-offset-4 md:ml-auto">
            See your last result
          </Link>
        )}
      </div>
    </div>
  );
}

function Worksheet({ work, mine }: { work: Work; mine: Mine }) {
  const phone = usePhone();
  const [picker, camera] = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];
  const submission = work.submission;
  const graded = Boolean(submission?.gradedAt);
  const sent = Boolean(submission?.submittedAt);
  const closed = work.closesAt !== null && Date.parse(work.closesAt) <= Date.now();
  const locked = graded || sent || mine.state === 'missed' || mine.state === 'soon';
  const [text, setText] = useState(submission?.text ?? '');
  const [over, setOver] = useState(false);
  const path = `/work/${work.id}/submission`;
  const keep = (next: Work['submission']) => {
    client.setQueryData<Work>([`/work/${work.id}`], old => old && ({ ...old, submission: next } as Work));
    void reload(work);
  };
  const fail = (error: unknown) => {
    toast.error(messageOf(error));
  };
  const upload = useMutation({
    mutationFn: (files: File[]) => {
      const form = new FormData();
      files.forEach(file => form.append('files', file));
      return api.post<Work['submission']>(`${path}/files`, form);
    },
    onSuccess: keep,
    onError: fail
  });
  const remove = useMutation({
    mutationFn: (fileId: number) => api.delete<Work['submission']>(`${path}/files/${fileId}`),
    onSuccess: keep,
    onError: fail
  });
  const write = useMutation({
    mutationFn: (value: string) => api.put<Work['submission']>(path, { text: value }),
    onSuccess: keep,
    onError: fail
  });
  const handIn = useMutation({
    mutationFn: async () => {
      if (text !== (submission?.text ?? '')) await api.put(path, { text });
      return api.post<Work['submission']>(`${path}/hand-in`);
    },
    onSuccess: next => {
      keep(next);
      toast.success('Handed in.');
    },
    onError: fail
  });
  const takeBack = useMutation({
    mutationFn: () => api.delete<Work['submission']>(`${path}/hand-in`),
    onSuccess: keep,
    onError: fail
  });

  const files = submission?.files ?? [];
  const choose = (list: FileList | null) => {
    if (list?.length) upload.mutate([...list]);
  };
  const count = files.length;
  const label = count ? `Hand in ${count} ${count === 1 ? 'file' : 'files'}` : 'Hand in';
  const button = graded ? null : sent ? (
    <Button size="lg" variant="secondary" disabled={takeBack.isPending || closed} onClick={() => takeBack.mutate()}>
      {closed ? 'Handed in' : 'Take back and change'}
    </Button>
  ) : (
    <Button
      size="lg"
      disabled={locked || handIn.isPending || upload.isPending || (!count && !text.trim())}
      onClick={() => handIn.mutate()}
    >
      {label}
    </Button>
  );
  const facts = (
    <Facts
      items={[
        [
          'Status',
          <>
            <Ring state={RING[mine.state]} />
            {STATE[mine.state]}
          </>
        ],
        work.closesAt && ['Due', moment(work.closesAt)],
        work.closesAt && !closed && ['Left', left(work.closesAt)],
        ['Points', points(work.points)],
        [
          'If late',
          work.worksheet?.latePenalty === null
            ? 'Not accepted'
            : `${points(work.worksheet!.latePenalty!)} ${work.worksheet!.latePenalty === 1 ? 'point' : 'points'} a day`
        ],
        submission?.submittedAt
          ? [
              'Handed in',
              `${due(submission.submittedAt)}${submission.daysLate ? `, ${submission.daysLate} ${submission.daysLate === 1 ? 'day' : 'days'} late` : ''}`
            ]
          : null
      ]}
    />
  );
  return (
    <Page
      title={phone ? work.course.title : work.title}
      back={work.weekId ? `/weeks/${work.weekId}` : `/courses/${work.course.id}`}
      place={{ courseId: work.course.id, weekId: work.weekId ?? undefined }}
      crumbs={[
        { label: work.course.title, to: `/courses/${work.course.id}`, icon: <CourseIcon course={work.course} /> },
        { label: work.title }
      ]}
      panel={{
        title: 'Details',
        content: facts,
        footer: button && (
          <>
            {button}
            {!sent && !closed && work.closesAt && (
              <p className="mt-2 text-xs text-muted-foreground">You can change it until {due(work.closesAt)}</p>
            )}
          </>
        )
      }}
      dock={
        graded ? undefined : (
          <>
            {!sent && (
              <Button
                variant="ghost"
                size="icon"
                className="-ml-2.5"
                aria-label="Take a photo"
                disabled={locked}
                onClick={() => camera.current?.click()}
              >
                <Camera />
              </Button>
            )}
            {!sent && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Add a file"
                disabled={locked}
                onClick={() => picker.current?.click()}
              >
                <Paperclip />
              </Button>
            )}
            <div className="ml-auto">{button}</div>
          </>
        )
      }
    >
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        onChange={event => {
          choose(event.target.files);
          event.target.value = '';
        }}
      />
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={event => {
          choose(event.target.files);
          event.target.value = '';
        }}
      />
      <article className="mx-auto max-w-[740px] px-5 pt-5 pb-14 md:px-6 md:pt-9">
        <h1 className="text-[24px] leading-[30px] font-semibold tracking-[-0.02em]">{work.title}</h1>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[14px] md:hidden">
          <span className="flex items-center gap-1.5">
            <Ring state={RING[mine.state]} className="size-4" />
            {STATE[mine.state]}
          </span>
          {work.closesAt && (
            <span className="flex items-center gap-1.5">
              <Calendar className="size-4 text-faint" />
              {due(work.closesAt)}
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <CircleDot className="size-4 text-faint" />
            {points(work.points)} points
          </span>
        </p>
        {mine.given !== null && (
          <section className="mt-5 rounded-xl bg-muted p-5 shadow-[inset_0_0_0_1px_var(--border)]">
            <p className="flex items-baseline gap-2">
              <span className="text-[34px] leading-9 font-semibold tracking-[-0.03em]">{points(mine.given ?? 0)}</span>
              <span className="text-muted-foreground">
                of {points(work.points)}
                {mine.changedNote !== null
                  ? ', set by your teacher'
                  : submission!.daysLate > 0 && mine.given !== submission!.given
                    ? `, after ${points(submission!.given! - mine.given!)} off for being late`
                    : ''}
              </span>
            </p>
            {mine.changedNote && <p className="mt-2 text-[15px]">{mine.changedNote}</p>}
            {graded && submission!.comment && (
              <Prose className="mt-3 text-[15px] text-foreground">{submission!.comment}</Prose>
            )}
          </section>
        )}
        {!graded && submission?.comment && (
          <section className="mt-5 rounded-xl bg-muted p-5">
            <p className="font-medium">{sent ? 'Your teacher wrote before' : 'Your teacher gave this back'}</p>
            <Prose className="mt-1.5 text-[15px] text-foreground">{submission.comment}</Prose>
            {!sent && (
              <p className="mt-2 text-muted-foreground">
                Change it and hand it in again. It still counts as handed in when you first did.
              </p>
            )}
          </section>
        )}
        {work.body && <Prose className="mt-5 text-[16px] text-foreground md:text-[14.5px]">{work.body}</Prose>}
        {mine.state === 'soon' ? (
          <p className="mt-8 text-muted-foreground">You can hand in from {moment(work.opensAt!)}.</p>
        ) : (
          <>
            <div className="mt-7 flex h-8 items-center">
              <h2 className="font-medium">Your files</h2>
              {!locked && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="ml-auto max-md:hidden"
                  aria-label="Add a file"
                  onClick={() => picker.current?.click()}
                >
                  <Plus />
                </Button>
              )}
            </div>
            <ul className="mt-1.5 grid gap-2 md:grid-cols-2 md:gap-2.5">
              {files.map(file => (
                <li
                  key={file.id}
                  className="relative flex h-[60px] items-center gap-3 rounded-lg pl-3 shadow-[inset_0_0_0_1px_var(--input)] hover:bg-muted"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-md bg-secondary text-soft">
                    {file.mime.startsWith('image/') ? (
                      <Image className="size-[17px]" />
                    ) : (
                      <FileText className="size-[17px]" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <a
                      href={`/api/files/${file.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="block truncate font-medium outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring"
                    >
                      {file.name}
                    </a>
                    <span className="text-[13px] text-muted-foreground md:text-xs">
                      {size(file.bytes)}, {due(file.createdAt)}
                    </span>
                  </span>
                  {!locked && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="relative z-10 mr-1.5 ml-auto"
                      aria-label={`Remove ${file.name}`}
                      disabled={remove.isPending}
                      onClick={() => remove.mutate(file.id)}
                    >
                      <X />
                    </Button>
                  )}
                </li>
              ))}
              {!locked && (
                <li className={cn(files.length % 2 === 0 && 'md:col-span-2')}>
                  <button
                    onClick={() => picker.current?.click()}
                    disabled={upload.isPending}
                    onDragOver={event => {
                      event.preventDefault();
                      setOver(true);
                    }}
                    onDragLeave={() => setOver(false)}
                    onDrop={event => {
                      event.preventDefault();
                      setOver(false);
                      choose(event.dataTransfer.files);
                    }}
                    className={cn(
                      'flex h-[60px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-input text-muted-foreground transition-colors outline-none hover:border-faint hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
                      over && 'border-foreground bg-accent text-brand'
                    )}
                  >
                    <Paperclip className="size-4" />
                    {upload.isPending ? 'Uploading' : phone ? 'Add a file' : 'Drop files here, or choose them'}
                  </button>
                </li>
              )}
              {locked && !files.length && <li className="text-muted-foreground">No files.</li>}
            </ul>
            {(!locked || submission?.text) && (
              <section className="mt-7">
                <h2 className="mb-2 font-medium">{locked ? 'Your text' : 'Or write here'}</h2>
                {locked ? (
                  <Prose className="text-[15px]">{submission!.text}</Prose>
                ) : (
                  <PictureTextarea
                    aria-label="Your text"
                    value={text}
                    onChange={event => setText(event.target.value)}
                    onBlur={() => {
                      if (text !== (submission?.text ?? '')) write.mutate(text);
                    }}
                    className="min-h-32"
                  />
                )}
              </section>
            )}
          </>
        )}
      </article>
    </Page>
  );
}

function Reading({ work, mine }: { work: Work; mine: Mine }) {
  const done = mine.state === 'done';
  const read = useMutation({
    mutationFn: () => api.put(`/work/${work.id}/read`, { done: !done }),
    onSuccess: () => reload(work),
    onError: error => toast.error(messageOf(error))
  });
  const button = (
    <Button size="lg" variant={done ? 'secondary' : 'default'} disabled={read.isPending} onClick={() => read.mutate()}>
      {done ? 'Mark as not read' : 'I have read it'}
    </Button>
  );
  return (
    <Page
      title={work.title}
      back={work.weekId ? `/weeks/${work.weekId}` : `/courses/${work.course.id}`}
      place={{ courseId: work.course.id, weekId: work.weekId ?? undefined }}
      crumbs={[
        { label: work.course.title, to: `/courses/${work.course.id}`, icon: <CourseIcon course={work.course} /> },
        { label: work.title }
      ]}
      panel={{
        title: 'Details',
        content: (
          <Facts
            items={[
              [
                'Status',
                <>
                  <Ring state={RING[mine.state]} />
                  {STATE[mine.state]}
                </>
              ],
              work.closesAt && ['Until', moment(work.closesAt)]
            ]}
          />
        ),
        footer: button
      }}
      dock={<div className="ml-auto">{button}</div>}
    >
      <article className="mx-auto max-w-[690px] px-5 pt-5 pb-14 md:px-6 md:pt-9">
        <h1 className="text-[24px] leading-[30px] font-semibold tracking-[-0.02em]">{work.title}</h1>
        {work.body && <Prose className="mt-5 text-[16px] text-foreground md:text-[14.5px]">{work.body}</Prose>}
      </article>
    </Page>
  );
}

export function WorkPage() {
  const id = Number(useParams().id);
  const { data: work, error, refetch } = useQuery<Work>({ queryKey: [`/work/${id}`] });
  const { data: course } = useQuery<Course>({ queryKey: [`/courses/${work?.course.id}`], enabled: Boolean(work) });
  if (error)
    return (
      <Page title="Work" back="/">
        <Failed error={error} retry={refetch} />
      </Page>
    );
  if (work?.reach === 'read' && work.teaches) return <Navigate to="/shared" replace />;
  if (work?.teaches) return <WorkEdit work={work} />;
  if (!work || !work.mine)
    return (
      <Page title="Work" back="/">
        <Loading shape="text" />
      </Page>
    );
  if (work.kind === 'worksheet') return <Worksheet key={id} work={work} mine={work.mine} />;
  if (work.kind === 'reading') return <Reading work={work} mine={work.mine} />;
  return (
    <Page
      title={work.title}
      plain
      back={work.weekId ? `/weeks/${work.weekId}` : `/courses/${work.course.id}`}
      place={{ courseId: work.course.id, weekId: work.weekId ?? undefined }}
      crumbs={[
        { label: work.course.title, to: `/courses/${work.course.id}`, icon: <CourseIcon course={work.course} /> },
        { label: work.title }
      ]}
    >
      <div className="above-bar min-h-0 flex-1 overflow-y-auto">
        <QuizFront work={work} mine={work.mine} look={{ art: course?.art ?? 'roots', tone: course?.tone ?? 'blue' }} />
      </div>
    </Page>
  );
}
