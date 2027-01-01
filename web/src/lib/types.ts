import type { Json } from '../../../server/lib/json';
import type { Attempt as A } from '../../../server/modules/attempts';
import type { Course as C, CourseList as CL, Week as W } from '../../../server/modules/courses';
import type { CalendarPage as CP, MyWork as MW } from '../../../server/modules/my';
import type { CurrentUser } from '../../../server/modules/session';
import type { Work as WK, WorkItem as WI, WorkState } from '../../../server/modules/work';

/** What the server answers, taken from the functions that make the answers. Nothing is written down twice. */
export type Attempt = Json<A>;
export type AttemptItem = Attempt['items'][number];
export type Course = Json<C>;
export type CourseList = Json<CL>;
export type Week = Json<W>;
export type MyWork = Json<MW>;
export type CalendarPage = Json<CP>;
export type Work = Json<WK>;
export type WorkItem = Json<WI>;
export type { WorkState };
export type User = CurrentUser;
export interface Session { user: User | null; schoolName: string; timeZone: string; needsSetup: boolean }
