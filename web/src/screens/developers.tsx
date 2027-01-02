'use client';

import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { fold } from '../../../shared/text';
import { SearchBox } from '@/components/app/filters';
import { Reveal } from '@/components/app/motion';
import { GroupHead, Page } from '@/components/app/page';
import { Empty, Failed, Loading } from '@/components/app/state';
import { TryIt, type Operation, type Schema } from '@/components/app/try-it';
import { Button } from '@/components/ui/button';
import type { Api } from '@/lib/types';
import { cn } from '@/lib/utils';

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
  if (many?.some(item => item.properties))
    return (
      <div className="space-y-2">
        {many.map((item, index) => (
          <div key={index}>
            {index > 0 && <p className="py-1 text-muted-foreground">or</p>}
            <Fields schema={item} depth={depth} />
          </div>
        ))}
      </div>
    );
  if (!schema.properties) return <p className="font-mono text-xs text-muted-foreground">{typeOf(schema)}</p>;
  return (
    <ul className={cn(depth > 0 && 'ml-3 border-l pl-3')}>
      {Object.entries(schema.properties).map(([name, field]) => {
        const inner = field.type === 'array' ? field.items : field;
        const open =
          depth < 3 && inner && (inner.properties || (inner.oneOf ?? inner.anyOf)?.some(item => item.properties));
        const limits = [
          field.maxLength && `at most ${field.maxLength} characters`,
          field.minimum !== undefined && field.minimum > -1e9 && `from ${field.minimum}`,
          field.maximum !== undefined && field.maximum < 1e9 && `to ${field.maximum}`,
          field.default !== undefined && `otherwise ${JSON.stringify(field.default)}`
        ]
          .filter(Boolean)
          .join(', ');
        return (
          <li key={name} className="py-1">
            <p className="flex flex-wrap gap-x-2">
              <code className="font-mono text-xs font-medium">{name}</code>
              <span className="font-mono text-xs text-muted-foreground">{typeOf(field)}</span>
              {schema.required?.includes(name) && <span className="text-xs">required</span>}
              {limits && <span className="text-xs text-muted-foreground">{limits}</span>}
            </p>
            {open && <Fields schema={inner} depth={depth + 1} />}
          </li>
        );
      })}
    </ul>
  );
}

export function Developers() {
  const { data, error, refetch } = useQuery<Api>({ queryKey: ['/openapi.json'], staleTime: Infinity });
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState<string | null>(null);
  const list = useMemo(
    () =>
      Object.entries(data?.paths ?? {}).flatMap(([path, methods]) =>
        Object.entries(methods).map(([method, operation]) => ({
          path,
          method,
          operation: operation as unknown as Operation
        }))
      ),
    [data]
  );
  const found = list.filter(({ path, method, operation }) =>
    fold(query)
      .split(/\s+/)
      .every(word => fold(`${method} ${path} ${operation.tags[0]} ${operation.summary}`).includes(word))
  );
  const groups = [...new Set(found.map(row => row.operation.tags[0]!))].sort();
  return (
    <Page
      title="API"
      back="/settings"
      note={<span className="max-md:hidden">{list.length || ''}</span>}
      actions={
        <Button variant="secondary" asChild>
          <a href="/api/openapi.json" download="quiz-lms-openapi.json">
            <Download />
            OpenAPI
          </a>
        </Button>
      }
      toolbar={<SearchBox filters={{ query, setQuery }} label="Search addresses" />}
    >
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Loading rows={12} />
      ) : !found.length ? (
        <Empty title="Nothing fits" />
      ) : (
        <div className="pb-8">
          <p className="px-5 pt-2 text-muted-foreground">
            Everything starts with /api. Sign in with POST /auth/sign-in and keep the cookie. Errors have a code and a
            message.
          </p>
          {groups.map(group => (
            <section key={group}>
              <GroupHead title={group} count={found.filter(row => row.operation.tags[0] === group).length} />
              {found
                .filter(row => row.operation.tags[0] === group)
                .map(({ path, method, operation }) => {
                  const key = `${method} ${path}`;
                  const open = shown === key;
                  return (
                    <div key={key} className="mx-5 border-b last:border-0">
                      <button
                        aria-expanded={open}
                        onClick={() => setShown(open ? null : key)}
                        className="grid min-h-14 w-full grid-cols-[3.5rem_1fr_auto] items-center gap-x-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-10 md:grid-cols-[3.5rem_minmax(0,300px)_1fr_auto]"
                      >
                        <span
                          className={cn(
                            'font-mono text-xs uppercase',
                            method === 'get' ? 'text-muted-foreground' : 'font-medium',
                            method === 'delete' && 'text-destructive'
                          )}
                        >
                          {method}
                        </span>
                        <code className="min-w-0 font-mono text-[13px] break-all md:text-xs">{path}</code>
                        <span className="min-w-0 text-muted-foreground max-md:order-last max-md:col-start-2 max-md:text-[13px]">
                          {operation.summary}
                        </span>
                        <ChevronRight
                          aria-hidden
                          className={cn(
                            'size-3.5 shrink-0 text-faint transition-transform duration-200 ease-panel',
                            open && 'rotate-90'
                          )}
                        />
                      </button>
                      <Reveal show={open}>
                        <div className="grid gap-x-10 gap-y-5 pb-5 md:pl-[68px] lg:grid-cols-2">
                          <div className="min-w-0 space-y-3">
                            <p>
                              <span className="text-muted-foreground">For </span>
                              {operation['x-who']}
                            </p>
                            {operation.parameters.length > 0 && (
                              <div>
                                <p className="mb-0.5 text-muted-foreground">In the address</p>
                                {operation.parameters.map(item => (
                                  <p key={item.name} className="flex gap-2 py-1">
                                    <code className="font-mono text-xs font-medium">{item.name}</code>
                                    <span className="font-mono text-xs text-muted-foreground">
                                      {typeOf(item.schema)}
                                    </span>
                                  </p>
                                ))}
                              </div>
                            )}
                            {operation.requestBody && (
                              <div>
                                <p className="mb-0.5 text-muted-foreground">
                                  {operation.requestBody.content['application/json'] ? 'In the body' : 'As a form'}
                                </p>
                                {operation.requestBody.content['application/json'] ? (
                                  <Fields schema={operation.requestBody.content['application/json'].schema} />
                                ) : (
                                  <p className="py-1">
                                    <code className="font-mono text-xs font-medium">
                                      {
                                        Object.keys(
                                          operation.requestBody.content['multipart/form-data']!.schema.properties!
                                        )[0]
                                      }
                                    </code>{' '}
                                    <span className="font-mono text-xs text-muted-foreground">file</span>
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="mb-2 text-muted-foreground">Try it</p>
                            <TryIt path={path} method={method} operation={operation} />
                          </div>
                        </div>
                      </Reveal>
                    </div>
                  );
                })}
            </section>
          ))}
        </div>
      )}
    </Page>
  );
}
