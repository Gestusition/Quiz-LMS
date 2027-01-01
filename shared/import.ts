import { fold } from './text';

/** What can be read from a table, for the page that shows it and for the server that checks it. */

export const IMPORT_KINDS = ['people', 'courses', 'members', 'questions'] as const;
export type ImportKind = (typeof IMPORT_KINDS)[number];
export interface ImportColumn {
  key: string;
  label: string;
  required?: boolean;
  example: string;
  names: string[];
}

export const IMPORT_COLUMNS: Record<ImportKind, ImportColumn[]> = {
  people: [
    {
      key: 'number',
      label: 'Number',
      required: true,
      example: '20270001',
      names: ['no', 'student number', 'studentnumber', 'username', 'numara', 'öğrenci no', 'ogrenci no']
    },
    {
      key: 'name',
      label: 'Name',
      example: 'Elif Aydın',
      names: ['full name', 'fullname', 'ad soyad', 'adı soyadı', 'isim']
    },
    { key: 'first', label: 'First name', example: '', names: ['firstname', 'given name', 'ad', 'adı'] },
    { key: 'last', label: 'Last name', example: '', names: ['lastname', 'surname', 'family name', 'soyad', 'soyadı'] },
    { key: 'email', label: 'Email', example: 'elif@school.example', names: ['mail', 'e-mail', 'e-posta', 'eposta'] },
    { key: 'role', label: 'Role', example: 'student', names: ['rol', 'görev'] },
    { key: 'department', label: 'Department', example: 'Mathematics', names: ['bölüm', 'bolum'] },
    { key: 'class', label: 'Class', example: '2A', names: ['section', 'sınıf', 'sinif', 'şube'] },
    { key: 'title', label: 'Title', example: '', names: ['unvan', 'ünvan'] },
    { key: 'extra', label: 'Extra minutes', example: '', names: ['extra time', 'ek süre'] }
  ],
  courses: [
    {
      key: 'code',
      label: 'Code',
      required: true,
      example: 'MATH240',
      names: ['course code', 'coursecode', 'ders kodu', 'kod']
    },
    {
      key: 'title',
      label: 'Title',
      required: true,
      example: 'Numerical Methods',
      names: ['name', 'course', 'ders', 'ders adı']
    },
    { key: 'department', label: 'Department', example: 'Mathematics', names: ['bölüm', 'bolum'] },
    {
      key: 'teachers',
      label: 'Teachers',
      example: 'deniz.karaca',
      names: ['teacher', 'instructor', 'hoca', 'öğretim üyesi']
    },
    { key: 'credits', label: 'Credits', example: '3', names: ['credit', 'kredi', 'ects', 'akts'] },
    { key: 'capacity', label: 'Places', example: '', names: ['capacity', 'kontenjan', 'kapasite'] }
  ],
  members: [
    {
      key: 'person',
      label: 'Number or email',
      required: true,
      example: '20270001',
      names: ['number', 'no', 'student number', 'email', 'useremail', 'numara', 'öğrenci no', 'ogrenci no']
    },
    {
      key: 'course',
      label: 'Course',
      example: 'MATH240',
      names: ['code', 'course code', 'coursecode', 'ders', 'ders kodu']
    }
  ],
  questions: [
    {
      key: 'question',
      label: 'Question',
      required: true,
      example: 'What is $2+2$?',
      names: ['prompt', 'text', 'soru', 'soru metni']
    },
    { key: 'kind', label: 'Kind', example: 'choice', names: ['type', 'tür', 'tip'] },
    { key: 'a', label: 'A', example: '3', names: ['answer a', 'option a', 'seçenek a'] },
    { key: 'b', label: 'B', example: '4', names: ['answer b', 'option b', 'seçenek b'] },
    { key: 'c', label: 'C', example: '5', names: ['answer c', 'option c', 'seçenek c'] },
    { key: 'd', label: 'D', example: '', names: ['answer d', 'option d', 'seçenek d'] },
    { key: 'e', label: 'E', example: '', names: ['answer e', 'option e', 'seçenek e'] },
    { key: 'f', label: 'F', example: '', names: ['answer f', 'option f', 'seçenek f'] },
    {
      key: 'right',
      label: 'Right answer',
      example: 'B',
      names: ['answer', 'correct', 'correct answer', 'key', 'cevap', 'doğru cevap']
    },
    { key: 'points', label: 'Points', example: '5', names: ['point', 'score', 'puan'] },
    { key: 'topic', label: 'Topic', example: 'Sums', names: ['category', 'konu', 'kategori'] },
    { key: 'level', label: 'Level', example: 'easy', names: ['difficulty', 'zorluk', 'seviye'] },
    { key: 'hint', label: 'Hint', example: '', names: ['ipucu'] },
    { key: 'explanation', label: 'Explanation', example: '', names: ['solution', 'açıklama', 'çözüm'] }
  ]
};

export type ImportRow = Record<string, string>;
export interface ImportResult {
  rows: { does: 'add' | 'change' | 'same' | 'wrong'; problems: Record<string, string> }[];
  /** False for a check, and when a row is wrong. Then nothing was written. */
  written: boolean;
}

/** Reads CSV with commas, semicolons or tabs. Cells copied from a spreadsheet come with tabs. */
export function readTable(source: string): string[][] {
  const text = source.replace(/^\uFEFF/, '');
  const head = text.slice(0, text.search(/[\r\n]/) + 1 || undefined).replace(/"[^"]*"/g, '');
  const separator = ['\t', ';', ',']
    .map(mark => [head.split(mark).length, mark] as const)
    .sort((a, b) => b[0] - a[0])[0]![1];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const endCell = () => {
    row.push(cell.trim());
    cell = '';
  };
  const endRow = () => {
    endCell();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };
  for (let at = 0; at < text.length; at += 1) {
    const char = text[at]!;
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[at + 1] === '"') {
        cell += '"';
        at += 1;
      } else quoted = false;
    } else if (char === '"' && !cell.trim()) {
      quoted = true;
      cell = '';
    } else if (char === separator) endCell();
    else if (char === '\n') endRow();
    else if (char !== '\r') cell += char;
  }
  endRow();
  return rows;
}

const plain = (name: string) => fold(name).replace(/[_\s]+/g, ' ');

/** Finds out which column holds what. Without a known name in the first row, the columns are taken in their order. */
export function matchColumns(kind: ImportKind, table: string[][]): { columns: (string | null)[]; hasHead: boolean } {
  const known = IMPORT_COLUMNS[kind];
  const taken = new Set<string>();
  const columns = (table[0] ?? []).map(head => {
    const found = known.find(
      column =>
        !taken.has(column.key) && [column.key, column.label, ...column.names].some(name => plain(name) === plain(head))
    );
    if (found) taken.add(found.key);
    return found?.key ?? null;
  });
  if (taken.size) return { columns, hasHead: true };
  const order = known.filter(column => column.key !== 'first' && column.key !== 'last');
  return { columns: (table[0] ?? []).map((_, index) => order[index]?.key ?? null), hasHead: false };
}
