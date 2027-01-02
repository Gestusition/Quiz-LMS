import { useAssistantBeside } from '@/lib/assistant';
import { useMutation } from '@tanstack/react-query';
import {
  AlignLeft,
  ArrowDownUp,
  ChartSpline,
  Check,
  CircleDot,
  Hash,
  ImagePlus,
  ListOrdered,
  Plus,
  SquareCheck,
  Table2,
  TextCursorInput,
  ToggleLeft,
  Trash2,
  X,
  type LucideIcon,
  Sparkles
} from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { blankContent, newId } from '../../../../shared/blank';
import { withoutKey } from '../../../../shared/content';
import type {
  AnswerValue,
  Blank,
  Figure as FigureData,
  QuestionContent,
  QuestionKind
} from '../../../../shared/questions';
import { Choice, NumberInput, Toggle } from '@/components/app/controls';
import { Field } from '@/components/app/field';
import { Figure } from '@/components/app/figure';
import { Prose } from '@/components/app/prose';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PictureInput, PictureTextarea } from '@/components/app/picture';
import { Textarea } from '@/components/ui/textarea';
import { api, messageOf } from '@/lib/api';
import { parseExpression } from '@/lib/expression';
import { shrink } from '@/lib/pictures';
import { cn } from '@/lib/utils';
import { AnswerInput, letter } from './answer';

export const QUESTION_KIND: Record<QuestionKind, { label: string; icon: LucideIcon }> = {
  choice: { label: 'Multiple choice', icon: CircleDot },
  choices: { label: 'Several right answers', icon: SquareCheck },
  truth: { label: 'True or false', icon: ToggleLeft },
  text: { label: 'Short text', icon: TextCursorInput },
  number: { label: 'Number', icon: Hash },
  order: { label: 'Put in order', icon: ArrowDownUp },
  table: { label: 'Table', icon: Table2 },
  parts: { label: 'Several parts', icon: ListOrdered },
  essay: { label: 'Essay', icon: AlignLeft }
};
export const LEVEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' } as const;

export interface QuestionDraft {
  topic: string;
  prompt: string;
  figure: FigureData | null;
  content: QuestionContent;
  hint: string;
  explanation: string;
  level: keyof typeof LEVEL;
  points: number;
  penalty: number | null;
  byHand: boolean;
}
export const newQuestion = (topic = ''): QuestionDraft => ({
  topic,
  prompt: '',
  figure: null,
  content: blankContent('choice'),
  hint: '',
  explanation: '',
  level: 'medium',
  points: 5,
  penalty: null,
  byHand: false
});
export const PENALTIES = [0, 0.25, 0.33, 0.5, 1].map(value => ({
  value,
  label: value ? `${Math.round(value * 100)}% of the points` : 'Nothing'
}));

type Edit<K extends QuestionKind> = {
  content: Extract<QuestionContent, { kind: K }>;
  onChange: (content: QuestionContent) => void;
};
const replace = <T,>(list: T[], index: number, patch: Partial<T>) =>
  list.map((item, other) => (other === index ? { ...item, ...patch } : item));
const without = <T,>(list: T[], index: number) => list.filter((_, other) => other !== index);

const RowButton = (props: React.ComponentProps<typeof Button>) => (
  <Button type="button" variant="ghost" size="icon" {...props} />
);
const AddRow = ({
  children,
  onClick,
  disabled
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) => (
  <Button type="button" variant="ghost" className="-ml-4 md:-ml-3.5" disabled={disabled} onClick={onClick}>
    <Plus />
    {children}
  </Button>
);

function OptionsEdit({ content, onChange }: Edit<'choice' | 'choices'>) {
  const rights = [content.right].flat();
  const mark = (id: string) =>
    onChange(
      content.kind === 'choice'
        ? { ...content, right: id }
        : { ...content, right: rights.includes(id) ? rights.filter(other => other !== id) : [...rights, id] }
    );
  const remove = (index: number) => {
    const options = without(content.options, index);
    const left = rights.filter(id => options.some(option => option.id === id));
    onChange(
      content.kind === 'choice'
        ? { ...content, options, right: left[0] ?? options[0]!.id }
        : { ...content, options, right: left }
    );
  };
  return (
    <div className="space-y-2">
      {content.options.map((option, index) => {
        const on = rights.includes(option.id);
        return (
          <div
            key={option.id}
            className={cn(
              'flex items-center gap-2 rounded-lg pr-1 pl-3 transition-shadow',
              on
                ? 'shadow-[inset_0_0_0_1.5px_var(--ok)]'
                : 'shadow-[inset_0_0_0_1px_var(--input)] focus-within:shadow-[inset_0_0_0_1.5px_var(--faint)]'
            )}
          >
            <button
              type="button"
              role={content.kind === 'choice' ? 'radio' : 'checkbox'}
              aria-checked={on}
              aria-label={`Answer ${letter(index)} is right`}
              onClick={() => mark(option.id)}
              className={cn(
                'relative grid size-5 shrink-0 place-items-center outline-none after:absolute after:-inset-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:size-4 md:after:-inset-1.5',
                content.kind === 'choice' ? 'rounded-full' : 'rounded-sm',
                on
                  ? 'bg-ok text-white dark:text-background'
                  : 'shadow-[inset_0_0_0_1.5px_var(--faint)] hover:shadow-[inset_0_0_0_1.5px_var(--ok)]'
              )}
            >
              {on && <Check className="size-3" />}
            </button>
            <div className="min-w-0 flex-1 md:flex md:items-center">
              <PictureInput
                aria-label={`Answer ${letter(index)}`}
                value={option.text}
                onChange={event =>
                  onChange({ ...content, options: replace(content.options, index, { text: event.target.value }) })
                }
                placeholder={`Answer ${letter(index)}`}
                className="h-11 rounded-none bg-transparent px-0 shadow-none placeholder:text-faint focus-visible:shadow-none md:h-10 md:px-0 md:text-[14.5px]"
                wrap={cn(option.text.includes('/api/pictures/') && 'pb-3')}
              />
              <input
                aria-label={`Note on answer ${letter(index)}, only for teachers`}
                value={option.note}
                onChange={event =>
                  onChange({ ...content, options: replace(content.options, index, { note: event.target.value }) })
                }
                placeholder={on ? '' : 'Why somebody picks this'}
                className="h-8 w-full min-w-0 bg-transparent text-[13px] text-muted-foreground outline-none placeholder:text-faint max-md:-mt-1.5 md:h-10 md:w-[210px] md:text-right md:text-[12.5px]"
              />
            </div>
            <RowButton
              aria-label={`Remove answer ${letter(index)}`}
              disabled={content.options.length < 3}
              onClick={() => remove(index)}
            >
              <X />
            </RowButton>
          </div>
        );
      })}
      <AddRow
        disabled={content.options.length >= 12}
        onClick={() => onChange({ ...content, options: [...content.options, { id: newId(), text: '', note: '' }] })}
      >
        Add an answer
      </AddRow>
    </div>
  );
}

/** A right text, or several that count as right, one on each line. */
const Accepted = ({
  accept,
  onChange,
  id
}: {
  accept: string[];
  onChange: (accept: string[]) => void;
  id?: string;
}) => (
  <Textarea
    id={id}
    aria-label="Right answers, one on each line"
    value={accept.join('\n')}
    onChange={event => onChange(event.target.value.split('\n'))}
    placeholder="One right answer on each line"
    className="min-h-11 md:min-h-9"
  />
);

function BlankEdit({ blank, onChange, label }: { blank: Blank; onChange: (blank: Blank) => void; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <Choice
        label={`${label}: kind`}
        value={blank.kind}
        onChange={kind =>
          onChange(
            kind === 'number'
              ? { kind, value: 0, tolerance: 0 }
              : kind === 'pick'
                ? { kind, options: ['+', '-'], right: '+' }
                : { kind, accept: [''], exactCase: false }
          )
        }
        items={[
          { value: 'number', label: 'Number' },
          { value: 'text', label: 'Text' },
          { value: 'pick', label: 'Choice' }
        ]}
        className="w-[104px] shrink-0 max-md:w-[120px]"
      />
      {blank.kind === 'number' ? (
        <>
          <NumberInput
            aria-label={`${label}: value`}
            step="any"
            value={blank.value}
            onChange={value => onChange({ ...blank, value: value ?? 0 })}
          />
          <span className="text-muted-foreground">±</span>
          <NumberInput
            aria-label={`${label}: tolerance`}
            step="any"
            min={0}
            value={blank.tolerance}
            onChange={tolerance => onChange({ ...blank, tolerance: tolerance ?? 0 })}
            className="w-20 shrink-0"
          />
        </>
      ) : blank.kind === 'pick' ? (
        <>
          <Input
            aria-label={`${label}: choices, separated by a semicolon`}
            value={blank.options.join('; ')}
            onChange={event => {
              const options = event.target.value.split(/;\s?/);
              onChange({ ...blank, options, right: options.includes(blank.right) ? blank.right : options[0]! });
            }}
            placeholder="+; -"
          />
          <Choice
            label={`${label}: the right one`}
            value={blank.right}
            onChange={right => onChange({ ...blank, right })}
            items={[...new Set(blank.options)].filter(Boolean).map(option => ({ value: option, label: option }))}
            className="w-[104px] shrink-0 max-md:w-[120px]"
          />
        </>
      ) : (
        <Input
          aria-label={`${label}: right answers, separated by a semicolon`}
          value={blank.accept.join('; ')}
          onChange={event => onChange({ ...blank, accept: event.target.value.split(/;\s?/) })}
          placeholder="yes; evet"
        />
      )}
    </div>
  );
}

function TableEdit({ content, onChange }: Edit<'table'>) {
  const [cell, setCell] = useState<string | null>(Object.keys(content.blanks)[0] ?? null);
  const set = (patch: Partial<typeof content>) => onChange({ ...content, ...patch });
  const clean = (columns: typeof content.columns, rows: number) => {
    const inside = (key: string) => {
      const [row, column] = key.split(':');
      return Number(row) < rows && columns.some(item => item.id === column);
    };
    const keep = <T,>(cells: Record<string, T>) =>
      Object.fromEntries(Object.entries(cells).filter(([key]) => inside(key)));
    set({ columns, rows, given: keep(content.given), blanks: keep(content.blanks) });
  };
  const blank = cell ? content.blanks[cell] : undefined;
  const turn = (key: string) => {
    const { [key]: old, ...blanks } = content.blanks;
    const { [key]: _given, ...given } = content.given;
    set(old ? { blanks } : { given, blanks: { ...content.blanks, [key]: { kind: 'number', value: 0, tolerance: 0 } } });
  };
  return (
    <div>
      <div className="overflow-x-auto pb-1">
        <table className="border-separate border-spacing-1">
          <thead>
            <tr>
              {content.columns.map((column, index) => (
                <th key={column.id} className="min-w-28 font-normal">
                  <div className="flex items-center">
                    <Input
                      aria-label={`Name of column ${index + 1}`}
                      value={column.label}
                      onChange={event =>
                        set({ columns: replace(content.columns, index, { label: event.target.value }) })
                      }
                      placeholder={`Column ${index + 1}`}
                      className="font-medium"
                    />
                    {content.columns.length > 1 && (
                      <RowButton
                        aria-label={`Remove column ${index + 1}`}
                        onClick={() => clean(without(content.columns, index), content.rows)}
                      >
                        <X />
                      </RowButton>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: content.rows }, (_, row) => (
              <tr key={row}>
                {content.columns.map((column, index) => {
                  const key = `${row}:${column.id}`;
                  const own = content.blanks[key];
                  return (
                    <td key={key}>
                      {own ? (
                        <button
                          type="button"
                          aria-label={`Blank in row ${row + 1}, column ${index + 1}`}
                          aria-pressed={cell === key}
                          onClick={() => setCell(key)}
                          className={cn(
                            'h-12 w-full rounded-md px-3 text-left font-medium md:h-9',
                            cell === key ? 'shadow-[inset_0_0_0_1.5px_var(--ok)]' : 'shadow-[inset_0_0_0_1px_var(--ok)]'
                          )}
                        >
                          {own.kind === 'number'
                            ? own.value
                            : own.kind === 'pick'
                              ? own.right
                              : own.accept[0] || 'Text'}
                        </button>
                      ) : (
                        <Input
                          aria-label={`Row ${row + 1}, column ${index + 1}`}
                          value={content.given[key] ?? ''}
                          onFocus={() => setCell(key)}
                          onChange={event => set({ given: { ...content.given, [key]: event.target.value } })}
                          placeholder="Given"
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-1 flex flex-wrap gap-1">
        <AddRow disabled={content.rows >= 20} onClick={() => set({ rows: content.rows + 1 })}>
          Row
        </AddRow>
        <AddRow
          disabled={content.columns.length >= 8}
          onClick={() => set({ columns: [...content.columns, { id: newId(), label: '' }] })}
        >
          Column
        </AddRow>
        {content.rows > 1 && (
          <Button type="button" variant="ghost" onClick={() => clean(content.columns, content.rows - 1)}>
            <X />
            Last row
          </Button>
        )}
      </div>
      {cell && (
        <div className="mt-2 rounded-lg bg-muted p-3">
          <Toggle
            label="The student fills in the chosen cell"
            checked={Boolean(blank)}
            onChange={() => turn(cell)}
            disabled={Boolean(blank) && Object.keys(content.blanks).length === 1}
          />
          {blank && (
            <div className="mt-2 max-w-md">
              <BlankEdit
                label="Chosen cell"
                blank={blank}
                onChange={next => set({ blanks: { ...content.blanks, [cell]: next } })}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ContentEdit({
  content,
  onChange
}: {
  content: QuestionContent;
  onChange: (content: QuestionContent) => void;
}) {
  switch (content.kind) {
    case 'choice':
    case 'choices':
      return <OptionsEdit content={content} onChange={onChange} />;
    case 'truth':
      return (
        <div className="flex gap-2">
          {[true, false].map(value => (
            <Button
              key={String(value)}
              type="button"
              variant={content.right === value ? 'default' : 'secondary'}
              aria-pressed={content.right === value}
              onClick={() => onChange({ ...content, right: value })}
            >
              {content.right === value && <Check />}
              {value ? 'True' : 'False'}
            </Button>
          ))}
        </div>
      );
    case 'text':
      return (
        <div className="max-w-md space-y-2">
          <Accepted accept={content.accept} onChange={accept => onChange({ ...content, accept })} />
          <Toggle
            label="Capital letters count"
            checked={content.exactCase}
            onChange={exactCase => onChange({ ...content, exactCase })}
          />
        </div>
      );
    case 'number':
      return (
        <div className="grid max-w-md grid-cols-3 gap-2.5">
          <Field label="Right answer">
            {props => (
              <NumberInput
                {...props}
                step="any"
                value={content.value}
                onChange={value => onChange({ ...content, value: value ?? 0 })}
              />
            )}
          </Field>
          <Field label="Off by at most">
            {props => (
              <NumberInput
                {...props}
                step="any"
                min={0}
                value={content.tolerance}
                onChange={tolerance => onChange({ ...content, tolerance: tolerance ?? 0 })}
              />
            )}
          </Field>
          <Field label="Unit">
            {props => (
              <Input
                {...props}
                value={content.unit}
                onChange={event => onChange({ ...content, unit: event.target.value })}
                placeholder="cm"
              />
            )}
          </Field>
        </div>
      );
    case 'order':
      return (
        <div className="space-y-2">
          <p className="text-muted-foreground">Write the steps in the right order. Students get them mixed.</p>
          {content.items.map((item, index) => (
            <div key={item.id} className="flex items-center gap-2">
              <span className="w-4 text-right text-muted-foreground">{index + 1}</span>
              <PictureInput
                aria-label={`Step ${index + 1}`}
                value={item.text}
                onChange={event =>
                  onChange({ ...content, items: replace(content.items, index, { text: event.target.value }) })
                }
              />
              <RowButton
                aria-label={`Remove step ${index + 1}`}
                disabled={content.items.length < 3}
                onClick={() => onChange({ ...content, items: without(content.items, index) })}
              >
                <X />
              </RowButton>
            </div>
          ))}
          <AddRow
            disabled={content.items.length >= 12}
            onClick={() => onChange({ ...content, items: [...content.items, { id: newId(), text: '' }] })}
          >
            Add a step
          </AddRow>
        </div>
      );
    case 'table':
      return <TableEdit content={content} onChange={onChange} />;
    case 'parts':
      return (
        <div className="space-y-3">
          {content.parts.map((part, index) => (
            <div key={part.id} className="flex gap-2">
              <span className="w-4 pt-3.5 text-right text-muted-foreground md:pt-2.5">
                {letter(index).toLowerCase()})
              </span>
              <div className="min-w-0 flex-1 space-y-1.5">
                <PictureInput
                  aria-label={`Text of part ${index + 1}`}
                  value={part.label}
                  onChange={event =>
                    onChange({ ...content, parts: replace(content.parts, index, { label: event.target.value }) })
                  }
                  placeholder="What is asked"
                />
                <BlankEdit
                  label={`Part ${index + 1}`}
                  blank={part.blank}
                  onChange={blank => onChange({ ...content, parts: replace(content.parts, index, { blank }) })}
                />
              </div>
              <NumberInput
                aria-label={`Weight of part ${index + 1}`}
                title="How much it counts, compared with the other parts"
                min={0.5}
                step={0.5}
                value={part.weight ?? 1}
                onChange={weight =>
                  onChange({ ...content, parts: replace(content.parts, index, { weight: weight ?? 1 }) })
                }
                className="w-16 shrink-0 text-center"
              />
              <RowButton
                aria-label={`Remove part ${index + 1}`}
                disabled={content.parts.length < 2}
                onClick={() => onChange({ ...content, parts: without(content.parts, index) })}
              >
                <X />
              </RowButton>
            </div>
          ))}
          <AddRow
            disabled={content.parts.length >= 12}
            onClick={() =>
              onChange({
                ...content,
                parts: [
                  ...content.parts,
                  { id: newId(), label: '', weight: 1, blank: { kind: 'number', value: 0, tolerance: 0 } }
                ]
              })
            }
          >
            Add a part
          </AddRow>
        </div>
      );
    case 'essay':
      return (
        <div className="space-y-4">
          <Field label="What a full answer contains, only for teachers">
            {props => (
              <Textarea
                {...props}
                value={content.key}
                onChange={event => onChange({ ...content, key: event.target.value })}
                className="min-h-20"
              />
            )}
          </Field>
          <div>
            <p className="mb-1.5 text-soft">How you give the points</p>
            <div className="space-y-2">
              {content.rubric.map((line, index) => (
                <div key={line.id} className="flex items-center gap-2">
                  <Input
                    aria-label={`Line ${index + 1}`}
                    value={line.label}
                    onChange={event =>
                      onChange({ ...content, rubric: replace(content.rubric, index, { label: event.target.value }) })
                    }
                    placeholder="Gives a reason"
                  />
                  <NumberInput
                    aria-label={`Points of line ${index + 1}`}
                    min={0}
                    step={0.5}
                    value={line.points}
                    onChange={points =>
                      onChange({ ...content, rubric: replace(content.rubric, index, { points: points ?? 0 }) })
                    }
                    className="w-20 shrink-0"
                  />
                  <RowButton
                    aria-label={`Remove line ${index + 1}`}
                    onClick={() => onChange({ ...content, rubric: without(content.rubric, index) })}
                  >
                    <X />
                  </RowButton>
                </div>
              ))}
            </div>
            <AddRow
              disabled={content.rubric.length >= 12}
              onClick={() =>
                onChange({ ...content, rubric: [...content.rubric, { id: newId(), label: '', points: 1 }] })
              }
            >
              Add a line
            </AddRow>
          </div>
        </div>
      );
  }
}

const problemOf = (f: string) => {
  try {
    parseExpression(f);
    return undefined;
  } catch (error) {
    return messageOf(error);
  }
};

function FigureEdit({
  courseId,
  figure,
  onChange
}: {
  courseId: number;
  figure: FigureData | null;
  onChange: (figure: FigureData | null) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const upload = useMutation({
    mutationFn: async (file: File) => {
      const small = await shrink(file);
      const form = new FormData();
      form.append(
        'files',
        small,
        `${file.name.replace(/\.[^.]+$/, '')}.${small.type.split('/')[1]!.replace('jpeg', 'jpg')}`
      );
      return api.post<{ id: number }>(`/courses/${courseId}/pictures`, form);
    },
    onSuccess: ({ id }, file) => onChange({ kind: 'image', fileId: id, alt: file.name.replace(/\.[^.]+$/, '') }),
    onError: error => toast.error(messageOf(error))
  });
  if (!figure)
    return (
      <div className="flex flex-wrap gap-1.5">
        <input
          ref={picker}
          type="file"
          accept="image/*"
          hidden
          onChange={event => {
            const file = event.target.files?.[0];
            if (file) upload.mutate(file);
            event.target.value = '';
          }}
        />
        <Button
          type="button"
          variant="secondary"
          onClick={() => onChange({ kind: 'plot', f: 'x^2 - 2', x: [-3, 3], y: null, tangentAt: null })}
        >
          <ChartSpline />
          Graph
        </Button>
        <Button type="button" variant="secondary" disabled={upload.isPending} onClick={() => picker.current?.click()}>
          <ImagePlus />
          {upload.isPending ? 'Uploading' : 'Picture'}
        </Button>
      </div>
    );
  const remove = (
    <Button type="button" variant="ghost" onClick={() => onChange(null)}>
      <Trash2 />
      Remove
    </Button>
  );
  if (figure.kind === 'image')
    return (
      <div>
        <Figure figure={figure} />
        <div className="mt-2 flex items-end gap-2">
          <Field label="What the picture shows, for people who cannot see it" className="flex-1">
            {props => (
              <Input
                {...props}
                value={figure.alt}
                onChange={event => onChange({ ...figure, alt: event.target.value })}
              />
            )}
          </Field>
          {remove}
        </div>
      </div>
    );
  const range = (index: 0 | 1) => (value: number | null) =>
    onChange({ ...figure, x: index ? [figure.x[0], value ?? 0] : [value ?? 0, figure.x[1]] });
  return (
    <div>
      <Figure figure={figure} className="md:h-56" />
      <div className="mt-3 grid grid-cols-2 gap-2.5 md:grid-cols-[1fr_80px_80px_110px_auto] md:items-start">
        <Field label="f(x)" error={problemOf(figure.f)} className="max-md:col-span-2">
          {props => (
            <Input
              {...props}
              value={figure.f}
              onChange={event => onChange({ ...figure, f: event.target.value })}
              spellCheck={false}
              className="font-mono"
            />
          )}
        </Field>
        <Field label="From">
          {props => <NumberInput {...props} step="any" value={figure.x[0]} onChange={range(0)} />}
        </Field>
        <Field label="To">
          {props => <NumberInput {...props} step="any" value={figure.x[1]} onChange={range(1)} />}
        </Field>
        <Field label="Tangent at">
          {props => (
            <NumberInput
              {...props}
              step="any"
              value={figure.tangentAt}
              onChange={tangentAt => onChange({ ...figure, tangentAt })}
              placeholder="None"
            />
          )}
        </Field>
        <div className="self-end">{remove}</div>
      </div>
    </div>
  );
}

/** The question as a student gets it. Answers that are given here go nowhere. */
export function QuestionPreview({ question }: { question: QuestionDraft }) {
  const [answer, setAnswer] = useState<AnswerValue>(null);
  const content = withoutKey(question.content);
  return (
    <div>
      <Prose className="text-[18px] leading-[27px] font-medium tracking-[-0.01em] text-foreground md:text-[19px] md:leading-[29px]">
        {question.prompt || 'The question is empty.'}
      </Prose>
      {question.figure && <Figure figure={question.figure} className="mt-5" />}
      <div className="mt-5">
        <AnswerInput
          content={content.kind === 'order' ? { ...content, items: [...content.items].reverse() } : content}
          answer={answer}
          onChange={setAnswer}
        />
      </div>
      {question.hint && (
        <details className="mt-5 text-soft">
          <summary className="w-fit cursor-pointer text-muted-foreground">Show a hint</summary>
          <Prose className="mt-2">{question.hint}</Prose>
        </details>
      )}
      {question.explanation && (
        <div className="mt-8 border-t pt-4">
          <p className="font-medium">After the quiz</p>
          <Prose className="mt-1">{question.explanation}</Prose>
        </div>
      )}
    </div>
  );
}

/** Written down when somebody leaves the field, because it changes the whole list. */
function QuizPoints({
  points,
  onPoints,
  locked,
  ...props
}: {
  points: number;
  onPoints: (points: number) => void;
  locked: boolean;
  id: string;
}) {
  const [value, setValue] = useState<number | null>(points);
  const done = () => {
    if (value && value > 0 && value !== points) onPoints(value);
    else setValue(points);
  };
  return (
    <NumberInput
      {...props}
      min={0.01}
      step={0.5}
      disabled={locked}
      value={value}
      onChange={setValue}
      onBlur={done}
      onKeyDown={event => {
        if (event.key === 'Enter') event.currentTarget.blur();
      }}
    />
  );
}

/** Lets the assistant write the explanation. It lands in the field, where the teacher reads and changes it. */
function Explain({
  courseId,
  question,
  onText
}: {
  courseId: number;
  question: QuestionDraft;
  onText: (text: string) => void;
}) {
  const assistant = useAssistantBeside();
  const write = useMutation({
    mutationFn: () => api.post<{ explanation: string }>('/assistant/explanation', { courseId, question }),
    onSuccess: ({ explanation }) => onText(explanation),
    onError: error => toast.error(messageOf(error))
  });
  if (!assistant?.staff || !assistant.state?.ready) return null;
  return (
    <Button
      variant="ghost"
      className="mt-1 -ml-4 md:-ml-3.5"
      disabled={write.isPending || !question.prompt.trim()}
      onClick={() => write.mutate()}
    >
      <Sparkles />
      {write.isPending ? 'Writing' : question.explanation ? 'Write it again' : 'Write it for me'}
    </Button>
  );
}

export function QuestionForm({
  courseId,
  question,
  onChange,
  topics,
  inQuiz
}: {
  /** The points that it gives in the quiz where it stands. The bank keeps its own. */ inQuiz?: {
    points: number;
    onPoints: (points: number) => void;
    locked: boolean;
  };
  courseId: number;
  question: QuestionDraft;
  onChange: (patch: Partial<QuestionDraft>) => void;
  topics: string[];
}) {
  const math = question.prompt.includes('$');
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Choice
          label="Kind of question"
          value={question.content.kind}
          onChange={kind => onChange({ content: blankContent(kind, question.content) })}
          className="w-auto pr-2.5"
          items={(Object.entries(QUESTION_KIND) as [QuestionKind, { label: string; icon: LucideIcon }][]).map(
            ([value, { label, icon: Icon }]) => ({
              value,
              label: (
                <span className="flex items-center gap-2">
                  <Icon className="size-4 text-muted-foreground md:size-3.5" />
                  {label}
                </span>
              )
            })
          )}
        />
      </div>
      <div>
        <PictureTextarea
          aria-label="Question"
          value={question.prompt}
          onChange={event => onChange({ prompt: event.target.value })}
          placeholder="What do you ask? Formulas go between dollar signs, such as $x^2$."
          className="min-h-20 text-[17px] leading-[26px] font-medium md:text-[16px] md:leading-[25px]"
        />
        {math && (
          <div aria-label="How it looks" className="mt-2 rounded-lg bg-muted px-3.5 py-2.5">
            <Prose className="text-[16px] font-medium text-foreground">{question.prompt}</Prose>
          </div>
        )}
      </div>
      <FigureEdit courseId={courseId} figure={question.figure} onChange={figure => onChange({ figure })} />
      <ContentEdit key={question.content.kind} content={question.content} onChange={content => onChange({ content })} />
      <div className="grid gap-4 border-t pt-5 md:grid-cols-2">
        <Field label="Hint during the quiz">
          {props => (
            <PictureTextarea
              {...props}
              value={question.hint}
              onChange={event => onChange({ hint: event.target.value })}
              className="min-h-16"
            />
          )}
        </Field>
        <Field label="Explanation after the quiz">
          {props => (
            <PictureTextarea
              {...props}
              value={question.explanation}
              onChange={event => onChange({ explanation: event.target.value })}
              className="min-h-16"
            />
          )}
        </Field>
        <div className="md:col-start-2 md:-mt-3">
          <Explain courseId={courseId} question={question} onText={explanation => onChange({ explanation })} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <Field label="Topic" className="max-md:col-span-2">
          {props => (
            <>
              <Input
                {...props}
                list="topics"
                value={question.topic}
                onChange={event => onChange({ topic: event.target.value })}
                placeholder="None"
              />
              <datalist id="topics">
                {topics.filter(Boolean).map(topic => (
                  <option key={topic} value={topic} />
                ))}
              </datalist>
            </>
          )}
        </Field>
        <Field label="Level">
          {props => (
            <Choice
              id={props.id}
              value={question.level}
              onChange={level => onChange({ level })}
              items={(Object.entries(LEVEL) as [keyof typeof LEVEL, string][]).map(([value, label]) => ({
                value,
                label
              }))}
            />
          )}
        </Field>
        {inQuiz ? (
          <Field label="Points in this quiz">
            {props => <QuizPoints key={inQuiz.points} {...props} {...inQuiz} />}
          </Field>
        ) : (
          <Field label="Points">
            {props => (
              <NumberInput
                {...props}
                min={0.5}
                step={0.5}
                value={question.points}
                onChange={points => onChange({ points: points ?? 0 })}
              />
            )}
          </Field>
        )}
        {question.content.kind !== 'essay' && (
          <Field label="A wrong answer costs" className="max-md:col-span-2">
            {props => (
              <Choice
                id={props.id}
                value={question.penalty}
                onChange={penalty => onChange({ penalty })}
                items={[
                  { value: null, label: 'What the quiz says' },
                  ...[
                    ...PENALTIES,
                    ...(question.penalty !== null && !PENALTIES.some(item => item.value === question.penalty)
                      ? [{ value: question.penalty, label: `${Math.round(question.penalty * 100)}% of the points` }]
                      : [])
                  ].map(item => ({ ...item, value: item.value as number | null }))
                ]}
              />
            )}
          </Field>
        )}
        {question.content.kind !== 'essay' && (
          <div className="col-span-2 self-end">
            <Toggle
              label="I grade the answers myself"
              hint="The computer only suggests the points"
              checked={question.byHand}
              onChange={byHand => onChange({ byHand })}
            />
          </div>
        )}
      </div>
    </div>
  );
}
