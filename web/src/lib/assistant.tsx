import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { QuestionPlan } from '../../../shared/plan';
import type { ChatEvent, ChatPart } from '../../../shared/chat';
import { useMedia } from '@/hooks/use-media';
import { useStored } from '@/hooks/use-stored';
import { api, ApiError, messageOf, refresh } from './api';
import type { Chat, CourseList, KeyState } from './types';
import { useUser } from './session';

export interface Talk {
  id: number | string;
  fromUser: boolean;
  parts: ChatPart[];
}
/** What the page behind shows, so that the teacher can say "this quiz". */
export interface Scene {
  courseId?: number;
  weekId?: number;
  workId?: number;
}

/** Adds one event of the server to the answer that is being written. */
export function grow(parts: ChatPart[], event: ChatEvent): ChatPart[] {
  const last = parts.at(-1);
  if (event.type === 'text')
    return last?.kind === 'text'
      ? [...parts.slice(0, -1), { kind: 'text', text: last.text + event.text }]
      : [...parts, { kind: 'text', text: event.text }];
  // "Writing question 2" takes the place of "Writing question 1".
  if (event.type === 'step')
    return last?.kind === 'step' && (last.label === event.label || /^Writing question/.test(last.label))
      ? [...parts.slice(0, -1), { kind: 'step', label: event.label }]
      : [...parts, { kind: 'step', label: event.label }];
  if (event.type === 'part') return [...parts, event.part];
  if (event.type === 'error') return [...parts, { kind: 'problem', text: event.message }];
  return parts;
}

/** Reads lines of JSON as they arrive. */
async function listen(path: string, body: unknown, signal: AbortSignal, heard: (event: ChatEvent) => void) {
  const response = await fetch(`/api${path}`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!response.ok || !response.body) {
    const problem = (await response.json().catch(() => null))?.error;
    throw new ApiError(
      response.status,
      problem?.code ?? 'server',
      problem?.message ?? 'Something went wrong. Please try again.'
    );
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  for (;;) {
    const { done, value } = await reader.read();
    rest += value ?? '';
    const lines = rest.split('\n');
    rest = lines.pop()!;
    for (const line of lines) if (line) heard(JSON.parse(line) as ChatEvent);
    if (done) break;
  }
}

function useStore(scene: Scene) {
  const user = useUser();
  const staff = user.role !== 'student';
  const { data: state } = useQuery<KeyState>({ queryKey: ['/assistant'], enabled: staff, staleTime: 120_000 });
  const { data: courses = [] } = useQuery<CourseList>({ queryKey: ['/courses'], enabled: staff, staleTime: 60_000 });
  const mine = useMemo(
    () => courses.filter(course => user.role === 'admin' || course.role === 'teacher'),
    [courses, user.role]
  );
  // Next to the page it stays as it was left. On a small screen it covers the page, so it is never open from the start.
  const narrow = useMedia('(max-width: 1023px)');
  const [beside, setBeside] = useStored<boolean>('assistant-open', false);
  const [over, setOver] = useState(false);
  const [open, setOpen] = narrow ? [over, setOver] : [beside, setBeside];
  const [view, setView] = useState<'talk' | 'history' | 'documents'>('talk');
  const [chatId, setChatId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [talk, setTalk] = useState<Talk[]>([]);
  const [answer, setAnswer] = useState<ChatPart[] | null>(null);
  const [draft, setDraft] = useState('');
  const [chosen, setChosen] = useState<number | null>(null);
  const [knowledge, setKnowledge] = useStored<'course' | 'both'>('assistant-knowledge', 'both');
  const [sourceIds, setSourceIds] = useState<number[]>([]);
  const running = useRef<AbortController | null>(null);
  const at = scene.courseId && mine.some(course => course.id === scene.courseId) ? scene.courseId : null;
  const courseId =
    at ??
    (chosen && mine.some(course => course.id === chosen) ? chosen : null) ??
    mine.find(course => course.current)?.id ??
    mine[0]?.id ??
    null;
  // Documents belong to a course, so the choice of them ends with it.
  useEffect(() => setSourceIds([]), [courseId]);

  const say = useCallback(
    async (text: string, plan: QuestionPlan | null = null) => {
      if (!text.trim() || !courseId || running.current) return;
      const controller = (running.current = new AbortController());
      setView('talk');
      setTalk(old => [...old, { id: `q${Date.now()}`, fromUser: true, parts: [{ kind: 'text', text }] }]);
      setAnswer([]);
      let parts: ChatPart[] = [];
      let frame = 0;
      // Letters arrive faster than a screen can draw them.
      const show = () => {
        frame ||= requestAnimationFrame(() => {
          frame = 0;
          setAnswer(parts);
        });
      };
      try {
        await listen(
          '/chats/say',
          {
            chatId,
            courseId,
            text,
            plan,
            workId: scene.workId ?? null,
            weekId: scene.weekId ?? null,
            sourceIds,
            knowledge
          },
          controller.signal,
          event => {
            if (event.type === 'start') {
              setChatId(event.chatId);
              setTitle(event.title);
              return;
            }
            parts = grow(parts, event);
            show();
          }
        );
      } catch (error) {
        if (!controller.signal.aborted) parts = [...parts, { kind: 'problem', text: messageOf(error) }];
      }
      cancelAnimationFrame(frame);
      if (parts.length) setTalk(old => [...old, { id: `a${Date.now()}`, fromUser: false, parts }]);
      setAnswer(null);
      running.current = null;
      void refresh('/chats');
    },
    [chatId, courseId, scene.workId, scene.weekId, sourceIds, knowledge]
  );

  const stop = useCallback(() => running.current?.abort(), []);
  const fresh = useCallback(() => {
    running.current?.abort();
    setChatId(null);
    setTitle('');
    setTalk([]);
    setView('talk');
  }, []);
  const load = useCallback(async (id: number) => {
    running.current?.abort();
    const chat = await api.get<Chat>(`/chats/${id}`);
    setChatId(chat.id);
    setTitle(chat.title);
    setTalk(chat.messages);
    setChosen(chat.courseId);
    setView('talk');
  }, []);
  return {
    staff: staff && state?.enabled !== false,
    state,
    mine,
    scene,
    courseId,
    fixed: at !== null,
    setChosen,
    open: open && staff,
    setOpen,
    view,
    setView,
    chatId,
    title,
    talk,
    answer,
    draft,
    setDraft,
    say,
    stop,
    fresh,
    load,
    knowledge,
    setKnowledge,
    sourceIds,
    setSourceIds,
    /** Opens the panel and asks. */
    ask: (text: string) => {
      setOpen(true);
      void say(text);
    }
  };
}
export type Assistant = ReturnType<typeof useStore>;
const Context = createContext<Assistant | null>(null);

export function AssistantProvider({ scene, children }: { scene: Scene; children: React.ReactNode }) {
  return <Context value={useStore(scene)}>{children}</Context>;
}
/** For parts of a page that also work where there is no assistant. */
export const useAssistantBeside = () => useContext(Context);
export function useAssistant() {
  const store = useContext(Context);
  if (!store) throw new Error('There is no assistant here.');
  return store;
}
