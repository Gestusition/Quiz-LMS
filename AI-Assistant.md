# The assistant

An assistant for teachers that knows the course. It writes questions, texts for weeks and messages as suggestions, and
answers questions about how a quiz went. It never saves, sends or publishes anything by itself.

How it works inside stands in [docs/ai-assistant.md](docs/ai-assistant.md). Back to the [README](README.md).

[![A few seconds of the assistant, with a button to play all of it](docs/video-assistant.webp)](output/video/quiz-lms-ai-chat-generation.mp4)

## Connect a language model

Quiz LMS works without one. Then the assistant says that none is connected, and everything else is as always.

**For the whole school**, an admin opens **Settings, Assistant, Connect**. **For oneself**, a teacher does the same under
their account. A key of one's own goes before that of the school.

| Field | What goes in |
|---|---|
| Service | Azure OpenAI, or any other service that speaks the same language as OpenAI |
| Address | Where it is, such as `https://my-school.openai.azure.com` or `https://api.openai.com/v1` |
| Model | The name of the model. With Azure it is the name of the deployment |
| Model for search | Optional. With it, the assistant finds passages by their meaning and not only by their words |
| Version | Only for Azure, such as `2024-10-21` |
| Key | It is tried out before it is saved, then encrypted, and never shown again |

Teachers can choose from well-known services. An admin can also name an address inside the school, for a model that runs there.

Each question costs what the service asks for it. An admin sees under **Settings, Assistant** how much was used.

## Ask it something

`Ctrl /`, or `⌘ /` on a Mac, opens it at the side of the page. It knows what is open, so "this quiz" and "this week" are enough.

- *Write 5 questions for this quiz*
- *What did the class find hard?*
- *Draft the text of week 8, with an example that is worked out*
- *Write a message about the results, friendly and short*
- *Make the third one harder* (after it has shown some)

**Stop** ends an answer in the middle, and what was there by then stays. Talks are kept under the clock at the top, and only
their owner can read them.

## Plan questions

The button with the list, next to where you write, opens a form: how many of each kind, which level, which language, how long
the quiz takes, and what else matters. The assistant has to keep to it. If it writes four questions and you wanted five, the
server sends them back before you see them.

## What comes back

Questions come as a card. Each one opens with its answer, its explanation and **where it comes from**: a click on a source shows
the passage with what stands before and after it.

1. Take out what you do not want, or ask for **Another one**.
2. Choose where the rest goes: into this quiz, into a new one, or into the bank.
3. Read them once more there. A new quiz is a draft until you give it out.

In the form of any question, **Write it for me** writes the explanation for it. If the assistant thinks that the marked answer
is wrong, it says so there.

## What it reads

The weeks of the course and their files, by itself. Under **Documents** you can add more that only the assistant gets: PDF, Word,
PowerPoint, text, Markdown, CSV and LaTeX files, or text that you paste. There you also choose

- **Also what it knows**, or **Only the course**. With the second one it tells you what is missing and adds nothing of its own.
- **Single documents**, if it should keep to them.

A PDF made of pictures has no text, so it cannot be read. The list says so.

## Good to know

- It can be wrong, and sound sure of it. Read every question before a class does.
- Names, numbers and answers of students are never sent. For results it gets numbers only.
- The texts of the course are sent to the service that the school has chosen. Whether that is fine is for the school to decide.
- Students cannot use it.
- 80 questions an hour for each teacher, and two answers at the same time.
