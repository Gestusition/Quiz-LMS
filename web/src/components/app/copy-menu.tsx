import { useQuery } from '@tanstack/react-query';
import { DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { useUser } from '@/lib/session';
import type { CourseList } from '@/lib/types';
import { CourseIcon } from './glyphs';

/** Items of a menu that copy something here or into another course of the same teacher. */
export function CopyItems({ courseId, onCopy, here = 'Make a copy' }: { courseId: number; onCopy: (courseId: number) => void; here?: string }) {
  const user = useUser();
  const { data = [] } = useQuery<CourseList>({ queryKey: ['/courses'], staleTime: 60_000 });
  const others = data.filter(course => course.id !== courseId && (course.role === 'teacher' || (user.role === 'admin' && course.current))).slice(0, 15);
  return (
    <>
      <DropdownMenuItem onSelect={() => onCopy(courseId)}>{here}</DropdownMenuItem>
      {others.length > 0 && <><DropdownMenuSeparator /><DropdownMenuLabel className="font-normal text-muted-foreground">Copy into</DropdownMenuLabel>{others.map(course => <DropdownMenuItem key={course.id} onSelect={() => onCopy(course.id)}><CourseIcon course={course} /><span className="truncate">{course.title}{!course.current && `, ${course.term}`}</span></DropdownMenuItem>)}</>}
    </>
  );
}
