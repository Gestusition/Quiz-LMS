# Contributing

Found a bug, or missing something? **Open an issue first.** It saves you work that may
not fit, and an issue alone is already a help. Please leave out real names, student numbers,
answers, passwords and API keys.

Quiz LMS is not open source: its [licence](LICENSE) does not allow changes. This page
makes one exception, so that you can send a pull request.

## What you may do

For the sole purpose of a pull request to this repository, you may fork it on GitHub,
change the code, run your changed version to test it, and publish the change in your fork.
Nothing else in the licence changes. If the pull request is closed without being merged,
this permission ends for its changes.

## What you agree to

By ticking the box in the pull request you agree to the following, for everything you
send with it:

1. It is your own work, or you have the right to send it under these terms, and nobody
   else has a claim to it. Code of others is named in the pull request, with its source
   and licence.
2. You keep the copyright. You give Kıraç Polatkan (Gestusition) a permanent, worldwide,
   non-exclusive, free and irrevocable licence to use, change, publish, distribute and
   sell it, as a part of Quiz LMS or apart from it, under any licence, commercial ones
   included, and to pass these rights on.
3. The same goes for patents of yours that your contribution would otherwise infringe.
4. You send it voluntarily and as it is, without any warranty. Payment is not guaranteed:
   the author may offer one, but only what both sides have agreed in writing counts.
   Apart from that, neither side owes the other anything beyond what is written here.

Your name stays in the history of the repository.

A pull request without the tick is not merged. Nobody has to merge one with it either.

## How

1. Fork the repository and make a branch.
2. Install the packages and run the tests:

   ```sh
   bun install
   docker compose up -d
   bun run format && bun run typecheck && bun run test
   bun run build && bun run test:browser
   ```
3. Add a test for what you change. For a bug, one that fails without the fix.
4. After a change of tables, run `bun run db:generate` and `bun run docs:db`.
5. Fill in the form of the pull request. CI runs every test again.

Dependabot sends new versions of packages by itself, once a week. They need the same tests to pass.
