import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/utils';

/** One way to move for everything that opens, closes or changes place. Whoever asked for less motion gets none. */
export const GLIDE = { duration: 0.28, ease: [0.32, 0.72, 0, 1] } as const;

const shut = { height: 0, opacity: 0, overflow: 'hidden' } as const;
/** While it moves it is cut off at its edge. Afterwards it is not, or the ring around a button in it would be cut too. */
const open = { height: 'auto', opacity: 1, overflow: 'hidden', transitionEnd: { overflow: 'visible' } } as const;

/** Something that opens below a button, and closes again. */
export const Reveal = ({
  show,
  className,
  children
}: {
  show: boolean;
  className?: string;
  children: React.ReactNode;
}) => (
  <AnimatePresence initial={false}>
    {show && (
      <motion.div initial={shut} animate={open} exit={shut} transition={GLIDE} className={className}>
        {children}
      </motion.div>
    )}
  </AnimatePresence>
);

/** A line in a list that closes its gap when it goes. Its list has to be an `AnimatePresence`. */
export const Goes = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <motion.div initial={shut} animate={open} exit={shut} transition={GLIDE} className={className}>
    {children}
  </motion.div>
);

/** Marks what is chosen, and slides from one to the next. Those that share a name belong together. */
export const Chosen = ({ name, className }: { name: string; className?: string }) => (
  <motion.span aria-hidden layoutId={name} transition={GLIDE} className={cn('absolute inset-0 -z-10', className)} />
);

/** Comes up softly in place of something else. A new `key` starts it again. */
export const SWAP = 'animate-swap motion-reduce:animate-none';
