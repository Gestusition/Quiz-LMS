'use client';

import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { DotArt } from '@/components/app/dot-art';
import { Field } from '@/components/app/field';
import { Logo } from '@/components/app/glyphs';
import { SWAP } from '@/components/app/motion';
import { Inline } from '@/components/app/prose';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, ApiError, messageOf } from '@/lib/api';
import { restart, useSession } from '@/lib/session';
import type { Art, Tone } from '@/lib/art';
import { ART_NAMES } from '../../../shared/art';

/** What each drawing shows, for those who wonder while they wait. */
const ABOUT: Record<Art, string> = {
  roots: "The height is $-\\log|z^3-1|$. Each peak is a root, and each line is Newton's method finding it.",
  surface: 'How often two things happen together, and the line that fits them best.',
  tree: 'Every branch calls two smaller ones. The thick line is one way down to a leaf.',
  tables: 'Three tables, and the keys that lead from one to the next.',
  sphere: 'A planet of 2600 points, each as far from the next as it can be.',
  waves: 'Two stones in the water, and how their waves meet.',
  helix: 'The double helix, turning on its side.',
  attractor: 'The weather of Edward Lorenz, which never comes back to where it was.',
  galaxy: 'The arms of a galaxy are logarithmic spirals.',
  knot: 'A trefoil knot. Nobody can undo it without cutting it.',
  field: 'The field around a small magnet.',
  ridges: 'Hills behind hills, each one a sum of three waves.',
  strings: 'Strings that swing, each in one part more than the one above.',
  flow: 'Wind over a map. Every stream goes its own way.'
};
/** Every day another drawing waits at the door. */
const ofToday = (): { art: Art; tone: Tone } => {
  const day = Math.floor(Date.now() / 86_400_000);
  return { art: ART_NAMES[day % ART_NAMES.length]!, tone: day % 2 ? 'ink' : 'blue' };
};

/** The half with the form and the half with the drawing, which every page before signing in shares. */
function Front({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) {
  const { data } = useSession();
  const [today] = useState(ofToday);
  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden md:block">
      <DotArt
        art={today.art}
        tone={today.tone}
        fit="all"
        className="h-[34dvh] w-full shrink-0 [mask-image:linear-gradient(#000_70%,transparent)] md:absolute md:inset-y-[12%] md:right-[-4%] md:h-auto md:w-[62%] md:[mask-image:linear-gradient(90deg,transparent_2%,#000_30%)]"
      />
      <div className="relative px-6 md:flex md:min-h-dvh md:w-[426px] md:flex-col md:justify-center md:px-12">
        <div className="flex items-center gap-2 text-[15px] font-semibold md:absolute md:top-5">
          <Logo />
          {data?.schoolName ?? 'Quiz LMS'}
        </div>
        <div key={title} className={SWAP}>
          <h1 className="mt-5 text-[30px] leading-9 font-medium tracking-[-0.03em] md:mt-0 md:text-[32px] md:leading-10">
            {title}
          </h1>
          {text && <p className="mt-1.5 text-soft">{text}</p>}
          <div className="mt-5 pb-10 md:border-t md:border-input md:pt-6 md:pb-0">{children}</div>
        </div>
        <p className="hidden leading-5 text-muted-foreground md:absolute md:bottom-9 md:block">
          <Inline>{ABOUT[today.art]}</Inline>
        </p>
      </div>
    </main>
  );
}

const Problem = ({ error }: { error: unknown }) =>
  error && !(error instanceof ApiError && Object.keys(error.fields).length) ? (
    <p role="alert" className="text-destructive">
      {messageOf(error)}
    </p>
  ) : null;
const fieldsOf = (error: unknown) => (error instanceof ApiError ? error.fields : {});

function PasswordInput(props: React.ComponentProps<typeof Input>) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={shown ? 'text' : 'password'} className="pr-12 md:pr-10" />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute top-1/2 right-1 -translate-y-1/2 hover:bg-transparent"
        aria-label={shown ? 'Hide the password' : 'Show the password'}
        onClick={() => setShown(!shown)}
      >
        {shown ? <EyeOff /> : <Eye />}
      </Button>
    </div>
  );
}

/** The button, and next to it the other ways to go on. */
const Submit = ({ children, busy, others }: { children: React.ReactNode; busy: boolean; others?: React.ReactNode }) => (
  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 pt-1">
    <Button type="submit" size="lg" disabled={busy}>
      {children}
    </Button>
    {others}
  </div>
);

export function SignIn() {
  const [withCode, setWithCode] = useState(false);
  const ask = useMutation({ mutationFn: () => api.post('/auth/help', { login: form.login, note: form.note }) });
  const [asking, setAsking] = useState(false);
  const [form, setForm] = useState({ login: '', password: '', code: '', note: '' });
  const sign = useMutation({
    mutationFn: () =>
      withCode
        ? api.post('/auth/code', { login: form.login, code: form.code })
        : api.post('/auth/sign-in', { login: form.login, password: form.password }),
    onSuccess: restart
  });
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: event.target.value });
  const change = () => {
    setWithCode(!withCode);
    sign.reset();
  };
  if (asking)
    return (
      <Front
        title="Ask for a code"
        text={ask.isSuccess ? undefined : 'An administrator sees your message and gives you a code.'}
      >
        {ask.isSuccess ? (
          <>
            <p role="status">
              If this account exists, an administrator has your message now. They hand the code over in person or
              through the school.
            </p>
            <Button
              size="lg"
              className="mt-5"
              onClick={() => {
                setAsking(false);
                setWithCode(true);
              }}
            >
              I have a code
            </Button>
          </>
        ) : (
          <form
            className="space-y-4"
            onSubmit={event => {
              event.preventDefault();
              ask.mutate();
            }}
          >
            <Field label="Student number or email">
              {props => (
                <Input
                  {...props}
                  value={form.login}
                  onChange={set('login')}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  autoFocus
                />
              )}
            </Field>
            <Field label="Message" hint="Say where they can reach you. You may leave it empty.">
              {props => <Input {...props} value={form.note} onChange={set('note')} maxLength={500} />}
            </Field>
            <Problem error={ask.error} />
            <Submit
              busy={ask.isPending}
              others={
                <Button type="button" variant="ghost" onClick={() => setAsking(false)}>
                  Back
                </Button>
              }
            >
              Send
            </Submit>
          </form>
        )}
      </Front>
    );
  return (
    <Front
      title={withCode ? 'Enter your code' : 'Sign in'}
      text={
        withCode ? 'Your administrator gives you a code that works once. Then you choose a new password.' : undefined
      }
    >
      <form
        className="space-y-4"
        onSubmit={event => {
          event.preventDefault();
          sign.mutate();
        }}
      >
        <Field label="Student number or email">
          {props => (
            <Input
              {...props}
              value={form.login}
              onChange={set('login')}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              autoFocus
            />
          )}
        </Field>
        {withCode ? (
          <Field label="Code">
            {props => (
              <Input
                {...props}
                value={form.code}
                onChange={set('code')}
                autoComplete="one-time-code"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="K7QM 4XRT 92"
                required
                className="font-mono tracking-[0.12em] uppercase"
              />
            )}
          </Field>
        ) : (
          <Field label="Password">
            {props => (
              <PasswordInput
                {...props}
                value={form.password}
                onChange={set('password')}
                autoComplete="current-password"
                required
              />
            )}
          </Field>
        )}
        <Problem error={sign.error} />
        <Submit
          busy={sign.isPending}
          others={
            <>
              <Button type="button" variant="ghost" onClick={change}>
                {withCode ? 'Use a password' : 'Use a code'}
              </Button>
              {withCode && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    ask.reset();
                    setAsking(true);
                  }}
                >
                  I have no code
                </Button>
              )}
            </>
          }
        >
          Sign in
        </Submit>
        {!withCode && (
          <p className="text-muted-foreground">
            Forgot your password, or never had one? A code from your administrator gets you in.
          </p>
        )}
      </form>
    </Front>
  );
}

export function ChoosePassword() {
  const [password, setPassword] = useState('');
  const save = useMutation({ mutationFn: () => api.post('/auth/password', { password }), onSuccess: restart });
  return (
    <Front title="Choose a password" text="From now on you sign in with it.">
      <form
        className="space-y-4"
        onSubmit={event => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <Field
          label="New password"
          hint="At least 10 characters. Four words that do not belong together work well."
          error={fieldsOf(save.error).password}
        >
          {props => (
            <PasswordInput
              {...props}
              value={password}
              onChange={event => setPassword(event.target.value)}
              autoComplete="new-password"
              required
              minLength={10}
              autoFocus
            />
          )}
        </Field>
        <Problem error={save.error} />
        <Submit busy={save.isPending}>Save and go on</Submit>
      </form>
    </Front>
  );
}

export function Setup() {
  const [form, setForm] = useState({ key: '', name: '', number: '', password: '' });
  const save = useMutation({ mutationFn: () => api.post('/auth/setup', form), onSuccess: restart });
  const errors = fieldsOf(save.error);
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: event.target.value });
  return (
    <Front title="Set up Quiz LMS" text="This makes the first admin. The server printed a setup key when it started.">
      <form
        className="space-y-4"
        onSubmit={event => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Setup key">
          {props => (
            <Input
              {...props}
              value={form.key}
              onChange={set('key')}
              required
              autoFocus
              autoComplete="off"
              className="font-mono tracking-[0.12em] uppercase"
            />
          )}
        </Field>
        <Field label="Your name">
          {props => <Input {...props} value={form.name} onChange={set('name')} required autoComplete="name" />}
        </Field>
        <Field label="User name" error={errors.number}>
          {props => (
            <Input
              {...props}
              value={form.number}
              onChange={set('number')}
              required
              autoComplete="username"
              autoCapitalize="none"
            />
          )}
        </Field>
        <Field label="Password" hint="At least 10 characters." error={errors.password}>
          {props => (
            <PasswordInput
              {...props}
              value={form.password}
              onChange={set('password')}
              required
              minLength={10}
              autoComplete="new-password"
            />
          )}
        </Field>
        <Problem error={save.error} />
        <Submit busy={save.isPending}>Create the admin</Submit>
      </form>
    </Front>
  );
}
