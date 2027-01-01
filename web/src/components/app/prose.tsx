import { Image } from 'lucide-react';
import { memo } from 'react';
import Markdown, { type Components } from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import { isPicture } from '@/lib/pictures';
import { cn } from '@/lib/utils';
import { Picture } from './picture';

const block: Components = {
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer" className="text-brand underline-offset-4 hover:underline">
      {children}
    </a>
  ),
  h1: ({ children }) => (
    <h2 className="mt-7 text-[17px] font-semibold tracking-tight text-foreground first:mt-0">{children}</h2>
  ),
  h2: ({ children }) => (
    <h2 className="mt-7 text-[17px] font-semibold tracking-tight text-foreground first:mt-0">{children}</h2>
  ),
  h3: ({ children }) => <h3 className="mt-5 font-semibold text-foreground first:mt-0">{children}</h3>,
  p: ({ children }) => <p className="mt-3 first:mt-0">{children}</p>,
  ul: ({ children }) => <ul className="mt-3 list-disc space-y-1.5 pl-5 first:mt-0 marker:text-faint">{children}</ul>,
  ol: ({ children }) => (
    <ol className="mt-3 list-decimal space-y-2 pl-6 first:mt-0 marker:text-muted-foreground">{children}</ol>
  ),
  blockquote: ({ children }) => <blockquote className="mt-3 border-l-2 border-input pl-4">{children}</blockquote>,
  code: ({ children }) => (
    <code className="rounded-sm bg-secondary px-1 py-0.5 font-mono text-[0.88em]">{children}</code>
  ),
  pre: ({ children }) => (
    <pre className="mt-3 overflow-x-auto rounded-lg bg-muted p-3.5 text-[13px] leading-5 shadow-[inset_0_0_0_1px_var(--border)] [&_code]:bg-transparent [&_code]:p-0">
      {children}
    </pre>
  ),
  table: ({ children }) => (
    <div className="mt-3 overflow-x-auto">
      <table className="text-[0.95em]">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b border-input px-3 py-1.5 text-left font-medium first:pl-0">{children}</th>
  ),
  td: ({ children }) => <td className="border-b px-3 py-1.5 first:pl-0">{children}</td>,
  img: ({ src, alt = '' }) =>
    typeof src === 'string' && isPicture(src) ? (
      <Picture src={src} alt={alt} />
    ) : (
      <span className="text-muted-foreground">[{alt || 'picture'}]</span>
    )
};
const inline: Components = {
  ...block,
  p: ({ children }) => <>{children}</>,
  // Lists have rows of one height, so a picture is only mentioned there.
  img: ({ alt }) => (
    <span className="inline-flex items-center gap-1 align-[-0.15em] text-muted-foreground">
      <Image aria-hidden className="size-[1em]" />
      {alt || 'Picture'}
    </span>
  )
};
/** For answers to choose. The picture belongs to the button around it, so it does not open on its own. */
const shown: Components = {
  ...inline,
  img: ({ src, alt = '' }) =>
    typeof src === 'string' && isPicture(src) ? (
      <img src={src} alt={alt} decoding="async" className="my-1 block max-h-52 w-auto max-w-full rounded-md bg-white" />
    ) : (
      <>{alt}</>
    )
};
const plugins = {
  remarkPlugins: [remarkMath, remarkGfm],
  rehypePlugins: [[rehypeKatex, { throwOnError: false, strict: false }] as [typeof rehypeKatex, object]]
};

/** Text with Markdown and formulas between dollar signs. HTML inside the text is shown as text. */
export const Prose = memo(({ children, className }: { children: string; className?: string }) => (
  <div
    className={cn(
      'leading-[1.62] break-words text-soft [&_.katex]:text-foreground [&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden [&_.katex-display]:py-1',
      className
    )}
  >
    <Markdown {...plugins} components={block}>
      {children}
    </Markdown>
  </div>
));

/** In one line, a "-", "1." or "#" in front is part of the text, such as the sign that a student chooses. It starts no list. */
export const flat = (text: string) =>
  text.replace(
    /^[ \t]*(?:([-+*>]|#{1,6}|([-*_=])[ \t]*(?:\2[ \t]*)+)(?=[ \t]|$)|(\d{1,9})([.)])(?=[ \t]|$))/gm,
    (all, mark?: string, _line?: string, number?: string, dot?: string) =>
      mark ? all.trim().replace(/[-+*>#_=]/g, '\\$&') : `${number}\\${dot}`
  );

/** The same in one line, for titles and answers. */
export const Inline = memo(({ children, pictures }: { children: string; pictures?: boolean }) => (
  <Markdown {...plugins} components={pictures ? shown : inline}>
    {flat(children)}
  </Markdown>
));
