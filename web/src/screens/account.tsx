'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Download, Laptop, LogOut, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Field } from '@/components/app/field';
import { Face } from '@/components/app/face';
import { ModelForm } from '@/components/app/model-form';
import { Facts, Page } from '@/components/app/page';
import { Failed, Loading } from '@/components/app/state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, ApiError, messageOf, refresh } from '@/lib/api';
import { ago, fullDay } from '@/lib/time';
import type { CourseList, Me } from '@/lib/types';
import { Part } from './settings';

const ROLE = { student: 'Student', teacher: 'Teacher', admin: 'Administrator' };

/** Chrome on Windows instead of the long text that a browser sends. */
export const deviceName = (agent: string) => {
  const browser = /Edg\//.test(agent)
    ? 'Edge'
    : /OPR\//.test(agent)
      ? 'Opera'
      : /SEB\//.test(agent)
        ? 'Safe Exam Browser'
        : /Firefox\//.test(agent)
          ? 'Firefox'
          : /Chrome\//.test(agent)
            ? 'Chrome'
            : /Safari\//.test(agent)
              ? 'Safari'
              : 'A browser';
  const system = /iPhone/.test(agent)
    ? 'iPhone'
    : /iPad/.test(agent)
      ? 'iPad'
      : /Android/.test(agent)
        ? 'Android'
        : /Windows/.test(agent)
          ? 'Windows'
          : /Mac OS/.test(agent)
            ? 'Mac'
            : /Linux/.test(agent)
              ? 'Linux'
              : '';
  return system ? `${browser} on ${system}` : browser;
};

export function Account() {
  const { data: me, error, refetch } = useQuery<Me>({ queryKey: ['/me'] });
  const [email, setEmail] = useState<string | null>(null);
  const [form, setForm] = useState({ current: '', password: '' });
  const saveEmail = useMutation({
    mutationFn: () => api.patch('/me', { email }),
    onSuccess: () => {
      void refresh('/me', '/session');
      setEmail(null);
      toast.success('Saved.');
    }
  });
  const { data: courses } = useQuery<CourseList>({ queryKey: ['/courses'], staleTime: 60_000 });
  const now = courses?.filter(course => course.current) ?? [];
  const savePicture = useMutation({
    mutationFn: (picture: string | null) => api.patch('/me', { picture }),
    onSuccess: () => refresh('/me', '/session', '/people', '/courses/', '/inbox', '/threads/'),
    onError: failure => toast.error(messageOf(failure))
  });
  const savePassword = useMutation({
    mutationFn: () => api.post('/auth/password', form),
    onSuccess: () => {
      setForm({ current: '', password: '' });
      void refresh('/me');
      toast.success('Your password is new. Other devices are signed out.');
    }
  });
  const out = useMutation({
    mutationFn: (id: number) => api.delete(`/me/devices/${id}`),
    onSuccess: () => refresh('/me'),
    onError: failure => toast.error(messageOf(failure))
  });
  const fields = (failure: unknown) => (failure instanceof ApiError ? failure.fields : {});
  if (error)
    return (
      <Page title="Your account" back="/">
        <Failed error={error} retry={refetch} />
      </Page>
    );
  if (!me)
    return (
      <Page title="Your account" back="/">
        <Loading shape="form" />
      </Page>
    );
  return (
    <Page title="Your account" back="/">
      <div className="mx-auto max-w-[820px] px-5 pt-6 md:px-8 md:pt-9">
        <div className="mb-8 flex items-center gap-5">
          <Face name={me.name} picture={me.picture} onChange={key => savePicture.mutate(key)} />
          <div className="min-w-0">
            <p className="text-[21px] leading-7 font-medium tracking-[-0.02em]">
              {[me.title, me.name].filter(Boolean).join(' ')}
            </p>
            <p className="text-muted-foreground">{[ROLE[me.role], me.department].filter(Boolean).join(', ')}</p>
          </div>
        </div>
        <Part title="About you" text="Ask an admin if something here is wrong.">
          <Facts
            items={[
              ['Number', me.number],
              me.faculty && ['Faculty', me.faculty],
              me.department && ['Department', me.department],
              me.year !== null && ['Class', `${me.year}${me.section}`],
              courses &&
                me.role !== 'admin' && [
                  me.role === 'student' ? 'Courses' : 'Teaches',
                  now.length ? now.map(course => course.title).join(', ') : 'None this term'
                ],
              me.extraMinutes > 0 && ['Extra time', `${me.extraMinutes} minutes in every quiz`],
              ['Here since', fullDay(new Date(me.since))]
            ]}
          />
        </Part>
        <Part title="Email" text="You can sign in with it instead of your number.">
          <form
            className="flex items-start gap-2"
            onSubmit={event => {
              event.preventDefault();
              saveEmail.mutate();
            }}
          >
            <Field label="Email" error={fields(saveEmail.error).email} className="min-w-0 flex-1">
              {props => (
                <Input
                  {...props}
                  type="email"
                  value={email ?? me.email ?? ''}
                  onChange={event => setEmail(event.target.value)}
                  autoComplete="email"
                />
              )}
            </Field>
            <Button
              type="submit"
              variant="secondary"
              className="mt-[27px] h-12 md:mt-[25px] md:h-9"
              disabled={email === null || email === (me.email ?? '') || saveEmail.isPending}
            >
              Save
            </Button>
          </form>
        </Part>
        <Part title="Password" text="At least 10 characters. A few words are easier to keep in mind than signs.">
          <form
            className="space-y-4"
            onSubmit={event => {
              event.preventDefault();
              savePassword.mutate();
            }}
          >
            <input type="text" hidden readOnly autoComplete="username" value={me.number} />
            <Field
              label="Current password"
              error={
                savePassword.error && !fields(savePassword.error).password ? messageOf(savePassword.error) : undefined
              }
            >
              {props => (
                <Input
                  {...props}
                  type="password"
                  required
                  value={form.current}
                  onChange={event => setForm({ ...form, current: event.target.value })}
                  autoComplete="current-password"
                />
              )}
            </Field>
            <Field label="New password" error={fields(savePassword.error).password}>
              {props => (
                <Input
                  {...props}
                  type="password"
                  required
                  minLength={10}
                  value={form.password}
                  onChange={event => setForm({ ...form, password: event.target.value })}
                  autoComplete="new-password"
                />
              )}
            </Field>
            <Button
              type="submit"
              variant="secondary"
              className="md:h-9"
              disabled={!form.current || form.password.length < 10 || savePassword.isPending}
            >
              Change the password
            </Button>
          </form>
        </Part>
        {me.role === 'teacher' && (
          <Part title="Assistant" text="Helps you to write questions, weeks and messages.">
            <ModelForm owner="own" />
          </Part>
        )}
        <Part title="Devices" text="Where you are signed in right now.">
          <ul>
            {me.devices.map(device => {
              const Icon = /iPhone|Android|Mobile/.test(device.device) ? Smartphone : Laptop;
              return (
                <li key={device.id} className="flex min-h-14 items-center gap-3 border-b md:min-h-11">
                  <Icon aria-hidden className="size-[18px] shrink-0 text-muted-foreground" strokeWidth={1.8} />
                  <span className="truncate">{deviceName(device.device)}</span>
                  <span className="ml-auto text-muted-foreground">
                    {device.here ? 'This one' : ago(device.lastSeenAt)}
                  </span>
                  {!device.here && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Sign out ${deviceName(device.device)}`}
                      onClick={() => out.mutate(device.id)}
                    >
                      <LogOut />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </Part>
        <Part title="Your data" text="Everything that is stored about you, with your answers and files.">
          <Button variant="secondary" asChild>
            <a href="/api/me/export" download>
              <Download />
              Download
            </a>
          </Button>
        </Part>
      </div>
    </Page>
  );
}
