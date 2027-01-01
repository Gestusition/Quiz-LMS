/** Turns text such as "x^2 - 2" or "3 sin(x)/x" into a function. Nothing is ever run as code. */
type Fn = (x: number) => number;

const FUNCTIONS: Record<string, (value: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  exp: Math.exp,
  ln: Math.log,
  log: Math.log10,
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  floor: Math.floor,
  ceil: Math.ceil,
  sign: Math.sign
};
const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E };

export function parseExpression(source: string): Fn {
  const tokens = source.toLowerCase().match(/\d+\.?\d*|\.\d+|[a-z]+|[-+*/^()]|\S/g) ?? [];
  let at = 0;
  const peek = () => tokens[at];
  const take = (token: string) => (peek() === token ? ((at += 1), true) : false);
  const fail = (): never => {
    throw new Error(peek() ? `"${peek()}" is not expected here.` : 'The function is not complete.');
  };

  const sum = (): Fn => {
    let left = product();
    for (;;) {
      const a = left;
      if (take('+')) {
        const b = product();
        left = x => a(x) + b(x);
      } else if (take('-')) {
        const b = product();
        left = x => a(x) - b(x);
      } else return left;
    }
  };
  const product = (): Fn => {
    let left = signed();
    for (;;) {
      const a = left;
      if (take('*')) {
        const b = signed();
        left = x => a(x) * b(x);
      } else if (take('/')) {
        const b = signed();
        left = x => a(x) / b(x);
      }
      // 2x and x(x+1) multiply without a sign.
      else if (peek() && /^[\da-z.(]/.test(peek()!)) {
        const b = power();
        left = x => a(x) * b(x);
      } else return left;
    }
  };
  const signed = (): Fn => {
    if (take('-')) {
      const inner = signed();
      return x => -inner(x);
    }
    return take('+') ? signed() : power();
  };
  const power = (): Fn => {
    const base = single();
    if (!take('^')) return base;
    const exponent = signed();
    return x => base(x) ** exponent(x);
  };
  const single = (): Fn => {
    const token = peek();
    if (token === undefined) return fail();
    if (/^[\d.]/.test(token)) {
      at += 1;
      const value = Number(token);
      return () => value;
    }
    if (take('(')) {
      const inner = sum();
      return take(')') ? inner : fail();
    }
    if (token === 'x') {
      at += 1;
      return x => x;
    }
    if (Object.hasOwn(CONSTANTS, token)) {
      at += 1;
      const value = CONSTANTS[token]!;
      return () => value;
    }
    const fn = Object.hasOwn(FUNCTIONS, token) ? FUNCTIONS[token] : undefined;
    if (!fn) return fail();
    at += 1;
    const inner = peek() === '(' ? single() : power();
    return x => fn(inner(x));
  };

  const result = sum();
  return at === tokens.length ? result : fail();
}

/** The slope at a point, measured from both sides. */
export const slope = (fn: Fn, x: number) => {
  const step = Math.max(1, Math.abs(x)) * 1e-5;
  return (fn(x + step) - fn(x - step)) / (2 * step);
};
