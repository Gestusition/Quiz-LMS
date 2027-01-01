'use client';

import { useUser } from '@/lib/session';
import { MyWork } from './my-work';
import { OverviewPage } from './overview';
import { Today } from './today';

/** The first page is what matters most right now: work to do, work to grade, or the school as a whole. */
export function Home() {
  const { role } = useUser();
  return role === 'student' ? <MyWork /> : role === 'teacher' ? <Today /> : <OverviewPage />;
}
