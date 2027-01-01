import { Browser, PASSWORD, person, signedIn } from '../../test/harness';
import { describe, expect, test } from 'bun:test';
import { eq } from 'drizzle-orm';
import { db } from '../../db';
import { sessions, signInCodes, users } from '../../db/schema';
import { hashToken } from '../../lib/tokens';
import { setupKey } from './auth';
import { forgetSettings } from '../platform';

describe('setup', () => {
  test('the first admin needs the key that the server prints, and it works once', async () => {
    const browser = new Browser();
    expect((await browser.get('/session')).body.needsSetup).toBe(true);
    const form = { name: 'Pelin Öz', number: 'pelin.oz', password: 'a long enough one' };
    expect((await browser.post('/auth/setup', { ...form, key: 'WRONG' })).status).toBe(401);
    expect((await browser.post('/auth/setup', { ...form, key: setupKey.toLowerCase() })).status).toBe(204);
    expect((await browser.get('/session')).body.user).toMatchObject({ role: 'admin', number: 'pelin.oz' });
    const second = await new Browser().post('/auth/setup', { ...form, number: 'other', key: setupKey });
    expect(second.status).toBe(409);
  });
});

describe('sign-in', () => {
  test('works with the number or the email, in any case, and sets a safe cookie', async () => {
    await person('student', { number: 'AB12', email: 'Elif@Uni.example' });
    for (const login of ['ab12', 'elif@uni.EXAMPLE']) {
      const browser = new Browser();
      const answer = await browser.post('/auth/sign-in', { login, password: PASSWORD });
      expect(answer.status).toBe(204);
      expect(answer.headers.get('set-cookie')).toMatch(/HttpOnly/);
      expect(answer.headers.get('set-cookie')).toMatch(/SameSite=Lax/);
      expect((await browser.get('/session')).body.user.number).toBe('AB12');
    }
  });

  test('passwords are Argon2id with the parameters that OWASP asks for', async () => {
    const user = await person('student');
    expect(user.passwordHash).toStartWith('$argon2id$v=19$m=19456,t=2,p=1$');
  });

  test('the database holds only a hash of the cookie', async () => {
    const browser = await signedIn('student');
    const token = browser.cookie.split('=')[1]!;
    const [row] = await db.select().from(sessions).where(eq(sessions.userId, browser.user.id));
    expect(row!.tokenHash).toBe(hashToken(token));
    expect(JSON.stringify(row)).not.toContain(token);
  });

  test('a wrong password and an unknown person get the same answer', async () => {
    const user = await person('student');
    const wrong = await new Browser().post('/auth/sign-in', { login: user.number, password: 'nope' });
    const unknown = await new Browser().post('/auth/sign-in', { login: 'nobody-here', password: 'nope' });
    expect(wrong.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  test('a class of sixty that shares one address can sign in at once', async () => {
    const people = await Promise.all(Array.from({ length: 60 }, () => person('student')));
    const answers = await Promise.all(
      people.map(({ number }) => new Browser('10.9.9.9').post('/auth/sign-in', { login: number, password: PASSWORD }))
    );
    expect(answers.every(answer => answer.status === 204)).toBe(true);
  });

  test('a browser that is known gets in while somebody guesses from the same network, and a code works everywhere', async () => {
    const own = await signedIn('student');
    await own.post('/auth/sign-out');
    const home = new Browser('10.6.6.6');
    home.cookie = own.device;
    const guesser = new Browser('10.6.6.6');
    for (let i = 0; i < 12; i++) await guesser.post('/auth/sign-in', { login: own.user.number, password: `no ${i}` });
    const wait = await new Browser('10.6.6.6').post('/auth/sign-in', { login: own.user.number, password: PASSWORD });
    expect([wait.status, wait.body.error.message]).toEqual([
      429,
      expect.stringMatching(/Try again in (1\d|20) seconds/)
    ]);
    expect((await home.post('/auth/sign-in', { login: own.user.number, password: PASSWORD })).status).toBe(204);
    const admin = await signedIn('admin');
    const { code } = (await admin.post(`/people/${own.user.id}/code`)).body;
    expect((await new Browser('10.6.6.6').post('/auth/code', { login: own.user.number, code })).status).toBe(204);
    expect((await admin.get('/overview')).body.findings.map((row: { key: string }) => row.key)).toContain(
      `guessed:${own.user.id}`
    );
    // A known browser cannot guess for ever either.
    const thief = new Browser('10.5.5.5');
    thief.cookie = own.device;
    const tries = [];
    for (let i = 0; i < 11; i++)
      tries.push((await thief.post('/auth/sign-in', { login: own.user.number, password: `no ${i}` })).status);
    expect(tries.at(-1)).toBe(429);
  });

  test('a thousand tries at the same moment are no way around it', async () => {
    const user = await person('student');
    const answers = await Promise.all(
      Array.from({ length: 400 }, (_, i) =>
        new Browser('10.3.3.3').post('/auth/sign-in', { login: user.number, password: `no ${i}` })
      )
    );
    expect(answers.filter(answer => answer.status === 401).length).toBe(10);
    const refused = answers.find(answer => answer.status === 429)!;
    expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(0);
  }, 30_000);

  test('two hundred wrong tries of others keep nobody in the school waiting', async () => {
    const user = await person('student');
    for (let round = 0; round < 20; round++)
      await Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          new Browser('10.4.4.4').post('/auth/sign-in', { login: `nobody-${round}-${i}`, password: 'no' })
        )
      );
    expect(
      (await new Browser('10.4.4.4').post('/auth/sign-in', { login: user.number, password: PASSWORD })).status
    ).toBe(204);
  }, 30_000);

  test('a session gets longer while somebody uses it', async () => {
    const browser = await signedIn('student');
    await db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() + 86_400_000), lastSeenAt: new Date(Date.now() - 120_000) })
      .where(eq(sessions.userId, browser.user.id));
    const answer = await browser.get('/courses');
    expect(answer.headers.get('set-cookie')).toContain('quiz_session=');
    const [row] = await db.select().from(sessions).where(eq(sessions.userId, browser.user.id));
    expect(row!.expiresAt.getTime()).toBeGreaterThan(Date.now() + 13 * 86_400_000);
  });

  test('guessing slows down after ten tries, but only for the address that guesses', async () => {
    const user = await person('student');
    const guesser = new Browser('10.8.8.8');
    for (let i = 0; i < 10; i++)
      expect((await guesser.post('/auth/sign-in', { login: user.number, password: `no ${i}` })).status).toBe(401);
    expect((await guesser.post('/auth/sign-in', { login: user.number, password: PASSWORD })).status).toBe(429);
    expect(
      (await new Browser('10.7.7.7').post('/auth/sign-in', { login: user.number, password: PASSWORD })).status
    ).toBe(204);
  });

  test('signing out ends the session on the server too', async () => {
    const browser = await signedIn('student');
    const old = browser.cookie;
    expect((await browser.post('/auth/sign-out')).status).toBe(204);
    browser.cookie = old;
    expect((await browser.get('/courses')).status).toBe(401);
  });

  test('a session that ran out is refused', async () => {
    const browser = await signedIn('student');
    await db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(sessions.userId, browser.user.id));
    expect((await browser.get('/courses')).status).toBe(401);
  });

  test('another website cannot send requests with the cookie', async () => {
    const browser = await signedIn('admin');
    const body = { name: 'Evil' };
    expect((await browser.send('POST', '/faculties', body, { Origin: 'https://evil.example' })).status).toBe(403);
    expect((await browser.send('POST', '/faculties', body, { 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403);
  });
});

describe('sign-in codes', () => {
  test('a code works once, and then only choosing a password is allowed', async () => {
    const admin = await signedIn('admin');
    const student = await person('student', { passwordHash: null });
    const { status, body } = await admin.post(`/people/${student.id}/code`);
    expect(status).toBe(201);
    expect(body.code).toMatch(/^[2-9A-Z]{10}$/);

    const browser = new Browser();
    const spoken = ` ${body.code.slice(0, 4)} ${body.code.slice(4).toLowerCase()}`;
    expect((await browser.post('/auth/code', { login: student.number, code: spoken })).status).toBe(204);
    expect((await browser.get('/courses')).body.error.code).toBe('needs_password');
    expect((await browser.post('/auth/password', { password: 'short' })).status).toBe(400);
    expect((await browser.post('/auth/password', { password: 'my own new words' })).status).toBe(204);
    expect((await browser.get('/courses')).status).toBe(200);

    expect((await new Browser().post('/auth/code', { login: student.number, code: body.code })).status).toBe(401);
    expect(
      (await new Browser().post('/auth/sign-in', { login: student.number, password: 'my own new words' })).status
    ).toBe(204);
  });

  test('two requests with the same code: one gets in', async () => {
    const admin = await signedIn('admin');
    const student = await person('student');
    const { body } = await admin.post(`/people/${student.id}/code`);
    const both = await Promise.all(
      [1, 2].map(() => new Browser().post('/auth/code', { login: student.number, code: body.code }))
    );
    expect(both.map(answer => answer.status).sort()).toEqual([204, 401]);
  });

  test('a code runs out, and a new one replaces the old one', async () => {
    const admin = await signedIn('admin');
    const student = await person('student');
    const first = (await admin.post(`/people/${student.id}/code`)).body.code;
    const second = (await admin.post(`/people/${student.id}/code`)).body.code;
    expect((await new Browser().post('/auth/code', { login: student.number, code: first })).status).toBe(401);
    await db
      .update(signInCodes)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(signInCodes.userId, student.id));
    expect((await new Browser().post('/auth/code', { login: student.number, code: second })).status).toBe(401);
  });
});

describe('passwords', () => {
  test('changing one needs the current one and signs out every other device', async () => {
    const browser = await signedIn('student');
    const other = new Browser();
    await other.post('/auth/sign-in', { login: browser.user.number, password: PASSWORD });
    expect((await browser.post('/auth/password', { current: 'wrong', password: 'a fresh password' })).status).toBe(401);
    expect((await browser.post('/auth/password', { current: PASSWORD, password: 'a fresh password' })).status).toBe(
      204
    );
    expect((await other.get('/courses')).status).toBe(401);
    expect((await browser.get('/courses')).status).toBe(200);
  });

  test.each(['1234567890', 'password123', 'aaaaaaaaaaaa', 'Mert Şahin 1', 'short'])(
    '"%s" is refused',
    async password => {
      const browser = await signedIn('student', { name: 'Mert Şahin' });
      const answer = await browser.post('/auth/password', { current: PASSWORD, password });
      expect(answer.status).toBe(400);
      expect(answer.body.error.fields.password).toBeString();
    }
  );
});

describe('who is let in', () => {
  test('maintenance shuts everybody out except admins', async () => {
    const [admin, student] = [await signedIn('admin'), await signedIn('student')];
    await admin.patch('/settings', { maintenance: { on: true, message: 'Back at 14:00' } });
    const refused = await student.get('/courses');
    expect(refused.status).toBe(503);
    expect(refused.body.error.message).toBe('Back at 14:00');
    expect((await admin.get('/people')).status).toBe(200);
    await admin.patch('/settings', { maintenance: { on: false, message: '' } });
    forgetSettings();
    expect((await student.get('/courses')).status).toBe(200);
  });

  test('a blocked or closed account loses its session at once and cannot come back', async () => {
    const admin = await signedIn('admin');
    const student = await signedIn('student');
    const blocked = await admin.post(`/people/${student.user.id}/blocks`, {
      kind: 'account',
      reason: 'Fee is missing'
    });
    expect(blocked.status).toBe(201);
    expect((await student.get('/courses')).status).toBe(401);
    const again = await new Browser().post('/auth/sign-in', { login: student.user.number, password: PASSWORD });
    expect(again.status).toBe(403);
    expect(again.body.error.message).toContain('Fee is missing');
    await admin.delete(`/people/${student.user.id}/blocks/${blocked.body.blocks[0].id}`);
    expect((await new Browser().post('/auth/sign-in', { login: student.user.number, password: PASSWORD })).status).toBe(
      204
    );

    await db.update(users).set({ active: false }).where(eq(users.id, student.user.id));
    expect(
      (await new Browser().post('/auth/sign-in', { login: student.user.number, password: PASSWORD })).body.error.code
    ).toBe('inactive');
  });
});
