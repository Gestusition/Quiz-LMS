import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, ApiError, client, messageOf } from '@/lib/api';
import type { KeyState } from '@/lib/types';
import { Choice } from './controls';
import { Field } from './field';
import { Ring } from './glyphs';

type Saved = NonNullable<KeyState['own']>;
const START = {
  service: 'azure' as Saved['service'],
  endpoint: '',
  model: '',
  embeddingModel: '',
  apiVersion: '2024-10-21'
};

/** Connects a language model. The key goes to the server once and is never shown again. */
export function ModelForm({ owner }: { owner: 'own' | 'school' }) {
  const { data } = useQuery<KeyState>({ queryKey: ['/assistant'] });
  const { data: use } = useQuery<{ tokens: number; answers: number }>({
    queryKey: ['/assistant/use'],
    enabled: owner === 'school'
  });
  const saved = data?.[owner] ?? null;
  const [form, setForm] = useState<(typeof START & { secret: string }) | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (location.hash === '#assistant') box.current?.scrollIntoView({ block: 'center' });
  }, [data]);
  const keep = (next: KeyState) => {
    client.setQueryData(['/assistant'], next);
    setForm(null);
  };
  const save = useMutation({
    mutationFn: () => {
      const { secret, ...rest } = form!;
      return api.put<KeyState>(`/assistant/keys/${owner}`, {
        ...rest,
        apiVersion: rest.service === 'azure' ? rest.apiVersion : '',
        ...(secret && { secret })
      });
    },
    onSuccess: next => {
      keep(next);
      toast.success('Connected. It answered.');
    }
  });
  const drop = useMutation({
    mutationFn: () => api.delete<KeyState>(`/assistant/keys/${owner}`),
    onSuccess: keep,
    onError: error => toast.error(messageOf(error))
  });
  if (!data) return null;
  if (!data.enabled) return <p className="text-muted-foreground">The assistant is turned off on this server.</p>;
  const errors = save.error instanceof ApiError ? save.error.fields : {};
  const edit = () => {
    save.reset();
    setForm({
      ...START,
      ...(saved && {
        service: saved.service,
        endpoint: saved.endpoint,
        model: saved.model,
        embeddingModel: saved.embeddingModel,
        apiVersion: saved.apiVersion || START.apiVersion
      }),
      secret: ''
    });
  };
  if (!form)
    return (
      <div ref={box} id="assistant" className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Ring state={saved || data.ready ? 'ok' : 'soon'} label="" />
        <p className="min-w-0 flex-1">
          {saved ? (
            <>
              <span className="font-medium">{saved.model}</span>
              <span className="block truncate text-muted-foreground">
                {new URL(saved.endpoint).hostname}, key ends with {saved.hint}
              </span>
            </>
          ) : data.ready ? (
            <span className="text-soft">
              {data.from === 'server' ? 'The server brings its own key.' : 'You use the one of the school.'}
            </span>
          ) : (
            <span className="text-soft">Not connected</span>
          )}
          {use && use.answers > 0 && (
            <span className="block text-muted-foreground">
              {use.answers.toLocaleString('en')} answers and {use.tokens.toLocaleString('en')} tokens in the last 30
              days
            </span>
          )}
        </p>
        <Button type="button" variant="secondary" onClick={edit}>
          {saved ? 'Change' : owner === 'own' && data.ready ? 'Use my own key' : 'Connect'}
        </Button>
        {saved && (
          <Button type="button" variant="ghost" disabled={drop.isPending} onClick={() => drop.mutate()}>
            Disconnect
          </Button>
        )}
      </div>
    );
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch });
  const azure = form.service === 'azure';
  return (
    <div ref={box} id="assistant">
      <form
        className="grid gap-4 md:grid-cols-2"
        onSubmit={event => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Service" className="md:col-span-2">
          {props => (
            <Choice
              id={props.id}
              value={form.service}
              onChange={service =>
                set({
                  service,
                  endpoint: service === 'compatible' && !form.endpoint ? 'https://api.openai.com/v1' : form.endpoint
                })
              }
              items={[
                { value: 'azure', label: 'Azure OpenAI' },
                { value: 'compatible', label: 'Another one that speaks the OpenAI format' }
              ]}
            />
          )}
        </Field>
        <Field label="Address" error={errors.endpoint} className="md:col-span-2">
          {props => (
            <Input
              {...props}
              type="url"
              required
              value={form.endpoint}
              onChange={event => set({ endpoint: event.target.value })}
              placeholder={azure ? 'https://your-school.openai.azure.com' : 'https://api.openai.com/v1'}
            />
          )}
        </Field>
        <Field
          label="Key"
          error={errors.secret}
          hint={
            saved ? 'Leave it empty to keep the old one.' : 'Kept encrypted on the server. Nobody can read it again.'
          }
          className="md:col-span-2"
        >
          {props => (
            <Input
              {...props}
              type="password"
              required={!saved}
              autoComplete="off"
              value={form.secret}
              onChange={event => set({ secret: event.target.value })}
            />
          )}
        </Field>
        <Field label={azure ? 'Deployment for the chat' : 'Model for the chat'} error={errors.model}>
          {props => (
            <Input {...props} required value={form.model} onChange={event => set({ model: event.target.value })} />
          )}
        </Field>
        <Field
          label={azure ? 'Deployment for searching' : 'Model for searching'}
          hint="For embeddings. Without one, the search goes by words."
          error={errors.embeddingModel}
        >
          {props => (
            <Input
              {...props}
              value={form.embeddingModel}
              onChange={event => set({ embeddingModel: event.target.value })}
              placeholder="None"
            />
          )}
        </Field>
        {azure && (
          <Field label="Version of the API" error={errors.apiVersion}>
            {props => (
              <Input
                {...props}
                required
                value={form.apiVersion}
                onChange={event => set({ apiVersion: event.target.value })}
              />
            )}
          </Field>
        )}
        {save.error && !Object.keys(errors).length && (
          <p role="alert" className="text-destructive md:col-span-2">
            {messageOf(save.error)}
          </p>
        )}
        <div className="flex gap-1.5 md:col-span-2">
          <Button type="submit" className="md:h-9" disabled={save.isPending}>
            {save.isPending ? 'Trying it out' : 'Try and save'}
          </Button>
          <Button type="button" variant="ghost" className="md:h-9" onClick={() => setForm(null)}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
