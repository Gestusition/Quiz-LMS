import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { Input } from '@/components/ui/input';
import type { Picked, School } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Choice } from './controls';
import { Avatar } from './glyphs';

/** Finds people by name or number, or takes a whole class at once. */
export function PeoplePicker({
  role,
  picked,
  onChange,
  hide = []
}: {
  role: 'student' | 'teacher';
  picked: Picked[];
  onChange: (picked: Picked[]) => void;
  hide?: number[];
}) {
  const [query, setQuery] = useState('');
  const [classId, setClassId] = useState<number | null>(null);
  const q = useDeferredValue(query.trim());
  const { data: school } = useQuery<School>({ queryKey: ['/school'], enabled: role === 'student' });
  const { data } = useQuery<Picked[]>({
    queryKey: [`/people-picker?role=${role}&q=${encodeURIComponent(q)}${classId ? `&classId=${classId}` : ''}`],
    placeholderData: old => old
  });
  const classes =
    school?.faculties.flatMap(faculty =>
      faculty.departments.flatMap(department =>
        department.classes.map(room => ({
          value: room.id as number | null,
          label: `${department.name} ${room.year}${room.section}`
        }))
      )
    ) ?? [];
  const list = (data ?? []).filter(person => !hide.includes(person.id));
  const has = (id: number) => picked.some(person => person.id === id);
  const all = list.length > 0 && list.every(person => has(person.id));
  const toggle = (person: Picked) =>
    onChange(has(person.id) ? picked.filter(other => other.id !== person.id) : [...picked, person]);
  return (
    <div>
      <div className="flex gap-2">
        <Input
          autoFocus
          aria-label="Name or number"
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="Name or number"
        />
        {role === 'student' && classes.length > 0 && (
          <Choice
            label="Class"
            value={classId}
            onChange={setClassId}
            items={[{ value: null, label: 'Any class' }, ...classes]}
            className="w-[46%] shrink-0"
          />
        )}
      </div>
      {classId !== null && list.length > 0 && (
        <button
          type="button"
          className="mt-2 font-medium hover:underline"
          onClick={() =>
            onChange(
              all
                ? picked.filter(person => !list.some(other => other.id === person.id))
                : [...picked, ...list.filter(person => !has(person.id))]
            )
          }
        >
          {all ? 'Take all out' : `Choose all ${list.length}`}
        </button>
      )}
      <ul className="mt-2 h-64 overflow-y-auto overscroll-contain">
        {list.map(person => (
          <li key={person.id}>
            <button
              type="button"
              aria-pressed={has(person.id)}
              onClick={() => toggle(person)}
              className={cn(
                'flex h-12 w-full items-center gap-3 rounded-md px-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-9',
                has(person.id) ? 'bg-accent' : 'hover:bg-muted'
              )}
            >
              <Avatar name={person.name} picture={person.picture} className="md:size-6 md:text-[9.5px]" />
              <span className="truncate font-medium">{person.name}</span>
              <span className="ml-auto text-muted-foreground">{person.number}</span>
              <Check className={cn('size-4 text-brand', !has(person.id) && 'opacity-0')} />
            </button>
          </li>
        ))}
        {data && !list.length && <li className="py-10 text-center text-muted-foreground">Nobody found.</li>}
      </ul>
    </div>
  );
}
