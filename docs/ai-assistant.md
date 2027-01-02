# How the assistant works

For people who work on the code. How to use it stands in [AI-Assistant.md](../AI-Assistant.md).

## What holds

1. **It proposes, and the teacher decides.** No tool changes anything. Saving goes through the same addresses as by hand, with
   the same checks.
2. **It has the rights of whoever asks.** Each tool checks them anew, for the course of the talk.
3. **What it reads is material.** A file can contain sentences that look like orders. Passages are marked as data, and even an
   order that gets through could only show a card.
4. **Nobody is named.** The results of a quiz go to the model as numbers.

## The parts

```mermaid
flowchart TD
  Panel([Panel at the side of the page]) -->|cookie| Routes["routes.ts<br/>checks role, course and limits"]
  Routes --> Chat["chat.ts<br/>rules and rounds"]
  Routes --> Sources["sources.ts<br/>the library of the course"]
  Chat --> Tools["tools.ts<br/>what the model may call"]
  Tools --> Check["question.ts<br/>is this a real question?"]
  Tools --> Sources
  Chat --> Model["model.ts<br/>speaks with the model"]
  Sources -.->|search by meaning| Model
  Keys["keys.ts<br/>encrypted keys"] --> Model
  Model -->|https| Service([Language model of the school or the teacher])
```

Talks, documents and passages are kept in PostgreSQL. The browser never speaks with the language model, and never gets a key.

## The way of a question

```mermaid
sequenceDiagram
  participant T as Teacher
  participant S as Server
  participant D as Database
  participant M as Language model
  T->>S: POST /api/chats/say
  S->>D: Rights, limits, the talk so far
  S->>D: New weeks and files are read and cut into passages
  loop At most 8 rounds
    S->>M: The talk and the tools
    M-->>S: Text, or a call of a tool
    S-->>T: Every step and every word, as it comes
    S->>D: Runs the tool with the rights of the teacher
  end
  S->>D: Keeps the answer, also after a stop
  T->>S: Keep these questions: POST /api/courses/1/questions/many
```

The answer is a line of JSON for each event: `start`, `step`, `text`, `part`, `end` or `error`. `part` is a card. The types stand in
[`shared/chat.ts`](../shared/chat.ts). When the browser goes away, the request to the model ends as well.

## From a wish to a quiz

```mermaid
flowchart TD
  Wish([The teacher asks, or fills in a plan]) --> Read[The assistant reads the course and what is in the bank]
  Read --> Write[It writes questions]
  Write --> Valid{{"Does each one work, and does all of it fit the plan?"}}
  Valid -->|No| Write
  Valid -->|Yes, or after two more tries for the plan| Card[A card with questions and their sources]
  Card -->|Another one| Write
  Card -->|The teacher leaves it| Nothing([Nothing was saved])
  Card -->|Keep| Where{{Where to?}}
  Where --> Bank[The question bank]
  Where --> This[The quiz that is open]
  Where --> New[A new quiz, as a draft]
  New --> Publish[The teacher reads it and publishes it]
```

## Files

| File in `server/modules/assistant` | What it does |
|---|---|
| `routes.ts` | The addresses |
| `chat.ts` | A talk: rules, limits, rounds, what is kept |
| `tools.ts` | What the model may call, and the check of a plan |
| `question.ts` | Turns what a model writes into a question of Quiz LMS, or says what is wrong with it |
| `explain.ts` | The explanation for one question |
| `sources.ts` | The library of a course and the search in it |
| `read.ts` | Text out of PDF, Word, PowerPoint and text files, and cutting it into passages |
| `model.ts` | Speaks with the language model |
| `keys.ts` | Keys: whose counts, encryption, which addresses are allowed |

## Tools

| Tool | What it gives |
|---|---|
| `course_overview` | Weeks with their dates, and the work with its state |
| `search_course` | Passages that fit, with their ids |
| `list_questions` | What is in the bank already, so that nothing comes twice |
| `quiz_results` | The spread of the scores and how each question went, without names |
| `propose_questions` | A card with at most 20 questions |
| `propose_week` | A card with the text of a week |
| `propose_message` | A card with a message to the course |

Questions come in one flat shape for all nine kinds, because models make far fewer mistakes with it. `toQuestion` turns them into
the real shape and checks them like a question of a teacher. If one is wrong, none is shown, and the model is told what to
correct.

## Plans

With `plan` in the request, [`shared/plan.ts`](../shared/plan.ts) compares what the model wrote with what the teacher ordered: the
number of each kind and the level. What does not fit goes back twice. After that the teacher sees what there is, because that is
better than no answer.

```json
{
  "courseId": 1,
  "text": "Write 3 multiple choice questions, 2 questions with a number about Newton. Mix easy, medium and hard ones.",
  "plan": {
    "topic": "Newton", "counts": { "choice": 3, "number": 2 }, "level": "mixed",
    "language": "", "minutes": 20, "wishes": ""
  },
  "knowledge": "course",
  "sourceIds": []
}
```

## Sources

A course has a library of its weeks, their files, and documents that only the assistant gets. Before an answer, weeks that have
changed and at most 12 new files are read. A passage has about 1,300 characters and shares 160 with the next one. A document
keeps at most 900 passages.

The search goes by words, and finds longer forms of a word as well. If the school has named a model for search, it also goes
by meaning, and both lists are put together. Each search stays inside the course of the talk. A question names the ids of its
passages, and ids that were never shown in this talk are dropped.

## Keys

Keys are encrypted with AES-256-GCM. The key for that comes from `AI_CREDENTIALS_ENCRYPTION_KEY`, or from a file next to the
uploads, and never from the database. So a copy of the database alone gives no keys away, and a backup that is put back on
another server needs this key as well. The pages get only the last four characters.

The server calls the address that is saved, so teachers can choose only services that are known. Otherwise somebody could point
it at a machine inside the network of the school. A saved key goes only to the address that it was saved with.

## Limits

| What | How much |
|---|---|
| Questions to the assistant | 80 an hour and 2 at the same time, for each person |
| A message | 12,000 characters |
| What is sent of the talk | The last 40 messages, at most 70,000 characters |
| A document | 25 MB, 600 pages, 600,000 characters |
| Pasted text | 200,000 characters |
| Questions on a card | 20 |

## Addresses

| Method | Address | What it does |
|---|---|---|
| `GET` | `/api/assistant` | Whether a model is connected, and whose key counts |
| `PUT`, `DELETE` | `/api/assistant/keys/{own or school}` | Saves a key after trying it, or takes it out |
| `GET` | `/api/assistant/use` | How much was used, for admins |
| `POST` | `/api/assistant/explanation` | Writes the explanation for a question |
| `GET` | `/api/chats`, `/api/chats/{id}` | The own talks |
| `DELETE` | `/api/chats/{id}` | Deletes one |
| `POST` | `/api/chats/say` | Asks something |
| `GET`, `POST` | `/api/courses/{id}/sources` | The library, and text that is pasted into it |
| `POST` | `/api/courses/{id}/sources/file` | Adds a document |
| `DELETE` | `/api/sources/{id}` | Takes one out |
| `GET` | `/api/passages/{id}` | A passage with what stands around it |

## Tests

`server/modules/assistant/assistant.test.ts` runs against a small server that answers like a language model, in the form in which the
real ones stream. So the tests need no key and cost nothing. They look at rights, keys, sources, orders hidden in files, stops in
the middle, plans, and each kind of question. Whether a model writes *good* questions is something that only people can say.
