import type { Json } from '../../../server/lib/json';
import type { Attempt as A } from '../../../server/modules/attempts';
import type { Course as C, CourseList as CL, Week as W } from '../../../server/modules/courses';
import type { CalendarPage as CP, MyWork as MW } from '../../../server/modules/my';
import type { CurrentUser } from '../../../server/modules/session';
import type { Work as WK, WorkItem as WI, WorkState } from '../../../server/modules/work';
import type { Attendance as AT } from '../../../server/modules/attendance';
import type { Live as LV } from '../../../server/modules/attempts';
import type { Gradebook as GB } from '../../../server/modules/grades';
import type { Answers as AN, Results as RS, Sheets as SH, Waiting as WT } from '../../../server/modules/grading';
import type { TeacherToday as TT } from '../../../server/modules/my';
import type { Question as Q, QuestionList as QL } from '../../../server/modules/questions';
import type { School as SC } from '../../../server/modules/school';
import type { TeacherWork as TW } from '../../../server/modules/work';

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

export type Live = Json<LV>;
export type Gradebook = Json<GB>;
export type Answers = Json<AN>;
export type Results = Json<RS>;
export type Sheets = Json<SH>;
export type Waiting = Json<WT>;
export type TeacherToday = Json<TT>;
export type Question = Json<Q>;
export type QuestionList = Json<QL>;
export type School = Json<SC>;
export type TeacherWork = Json<TW>;
export interface Picked { id: number; name: string; number: string; role: string }
export type Attendance = Json<AT>;
