import { Check, ChevronDown, ChevronUp, GripVertical, X } from 'lucide-react';
import { Reorder, useDragControls } from 'motion/react';
import type { OpenContent } from '../../../../shared/content';
import type { AnswerValue, Blank, QuestionContent } from '../../../../shared/questions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { Key } from '../app/glyphs';
import { Inline } from '../app/prose';

export const letter = (index: number) => String.fromCharCode(65 + index);
const asList = (answer: AnswerValue) => (Array.isArray(answer) ? answer : []);
const asCells = (answer: AnswerValue) => (answer && typeof answer === 'object' && !Array.isArray(answer) ? answer : {});
const asText = (answer: AnswerValue) => (typeof answer === 'string' ? answer : '');

/** The most that the server takes, for a text and for one cell. */
const MOST = 20_000;
const MOST_CELL = 300;

const box =
  'flex min-h-[50px] w-full items-center gap-3.5 rounded-lg px-4 py-2.5 text-left text-base transition-[background-color,box-shadow] duration-150 outline-none md:min-h-11 md:gap-3 md:px-3.5 md:text-[15px]';

interface Props {
  content: OpenContent;
  answer: AnswerValue;
  /** `typing` is true while somebody writes, so that not every letter is sent. */
  onChange: (answer: AnswerValue, typing?: boolean) => void;
}

function Options({
  items,
  picked,
  many,
  onPick
}: {
  items: { id: string; text: string }[];
  picked: string[];
  many: boolean;
  onPick: (id: string) => void;
}) {
  return (
    <div role={many ? 'group' : 'radiogroup'} aria-label="Answers" className="space-y-2">
      {items.map((item, index) => {
        const on = picked.includes(item.id);
        return (
          <button
            key={item.id}
            type="button"
            role={many ? 'checkbox' : 'radio'}
            aria-checked={on}
            onClick={() => onPick(item.id)}
            className={cn(
              box,
              'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card',
              on
                ? 'font-medium shadow-[inset_0_0_0_1.5px_var(--foreground)]'
                : 'shadow-[inset_0_0_0_1px_var(--input)] hover:bg-muted'
            )}
          >
            <span className="max-md:hidden">
              <Key>{letter(index)}</Key>
            </span>
            <span className="w-3 text-[13px] text-muted-foreground md:hidden">{letter(index)}</span>
            <span className="min-w-0 flex-1 break-words">
              <Inline pictures>{item.text}</Inline>
            </span>
            <Check aria-hidden className={cn('size-4 shrink-0 transition-opacity', !on && 'opacity-0')} />
          </button>
        );
      })}
    </div>
  );
}

function Step({
  id,
  text,
  index,
  count,
  onMove
}: {
  id: string;
  text: string;
  index: number;
  count: number;
  onMove: (by: number) => void;
}) {
  const drag = useDragControls();
  return (
    <Reorder.Item
      value={id}
      dragListener={false}
      dragControls={drag}
      className={cn(box, 'bg-card pr-2 shadow-[inset_0_0_0_1px_var(--input)] select-none')}
      whileDrag={{ scale: 1.01, boxShadow: 'var(--shadow-pop)' }}
    >
      <span
        onPointerDown={event => drag.start(event)}
        className="-ml-1.5 cursor-grab touch-none p-1 text-faint active:cursor-grabbing"
      >
        <GripVertical className="size-4" />
      </span>
      <span className="w-4 text-muted-foreground">{index + 1}</span>
      <span className="min-w-0 flex-1">
        <Inline pictures>{text}</Inline>
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={index === 0}
        aria-label={`Move step ${index + 1} up`}
        onClick={() => onMove(-1)}
      >
        <ChevronUp />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={index === count - 1}
        aria-label={`Move step ${index + 1} down`}
        onClick={() => onMove(1)}
      >
        <ChevronDown />
      </Button>
    </Reorder.Item>
  );
}

/** A blank with a few choices, such as + and -. The chosen one can be taken back. */
const PickBlank = ({
  label,
  options,
  value,
  onChange
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) => (
  <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1">
    {options.map(option => (
      <button
        key={option}
        type="button"
        role="radio"
        aria-checked={value === option}
        onClick={() => onChange(value === option ? '' : option)}
        className={cn(
          'h-11 min-w-11 rounded-md px-3 outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-9 md:min-w-9',
          value === option
            ? 'font-medium shadow-[inset_0_0_0_1.5px_var(--foreground)]'
            : 'text-soft shadow-[inset_0_0_0_1px_var(--input)] hover:bg-muted'
        )}
      >
        <Inline>{option}</Inline>
      </button>
    ))}
  </div>
);

export function AnswerInput({ content, answer, onChange }: Props) {
  switch (content.kind) {
    case 'choice':
      return (
        <Options
          items={content.options}
          picked={[asText(answer)]}
          many={false}
          onPick={id => onChange(answer === id ? null : id)}
        />
      );
    case 'choices': {
      const picked = asList(answer);
      return (
        <>
          <p className="mb-2 text-muted-foreground">Choose every right answer.</p>
          <Options
            items={content.options}
            picked={picked}
            many
            onPick={id => onChange(picked.includes(id) ? picked.filter(other => other !== id) : [...picked, id])}
          />
        </>
      );
    }
    case 'truth':
      return (
        <Options
          items={[
            { id: 'true', text: 'True' },
            { id: 'false', text: 'False' }
          ]}
          picked={[String(answer)]}
          many={false}
          onPick={id => onChange(String(answer) === id ? null : id === 'true')}
        />
      );
    case 'text':
      return (
        <Input
          aria-label="Your answer"
          value={asText(answer)}
          onChange={event => onChange(event.target.value, true)}
          autoComplete="off"
          maxLength={1000}
          spellCheck={false}
          placeholder="Your answer"
          className="max-w-md md:h-11 md:text-[15px]"
        />
      );
    case 'number':
      return (
        <div className="flex max-w-xs items-center gap-3">
          <Input
            aria-label="Your answer as a number"
            inputMode="text"
            value={asText(answer)}
            onChange={event => onChange(event.target.value, true)}
            autoComplete="off"
            maxLength={100}
            placeholder="1.5 or 3/2"
            className="md:h-11 md:text-[15px]"
          />
          {content.unit && (
            <span className="shrink-0 text-soft">
              <Inline>{content.unit}</Inline>
            </span>
          )}
        </div>
      );
    case 'essay': {
      const text = asText(answer);
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      return (
        <>
          <Textarea
            aria-label="Your answer"
            maxLength={MOST}
            value={text}
            onChange={event => onChange(event.target.value, true)}
            placeholder="Write your answer. Formulas go between dollar signs, such as $x^2$."
            className="min-h-56 md:text-[15px] md:leading-6"
          />
          <p className="mt-1.5 text-right text-muted-foreground">
            {text.length > MOST * 0.9 && (
              <span className={cn(text.length >= MOST && 'font-medium text-destructive')}>
                {MOST - text.length} characters left,{' '}
              </span>
            )}
            {words} {words === 1 ? 'word' : 'words'}
          </p>
        </>
      );
    }
    case 'order': {
      const order =
        asList(answer).length === content.items.length ? asList(answer) : content.items.map(item => item.id);
      const move = (index: number, by: number) => {
        const next = [...order];
        next.splice(index + by, 0, next.splice(index, 1)[0]!);
        onChange(next);
      };
      return (
        <>
          <p className="mb-2 text-muted-foreground">Put the steps in the right order.</p>
          <Reorder.Group axis="y" values={order} onReorder={next => onChange(next, true)} className="space-y-2">
            {order.map((id, index) => (
              <Step
                key={id}
                id={id}
                text={content.items.find(item => item.id === id)?.text ?? ''}
                index={index}
                count={order.length}
                onMove={by => move(index, by)}
              />
            ))}
          </Reorder.Group>
        </>
      );
    }
    case 'table': {
      const cells = asCells(answer);
      return (
        <div className="overflow-x-auto pb-1">
          <table className="border-separate border-spacing-1.5">
            <thead>
              <tr>
                {content.columns.map(column => (
                  <th key={column.id} scope="col" className="px-2 pb-1 text-left font-medium text-soft">
                    <Inline>{column.label}</Inline>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: content.rows }, (_, row) => (
                <tr key={row}>
                  {content.columns.map(column => {
                    const key = `${row}:${column.id}`;
                    return (
                      <td key={key} className="min-w-24">
                        {content.blanks.includes(key) ? (
                          content.picks[key] ? (
                            <PickBlank
                              label={`${column.label}, row ${row + 1}`}
                              options={content.picks[key]}
                              value={cells[key] ?? ''}
                              onChange={value => onChange({ ...cells, [key]: value })}
                            />
                          ) : (
                            <Input
                              aria-label={`${column.label}, row ${row + 1}`}
                              value={cells[key] ?? ''}
                              onChange={event => onChange({ ...cells, [key]: event.target.value }, true)}
                              maxLength={MOST_CELL}
                              autoComplete="off"
                              className="h-11 md:h-9"
                            />
                          )
                        ) : (
                          <span className="block px-2 text-soft">
                            <Inline>{content.given[key] ?? ''}</Inline>
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case 'parts': {
      const cells = asCells(answer);
      return (
        <div className="space-y-4">
          {content.parts.map((part, index) =>
            part.options ? (
              <div key={part.id} className="max-w-md">
                <p className="mb-1.5 flex gap-2 text-[15px]">
                  <span className="text-muted-foreground">{letter(index).toLowerCase()})</span>
                  <span>
                    <Inline pictures>{part.label}</Inline>
                  </span>
                </p>
                <PickBlank
                  label={`Part ${letter(index).toLowerCase()}`}
                  options={part.options}
                  value={cells[part.id] ?? ''}
                  onChange={value => onChange({ ...cells, [part.id]: value })}
                />
              </div>
            ) : (
              <label key={part.id} className="block max-w-md">
                <span className="mb-1.5 flex gap-2 text-[15px]">
                  <span className="text-muted-foreground">{letter(index).toLowerCase()})</span>
                  <span>
                    <Inline pictures>{part.label}</Inline>
                  </span>
                </span>
                <Input
                  value={cells[part.id] ?? ''}
                  onChange={event => onChange({ ...cells, [part.id]: event.target.value }, true)}
                  maxLength={MOST_CELL}
                  autoComplete="off"
                />
              </label>
            )
          )}
        </div>
      );
    }
  }
}

const Mark = ({ right }: { right: boolean }) =>
  right ? (
    <Check aria-label="Right" className="size-4 shrink-0 text-ok" />
  ) : (
    <X aria-label="Wrong" className="size-4 shrink-0 text-destructive" />
  );
const blankText = (blank: Blank) =>
  blank.kind === 'number' ? String(blank.value) : blank.kind === 'pick' ? blank.right : blank.accept[0]!;

/** An answer after the exam. With the key it shows what was right, and without it only what was written. */
export function AnswerReview({
  content,
  answer,
  answerKey,
  full,
  bare,
  teacher
}: {
  /** Somebody else looks at the answer. */ teacher?: boolean;
  /** Only the key, without an answer next to it. */ bare?: boolean;
  content: OpenContent;
  answer: AnswerValue;
  answerKey: QuestionContent | null;
  /** All points were given. */ full: boolean | null;
}) {
  const nothing = bare ? null : <p className="text-muted-foreground">No answer.</p>;
  if (content.kind === 'choice' || content.kind === 'choices' || content.kind === 'truth') {
    const items =
      content.kind === 'truth'
        ? [
            { id: 'true', text: 'True' },
            { id: 'false', text: 'False' }
          ]
        : content.options;
    const picked = content.kind === 'choices' ? asList(answer) : answer === null ? [] : [String(answer)];
    const right = answerKey && 'right' in answerKey ? [answerKey.right].flat().map(String) : null;
    return (
      <ul className="space-y-1.5">
        {items.map((item, index) => {
          const [mine, good] = [picked.includes(item.id), right?.includes(item.id) ?? false];
          return (
            <li
              key={item.id}
              className={cn(
                'flex min-h-10 items-center gap-3 rounded-lg px-3.5 py-2',
                good
                  ? 'shadow-[inset_0_0_0_1.5px_var(--ok)]'
                  : mine && right
                    ? 'shadow-[inset_0_0_0_1.5px_var(--destructive)]'
                    : mine
                      ? 'bg-muted shadow-[inset_0_0_0_1.5px_var(--faint)]'
                      : 'shadow-[inset_0_0_0_1px_var(--border)]'
              )}
            >
              <span className="w-3 text-muted-foreground">{letter(index)}</span>
              <span className="min-w-0 flex-1">
                <Inline pictures>{item.text}</Inline>
              </span>
              {mine && (
                <span className="text-[13px] text-muted-foreground md:text-xs">
                  {teacher ? 'Picked' : 'Your answer'}
                </span>
              )}
              {right && (good || mine) && <Mark right={good} />}
            </li>
          );
        })}
        {!picked.length && <li>{nothing}</li>}
      </ul>
    );
  }
  if (content.kind === 'essay')
    return asText(answer) ? (
      <p className="text-[15px] leading-[25px] break-words whitespace-pre-wrap">{asText(answer)}</p>
    ) : (
      nothing
    );
  if (content.kind === 'order') {
    const mine = asList(answer);
    const right = answerKey?.kind === 'order' ? answerKey.items.map(item => item.id) : null;
    const text = (id: string) => content.items.find(item => item.id === id)?.text ?? '';
    return (
      <ol className="space-y-1.5">
        {(mine.length ? mine : (right ?? [])).map((id, index) => (
          <li
            key={id}
            className="flex min-h-10 items-center gap-3 rounded-lg px-3.5 py-2 shadow-[inset_0_0_0_1px_var(--border)]"
          >
            <span className="w-3 text-muted-foreground">{index + 1}</span>
            <span className="flex-1">
              <Inline>{text(id)}</Inline>
            </span>
            {right &&
              mine.length > 0 &&
              (right[index] === id ? (
                <Mark right />
              ) : (
                <span className="flex items-center gap-2 text-muted-foreground">
                  belongs at {right.indexOf(id) + 1}
                  <Mark right={false} />
                </span>
              ))}
          </li>
        ))}
        {!mine.length && <li>{nothing}</li>}
      </ol>
    );
  }
  if (content.kind === 'table' || content.kind === 'parts') {
    const cells = asCells(answer);
    const blanks =
      answerKey?.kind === 'table'
        ? answerKey.blanks
        : answerKey?.kind === 'parts'
          ? Object.fromEntries(answerKey.parts.map(part => [part.id, part.blank]))
          : null;
    const cell = (key: string) => (
      <span className="block min-h-9 rounded-md px-2.5 py-1.5 shadow-[inset_0_0_0_1px_var(--border)]">
        {cells[key]?.trim() || <span className="text-muted-foreground">Empty</span>}
        {blanks?.[key] && <span className="ml-2 text-ok">{blankText(blanks[key])}</span>}
      </span>
    );
    return content.kind === 'parts' ? (
      <div className="space-y-3">
        {content.parts.map(part => (
          <div key={part.id} className="max-w-md">
            <div className="mb-1">
              <Inline pictures>{part.label}</Inline>
            </div>
            {cell(part.id)}
          </div>
        ))}
      </div>
    ) : (
      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-1.5">
          <thead>
            <tr>
              {content.columns.map(column => (
                <th key={column.id} className="px-2 text-left font-medium text-soft">
                  <Inline>{column.label}</Inline>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: content.rows }, (_, row) => (
              <tr key={row}>
                {content.columns.map(column => (
                  <td key={column.id} className="min-w-24">
                    {content.blanks.includes(`${row}:${column.id}`) ? (
                      cell(`${row}:${column.id}`)
                    ) : (
                      <span className="px-2">
                        <Inline>{content.given[`${row}:${column.id}`] ?? ''}</Inline>
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  const right =
    answerKey?.kind === 'number'
      ? `${answerKey.value} ${answerKey.unit}`.trim()
      : answerKey?.kind === 'text'
        ? answerKey.accept[0]
        : null;
  return (
    <div className="space-y-1.5">
      {asText(answer) ? (
        <p className="flex min-h-10 max-w-md items-center gap-3 rounded-lg px-3.5 shadow-[inset_0_0_0_1px_var(--border)]">
          <span className="flex-1 break-words">{asText(answer)}</span>
          {full !== null && answerKey && <Mark right={full} />}
        </p>
      ) : (
        nothing
      )}
      {right && !full && (
        <p className="text-soft">
          Right answer: <b className="font-medium text-foreground">{right}</b>
        </p>
      )}
    </div>
  );
}
