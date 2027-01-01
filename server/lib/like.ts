/** A pattern for a search in the middle of a text. What was typed is never a pattern itself. */
export const like = (value: string) => `%${value.replace(/[\\%_]/g, '\\$&')}%`;
