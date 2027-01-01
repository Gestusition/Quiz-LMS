/** How a value looks after it went through JSON: dates become text. */
export type Json<T> =
  T extends Date ? string
  : T extends (infer Item)[] ? Json<Item>[]
  : T extends object ? { [Key in keyof T]: Json<T[Key]> }
  : T;
