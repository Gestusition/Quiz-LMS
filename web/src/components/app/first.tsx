import { usePhone } from '@/hooks/use-media';
import type { Art, Tone } from '@/lib/art';
import { DotArt } from './dot-art';
import { CourseIcon } from './glyphs';
import { SWAP } from './motion';

/**
 * The top of a first page: the one thing that comes next, in front of the drawing of its course. The drawing stands on
 * the lower edge, and nothing frames it.
 */
export function First({
  course,
  above,
  title,
  text,
  action,
  aside,
  tabs
}: {
  course?: { title: string; icon: string; color: string; art: Art; tone: Tone };
  /** Stands over the title. Without it, the name of the course does. */
  above?: string;
  title: string;
  text: string;
  action: React.ReactNode;
  aside?: React.ReactNode;
  /** Other things of the same kind, in place of the line above the title. */
  tabs?: React.ReactNode;
}) {
  const phone = usePhone();
  return (
    <section className="relative flex flex-col overflow-hidden md:h-[318px] md:shrink-0 md:justify-end short:h-[214px]">
      <DotArt
        art={course?.art ?? 'sphere'}
        tone={course?.tone}
        color={course?.color}
        fit={phone ? 'all' : 'window'}
        rest={20}
        className="h-[196px] w-full shrink-0 md:absolute md:inset-y-0 md:right-0 md:h-full md:w-[64%] md:[mask-image:linear-gradient(90deg,transparent_6%,#000_42%)]"
      />
      <div className="relative px-5 pt-3 pb-3 md:max-w-[52%] md:px-7 md:pb-8 short:pb-5">
        {tabs}
        <div key={title} className={SWAP}>
          {!tabs && (above || course) && (
            <p className="flex items-center gap-2">
              {course && <CourseIcon course={course} className="size-[17px] md:size-4" />}
              <span className="truncate">{above ?? course!.title}</span>
            </p>
          )}
          <h2 className="mt-1.5 text-[40px] leading-[44px] font-medium tracking-[-0.045em] wrap-break-word md:text-[50px] md:leading-[54px] short:mt-1 short:text-[42px] short:leading-[46px]">
            {title}
          </h2>
          <p className="mt-2 text-[15px] leading-[22px] text-soft short:mt-1">{text}</p>
          <div className="mt-5 flex flex-wrap short:mt-3 items-center gap-x-4 gap-y-2.5">
            {action}
            {aside && <span className="text-muted-foreground">{aside}</span>}
          </div>
        </div>
      </div>
    </section>
  );
}
