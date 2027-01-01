import { Copy, Play } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

export interface Schema {
  type?: string | string[];
  enum?: unknown[];
  const?: unknown;
  items?: Schema;
  properties?: Record<string, Schema>;
  required?: string[];
  anyOf?: Schema[];
  oneOf?: Schema[];
  format?: string;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  default?: unknown;
}
export interface Operation {
  summary: string;
  tags: string[];
  'x-access': string | string[];
  'x-who': string;
  parameters: { name: string; in: string; required: boolean; schema: Schema }[];
  requestBody?: { content: { 'application/json'?: { schema: Schema }; 'multipart/form-data'?: { schema: Schema } } };
}

/** A body to start from, with every field that is required. */
export function exampleOf(schema: Schema): unknown {
  if (schema.default !== undefined) return schema.default;
  if (schema.const !== undefined) return schema.const;
  if (schema.enum) return schema.enum[0];
  const one = schema.oneOf?.[0] ?? schema.anyOf?.[0];
  if (one) return exampleOf(one);
  const type = [schema.type].flat()[0];
  if (type === 'object')
    return Object.fromEntries(
      Object.entries(schema.properties ?? {})
        .filter(([name]) => schema.required?.includes(name))
        .map(([name, field]) => [name, exampleOf(field)])
    );
  if (type === 'array') return schema.items ? [exampleOf(schema.items)] : [];
  if (type === 'integer' || type === 'number') return Math.max(1, schema.minimum ?? 1);
  if (type === 'boolean') return false;
  if (type === 'null') return null;
  return schema.format === 'date'
    ? '2027-01-08'
    : schema.format === 'date-time'
      ? '2027-01-08T09:00:00Z'
      : schema.format === 'uri'
        ? 'https://example.com'
        : 'text';
}

/** Puts the values into the address. An empty one stays out of the query. */
export const addressOf = (path: string, parameters: Operation['parameters'], values: Record<string, string>) => {
  const query = new URLSearchParams(
    parameters.filter(item => item.in === 'query' && values[item.name]).map(item => [item.name, values[item.name]!])
  );
  return `/api${path.replace(/\{(\w+)\}/g, (_, name: string) => encodeURIComponent(values[name] ?? ''))}${query.size ? `?${query}` : ''}`;
};
const quote = (text: string) => `'${text.replaceAll("'", "'\\''")}'`;

interface Answer {
  status: number;
  ms: number;
  text: string;
  picture?: string;
}

/** Sends a request with the session of the person who looks at this page. */
export function TryIt({ path, method, operation }: { path: string; method: string; operation: Operation }) {
  const json = operation.requestBody?.content['application/json']?.schema;
  const field = Object.keys(operation.requestBody?.content['multipart/form-data']?.schema.properties ?? {})[0];
  const [values, setValues] = useState<Record<string, string>>({});
  const [body, setBody] = useState(() => (json ? JSON.stringify(exampleOf(json), null, 2) : ''));
  const [file, setFile] = useState<File | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [busy, setBusy] = useState(false);
  const address = addressOf(path, operation.parameters, values);
  const missing =
    operation.parameters.some(item => item.in === 'path' && !values[item.name]) || Boolean(field && !file);
  const send = async () => {
    setBusy(true);
    const start = performance.now();
    try {
      const form = new FormData();
      if (field && file) form.append(field, file);
      const response = await fetch(address, {
        method: method.toUpperCase(),
        ...(json ? { headers: { 'Content-Type': 'application/json' }, body } : field ? { body: form } : {})
      });
      const ms = Math.round(performance.now() - start);
      const type = response.headers.get('content-type') ?? '';
      if (/^(image|application\/pdf)/.test(type)) {
        const blob = await response.blob();
        setAnswer({
          status: response.status,
          ms,
          text: `${type}, ${blob.size.toLocaleString('en')} bytes`,
          picture: type.startsWith('image') ? address : undefined
        });
        return;
      }
      const raw = await response.text();
      let text = raw;
      try {
        text = JSON.stringify(JSON.parse(raw), null, 2);
      } catch {
        /* not JSON, such as lines of it */
      }
      setAnswer({
        status: response.status,
        ms,
        text:
          text.length > 60_000
            ? `${text.slice(0, 60_000)}\n… ${(text.length - 60_000).toLocaleString('en')} more characters`
            : text
      });
    } catch {
      setAnswer({ status: 0, ms: 0, text: 'There is no connection.' });
    } finally {
      setBusy(false);
    }
  };
  const curl = [
    `curl ${method === 'get' ? '' : `-X ${method.toUpperCase()} `}-b cookies.txt`,
    json && `-H 'Content-Type: application/json' -d ${quote(body.replace(/\s*\n\s*/g, ' '))}`,
    field && `-F ${field}=@file`,
    quote(`${location.origin}${address}`)
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <form
      className="space-y-3"
      onSubmit={event => {
        event.preventDefault();
        void send();
      }}
    >
      {operation.parameters.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {operation.parameters.map(item => (
            <label key={item.name} className="w-full sm:w-44">
              <span className="mb-1 block font-mono text-xs text-muted-foreground">
                {item.name}
                {item.required && ' *'}
              </span>
              <Input
                value={values[item.name] ?? ''}
                required={item.in === 'path'}
                onChange={event => setValues({ ...values, [item.name]: event.target.value })}
                className="font-mono md:text-xs"
              />
            </label>
          ))}
        </div>
      )}
      {json && (
        <Textarea
          aria-label="Body"
          spellCheck={false}
          value={body}
          onChange={event => setBody(event.target.value)}
          className="max-h-72 min-h-24 font-mono text-[13px] md:text-xs"
        />
      )}
      {field && (
        <input
          type="file"
          aria-label="File"
          onChange={event => setFile(event.target.files?.[0] ?? null)}
          className="block text-soft file:mr-3 file:h-9 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:font-medium md:file:h-7"
        />
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <Button type="submit" disabled={busy || missing}>
          <Play />
          {busy ? 'Sending' : 'Send'}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() =>
            navigator.clipboard.writeText(curl).then(
              () => toast('Copied. Sign in first with curl -c cookies.txt.'),
              () => toast.error('The browser did not allow copying.')
            )
          }
        >
          <Copy />
          curl
        </Button>
        {method !== 'get' && <span className="text-muted-foreground">This changes real data.</span>}
      </div>
      {answer && (
        <div className="animate-in duration-200 fade-in-0">
          <p className="mb-1.5 flex gap-2">
            <span
              className={cn(
                'font-mono text-xs font-medium',
                answer.status >= 400 || !answer.status ? 'text-destructive' : 'text-ok'
              )}
            >
              {answer.status || 'Failed'}
            </span>
            <span className="text-xs text-muted-foreground">{answer.ms} ms</span>
          </p>
          {answer.picture ? (
            <img src={answer.picture} alt="The answer" className="max-h-60 rounded-md" />
          ) : (
            <pre className="max-h-96 overflow-auto rounded-lg bg-muted p-3 font-mono text-xs leading-[1.6] [scrollbar-width:thin]">
              {answer.text || 'Nothing in the answer.'}
            </pre>
          )}
        </div>
      )}
    </form>
  );
}
