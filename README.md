# Quiz LMS

[![CI](https://github.com/Gestusition/Quiz-LMS/actions/workflows/ci.yml/badge.svg)](https://github.com/Gestusition/Quiz-LMS/actions/workflows/ci.yml)

**Documentation:** [README](README.md) | [The assistant](AI-Assistant.md) | [How the assistant works](docs/ai-assistant.md) |
[The API](docs/api.md) | [The database](docs/database.md) | [Security](SECURITY.md) | [Contributing](CONTRIBUTING.md)

Courses, exams and grades for a school. Teachers plan their weeks, write quizzes and grade them. Students see what is due,
take exams that survive a lost connection, and read their results. Admins look after people and terms.

![The day of a teacher: a running quiz with a column for each student, what waits for grades, and where the courses stand](docs/today.webp)

## Videos

| A walk through Quiz LMS (3:37) | The assistant (1:20) |
|---|---|
| [![A few seconds of the walk, with a button to play all of it](docs/video-walk.webp)](output/video/quiz-lms-comprehensive-demo.mp4) | [![A few seconds of the assistant, with a button to play all of it](docs/video-assistant.webp)](output/video/quiz-lms-ai-chat-generation.mp4) |
| A teacher makes a quiz, a student takes it, and an admin looks after the school | Documents, a plan for questions, the sources behind them, and the way into a quiz. The answers in it are samples |

## Contents

- [Videos](#videos) and [pictures](#pictures)
- [What it does](#what-it-does): [students](#for-students), [teachers](#for-teachers), [admins](#for-admins), [the assistant](#the-assistant)
- [The way of a quiz](#the-way-of-a-quiz), from the first question to the grade
- [Start it](#start-it): [with Docker](#with-docker), [to work on the code](#to-work-on-the-code), [a first walk](#a-first-walk-through-it)
- [Running it for a school](#running-it-for-a-school), [settings](#settings), [coming from version 1](#coming-from-version-1)
- [Questions in detail](#questions-in-detail), [reading in tables](#reading-in-tables), [who may do what](#who-may-do-what)
- [How it is built](#how-it-is-built), [the database](#the-database), [the API](#the-api), [security](#security)
- [Tests](#tests), [licence](#licence)

## What it does

### For students

- A first page that says what to do now: the next quiz with its button, seven days ahead, the courses with grades and
  attendance, new results and messages
- One list of everything that is due, over all courses, and a calendar with lectures and ends
- Exams with a clock that the server keeps. Every answer is saved at once. Without a connection it waits in the browser and
  is sent later, also when somebody has to sign in again in the middle of it
- Questions can be marked to come back to, and the list at the side shows what is still empty
- Worksheets with files and photos, which can be taken back until the end
- Results with the points and comments for each question, as soon as the teacher lets them out
- Grades with an average for each course and over all of them
- Courses of earlier terms, with their weeks, results and grades
- A sign, a colour and one of 14 moving drawings for every course, or a picture of your own. Without a choice, a new
  course gets any of them
- Attendance by typing the code from the screen in class
- Messages to a teacher, in private or for the whole course
- A page of their own with a picture that can be cropped, their class and department, devices that are signed in, and a
  download of everything that is stored about them

### For teachers

- **Weeks** with text, formulas, pictures, links and files, each of them visible from a date on. A course can be copied into
  the next term, and its dates move along
- **Nine kinds of questions**, with hints, explanations, pictures, and graphs that are drawn from a formula
- **A question bank** with topics, levels, how often a question was used and how well it went, and a filter that says how
  many questions each click would show
- **Quizzes** with a time limit, several tries, mixed order, points off for wrong answers, and results at once, after the end
  or by hand. Settings can be kept as a template
- **A warning before two quizzes meet.** If the same students have another quiz at that time, in whichever course, the teacher
  hears how many they are, and the admin sees it too
- **Sharing** a question, a topic, the whole bank or a quiz with teachers of other courses, to read or to edit. Nobody gets to
  students or grades this way
- **A first page** with the quiz that runs, answer by answer for each student, what has to be graded or answered, and where
  every student of a course stands
- **A live view** while a quiz runs: who is writing, who is done, who lost the connection. More time for everybody or for some
- **Safe Exam Browser** for quizzes that should open nowhere else
- **Grading** one question for the whole class, with a rubric, hidden names and the keyboard. A question with a wrong key is
  graded again for everybody. A worksheet can go back to the student
- **A gradebook** with weighted groups, where every grade can be set by hand with a note, and the calculated one comes back
- **Results with charts**, attendance with a code or by hand, news for the course, and export for Excel

### For admins

- **An overview** that draws the whole term day by day: what was handed in and what is still to come, who was there, and
  what waits for grades. Next to it stands what needs somebody, and every quiz that runs
- **People** with roles, classes, extra time for every exam, and sign-in codes for a whole class to print and cut out
- **Terms, faculties, departments and classes.** One term is the current one, and older courses stay readable
- **Tables** pasted from a spreadsheet, with every row checked before anything is saved
- **Blocks**: no quizzes, no worksheets, no messages, no sign-in, for one course or everywhere, with an end. Or a check by
  hand before results of a student count
- **Checks** that find what is wrong: nobody teaches a course, a quiz without questions, an account that is being guessed
- **Activity**: who changed what, with the values before and after, the work of students, and sign-ins that failed
- **Maintenance**, which keeps everybody out except admins, with a message of your own
- **Backups** each night and before every update, with a button for one right now
- **Personal data**: a download of everything about a person, and erasing them

### The assistant

For teachers, if the school connects a language model. It reads the weeks of a course and their files, writes questions,
texts and messages as suggestions, and names its sources. A form sets how many questions of which kind and level it should
write, and the server checks that it kept to it. Nothing is saved before the teacher says so, and names of students are
never sent. [How to use it](AI-Assistant.md).

### Everywhere

`Ctrl K` finds anything, `Ctrl /` opens the assistant. On a Mac it is `⌘`. Light and dark, on a phone as well as on a desk.

It can be installed as an app: with the sign in the address bar on a computer, and with **Add to Home screen** in the menu of
the browser on a phone. It then has the name of the school, an icon of its own, and a window without the browser around it.
This needs https, which `setup.sh` takes care of.

## The way of a quiz

```mermaid
flowchart TD
  Draft([A new draft]) --> Questions["Questions: written, taken from the bank, or suggested by the assistant"]
  Questions --> Times["Times, minutes, tries, and when results come"]
  Times --> Clash{{"Do the same students have another quiz then?"}}
  Clash -->|"Yes, and another time is better"| Times
  Clash -->|"No, or publish anyway"| Write["Published: students write, and every answer is saved"]
  Live["The teacher sees who writes, and can give more time"] -.-> Write
  Write --> In["Handed in, by hand or when the time is over"]
  In --> Kind{{"Can the computer grade all of it?"}}
  Kind -->|Yes| Score[Points]
  Kind -->|"No, such as essays"| Hand[The teacher grades the rest]
  Hand --> Score
  Score --> Book[The gradebook]
  Score -->|"At once, after the end, or when the teacher says so"| Result["The student sees points, comments and explanations"]
```

If the key of a question turns out to be wrong, the teacher corrects it and has everybody graded again.

## Pictures

![The first page of a student: the next quiz, seven days ahead, courses, results and messages](docs/home.webp)

| | |
|---|---|
| ![The courses of a student](docs/courses.webp) | ![The grades of a student in one course](docs/grades.webp) |
| ![A course with its weeks](docs/course.webp) | ![An exam in the dark](docs/exam-dark.webp) |
| ![A quiz while the class writes it](docs/live.webp) | ![The results of a quiz](docs/results.webp) |
| ![Grading one question for everybody](docs/grading.webp) | ![The question bank with its filter](docs/filter.webp) |
| ![The assistant shows three questions](docs/assistant.webp) | ![The overview of an admin](docs/overview.webp) |

![On a phone: the first page of a student, the courses, and an exam](docs/phone.webp)

## Start it

### With Docker

You need [Docker](https://docs.docker.com/get-docker/) and nothing else.

```sh
git clone https://github.com/Gestusition/Quiz-LMS.git && cd Quiz-LMS
./setup.sh                  # makes safe passwords and writes them into .env
docker compose up -d --build
docker compose logs app     # shows the setup key
```

Open <http://localhost:3000> and enter the setup key. It makes the first admin. There is no account with a password that
everybody knows.

### To work on the code

You need [Bun](https://bun.sh) 1.5 or newer, and Docker or a PostgreSQL 16 of your own.

```sh
docker compose up -d        # only the database
cp .env.example .env
bun install
bun run demo                # optional: fills the empty database with a school to look around in
bun run dev                 # http://localhost:3000, and every change shows up at once
```

| Command | What it does |
|---|---|
| `bun run dev` | The server and the pages while you work on them |
| `bun run start` | Builds the pages and runs everything as a school would |
| `bun run demo` | Fills an empty database with 4 courses, 25 students, 3 teachers and an admin |
| `bun run format` | Puts every file into the same form. CI asks for it |
| `bun run typecheck` | Checks the types of the server and the pages |
| `bun run db:generate` | Writes a migration after a table has changed |
| `bun run docs:db` | Writes [docs/database.md](docs/database.md) anew |
| `bun run backup`, `bun run restore` | Makes a backup, puts one back |
| `bun run move` | Brings the data of version 1 along |

### A first walk through it

With the demo, all accounts have the password `demo school 2027`.

1. Sign in as the teacher `deniz.karaca`. **Today** shows a midterm that is running right now.
2. Open it and choose **Live** to see who is writing. Everything on that page moves by itself.
3. Open **Numerical Methods**, then **Questions**. Add one with the button at the top, and look at it **As a student**.
4. Under **Work**, make a quiz, take questions from the bank, and give it out.
5. In another browser, sign in as the student `20260114`, and take the quiz. Turn off the network for a moment: the answers
   wait and are sent afterwards.
6. Back as the teacher, **To grade** has what the computer could not grade by itself.
7. Sign in as the admin `pelin.oz`. **Overview** shows the school, and **Settings** has maintenance, grades and backups.

## Running it for a school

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

## Settings

They stand in `.env`, and [`.env.example`](.env.example) has all of them with their defaults. `setup.sh` fills in what a school
needs. Names, letter grades, the time zone and maintenance are not here, but in the settings of Quiz LMS itself.

| Name | Default | What it is for |
|---|---|---|
| `DATABASE_URL` | none | The PostgreSQL database. In production, a short or well-known password is refused |
| `PORT` | `3000` | Where the server listens |
| `UPLOAD_DIR` | `data/files` | The folder for files |
| `MAX_UPLOAD_MB` | `50` | The largest file |
| `STUDENT_STORAGE_MB`, `STAFF_STORAGE_MB` | `500`, `20000` | How much one person may keep |
| `MIN_FREE_MB` | `1000` | Uploads stop before the disk has less room than this |
| `BACKUP_DIR`, `BACKUP_DAYS` | none, `14` | The folder for backups, and how long they stay |
| `ALERT_URL` | none | A webhook of Slack, Teams or Discord that hears about trouble |
| `LOG_DAYS` | `730` | How long the log stays. Failed sign-ins and the work of students go after 90 days at the latest |
| `TRUST_PROXY` | `0` | How many proxies stand in front |
| `SECURE_COOKIES` | `true` in production | `false` only for plain http in a local network |
| `AI_QUIZ_ENABLED` | `true` | `false` takes the assistant out of Quiz LMS |
| `AZURE_OPENAI_*` | none | A language model for the school, if it is not entered in the settings |
| `AI_CREDENTIALS_ENCRYPTION_KEY` | a file of its own | Encrypts the keys of language models |

## Coming from version 1

Version 1 kept its data in SQLite files. This brings it into an empty database, with courses, questions,
quizzes, answers, grades, files and messages:

```sh
bun run move <folder with quiz.users.sqlite> <folder with the old uploads>
```

Passwords cannot be taken over. The command prints a code for each admin, and admins make codes for everybody else.

## Questions in detail

| Kind | What the student does | How it is graded |
|---|---|---|
| Multiple choice | Picks one of up to 12 answers | Right or wrong |
| Several right answers | Picks all that are right | A share for each right pick. A wrong pick takes one away |
| True or false | Picks one | Right or wrong |
| Short text | Writes a word or two | Compared with every accepted answer, with or without capital letters |
| Number | Writes a number, with a comma or a point | Within the allowed distance |
| Put in order | Moves steps into their order | A share for what is in the right place |
| Table | Fills in the empty cells with a number, a text or a choice | A share for each cell |
| Several parts | Answers (a), (b), (c) | A share for each part, by its weight |
| Essay | Writes, with pictures if needed | By a teacher, with or without a rubric |

- **Formulas** stand between dollar signs, as in LaTeX: `$x^2$` in a line, `$$\int_0^1 x\,dx$$` on a line of its own. They work in
  questions, answers, weeks and messages.
- **Points off** for a wrong answer can be set for a quiz and changed for one question. A quiz never ends below zero.
- **Every kind** can also be graded by hand. Then the computer only suggests the points.
- **An attempt keeps its questions** as they were. Changing a question later does not change exams that were taken, until the
  teacher has it graded again.

## Reading in tables

People, courses, members of courses and questions can be pasted from a spreadsheet or read from a CSV file, under
**People, Read in**. The first row may name the columns, in English or Turkish and in any order. Every row is checked while the
table is on the screen, and a wrong cell can be corrected there.

With wrong rows left, either nothing is read in, or the good rows are and the wrong ones wait under **Earlier tables** with the
reason. Somebody whose number is known already is brought up to date and not added twice.

```csv
Number,Name,Email,Role,Department,Class
20270001,Ada Kaya,ada@school.example,student,Computer Engineering,1A
d.arslan,Derya Arslan,derya@school.example,teacher,Mathematics,
```

```csv
Question,Kind,A,B,C,Right answer,Points,Topic,Level
What is $2+2$?,choice,3,4,5,B,2,Sums,easy
What is the square root of 2?,number,,,,1.41 ± 0.01,3,Roots,medium
```

New people get no password. An admin makes sign-in codes for them, and they choose a password with it. Somebody who has forgotten
theirs goes the same way:

```mermaid
flowchart TD
  Forgot([Password forgotten]) --> Help["Asks for a code on the sign-in page, and the admins find it in their inbox"]
  New([Somebody new]) --> Code
  Help --> Code["An admin makes a code, and hands it over in person or on paper"]
  Code --> Once["Signs in with it. It works once"]
  Once --> In([Chooses a password, and is in])
```

## Who may do what

| | Student | Teacher | Admin |
|---|---|---|---|
| Sign in with | Number or email | Number or email | Number or email |
| See a course | Their own | Their own | All |
| Change weeks, work and questions | | In their courses, and what was shared to edit | In all |
| See answers and grades | Their own, when they are out | In their courses | In all |
| Be seen while writing an exam | Yes | | |
| Ask the assistant | | In their courses | In all |
| Read private messages | Their own | In their courses | In all |
| People, terms, settings, log, backups | | | Yes |

The server checks this with every request. The pages only leave out what would be refused anyway.

## How it is built

| Folder | What is in it |
|---|---|
| `web/` | The pages: Next.js with Turbopack, React, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, Motion |
| `server/` | The server: Bun, Express, Drizzle ORM, zod. One program with a folder for each part in `modules/` |
| `shared/` | What both need, such as the shape of a question |
| `e2e/` | Tests in real browsers |
| `docs/` | Pictures and the longer texts |

```mermaid
flowchart LR
  Browser -->|pages| Next[Next.js]
  Browser -->|/api| Express
  subgraph One program
    Next
    Express --> Modules[Parts of the school]
  end
  Modules --> DB[(PostgreSQL)]
  Modules --> Files[(Files)]
  Modules -.->|if connected| Model[Language model]
  DB --> Backup[(Backups)]
  Files --> Backup
```

**The server** is a modular monolith. A part uses another one only through its `index.ts`, and only those above it:

| Part | What belongs to it |
|---|---|
| `platform` | Settings, faculties and terms, the log, stored files and pictures |
| `identity` | Sessions, signing in, people, blocks |
| `courses` | Courses, weeks, files, members, sharing, attendance |
| `assessment` | Questions, quizzes, worksheets, attempts, points, grades |
| `messages` | News, questions, private messages |
| `assistant` | Language models, sources, tools, talks |
| `pages` | What one page needs from several parts, such as the overview, the search and personal data |

```mermaid
flowchart BT
  identity --> platform
  courses --> identity
  assessment --> courses
  messages --> courses
  assistant --> assessment
  pages --> assessment
  pages --> messages
```

An arrow means "uses". What a part reaches over another one is left out. `server/boundaries.test.ts` fails when somebody breaks
this rule. The tables are split the same way in `server/db/schema/`.

**The pages** have a folder for each address in `web/src/app`, which only says who may see it. What is on a page stands in
`web/src/screens`, and what several pages use in `web/src/components`. The types of the pages come from the functions of the
server, so the two cannot drift apart.

**An exam** is the part that must not fail, so it works like this: an answer is kept in the browser first and then sent. The
server writes it down with the time and answers with its own clock. When an answer does not arrive, the page tries again,
waiting longer each time, and says so. When the time is over, the server hands the attempt in by itself, also if nobody is
looking.

```mermaid
flowchart TD
  Type([An answer is given]) --> Keep[It is written down in the browser]
  Keep --> Send[It is sent]
  Send --> Reply{{What does the server say?}}
  Reply -->|Saved| Saved[The page shows the time it was saved]
  Saved --> Type
  Reply -->|No answer| Wait[Waits 1, 2, 4 and at most 15 seconds]
  Wait --> Send
  Reply -->|Not signed in any more| Again[The student signs in again and opens the exam]
  Again --> Send
  Reply -->|The time is over| Done[What was saved has been handed in]
```

## The database

PostgreSQL 16 with 45 tables. [docs/database.md](docs/database.md) has all of them with their columns. This is the middle of it:

```mermaid
erDiagram
  terms ||--o{ courses : has
  departments ||--o{ courses : offers
  departments ||--o{ classes : has
  classes ||--o{ users : "belong to"
  courses ||--o{ course_members : has
  users ||--o{ course_members : "study or teach"
  courses ||--o{ weeks : "are planned in"
  weeks ||--o{ materials : hold
  courses ||--o{ questions : "keep in a bank"
  courses ||--o{ work : "give out"
  work ||--o| quizzes : "can be"
  work ||--o| worksheets : "can be"
  quizzes ||--o{ quiz_questions : ask
  questions ||--o{ quiz_questions : "are used in"
  work ||--o{ attempts : "is taken in"
  users ||--o{ attempts : write
  attempts ||--o{ attempt_items : "consist of"
  work ||--o{ submissions : "is handed in as"
  grade_groups ||--o{ work : weigh
  courses ||--o{ grade_changes : "are corrected by"
  courses ||--o{ sessions_held : hold
  sessions_held ||--o{ presence : "are attended by"
  courses ||--o{ threads : "talk in"
  threads ||--o{ posts : "consist of"
```

Migrations run when the server starts, after a backup.

## The API

Everything that the pages do goes through `/api`. Teachers and admins find every address with its fields under **Settings, See
all addresses**, and can try it out there. The same is at `/api/openapi.json`. A test fails when an address has no description.
[docs/api.md](docs/api.md) explains errors and limits, and has examples with `curl` from making a quiz to handing it in.

## Security

Passwords and sign-in codes are hashed with Argon2id. Sessions are random tokens in a cookie that scripts cannot read. Only
scripts of Quiz LMS run on its pages. Wrong passwords slow down whoever types them, longer and longer, and not the person
whose number it is. Everybody has a limit of requests, files and messages. [SECURITY.md](SECURITY.md) has the rest, and says
where to report a hole.

**Safe Exam Browser.** With a config key, a quiz opens only there. This makes cheating harder and not impossible.

## Tests

```sh
bun run typecheck
bun run test:server         # needs the database
bun run test:web
bunx playwright install chromium
bun run build && bun run test:browser
```

| Tests | What they look at |
|---|---|
| Server | Every part against a real database: rights, grading of each kind of question, exams at their end, backups, limits |
| Pages | Saving without a connection, filters, tables, the assistant |
| Browser | What people do, from their side: signing in with a password or a code, every page for each role, all kinds of questions, an exam that loses its connection and its session, grading, sharing, attendance, messages, tables, blocks, erasing, terms, maintenance and the assistant. Each page is also checked with axe, light and dark, on a desk and on a phone |

`bunx playwright test --ui` shows the browser tests while they run, and `-g "assistant"` runs only some. They fill a
database of their own, whose name ends in `e2e`.

CI runs all of them, the last ones in Chromium, Firefox and WebKit. It also builds the Docker image, starts it with https, makes a
backup and puts it back.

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

The packages that it installs keep their own licences. The lens in the bar of the phone comes from
[Liquid Glass UI](https://github.com/Gestusition/liquid-glass), which has the [MIT licence](web/src/components/liquid-glass/LICENSE).
