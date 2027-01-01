import { ImagePlus, LoaderCircle, X } from 'lucide-react';
import { Dialog as Radix } from 'radix-ui';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { messageOf } from '@/lib/api';
import { addPicture, picturesIn, pictureUrl } from '@/lib/pictures';
import { cn } from '@/lib/utils';

/** A picture in a text. A click shows it as large as the screen. */
export function Picture({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <Radix.Root>
      <Radix.Trigger
        className="block w-fit max-w-full cursor-zoom-in rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={alt ? `Enlarge: ${alt}` : 'Enlarge the picture'}
      >
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          className={cn('max-h-[420px] w-auto max-w-full rounded-lg shadow-[0_0_0_1px_var(--border)]', className)}
        />
      </Radix.Trigger>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <Radix.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 grid place-items-center p-4 outline-none duration-200 ease-panel data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 md:p-10"
        >
          <Radix.Title className="sr-only">{alt || 'Picture'}</Radix.Title>
          <Radix.Close className="grid max-h-full min-h-0 max-w-full cursor-zoom-out place-items-center outline-none">
            <img
              src={src}
              alt={alt}
              className="max-h-[calc(100dvh-7rem)] max-w-full rounded-lg bg-white object-contain"
            />
            {alt && <span className="mt-3 block max-w-[70ch] text-center text-[14px] text-white/85">{alt}</span>}
          </Radix.Close>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}

type Field = HTMLTextAreaElement | HTMLInputElement;
const filesOf = (list: DataTransfer | null) => [...(list?.files ?? [])].filter(file => file.type.startsWith('image/'));

/** Writes into the field as if somebody had typed, so that the form notices it. */
function type(field: Field, text: string, from: number, to: number) {
  field.setRangeText(text, from, to, 'end');
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

function useAdding(field: React.RefObject<Field | null>, line: boolean) {
  const [busy, setBusy] = useState(0);
  const picker = useRef<HTMLInputElement>(null);
  const add = async (files: File[]) => {
    for (const file of files) {
      setBusy(old => old + 1);
      try {
        const { key } = await addPicture(file);
        const at = field.current;
        if (!at) return;
        const end = at.selectionEnd ?? at.value.length;
        const [before, after] = [at.value.slice(0, end), at.value.slice(end)];
        const alt = /^(image|img|picture|screenshot|dsc|pxl)[\W_\d]*|^[\d\W_]+$/i.test(
          file.name.replace(/\.[^.]+$/, '')
        )
          ? 'Picture'
          : file.name.replace(/\.[^.]+$/, '').replace(/[[\]]/g, '');
        // In a text, a picture stands in a paragraph of its own.
        const [open, close] = line
          ? [before && !/\s$/.test(before) ? ' ' : '', after && !/^\s/.test(after) ? ' ' : '']
          : [
              before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : '',
              after && !after.startsWith('\n') ? '\n\n' : after ? '' : '\n'
            ];
        type(at, `${open}![${alt}](${pictureUrl(key)})${close}`, end, end);
      } catch (error) {
        toast.error(messageOf(error));
      } finally {
        setBusy(old => old - 1);
      }
    }
  };
  const events = {
    onPaste: (event: React.ClipboardEvent) => {
      const files = filesOf(event.clipboardData);
      if (files.length && !event.clipboardData.getData('text/plain')) {
        event.preventDefault();
        void add(files);
      }
    },
    onDragOver: (event: React.DragEvent) => {
      if (event.dataTransfer.types.includes('Files')) event.preventDefault();
    },
    onDrop: (event: React.DragEvent) => {
      const files = filesOf(event.dataTransfer);
      if (files.length) {
        event.preventDefault();
        void add(files);
      }
    }
  };
  // The press must not take the focus from the field, because some fields close when they lose it.
  const button = (className?: string) => (
    <>
      <input
        ref={picker}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        multiple
        hidden
        onChange={event => {
          void add([...(event.target.files ?? [])]);
          event.target.value = '';
        }}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={className}
        title="Add a picture"
        aria-label="Add a picture"
        disabled={busy > 0}
        onPointerDown={event => event.preventDefault()}
        onClick={() => picker.current?.click()}
      >
        {busy ? <LoaderCircle className="animate-spin" /> : <ImagePlus />}
      </Button>
    </>
  );
  return { events, button, busy };
}

/** The pictures of a text as small ones below it, each with a cross that takes it out. */
function Thumbs({ field, value }: { field: React.RefObject<Field | null>; value: string }) {
  const list = picturesIn(value);
  if (!list.length) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-2">
      {list.map(({ piece, alt, url }, index) => (
        <li key={`${url}${index}`} className="relative animate-in duration-200 fade-in-0 zoom-in-90">
          <img
            src={url}
            alt={alt}
            className="h-16 w-auto max-w-40 rounded-md object-cover shadow-[0_0_0_1px_var(--border)]"
          />
          <button
            type="button"
            aria-label={`Take out ${alt || 'the picture'}`}
            onPointerDown={event => event.preventDefault()}
            onClick={() => {
              const at = field.current;
              const start = at?.value.indexOf(piece) ?? -1;
              if (at && start >= 0) type(at, '', start, start + piece.length);
            }}
            className="absolute -top-2 -right-2 grid size-7 place-items-center rounded-full bg-popover text-soft shadow-pop outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:size-5"
          >
            <X className="size-3.5 md:size-3" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** A text field that takes pictures by pasting, by dropping and with a button. */
export function PictureTextarea({
  wrap,
  tools,
  onBlur,
  ...props
}: React.ComponentProps<typeof Textarea> & {
  value: string;
  wrap?: string;
  /** Puts the button somewhere else. */ tools?: (button: React.ReactNode) => React.ReactNode;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const { events, button, busy } = useAdding(field, false);
  return (
    <div className={cn('relative', wrap)}>
      <Textarea
        {...props}
        {...events}
        ref={field}
        aria-busy={busy > 0 || undefined}
        // The window for choosing a file takes the focus as well, and then the field has to stay.
        onBlur={event => {
          if (document.activeElement !== event.currentTarget && !busy) onBlur?.(event);
        }}
        className={cn(!tools && 'pr-12 md:pr-10', props.className)}
      />
      {!tools && button('absolute top-1 right-1 hover:bg-accent')}
      <Thumbs field={field} value={props.value} />
      {tools?.(button())}
    </div>
  );
}

/** The same for one line, such as an answer to choose. */
export function PictureInput({
  wrap,
  ...props
}: React.ComponentProps<typeof Input> & { value: string; wrap?: string }) {
  const field = useRef<HTMLInputElement>(null);
  const { events, button } = useAdding(field, true);
  return (
    <div className={cn('min-w-0 flex-1', wrap)}>
      <div className="flex items-center">
        <Input {...props} {...events} ref={field} />
        {button('-ml-11 md:-ml-8')}
      </div>
      <Thumbs field={field} value={props.value} />
    </div>
  );
}

/** Chooses one picture, such as the one of a person or the cover of a course. */
export function PicturePick({
  children,
  square,
  most,
  onPick,
  variant = 'secondary'
}: {
  children: React.ReactNode;
  square?: boolean;
  most?: number;
  onPick: (key: string) => void;
  variant?: 'secondary' | 'ghost';
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const take = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      onPick((await addPicture(file, { square, most })).key);
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <input
        ref={picker}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={event => {
          void take(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <Button type="button" variant={variant} disabled={busy} onClick={() => picker.current?.click()}>
        {busy ? <LoaderCircle className="animate-spin" /> : <ImagePlus />}
        {children}
      </Button>
    </>
  );
}
