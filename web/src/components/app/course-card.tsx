import { useQuery } from '@tanstack/react-query';
import { Link } from '@/lib/router';
import { pictureUrl } from '@/lib/pictures';
import { useUser } from '@/lib/session';
import type { Art, Tone } from '@/lib/art';
import type { CourseList } from '@/lib/types';
import { cn } from '@/lib/utils';
import { DotArt } from './dot-art';
import { CourseIcon } from './glyphs';
import { points } from './work-row';

/** What a course looks like: the picture of its teacher, or a drawing. */
export const CourseArt = ({
  course,
  rest,
  calm,
  className
}: {
  course: { art: Art; tone: Tone; color: string; cover: string | null };
  /** After so many seconds the drawing stands still, until somebody points at it. */
  rest?: number;
  /** It moves only under the mouse or a finger. */
  calm?: boolean;
  className?: string;
}) =>
  course.cover ? (
    <img src={pictureUrl(course.cover)} alt="" loading="lazy" className={cn('absolute object-cover', className)} />
  ) : (
    <DotArt
      art={course.art}
      tone={course.tone}
      color={course.color}
      rest={rest}
      calm={calm}
      className={cn('absolute', className)}
    />
  );

/** The sign of a course on a tile of its own, in front of the drawing. */
export const CourseTile = ({ course, className }: { course: { icon: string; color: string }; className?: string }) => (
  <span
    className={cn(
      'grid size-11 shrink-0 place-items-center rounded-xl bg-card shadow-[0_0_0_1px_var(--border),0_4px_12px_-4px_rgb(0_0_0/0.18)]',
      className
    )}
  >
    <CourseIcon course={course} className="size-[22px]" />
  </span>
);

type Row = CourseList[number];
interface Graded {
  id: number;
  percent: number | null;
  letter: string | null;
}

export function CourseCard({ course, over }: { course: Row; /** Its term has ended. */ over: boolean }) {
  const user = useUser();
  const { data: grades } = useQuery<Graded[]>({ queryKey: ['/my/grades'], enabled: user.role === 'student' });
  const grade = grades?.find(row => row.id === course.id);
  const share = course.weeks ? course.week / course.weeks : 0;
  return (
    <Link
      to={`/courses/${course.id}`}
      className="group flex flex-col overflow-hidden rounded-xl bg-card shadow-[0_0_0_1px_var(--border)] transition-shadow duration-200 outline-none hover:shadow-[0_0_0_1px_var(--input),0_10px_28px_-14px_rgb(0_0_0/0.28)] focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="relative block h-[124px] overflow-hidden border-b bg-muted">
        <CourseArt
          course={course}
          rest={5}
          className="inset-0 size-full transition-transform duration-500 ease-panel group-hover:scale-[1.03]"
        />
        <CourseTile course={course} className="absolute bottom-3 left-4" />
      </span>
      <span className="flex flex-1 flex-col px-4 pt-3 pb-3.5">
        <span className="flex items-baseline gap-2">
          <span className="truncate text-[17px] font-medium tracking-[-0.01em] md:text-[15px]">{course.title}</span>
          {!course.published && <span className="ml-auto shrink-0 text-muted-foreground">Draft</span>}
          {grade?.percent != null && (
            <span className="ml-auto shrink-0 font-semibold">
              {points(grade.percent)} <span className="font-normal text-muted-foreground">{grade.letter}</span>
            </span>
          )}
        </span>
        <span className="mt-0.5 truncate text-[13px] text-muted-foreground md:text-xs">
          {[course.code, user.role === 'teacher' ? '' : course.teachers].filter(Boolean).join(', ')}
        </span>
        <span className="mt-3 flex items-center gap-2.5 text-[13px] text-muted-foreground md:text-xs">
          {course.weeks > 0 && !over && (
            <>
              <span aria-hidden className="h-1 flex-1 overflow-hidden rounded-full bg-accent">
                <i className="block h-full rounded-full bg-foreground" style={{ width: `${share * 100}%` }} />
              </span>
              <span className="shrink-0">
                Week {Math.max(1, course.week)} of {course.weeks}
              </span>
            </>
          )}
          {over && <span>{course.weeks === 1 ? '1 week' : `${course.weeks} weeks`}</span>}
          {user.role !== 'student' && (
            <span className={cn('shrink-0', over && 'ml-auto')}>
              {course.students === 1 ? '1 student' : `${course.students} students`}
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}
