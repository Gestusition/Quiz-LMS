'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Download, Laptop, LogOut, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Field } from '@/components/app/field';
import { Avatar } from '@/components/app/glyphs';
import { ModelForm } from '@/components/app/model-form';
import { PicturePick } from '@/components/app/picture';
import { Page } from '@/components/app/page';
import { Failed, Loading } from '@/components/app/state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, ApiError, messageOf, refresh } from '@/lib/api';
import { ago } from '@/lib/time';
import type { Me } from '@/lib/types';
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
        <Loading />
      </Page>
    );
  return (
    <Page title="Your account" back="/">
      <div className="mx-auto max-w-[820px] px-5 pt-6 md:px-8 md:pt-9">
        <div className="mb-8 flex items-start gap-4">
          <Avatar name={me.name} picture={me.picture} className="size-20 text-[28px] md:size-20 md:text-[28px]" />
          <div>
            <p className="text-[21px] leading-7 font-medium tracking-[-0.02em]">
              {[me.title, me.name].filter(Boolean).join(' ')}
            </p>
            <p className="text-muted-foreground">
              {[ROLE[me.role], me.number, me.department, me.year && `class ${me.year}${me.section}`]
                .filter(Boolean)
                .join(', ')}
              {me.extraMinutes > 0 && `. You get ${me.extraMinutes} extra minutes in every quiz.`}
            </p>
            <div className="mt-2.5 flex gap-1.5">
              <PicturePick square most={384} onPick={key => savePicture.mutate(key)}>
                {me.picture ? 'Another picture' : 'Add a picture'}
              </PicturePick>
              {me.picture && (
                <Button variant="ghost" onClick={() => savePicture.mutate(null)}>
                  Take it away
                </Button>
              )}
            </div>
          </div>
        </div>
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
