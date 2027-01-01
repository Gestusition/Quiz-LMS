/** Text for comparing and searching. Turkish and English letters meet here: "IŞIK", "ışık" and "Işik" are the same. */
export const fold = (value: string) =>
  value
    .trim()
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFKD')
    .replace(/\u0307/g, '')
    .normalize('NFC');
