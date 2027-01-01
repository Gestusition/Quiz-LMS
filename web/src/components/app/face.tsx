import { useMutation } from '@tanstack/react-query';
import { Camera, Minus, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { messageOf } from '@/lib/api';
import { cutOut, hold, type Spot } from '@/lib/crop';
import { addPicture } from '@/lib/pictures';
import { Avatar } from './glyphs';

const VIEW = 264;
const STEP = 12;

/** The picture under a round window. It can be moved and made larger, so that a face at the edge is not cut off. */
function Cut({ file, onDone, onClose }: { file: File; onDone: (key: string) => void; onClose: () => void }) {
  const [url, setUrl] = useState('');
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [spot, setSpot] = useState<Spot>({ x: 0, y: 0, zoom: 1 });
  const from = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  const go = (change: (old: Spot) => Spot) => {
    if (size) setSpot(old => hold(change(old), size, VIEW));
  };
  const zoom = (by: number) => go(old => ({ ...old, zoom: old.zoom + by }));
  const save = useMutation({
    mutationFn: () => addPicture(file, { most: 384, cut: cutOut(spot, size!, VIEW) }),
    onSuccess: ({ key }) => onDone(key),
    onError: error => toast.error(messageOf(error))
  });
  const scale = size ? (VIEW / Math.min(size.width, size.height)) * spot.zoom : 1;
  return (
    <Dialog open onOpenChange={next => !next && onClose()}>
      <DialogContent className="justify-items-center gap-4 sm:max-w-sm">
        <div className="justify-self-start">
          <DialogTitle className="text-[17px] font-semibold">Your picture</DialogTitle>
          <DialogDescription>Move it until it fits into the circle.</DialogDescription>
        </div>
        <div
          role="group"
          tabIndex={0}
          aria-label="Move the picture with the arrow keys"
          className="relative cursor-grab touch-none overflow-hidden rounded-full bg-accent outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:cursor-grabbing"
          style={{ width: VIEW, height: VIEW }}
          onPointerDown={event => {
            event.currentTarget.setPointerCapture(event.pointerId);
            from.current = { x: event.clientX - spot.x, y: event.clientY - spot.y };
          }}
          onPointerMove={event => {
            const start = from.current;
            if (start) go(old => ({ ...old, x: event.clientX - start.x, y: event.clientY - start.y }));
          }}
          onPointerUp={() => (from.current = null)}
          onPointerCancel={() => (from.current = null)}
          onWheel={event => zoom(-event.deltaY / 500)}
          onKeyDown={event => {
            const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
            if (!move) return;
            event.preventDefault();
            go(old => ({ ...old, x: old.x + move[0]! * STEP, y: old.y + move[1]! * STEP }));
          }}
        >
          {url && (
            <img
              src={url}
              alt=""
              draggable={false}
              onLoad={({ currentTarget: image }) => setSize({ width: image.naturalWidth, height: image.naturalHeight })}
              onError={() => {
                toast.error('This browser cannot read the picture. Save it as .jpg or .png first.');
                onClose();
              }}
              className="absolute top-1/2 left-1/2 max-w-none"
              style={{
                width: size ? size.width * scale : undefined,
                transform: `translate(-50%, -50%) translate(${spot.x}px, ${spot.y}px)`,
                visibility: size ? 'visible' : 'hidden'
              }}
            />
          )}
        </div>
        <div className="flex w-full max-w-[264px] items-center gap-2">
          <Button variant="ghost" size="icon" aria-label="Smaller" onClick={() => zoom(-0.25)}>
            <Minus />
          </Button>
          <input
            type="range"
            aria-label="Size"
            min={1}
            max={4}
            step={0.01}
            value={spot.zoom}
            onChange={event => {
              const next = Number(event.target.value);
              go(old => ({ ...old, zoom: next }));
            }}
            className="h-9 min-w-0 flex-1 accent-foreground"
          />
          <Button variant="ghost" size="icon" aria-label="Larger" onClick={() => zoom(0.25)}>
            <Plus />
          </Button>
        </div>
        <div className="flex gap-1.5 justify-self-end">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!size || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? 'Saving' : 'Use it'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** The own picture. A click on it chooses another one. */
export function Face({
  name,
  picture,
  onChange
}: {
  name: string;
  picture: string | null;
  onChange: (key: string | null) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const choose = () => picker.current?.click();
  return (
    <div className="grid w-fit shrink-0 justify-items-center gap-2">
      <input
        ref={picker}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={event => {
          setFile(event.target.files?.[0] ?? null);
          event.target.value = '';
        }}
      />
      <button
        type="button"
        onClick={choose}
        aria-label={picture ? 'Change your picture' : 'Add a picture of yourself'}
        className="group relative rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <Avatar name={name} picture={picture} className="size-24 text-[32px] md:size-24 md:text-[32px]" />
        <span className="absolute right-0 bottom-0 grid size-8 place-items-center rounded-full bg-primary text-primary-foreground ring-3 ring-card transition-transform group-hover:scale-110">
          <Camera aria-hidden className="size-4" />
        </span>
      </button>
      {picture && (
        <Button variant="ghost" onClick={() => onChange(null)}>
          Remove
        </Button>
      )}
      {file && (
        <Cut
          key={`${file.name} ${file.lastModified}`}
          file={file}
          onClose={() => setFile(null)}
          onDone={key => {
            setFile(null);
            onChange(key);
          }}
        />
      )}
    </div>
  );
}
