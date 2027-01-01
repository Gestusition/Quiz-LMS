## What was wrong

<!-- One row per bug: what somebody saw, and the cause in the code. For something new: what was missing, and for whom. -->

| Problem | Cause |
|---|---|
| | |

Closes #

## What is different now

<!-- What behaves differently, in the words of a student, a teacher or an admin. -->

-

## How it looks

<!-- Before and after, if a page changed. On a wide screen and on a phone, light and dark. Otherwise delete this part. -->

| Before | After |
|---|---|
| | |

## How it was tested

- [ ] `bun run format` and `bun run typecheck`
- [ ] `bun run test`, the tests of the server and the pages
- [ ] `bun run build && bun run test:browser`
- [ ] Tried by hand, on a wide screen and on a phone size
- [ ] Tried as a student, a teacher and an admin, if it touches all three

## Not tested / known limits

-

## Before it can be merged

- [ ] Every fixed bug has a test that fails without the fix
- [ ] After a change of tables: `bun run db:generate` and `bun run docs:db`, and older data still fits
- [ ] A new address of the API has its text in `server/api-texts.ts`, and checks who may call it
- [ ] README and `docs/` say how it is now
- [ ] No real names, student numbers, answers, passwords or API keys, also not in the pictures
- [ ] I wrote this myself, or named whose it is, and I agree to the terms in [CONTRIBUTING.md](https://github.com/Gestusition/Quiz-LMS/blob/main/CONTRIBUTING.md)
