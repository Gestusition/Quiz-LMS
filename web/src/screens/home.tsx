'use client';

import { useUser } from '@/lib/session';
import { StudentHome } from './student-home';
import { OverviewPage } from './overview';
import { Today } from './today';

/** The first page is what matters most right now: what comes next, work to grade, or the school as a whole. */
export function Home() {
  const { role } = useUser();
  return role === 'student' ? <StudentHome /> : role === 'teacher' ? <Today /> : <OverviewPage />;
}
