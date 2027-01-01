/**
 * Stands in for a language model, in the form in which the real ones stream. It reads the course, then shows two
 * questions, or explains one.
 */
const question = (prompt: string, level: string) => ({
  kind: 'truth',
  prompt,
  right: [true],
  explanation: 'It is so.',
  level,
  points: 3
});
const line = (data: object) => `data: ${JSON.stringify(data)}\n\n`;

export const startModel = (port: number) =>
  Bun.serve({
    port,
    async fetch(request) {
      const body = (await request.json()) as { messages?: { role: string; content: string }[]; input?: string[] };
      if (!body.messages) return Response.json({ data: body.input!.map((_, index) => ({ index, embedding: [1, 0] })) });
      const { messages } = body;
      const tools = messages.slice(messages.findLastIndex(message => message.role === 'user') + 1);
      const calls = tools.filter(message => message.role === 'tool').length;
      const ask = messages.findLast(message => message.role === 'user')!.content;
      let call: { name: string; input: object } | null = null;
      let text = 'ready';
      if (messages[0]!.content.startsWith('You write the explanation')) text = 'One and one make two.';
      else if (/^Write 2 true/.test(ask)) {
        if (!calls) call = { name: 'search_course', input: { query: 'Newton tangent' } };
        // The first try breaks the plan of the teacher, so the server has to send it back.
        else if (calls === 1)
          call = {
            name: 'propose_questions',
            input: { title: 'Two on Newton', questions: [question('Only one?', 'hard')] }
          };
        else if (calls === 2) {
          const source = Number(/passage id="(\d+)"/.exec(tools.map(message => message.content).join())?.[1]);
          const both = ['Does Newton use a tangent?', 'Can Newton fail?'].map(prompt => ({
            ...question(prompt, 'hard'),
            sources: [source]
          }));
          call = { name: 'propose_questions', input: { title: 'Two on Newton', questions: both } };
        } else text = 'Two hard questions.';
      }
      const delta = call
        ? { tool_calls: [{ index: 0, id: 'c1', function: { name: call.name, arguments: JSON.stringify(call.input) } }] }
        : { content: text };
      return new Response(
        `${line({ choices: [{ delta }] })}${line({ choices: [], usage: { total_tokens: 9 } })}data: [DONE]\n\n`,
        {
          headers: { 'Content-Type': 'text/event-stream' }
        }
      );
    }
  });
