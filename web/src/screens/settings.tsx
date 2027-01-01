'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link } from '@/lib/router';
import { toast } from 'sonner';
import { Toggle } from '@/components/app/controls';
import { Field } from '@/components/app/field';
import { Letters } from '@/components/app/letters';
import { ModelForm } from '@/components/app/model-form';
import { Page } from '@/components/app/page';
import { AccountButton } from '@/components/app/shell';
import { Failed, Loading } from '@/components/app/state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { api, ApiError, client, messageOf, refresh } from '@/lib/api';
import { moment } from '@/lib/time';
import type { Backups, Settings } from '@/lib/types';
import { size } from './week';

export const Part = ({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) => (
  <section className="border-t border-input pt-4 pb-8 md:grid md:grid-cols-[220px_1fr] md:gap-8">
    <div>
      <h2 className="font-medium">{title}</h2>
      {text && <p className="mt-1 text-muted-foreground max-md:mb-3">{text}</p>}
    </div>
    <div className="min-w-0 max-md:mt-3">{children}</div>
  </section>
);

const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];

function BackupList() {
  const { data } = useQuery<Backups>({ queryKey: ['/backups'] });
  const make = useMutation({
    mutationFn: () => api.post<Backups>('/backups'),
    onSuccess: next => {
      client.setQueryData(['/backups'], next);
      void refresh('/overview');
      toast.success('The backup is made.');
    },
    onError: failure => {
      toast.error(messageOf(failure));
      void refresh('/backups');
    }
  });
  if (!data) return <Loading rows={2} className="p-0" />;
  const room = (
    <p className="mt-3 text-muted-foreground">
      {size(data.disk.free)} of {size(data.disk.total)} are free on the disk.
    </p>
  );
  if (!data.on)
    return (
      <>
        <p>
          There are none. Set{' '}
          <code className="rounded-sm bg-secondary px-1 py-0.5 font-mono text-[0.9em]">BACKUP_DIR</code> on the server
          to a folder for them.
        </p>
        {room}
      </>
    );
  return (
    <>
      {data.failed && (
        <p role="alert" className="mb-3 text-destructive">
          The last one failed: {data.failed.error}
        </p>
      )}
      <div className="flex items-center gap-3">
        <p>
          {data.list[0] ? (
            <>
              The newest is from <b className="font-medium">{moment(data.list[0].at)}</b>, and each stays for{' '}
              {data.days} days.
            </>
          ) : (
            'The first one comes tonight.'
          )}
        </p>
        <Button variant="secondary" className="ml-auto" disabled={make.isPending} onClick={() => make.mutate()}>
          {make.isPending ? 'Making it' : 'Make one now'}
        </Button>
      </div>
      {data.list.length > 0 && (
        <details className="mt-3">
          <summary className="w-fit cursor-pointer text-muted-foreground">All {data.list.length}</summary>
          <ul className="mt-1">
            {data.list.map(row => (
              <li key={row.name} className="flex h-10 items-center gap-3 border-b md:h-8">
                <span>{moment(row.at)}</span>
                <span className="text-muted-foreground">{WHY[row.reason]}</span>
                <span className="ml-auto text-muted-foreground">{size(row.bytes)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {room}
    </>
  );
}
const WHY = { night: 'at night', update: 'before an update', hand: 'by hand' } as const;

export function SettingsPage() {
  const { data, error, refetch } = useQuery<Settings>({ queryKey: ['/settings'] });
  const [form, setForm] = useState<Settings | null>(null);
  useEffect(() => {
    if (data) setForm(old => old ?? data);
  }, [data]);
  // These change the whole school, so they wait for a button and do not save themselves.
  const save = useMutation({
    mutationFn: (next: Settings) =>
      api.patch<Settings>('/settings', { ...next, letters: [...next.letters].sort((a, b) => b.from - a.from) }),
    onSuccess: next => {
      client.setQueryData(['/settings'], next);
      setForm(next);
      void refresh('/session', '/courses/', '/my/');
      toast.success('Saved.');
    },
    onError: failure => toast.error(messageOf(failure))
  });
  const errors = save.error instanceof ApiError ? save.error.fields : {};
  if (error)
    return (
      <Page title="Settings">
        <Failed error={error} retry={refetch} />
      </Page>
    );
  if (!form || !data)
    return (
      <Page title="Settings">
        <Loading shape="form" />
      </Page>
    );
  const same = JSON.stringify(form) === JSON.stringify(data);
  return (
    <Page
      title="Settings"
      actions={
        <>
          <Button disabled={same || save.isPending} onClick={() => save.mutate(form)}>
            Save
          </Button>
          <AccountButton />
        </>
      }
    >
      <div className="mx-auto max-w-[900px] px-5 pt-3 md:px-8 md:pt-8">
        <Part title="School">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Name" hint="Stands on the sign-in page." error={errors.schoolName}>
              {props => (
                <Input
                  {...props}
                  value={form.schoolName}
                  maxLength={120}
                  onChange={event => setForm({ ...form, schoolName: event.target.value })}
                />
              )}
            </Field>
            <Field label="Time zone" hint="Lectures and days are counted in it." error={errors.timeZone}>
              {props => (
                <>
                  <Input
                    {...props}
                    list="zones"
                    value={form.timeZone}
                    onChange={event => setForm({ ...form, timeZone: event.target.value })}
                  />
                  <datalist id="zones">
                    {zones.map(zone => (
                      <option key={zone} value={zone} />
                    ))}
                  </datalist>
                </>
              )}
            </Field>
          </div>
        </Part>
        <Part title="Letter grades" text="A course can have its own in its settings.">
          <Letters steps={form.letters} onChange={letters => setForm({ ...form, letters })} />
          {errors.letters && (
            <p role="alert" className="mt-2 text-destructive">
              {errors.letters}
            </p>
          )}
        </Part>
        <Part
          title="Assistant"
          text="Helps teachers to write questions, weeks and messages. Names of students are never sent."
        >
          <ModelForm owner="school" />
        </Part>
        <Part title="Maintenance" text="Shuts everybody out except admins, also in the middle of an exam.">
          <Toggle
            label="Quiz LMS is closed"
            checked={form.maintenance.on}
            onChange={on => setForm({ ...form, maintenance: { ...form.maintenance, on } })}
          />
          <Field label="What people read" className="mt-3">
            {props => (
              <Textarea
                {...props}
                value={form.maintenance.message}
                maxLength={300}
                onChange={event =>
                  setForm({ ...form, maintenance: { ...form.maintenance, message: event.target.value } })
                }
                placeholder="We are back at 18:00."
              />
            )}
          </Field>
        </Part>
        <Part
          title="Backups"
          text="The database and every file, each night. They are on the same server, so copy them somewhere else as well."
        >
          <BackupList />
        </Part>
        <Part title="API" text="For programs that read from Quiz LMS or write into it.">
          <Button variant="secondary" asChild>
            <Link to="/developers">See all addresses</Link>
          </Button>
        </Part>
      </div>
    </Page>
  );
}
