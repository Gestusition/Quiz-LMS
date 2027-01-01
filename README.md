# Quiz LMS

[![CI](https://github.com/Gestusition/Quiz-LMS/actions/workflows/ci.yml/badge.svg)](https://github.com/Gestusition/Quiz-LMS/actions/workflows/ci.yml)

Courses, exams and grades for a school. Teachers plan their weeks, write quizzes and grade them.
Students see what is due, take exams that survive a lost connection, and read their results.
Admins look after people and terms.

![The day of a teacher: a running quiz, what waits for grades, lectures and the next two weeks](docs/today.webp)

## What it does

**For students**
- One list of everything that is due, over all courses, and a calendar
- Exams with a clock that the server keeps. Every answer is saved at once. Without a connection it is kept in the browser and sent later.
- Worksheets with files and photos, results with comments, grades with an average over all courses
- Attendance by typing the code from the screen in class

**For teachers**
- Weeks with text, formulas, pictures and files that open on a date
- Nine kinds of questions: one or several right answers, true or false, text, number, order, table, parts, essay. Graphs are drawn from a formula.
- A question bank with a filter that says how many questions each click would show
- Templates for the settings of a quiz, and sharing: a question, a topic, the whole bank or a quiz, to read or to edit, with teachers of other courses
- A live view while a quiz runs, more time for everybody or for some, Safe Exam Browser
- Grading one question for the whole class, with a rubric, hidden names and the keyboard. A worksheet can go back to the student to change it.
- Results with charts, a gradebook with weights where every grade can also be set by hand, attendance, messages, export for Excel

**For admins**
- People, classes, terms, and checks that find what is wrong in the data
- Tables pasted from a spreadsheet, with every row checked before anything is saved
- Sign-in codes for a whole class to print and cut out, blocks, a check by hand before results of a student count, and a log of who changed what

**An assistant** for teachers, if the school connects a language model. It reads the weeks of a course and
their files, writes questions, texts and messages as suggestions, and names its sources. Nothing is saved
before the teacher says so, and names of students are never sent.

**Everywhere:** `Ctrl K` finds anything, `Ctrl /` asks the assistant. Light and dark, on a phone as well as on a desk.

| | |
|---|---|
| ![A course with its weeks](docs/course.webp) | ![An exam in the dark](docs/exam-dark.webp) |
| ![A quiz while the class writes it](docs/live.webp) | ![The results of a quiz](docs/results.webp) |
| ![Grading one question for everybody](docs/grading.webp) | ![The question bank with its filter](docs/filter.webp) |
| ![The assistant shows three questions](docs/assistant.webp) | ![The overview of an admin](docs/overview.webp) |

![On a phone: the work of a student, a course, and an exam](docs/phone.webp)

## Start it

With [Docker](https://docs.docker.com/get-docker/):

```sh
./setup.sh                  # makes safe passwords and writes them into .env
docker compose up -d --build
docker compose logs app
```

Open <http://localhost:3000> and enter the setup key from the log. It makes the first admin.

To work on the code you need [Bun](https://bun.sh) 1.4 or newer:

```sh
docker compose up -d        # only the database
cp .env.example .env
bun install
bun run demo                # optional: fills the empty database with a school to look around in
bun run start               # http://localhost:3000
```

The demo prints its accounts and their password. For changes, run `bun run dev` for the server and
`bun run dev:web` for the pages next to each other.

### Running it for a school

On a server with Docker, whose name already points to it:

```sh
./setup.sh quiz.my-school.example
docker compose up -d --build
```

It gets a certificate by itself and answers over https only. Before the first exam:

- **Keep a copy of `.env`** somewhere else. The passwords are nowhere but there.
- **Backups** run every night and before each update, and stay for 14 days. They are on the same server, so set
  `BACKUP_FOLDER` to another disk, or copy the folder away. Settings shows when the last one was made.
- **Trouble** shows up in the overview of the admins. With `ALERT_URL`, a channel in Slack, Teams or Discord hears about it
  as well. Let something outside watch `/api/health`, because a server that is off tells nobody.
- **Updates**: `git pull && docker compose up -d --build`. Not during an exam, although answers would survive it.

To put a backup back:

```sh
docker compose stop app
docker compose run --rm app bun run restore              # lists them
docker compose run --rm app bun run restore latest --yes
docker compose start app
```

**Personal data.** Everybody can download what is stored about them under their account. An admin does the same for
somebody else, and can erase a person: points stay without a name, or nothing stays. Backups keep what was erased for
`BACKUP_DAYS`, and the log of changes goes after two years (`LOG_DAYS`). What the law asks for is for the school to decide.

With another proxy than the one in `compose.yml`, set `TRUST_PROXY` to the number of proxies in front. Otherwise everybody
counts as one address. Safari refuses the cookie at `http://localhost`, so set `SECURE_COOKIES=false` to try it there.
[`.env.example`](.env.example) lists every setting.

### Coming from version 1

Version 1 kept its data in SQLite files. This brings it into an empty database, with courses, questions,
quizzes, answers, grades, files and messages:

```sh
bun run move <folder with quiz.users.sqlite> <folder with the old uploads>
```

Passwords cannot be taken over. The command prints a code for each admin, and admins make codes for everybody else.

## How it is built

| Folder | What is in it |
|---|---|
| `web/` | The pages: React, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, Motion |
| `server/` | The server: Bun, Express, Drizzle ORM, zod. One program with a folder for each part in `modules/` |
| `shared/` | What both need, such as the shape of a question |
| `e2e/` | Tests in a real browser |

The server is a modular monolith. A part uses another one only through its `index.ts`, and only those above it:

| Part | What belongs to it |
|---|---|
| `platform` | Settings, faculties and terms, the log, stored files and pictures |
| `identity` | Sessions, signing in, people, blocks |
| `courses` | Courses, weeks, files, members, sharing, attendance |
| `assessment` | Questions, quizzes, worksheets, attempts, points, grades |
| `messages` | News, questions, private messages |
| `assistant` | Language models, sources, tools, talks |
| `pages` | What one page needs from several parts, such as the overview and the search |

`server/boundaries.test.ts` fails when somebody breaks this rule. The tables are split the same way in `server/db/schema/`.

The data is in PostgreSQL. The types of the pages come from the functions of the server, so the two cannot
drift apart. Admins find a description of every address under Settings, API, and as OpenAPI at `/api/openapi.json`.

**Security.** Passwords are hashed with Argon2id, and sign-in codes as well. Sessions are random tokens in a
cookie that scripts cannot read, and only their hash is stored. The server checks every right on its own.
Requests from other websites are refused, and uploads never run as a page. Wrong passwords slow down whoever types them,
longer and longer, and not the person whose number it is. Everybody has a limit of requests, files and messages. Keys for a language model are
encrypted, and never shown again. Please do not open an issue for a hole: tell the author at
[kiracpolatkan.com](https://kiracpolatkan.com).

**Safe Exam Browser.** With a config key, a quiz opens only there. This makes cheating harder and not impossible.

## Tests

```sh
bun run typecheck
bun run test:server         # needs the database
bun run test:web
bun run build && bunx playwright install chromium && bun run test:browser
```

CI runs all of them, builds the Docker image and starts it.

## Licence

Quiz LMS is **not open source**. The code is public to read, under the
[PolyForm Strict License 1.0.0](LICENSE). In short, and the full text is what counts:

- You may run it for noncommercial purposes: privately, to learn, at a school, in a charity.
- You may not use it commercially, pass it on, change it or build something new from it.

Issues and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) allows the changes
that a pull request needs, and says what you agree to with it.

For anything else, a commercial licence included, ask the author first:
[kiracpolatkan.com](https://kiracpolatkan.com). Versions up to January 1, 2027 were
published under the MIT licence, and copies of those keep it.

The packages that it installs keep their own licences.
