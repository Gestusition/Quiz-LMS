import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { fold } from '../../../shared/text';
import { SearchBox } from '@/components/app/filters';
import { GroupHead, Page } from '@/components/app/page';
import { Empty, Failed, Loading } from '@/components/app/state';
import { Button } from '@/components/ui/button';
import type { Api } from '@/lib/types';
import { cn } from '@/lib/utils';

interface Schema { type?: string | string[]; enum?: unknown[]; const?: unknown; items?: Schema; properties?: Record<string, Schema>; required?: string[]; anyOf?: Schema[]; oneOf?: Schema[]; additionalProperties?: Schema | boolean; format?: string; maxLength?: number; minimum?: number; maximum?: number; default?: unknown }
interface Operation { tags: string[]; 'x-access': string | string[]; parameters: { name: string; in: string; required: boolean; schema: Schema }[]; requestBody?: { content: { 'application/json': { schema: Schema } } } }

/** A type in the way in which people write it down. */
function typeOf(schema: Schema): string {
  if (schema.const !== undefined) return JSON.stringify(schema.const);
  if (schema.enum) return schema.enum.map(value => JSON.stringify(value)).join(' or ');
  const many = schema.anyOf ?? schema.oneOf;
  if (many) return [...new Set(many.map(typeOf))].join(' or ');
  if (schema.type === 'array') return `list of ${typeOf(schema.items ?? {})}`;
  if (schema.type === 'object') return 'object';
  return [schema.type ?? 'anything'].flat().join(' or ');
}
function Fields({ schema, depth = 0 }: { schema: Schema; depth?: number }) {
  const many = schema.oneOf ?? schema.anyOf;
  if (many?.some(item => item.properties)) return <div className="space-y-2">{many.map((item, index) => <div key={index}>{index > 0 && <p className="py-1 text-muted-foreground">or</p>}<Fields schema={item} depth={depth} /></div>)}</div>;
  if (!schema.properties) return <p className="font-mono text-xs text-muted-foreground">{typeOf(schema)}</p>;
  return (
    <ul className={cn(depth > 0 && 'ml-3 border-l pl-3')}>{Object.entries(schema.properties).map(([name, field]) => {
      const inner = field.type === 'array' ? field.items : field;
      const open = depth < 3 && inner && (inner.properties || (inner.oneOf ?? inner.anyOf)?.some(item => item.properties));
      const limits = [field.maxLength && `at most ${field.maxLength} characters`, field.minimum !== undefined && field.minimum > -1e9 && `from ${field.minimum}`, field.maximum !== undefined && field.maximum < 1e9 && `to ${field.maximum}`, field.default !== undefined && `otherwise ${JSON.stringify(field.default)}`].filter(Boolean).join(', ');
      return <li key={name} className="py-1"><p className="flex flex-wrap gap-x-2"><code className="font-mono text-xs font-medium">{name}</code><span className="font-mono text-xs text-muted-foreground">{typeOf(field)}</span>{schema.required?.includes(name) && <span className="text-xs">required</span>}{limits && <span className="text-xs text-muted-foreground">{limits}</span>}</p>{open && <Fields schema={inner} depth={depth + 1} />}</li>;
    })}</ul>
  );
}

const WHO = (access: string | string[]) => [access].flat().map(role => ({ public: 'Everybody', 'signed-in': 'Signed in', student: 'Students', teacher: 'Teachers', admin: 'Admins' })[role] ?? role).join(', ');

export function Developers() {
  const { data, error, refetch } = useQuery<Api>({ queryKey: ['/openapi.json'], staleTime: Infinity });
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState<string | null>(null);
  const list = useMemo(() => Object.entries(data?.paths ?? {}).flatMap(([path, methods]) => Object.entries(methods).map(([method, operation]) => ({ path, method, operation: operation as unknown as Operation }))), [data]);
  const found = list.filter(({ path, method, operation }) => fold(query).split(/\s+/).every(word => fold(`${method} ${path} ${operation.tags[0]}`).includes(word)));
  const groups = [...new Set(found.map(row => row.operation.tags[0]!))].sort();
  return (
    <Page title="API" back="/settings" note={<span className="max-md:hidden">{list.length || ''}</span>} actions={<Button variant="secondary" asChild><a href="/api/openapi.json" download="quiz-lms-openapi.json"><Download />OpenAPI</a></Button>} toolbar={<SearchBox filters={{ query, setQuery }} label="Search addresses" />}>
      {error ? <Failed error={error} retry={refetch} /> : !data ? <Loading rows={12} /> : !found.length ? <Empty title="Nothing fits" /> : (
        <div className="pb-8">
          <p className="px-5 pt-2 text-muted-foreground">Everything starts with /api. Sign in with POST /auth/sign-in and keep the cookie. Errors have a code and a message.</p>
          {groups.map(group => <section key={group}><GroupHead title={group} count={found.filter(row => row.operation.tags[0] === group).length} />{found.filter(row => row.operation.tags[0] === group).map(({ path, method, operation }) => {
            const key = `${method} ${path}`; const open = shown === key;
            return (
              <div key={key} className="mx-5 border-b last:border-0"><button aria-expanded={open} onClick={() => setShown(open ? null : key)} className="flex min-h-12 w-full items-center gap-3 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-9"><span className={cn('w-14 shrink-0 font-mono text-xs uppercase', method === 'get' ? 'text-muted-foreground' : 'font-medium', method === 'delete' && 'text-destructive')}>{method}</span><code className="min-w-0 flex-1 font-mono text-[13px] break-all">{path}</code><span className="text-muted-foreground max-md:hidden">{WHO(operation['x-access'])}</span><ChevronRight aria-hidden className={cn('size-3.5 shrink-0 text-faint transition-transform duration-200 ease-panel', open && 'rotate-90')} /></button>
                {open && <div className="animate-in space-y-3 pb-4 duration-200 fade-in-0 md:pl-[68px]"><p className="text-muted-foreground md:hidden">{WHO(operation['x-access'])}</p>{operation.parameters.length > 0 && <div><p className="mb-0.5 text-muted-foreground">In the address</p>{operation.parameters.map(item => <p key={item.name} className="flex gap-2 py-1"><code className="font-mono text-xs font-medium">{item.name}</code><span className="font-mono text-xs text-muted-foreground">{typeOf(item.schema)}</span></p>)}</div>}{operation.requestBody && <div><p className="mb-0.5 text-muted-foreground">In the body</p><Fields schema={operation.requestBody.content['application/json'].schema} /></div>}{!operation.parameters.length && !operation.requestBody && <p className="text-muted-foreground">Takes nothing.</p>}</div>}</div>
            );
          })}</section>)}
        </div>
      )}
    </Page>
  );
}
