/**
 * Safe Exam Browser proves itself with a hash of the page address and its settings. On Windows it puts the hash into
 * every request. On Mac and iPad it only gives it to the page, so the page has to pass it on.
 */
interface Seb {
  security?: { configKey?: string; updateKeys?: (done: () => void) => void };
}
declare global {
  interface Window {
    SafeExamBrowser?: Seb;
  }
}

const clean = () => location.href.split('#')[0]!;
// The hash belongs to the address that was loaded, and the address changes while somebody moves through the app.
let page = typeof location === 'undefined' ? '' : clean();

/** Older versions make the hash only when they are asked. */
export function askSeb() {
  const security = window.SafeExamBrowser?.security;
  if (!security?.updateKeys) return Promise.resolve();
  const asked = clean();
  return new Promise<void>(done => {
    setTimeout(done, 1500);
    try {
      security.updateKeys!(() => {
        page = asked;
        done();
      });
    } catch {
      done();
    }
  });
}

export function sebHeaders(): Record<string, string> {
  const hash = typeof window === 'undefined' ? undefined : window.SafeExamBrowser?.security?.configKey;
  return hash ? { 'X-Seb-Page': encodeURI(decodeURI(page)), 'X-Seb-Hash': hash } : {};
}
