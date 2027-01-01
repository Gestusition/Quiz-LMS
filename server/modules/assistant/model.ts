import { AppError } from '../../lib/errors';
import type { ModelAccess } from './keys';

/** Talks to a language model through the interface of OpenAI, which Azure and most other services offer as well. */

export interface ToolCall {
  id: string;
  name: string;
  arguments: string;
}
export type ModelMessage =
  | { role: 'system' | 'user'; content: string }
  | {
      role: 'assistant';
      content: string | null;
      tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[];
    }
  | { role: 'tool'; tool_call_id: string; content: string };
export interface Tool {
  name: string;
  description: string;
  parameters: object;
}

const AGAIN = new Set([408, 429, 500, 502, 503, 504]);
const problem = (message: string, status = 502) => new AppError(status, 'model', message);

const addressOf = (access: ModelAccess, what: 'chat/completions' | 'embeddings', model: string) =>
  access.service === 'azure'
    ? `${access.endpoint}/openai/deployments/${encodeURIComponent(model)}/${what}?api-version=${encodeURIComponent(access.apiVersion)}`
    : `${access.endpoint}/${what}`;

/** Never passes on what the service wrote, because that can contain the address or pieces of the key. */
function explain(status: number) {
  if (status === 401 || status === 403)
    return problem('The language model refused the key. Check the connection in the settings.');
  if (status === 404) return problem('The language model was not found. Check the address and the name of the model.');
  if (status === 429) return problem('The language model has too much to do right now. Try again in a minute.', 429);
  return problem(`The language model answered with an error (${status}).`);
}

async function call(
  access: ModelAccess,
  what: 'chat/completions' | 'embeddings',
  model: string,
  body: object,
  signal?: AbortSignal
) {
  for (let round = 0; ; round += 1) {
    const waiting = AbortSignal.timeout(60_000);
    const controller = new AbortController();
    // The limit counts only until the answer starts. A long answer may take longer.
    const stop = () => controller.abort();
    signal?.addEventListener('abort', stop, { once: true });
    waiting.addEventListener('abort', stop, { once: true });
    let response: Response;
    try {
      signal?.throwIfAborted();
      response = await fetch(addressOf(access, what, model), {
        method: 'POST',
        redirect: 'error',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(access.service === 'azure' ? { 'api-key': access.secret } : { Authorization: `Bearer ${access.secret}` })
        },
        body: JSON.stringify(access.service === 'azure' ? body : { model, ...body })
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      if (round === 0 && !waiting.aborted) continue;
      throw problem(
        waiting.aborted
          ? 'The language model did not answer in time.'
          : 'The language model could not be reached. Check the address.'
      );
    } finally {
      waiting.removeEventListener('abort', stop);
    }
    if (response.ok) return response;
    await response.body?.cancel();
    if (round === 0 && AGAIN.has(response.status)) {
      await Bun.sleep(Math.min(3000, (Number(response.headers.get('retry-after')) || 0.6) * 1000));
      continue;
    }
    throw Object.assign(explain(response.status), { upstream: response.status });
  }
}

/** The lines of an event stream, without their prefix. */
async function* events(response: Response) {
  const decoder = new TextDecoder();
  let rest = '';
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    rest += decoder.decode(chunk, { stream: true });
    const lines = rest.split('\n');
    rest = lines.pop()!;
    for (const line of lines) if (line.startsWith('data:')) yield line.slice(5).trim();
  }
  if (rest.startsWith('data:')) yield rest.slice(5).trim();
}

interface Chunk {
  choices?: {
    delta?: {
      content?: string | null;
      tool_calls?: { index: number; id?: string; function?: { name?: string; arguments?: string } }[];
    };
  }[];
  usage?: { total_tokens?: number } | null;
}

/** One answer of the model. Text arrives through `onText` while it is written, and tools that it wants to use come at the end. */
export async function ask(
  access: ModelAccess,
  messages: ModelMessage[],
  tools: Tool[],
  {
    signal,
    onText,
    onTool
  }: { signal?: AbortSignal; onText?: (text: string) => void; onTool?: (name: string, soFar: string) => void } = {}
) {
  const body = {
    messages,
    stream: true,
    ...(tools.length && { tools: tools.map(tool => ({ type: 'function', function: tool })) })
  };
  const response = await call(
    access,
    'chat/completions',
    access.model,
    { ...body, stream_options: { include_usage: true } },
    signal
  )
    // Some older versions do not know how to count while they stream.
    .catch(error => {
      if (error?.upstream === 400) return call(access, 'chat/completions', access.model, body, signal);
      throw error;
    });
  let text = '';
  let tokens = 0;
  const calls: ToolCall[] = [];
  for await (const line of events(response)) {
    signal?.throwIfAborted();
    if (!line || line === '[DONE]') continue;
    let chunk: Chunk;
    try {
      chunk = JSON.parse(line) as Chunk;
    } catch {
      throw problem('The language model sent an answer that cannot be read.');
    }
    tokens = chunk.usage?.total_tokens ?? tokens;
    const delta = chunk.choices?.[0]?.delta;
    if (delta?.content) {
      text += delta.content;
      onText?.(delta.content);
    }
    for (const part of delta?.tool_calls ?? []) {
      const at = (calls[part.index] ??= { id: '', name: '', arguments: '' });
      if (part.id) at.id = part.id;
      if (part.function?.name) at.name += part.function.name;
      at.arguments += part.function?.arguments ?? '';
      if (at.arguments.length > 400_000) throw problem('The language model wrote too much.');
      onTool?.(at.name, at.arguments);
    }
  }
  return {
    text,
    calls: calls.filter(Boolean).map((item, index) => ({ ...item, id: item.id || `call_${index}` })),
    tokens
  };
}

export async function embed(access: ModelAccess, texts: string[], signal?: AbortSignal): Promise<number[][]> {
  const all: number[][] = [];
  for (let at = 0; at < texts.length; at += 32) {
    const input = texts.slice(at, at + 32);
    const response = await call(access, 'embeddings', access.embeddingModel, { input }, signal);
    const data = (
      (await response.json().catch(() => null)) as { data?: { index: number; embedding: number[] }[] } | null
    )?.data;
    if (data?.length !== input.length || data.some(row => !Array.isArray(row.embedding)))
      throw problem('The language model sent an answer that cannot be read.');
    all.push(...[...data].sort((a, b) => a.index - b.index).map(row => row.embedding));
  }
  return all;
}

/** Asks for one word, and for one embedding if a model for it is given. */
export async function tryOut(access: ModelAccess) {
  const { text } = await ask(access, [{ role: 'user', content: 'Answer with the word ready.' }], []);
  if (!text.trim()) throw problem('The language model sent an empty answer.');
  if (access.embeddingModel)
    await embed(access, ['ready']).catch(error => {
      throw problem(`The chat works, but the model for searching does not. ${(error as Error).message}`);
    });
}
