import type { QuestionContent, QuestionKind } from './questions';

const short = () => Math.random().toString(36).slice(2, 7).padEnd(5, '0');
/** A new id inside a question, for an answer, a step, a column or a part. */
export const newId = () => `i${short()}`;

/** What a question of this kind starts with. Texts that fit are taken over when the kind changes. */
export function blankContent(kind: QuestionKind, old?: QuestionContent): QuestionContent {
  const texts =
    old && 'options' in old
      ? old.options.map(option => option.text)
      : old && 'items' in old
        ? old.items.map(item => item.text)
        : [];
  const options = (texts.length > 1 ? texts : ['', '', '', '']).map(text => ({ id: newId(), text, note: '' }));
  switch (kind) {
    case 'choice':
      return { kind, options, right: options[0]!.id };
    case 'choices':
      return { kind, options, right: [options[0]!.id] };
    case 'truth':
      return { kind, right: true };
    case 'text':
      return { kind, accept: [''], exactCase: false };
    case 'number':
      return { kind, value: 0, tolerance: 0, unit: '' };
    case 'order':
      return { kind, items: (texts.length > 1 ? texts : ['', '', '']).map(text => ({ id: newId(), text })) };
    case 'table': {
      const columns = ['', '', ''].map(label => ({ id: newId(), label }));
      return {
        kind,
        columns,
        rows: 2,
        given: {},
        blanks: { [`0:${columns[2]!.id}`]: { kind: 'number', value: 0, tolerance: 0 } }
      };
    }
    case 'parts':
      return {
        kind,
        parts: [0, 1].map(() => ({
          id: newId(),
          label: '',
          weight: 1,
          blank: { kind: 'number', value: 0, tolerance: 0 }
        }))
      };
    case 'essay':
      return { kind, key: '', rubric: [] };
  }
}
