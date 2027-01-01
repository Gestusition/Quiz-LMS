# Security

## Found a hole?

Please do not open an issue for it. Write to the author at [kiracpolatkan.com](https://kiracpolatkan.com), and say what somebody could
do with it and how you found it. Try it only on a Quiz LMS of your own, never on that of a school, and leave out real names and
answers.

Fixes go into the newest version. Older ones do not get any.

## What Quiz LMS does

**Signing in**
- Passwords and sign-in codes are hashed with Argon2id. A new password needs at least ten characters, and well-known ones and the
  own name are refused.
- A session is a random token in a cookie that scripts cannot read, and that other websites cannot send along. Only its hash is
  stored. Everybody can see where they are signed in and end it.
- Wrong passwords make the next try wait, longer each time. This counts for the account together with the address, so that
  nobody can lock others out. A device that somebody has used before is counted on its own.
- There is no account with a password that everybody knows. The first admin needs a key from the log of the server.

**Rights**
- Each address of the API names the roles that may call it, and checks the course and the piece of work again for each request.
- What somebody may not see answers with `404`.
- Results, comments and right answers leave the server only when the teacher has let them out.

**Input**
- Every body is checked against a shape, and the database gets values apart from the query.
- Texts can contain Markdown and formulas. HTML in them is shown as text.
- Files are stored under a random name and come back as a download. PDFs and pictures open in the browser, in a page that may not run
  anything. Pictures are checked by their content and not by their name.
- Each answer names the scripts that may run with a word that is used only once. Others do not run, whatever gets into a page.
- Requests from other websites are refused.

**Limits**
- Everybody has a limit of requests, files and messages, and there is one for addresses without an account. Uploads stop before the disk is
  full. A query that takes too long is ended.

**What is written down**
- The log of changes keeps the values before and after. Failed sign-ins are kept for 90 days with the address they came from. If no
  such account exists, what was typed in is not kept.
- Errors are written down without names, answers or passwords.

## What the school has to do

- Use `setup.sh`, so that the passwords are safe and everything goes over https.
- Keep a copy of `.env` and of the backups somewhere else. Backups are **not encrypted**, so keep them like the grades they contain.
- Install updates of Quiz LMS and of the server.
- Have two admins, and close the accounts of those who leave.

## What it cannot do

- Keep students from cheating with a second device or another person. Safe Exam Browser makes it harder and not impossible.
- Protect anything from somebody who has the server itself.
- There is no second factor for signing in yet.
