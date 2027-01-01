/** Saves a table as a file that Excel opens with Turkish letters. A cell never starts a formula. */
export function downloadCsv(name: string, rows: (string | number | null)[][]) {
  const cell = (value: string | number | null) => {
    const text =
      value === null
        ? ''
        : typeof value === 'number'
          ? String(value)
          : /^[=+\-@\t\r]/.test(value)
            ? `'${value}`
            : value;
    return /[",\n;]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const url = URL.createObjectURL(
    new Blob([`\uFEFF${rows.map(row => row.map(cell).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' })
  );
  const link = Object.assign(document.createElement('a'), {
    href: url,
    download: `${name.replace(/[^\p{L}\d ._-]/gu, '')}.csv`
  });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
