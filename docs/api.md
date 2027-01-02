# The API

Everything that the pages do goes through this API, so a program can do it as well. Admins and teachers find every
address with its fields under **Settings, See all addresses** (`/developers`), where each one can be tried out. The same
description is at `/api/openapi.json` for other tools.

## How it works

- Addresses start with `/api`. Bodies and answers are JSON, apart from files.
- Signing in sets a cookie, and every later request sends it. Nothing else is accepted, neither a token in the address nor
  an `Authorization` header.
- Times are in UTC, such as `2027-01-15T09:00:00.000Z`. Days are written as `2027-01-15`.
- What somebody may do depends on their role and their courses, and not on the address. What they may not see answers
  with `404`, as if it did not exist.

This is what a request goes through before anything happens. The number is the answer when a step says no:

```mermaid
flowchart TD
  Request([A request]) --> Site{{"From Quiz LMS itself?"}}
  Site -->|"No: 403"| Stop([An error with a code and a message])
  Site --> Who[The cookie says who it is]
  Who --> Often{{"Not too many of them?"}}
  Often -->|"No: 429"| Stop
  Often --> Signed{{"Signed in?"}}
  Signed -->|"No: 401"| Stop
  Signed --> Role{{"May this role do it?"}}
  Role -->|"No: 403"| Stop
  Role --> Shape{{"Do all fields fit?"}}
  Shape -->|"No: 400"| Stop
  Shape --> Own{{"Is it theirs to see, or in their course?"}}
  Own -->|"No: 404"| Stop
  Own --> Now{{"Does it fit to how things are?"}}
  Now -->|"No: 409"| Stop
  Now --> Work[It is done. Changes are written into the log]
  Work --> Answer([The answer])
```

| Status | Meaning |
|---|---|
| `200`, `201`, `204` | It worked. With `204` there is nothing to say |
| `400` | Something in the request is wrong. `fields` names it |
| `401` | Nobody is signed in, or the password is wrong |
| `403` | This role may not do this, or a block stands in the way |
| `404` | It does not exist, or it is not yours to see |
| `409` | It does not fit to how things are, such as a quiz that is over |
| `429` | Too many requests. `Retry-After` says for how many seconds to wait |
| `503` | Maintenance, or the database does not answer |

An error always looks like this. `message` is written for people and can be shown as it is:

```json
{ "error": { "code": "invalid", "message": "Please check your input.", "fields": { "title": "Please fill this in." } } }
```

## How often

| Who | Reading | Writing |
|---|---|---|
| Somebody who is signed in | 300 at once, then 10 a second | 120 at once, then 4 a second |
| An address without an account | 1500 at once, then 25 a second | the same |

Some addresses have a smaller limit of their own, such as reading in tables, uploads and the assistant. Wrong passwords
make the next try wait, longer each time.

## Examples

These run as they stand against the demo (`bun run demo`).

```sh
BASE=http://localhost:3000/api
PASSWORD='demo school 2027'
```

**Is the server there?** This needs no account.

```sh
curl "$BASE/health"
```

**Sign in** as a teacher, and keep the cookie in a file.

```sh
curl -c teacher.txt -H 'Content-Type: application/json' \
  -d "{\"login\":\"deniz.karaca\",\"password\":\"$PASSWORD\"}" "$BASE/auth/sign-in"
curl -b teacher.txt "$BASE/courses"
```

**Add a question** to the bank of course 1.

```sh
curl -b teacher.txt -H 'Content-Type: application/json' -d '{
  "prompt": "What is $\\sqrt{2}$, to two decimals?",
  "content": { "kind": "number", "value": 1.41, "tolerance": 0.005 },
  "topic": "Roots", "level": "easy", "points": 2,
  "explanation": "$1.41^2 = 1.9881$"
}' "$BASE/courses/1/questions"
```

**Make a quiz**, put the question into it and give it out. Replace `WORK` and `QUESTION` with the numbers that came back.

```sh
curl -b teacher.txt -H 'Content-Type: application/json' -d '{"kind":"quiz","title":"Roots"}' "$BASE/courses/1/work"
curl -b teacher.txt -X PUT -H 'Content-Type: application/json' \
  -d '{"questions":[{"id":QUESTION,"points":2}]}' "$BASE/work/WORK/questions"
curl -b teacher.txt -X PATCH -H 'Content-Type: application/json' \
  -d '{"quiz":{"minutes":20,"tries":1,"results":"at_once"}}' "$BASE/work/WORK"
curl -b teacher.txt -X POST "$BASE/work/WORK/publish"
```

**Take it** as a student. Starting gives the number of the attempt.

```sh
curl -c student.txt -H 'Content-Type: application/json' \
  -d "{\"login\":\"20260114\",\"password\":\"$PASSWORD\"}" "$BASE/auth/sign-in"
curl -b student.txt -X POST "$BASE/work/WORK/attempts"
curl -b student.txt -X PUT -H 'Content-Type: application/json' -d '{"answer":"1.41"}' "$BASE/attempts/ATTEMPT/items/1"
curl -b student.txt -X POST "$BASE/attempts/ATTEMPT/hand-in"
curl -b student.txt "$BASE/attempts/ATTEMPT"
```

**Read in people** as an admin. With `"check": true` it only says what would happen.

```sh
curl -c admin.txt -H 'Content-Type: application/json' \
  -d "{\"login\":\"pelin.oz\",\"password\":\"$PASSWORD\"}" "$BASE/auth/sign-in"
curl -b admin.txt -H 'Content-Type: application/json' -d '{
  "kind": "people", "check": true,
  "rows": [{ "number": "20270001", "name": "Ada Kaya", "role": "student", "department": "Computer Engineering", "class": "1A" }]
}' "$BASE/import"
```

## What an answer looks like

| Kind of question | `answer` |
|---|---|
| One right answer | the id of the option, such as `"b"` |
| Several right answers | a list of ids, such as `["a", "c"]` |
| True or false | `true` or `false` |
| Short text, number, essay | a text, such as `"1.41"` |
| Put in order | the ids in their order, such as `["c", "a", "b"]` |
| Table | the cells by row and column, such as `{ "0:v": "2" }` |
| Several parts | the parts by id, such as `{ "a": "3", "b": "yes" }` |

An empty answer is `null`.
