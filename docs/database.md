# The database

PostgreSQL 16. The tables are written down in [`server/db/schema`](../server/db/schema), one file for each part of the
school, and the migrations in [`server/db/migrations`](../server/db/migrations) bring every older database up to date
when the server starts. Columns marked with `PK` are the key of a row, and `FK` points to another table.

This page is made by `bun run docs:db`. A test fails when it is older than the tables.

## School

What a school is made of, apart from its people.

| Table | What is in it |
|---|---|
| `classes` | A year and section of a department, such as 2A |
| `departments` | Departments of a faculty |
| `faculties` | Faculties |
| `terms` | Terms. Exactly one is the current one |

```mermaid
erDiagram
  classes {
    integer id PK
    integer department_id FK
    smallint year
    text section
  }
  departments {
    integer id PK
    integer faculty_id FK
    text name
  }
  faculties {
    integer id PK
    text name
  }
  terms {
    integer id PK
    text name
    date starts_on
    date ends_on
    boolean current
  }
  departments ||--o{ classes : "department_id"
  faculties ||--o{ departments : "faculty_id"
```

## People

Accounts, how they sign in, and what they may not do for a while.

| Table | What is in it |
|---|---|
| `blocks` | What somebody may not do, in the whole school, a course or one piece of work, and until when |
| `known_devices` | Devices that somebody signed in with before. They are not slowed down by wrong tries of others |
| `sessions` | Who is signed in where. Only the hash of the token is kept |
| `sign_in_codes` | Codes for the first time and for forgotten passwords, as hashes |
| `users` | Everybody, with role, number, email and the hash of the password |

```mermaid
erDiagram
  blocks {
    integer id PK
    integer user_id FK
    block_kind kind
    integer course_id FK
    integer work_id FK
    text reason
    integer created_by FK
    timestamp_tz created_at
    timestamp_tz ends_at
    timestamp_tz lifted_at
  }
  known_devices {
    text token_hash PK
    integer user_id PK, FK
    timestamp_tz seen_at
  }
  sessions {
    integer id PK
    text token_hash
    integer user_id FK
    boolean needs_password
    text device
    timestamp_tz created_at
    timestamp_tz last_seen_at
    timestamp_tz expires_at
  }
  sign_in_codes {
    integer id PK
    integer user_id FK
    text code_hash
    integer created_by FK
    timestamp_tz created_at
    timestamp_tz expires_at
    timestamp_tz used_at
  }
  users {
    integer id PK
    role role
    text name
    text title
    text picture
    text number
    text email
    text password_hash
    integer department_id FK
    integer class_id FK
    smallint extra_minutes
    boolean active
    timestamp_tz last_seen_at
    timestamp_tz created_at
    timestamp_tz updated_at
  }
  users ||--o{ blocks : "user_id"
  courses ||--o{ blocks : "course_id"
  work ||--o{ blocks : "work_id"
  users ||--o{ blocks : "created_by"
  users ||--o{ known_devices : "user_id"
  users ||--o{ sessions : "user_id"
  users ||--o{ sign_in_codes : "user_id"
  users ||--o{ sign_in_codes : "created_by"
  departments ||--o{ users : "department_id"
  classes ||--o{ users : "class_id"
```

## Courses

Courses of a term, who is in them, their weeks and the files of a week.

| Table | What is in it |
|---|---|
| `course_members` | Who studies and who teaches in a course. Who leaves keeps the row with a date |
| `courses` | A course in one term |
| `files` | Files on the disk, with their name, size and a hash |
| `materials` | Files and links of a week, and when students see them |
| `materials_done` | What students have ticked off |
| `meetings` | The times of lectures and labs in a week |
| `pictures` | Pictures inside texts and questions |
| `weeks` | The plan of a course, one text for each week |

```mermaid
erDiagram
  course_members {
    integer course_id PK, FK
    integer user_id PK, FK
    member_role role
    boolean starred
    timestamp_tz joined_at
    timestamp_tz left_at
  }
  courses {
    integer id PK
    text code
    text title
    integer term_id FK
    integer department_id FK
    text icon
    text color
    course_art art
    course_tone tone
    text office_hours
    text description
    text cover
    smallint credits
    smallint capacity
    jsonb letters
    boolean published
    timestamp_tz created_at
    timestamp_tz updated_at
  }
  files {
    integer id PK
    text name
    text mime
    integer bytes
    text path
    integer uploaded_by FK
    timestamp_tz created_at
  }
  materials {
    integer id PK
    integer week_id FK
    material_kind kind
    text title
    text detail
    text url
    integer file_id FK
    timestamp_tz opens_at
    timestamp_tz closes_at
    smallint position
    timestamp_tz created_at
  }
  materials_done {
    integer material_id PK, FK
    integer user_id PK, FK
    timestamp_tz done_at
  }
  meetings {
    integer id PK
    integer course_id FK
    meeting_kind kind
    smallint weekday
    time starts_at
    time ends_at
    text room
  }
  pictures {
    integer id PK
    text key
    text mime
    integer bytes
    text path
    integer uploaded_by FK
    timestamp_tz created_at
  }
  weeks {
    integer id PK
    integer course_id FK
    smallint number
    text title
    text summary
    text body
    date starts_on
    date ends_on
    timestamp_tz opens_at
    timestamp_tz created_at
    timestamp_tz updated_at
  }
  courses ||--o{ course_members : "course_id"
  users ||--o{ course_members : "user_id"
  terms ||--o{ courses : "term_id"
  departments ||--o{ courses : "department_id"
  users ||--o{ files : "uploaded_by"
  weeks ||--o{ materials : "week_id"
  files ||--o{ materials : "file_id"
  materials ||--o{ materials_done : "material_id"
  users ||--o{ materials_done : "user_id"
  courses ||--o{ meetings : "course_id"
  users ||--o{ pictures : "uploaded_by"
  courses ||--o{ weeks : "course_id"
```

## Quizzes, worksheets and grades

The question bank, work that is given out, what students hand in, and points.

| Table | What is in it |
|---|---|
| `attempt_items` | Each question of an attempt as it was then, with the answer and the points |
| `attempts` | One try of one student, with its end and its points |
| `extra_time` | More time in one quiz for one person |
| `grade_changes` | Grades that a teacher set by hand, above what was calculated |
| `grade_groups` | Parts of the final grade, such as quizzes for 40 percent |
| `questions` | The question bank. What belongs to a kind of question is in one JSON column |
| `quiz_questions` | Which questions a quiz has, in which order and for how many points |
| `quiz_templates` | Settings of a quiz to start with |
| `quizzes` | The settings of a quiz |
| `readings_done` | Who has read a reading |
| `shares` | What a teacher of another course may read or edit: a bank, a topic, a question or a quiz |
| `submission_files` | The files of a hand-in |
| `submissions` | What a student handed in for a worksheet, and its grade |
| `work` | What is given out: quizzes, worksheets and readings, with their times |
| `worksheets` | The settings of a worksheet |

```mermaid
erDiagram
  attempt_items {
    integer attempt_id PK, FK
    smallint position PK
    integer question_id FK
    numeric points
    numeric penalty
    text prompt
    jsonb figure
    jsonb content
    jsonb shown_order
    text hint
    text explanation
    jsonb answer
    boolean flagged
    timestamp_tz saved_at
    numeric given
    text comment
    jsonb rubric
    integer graded_by FK
    timestamp_tz graded_at
    boolean by_hand
  }
  attempts {
    integer id PK
    integer work_id FK
    integer user_id FK
    smallint number
    timestamp_tz started_at
    timestamp_tz ends_at
    timestamp_tz submitted_at
    timestamp_tz last_seen_at
    numeric score
    numeric max_score
    text held_for
  }
  extra_time {
    integer work_id PK, FK
    integer user_id PK, FK
    smallint minutes
  }
  grade_changes {
    integer id PK
    integer course_id FK
    integer work_id FK
    integer user_id FK
    numeric points
    text note
    integer changed_by FK
    timestamp_tz created_at
  }
  grade_groups {
    integer id PK
    integer course_id FK
    text name
    numeric weight
  }
  questions {
    integer id PK
    integer course_id FK
    text topic
    text prompt
    jsonb figure
    jsonb content
    text hint
    text explanation
    question_level level
    numeric points
    numeric penalty
    boolean by_hand
    integer created_by FK
    timestamp_tz archived_at
    timestamp_tz created_at
    timestamp_tz updated_at
  }
  quiz_questions {
    integer work_id PK, FK
    integer question_id PK, FK
    smallint position
    numeric points
  }
  quiz_templates {
    integer id PK
    text name
    text description
    jsonb settings
    integer course_id FK
    integer created_by FK
    timestamp_tz created_at
  }
  quizzes {
    integer work_id PK, FK
    smallint minutes
    smallint tries
    boolean mix_questions
    boolean mix_options
    numeric penalty
    results_when results
    timestamp_tz released_at
    boolean show_key
    text allowed
    text seb_key
  }
  readings_done {
    integer work_id PK, FK
    integer user_id PK, FK
    timestamp_tz done_at
  }
  shares {
    integer id PK
    integer course_id FK
    text topic
    integer question_id FK
    integer work_id FK
    integer user_id FK
    boolean can_edit
    integer created_by FK
    timestamp_tz created_at
  }
  submission_files {
    integer submission_id PK, FK
    integer file_id PK, FK
  }
  submissions {
    integer id PK
    integer work_id FK
    integer user_id FK
    text text
    timestamp_tz submitted_at
    smallint days_late
    numeric given
    text comment
    integer graded_by FK
    timestamp_tz graded_at
    timestamp_tz updated_at
  }
  work {
    integer id PK
    integer course_id FK
    integer week_id FK
    integer grade_group_id FK
    work_kind kind
    text title
    text body
    timestamp_tz published_at
    timestamp_tz opens_at
    timestamp_tz closes_at
    numeric points
    integer created_by FK
    timestamp_tz created_at
    timestamp_tz updated_at
  }
  worksheets {
    integer work_id PK, FK
    numeric late_penalty
    jsonb helpful
  }
  attempts ||--o{ attempt_items : "attempt_id"
  questions ||--o{ attempt_items : "question_id"
  users ||--o{ attempt_items : "graded_by"
  quizzes ||--o{ attempts : "work_id"
  users ||--o{ attempts : "user_id"
  quizzes ||--o{ extra_time : "work_id"
  users ||--o{ extra_time : "user_id"
  courses ||--o{ grade_changes : "course_id"
  work ||--o{ grade_changes : "work_id"
  users ||--o{ grade_changes : "user_id"
  users ||--o{ grade_changes : "changed_by"
  courses ||--o{ grade_groups : "course_id"
  courses ||--o{ questions : "course_id"
  users ||--o{ questions : "created_by"
  quizzes ||--o{ quiz_questions : "work_id"
  questions ||--o{ quiz_questions : "question_id"
  courses ||--o{ quiz_templates : "course_id"
  users ||--o{ quiz_templates : "created_by"
  work ||--o{ quizzes : "work_id"
  work ||--o{ readings_done : "work_id"
  users ||--o{ readings_done : "user_id"
  courses ||--o{ shares : "course_id"
  questions ||--o{ shares : "question_id"
  work ||--o{ shares : "work_id"
  users ||--o{ shares : "user_id"
  users ||--o{ shares : "created_by"
  submissions ||--o{ submission_files : "submission_id"
  files ||--o{ submission_files : "file_id"
  worksheets ||--o{ submissions : "work_id"
  users ||--o{ submissions : "user_id"
  users ||--o{ submissions : "graded_by"
  courses ||--o{ work : "course_id"
  weeks ||--o{ work : "week_id"
  grade_groups ||--o{ work : "grade_group_id"
  users ||--o{ work : "created_by"
  work ||--o{ worksheets : "work_id"
```

## Attendance

Lectures that were held, and who was there.

| Table | What is in it |
|---|---|
| `presence` | Who was there, late, excused or absent |
| `sessions_held` | Lectures that were held, with the code for checking in |

```mermaid
erDiagram
  presence {
    integer session_id PK, FK
    integer user_id PK, FK
    presence_status status
    text note
    boolean by_self
    timestamp_tz marked_at
  }
  sessions_held {
    integer id PK
    integer course_id FK
    date held_on
    text topic
    text code
    timestamp_tz code_until
    integer created_by FK
    timestamp_tz created_at
  }
  sessions_held ||--o{ presence : "session_id"
  users ||--o{ presence : "user_id"
  courses ||--o{ sessions_held : "course_id"
  users ||--o{ sessions_held : "created_by"
```

## Messages

News, questions and private messages.

| Table | What is in it |
|---|---|
| `posts` | The messages in a thread |
| `thread_reads` | How far somebody has read |
| `threads` | A piece of news, a question or a private message, with its title |

```mermaid
erDiagram
  posts {
    integer id PK
    integer thread_id FK
    integer author_id FK
    text body
    timestamp_tz created_at
    timestamp_tz edited_at
    timestamp_tz deleted_at
  }
  thread_reads {
    integer thread_id PK, FK
    integer user_id PK, FK
    timestamp_tz read_at
  }
  threads {
    integer id PK
    thread_kind kind
    integer course_id FK
    text title
    integer person_id FK
    boolean open
    timestamp_tz archived_at
    integer created_by FK
    timestamp_tz created_at
    timestamp_tz last_at
  }
  threads ||--o{ posts : "thread_id"
  users ||--o{ posts : "author_id"
  threads ||--o{ thread_reads : "thread_id"
  users ||--o{ thread_reads : "user_id"
  courses ||--o{ threads : "course_id"
  users ||--o{ threads : "person_id"
  users ||--o{ threads : "created_by"
```

## Assistant

Keys for language models, what the assistant has read, and its talks.

| Table | What is in it |
|---|---|
| `chat_messages` | The messages of a talk, with the cards in it |
| `chats` | Talks with the assistant. Only their owner can read them |
| `model_keys` | Keys of the school and of teachers, encrypted |
| `passages` | Their text in pieces, with a vector if the school has a model for it |
| `sources` | Weeks, files and documents that the assistant has read |

```mermaid
erDiagram
  chat_messages {
    integer id PK
    integer chat_id FK
    boolean from_user
    jsonb parts
    integer tokens
    timestamp_tz created_at
  }
  chats {
    integer id PK
    integer user_id FK
    integer course_id FK
    text title
    timestamp_tz created_at
    timestamp_tz last_at
  }
  model_keys {
    integer id PK
    integer user_id FK
    model_service service
    text endpoint
    text model
    text embedding_model
    text api_version
    text secret
    text hint
    timestamp_tz updated_at
  }
  passages {
    integer id PK
    integer source_id FK
    integer position
    text place
    text content
    real_ embedding
  }
  sources {
    integer id PK
    integer course_id FK
    text title
    source_kind kind
    integer week_id FK
    integer material_id FK
    text problem
    integer created_by FK
    timestamp_tz indexed_at
  }
  chats ||--o{ chat_messages : "chat_id"
  users ||--o{ chats : "user_id"
  courses ||--o{ chats : "course_id"
  users ||--o{ model_keys : "user_id"
  sources ||--o{ passages : "source_id"
  courses ||--o{ sources : "course_id"
  weeks ||--o{ sources : "week_id"
  materials ||--o{ sources : "material_id"
  users ||--o{ sources : "created_by"
```

## System

Settings, the log, and tables that were read in.

| Table | What is in it |
|---|---|
| `activity` | Who changed what, with the values before and after |
| `imports` | Tables that were read in, with the rows that were left out |
| `settings` | Settings of the school |

```mermaid
erDiagram
  activity {
    integer id PK
    integer actor_id FK
    text action
    text target
    integer target_id
    jsonb before
    jsonb after
    timestamp_tz created_at
  }
  imports {
    integer id PK
    integer user_id FK
    integer course_id FK
    text kind
    text file_name
    integer added
    integer changed
    integer same
    jsonb left
    boolean done
    timestamp_tz created_at
  }
  settings {
    text key PK
    jsonb value
    timestamp_tz updated_at
  }
  users ||--o{ activity : "actor_id"
  users ||--o{ imports : "user_id"
  courses ||--o{ imports : "course_id"
```
