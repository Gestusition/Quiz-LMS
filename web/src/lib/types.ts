import type { Chat as CHT, ChatList as CHL } from '../../../server/ai/chat';
import type { KeyState as KS } from '../../../server/ai/keys';
import type { SourceList as SL } from '../../../server/ai/sources';
import type { Found as FO } from '../../../server/modules/search';
import type { Json } from '../../../server/lib/json';
import type { Attempt as A } from '../../../server/modules/attempts';
import type { Course as C, CourseList as CL, Week as W } from '../../../server/modules/courses';
import type { CalendarPage as CP, MyWork as MW } from '../../../server/modules/my';
import type { CurrentUser } from '../../../server/modules/session';
import type { Work as WK, WorkItem as WI, WorkState } from '../../../server/modules/work';
import type { ActivityPage as AP } from '../../../server/modules/activity';
import type { Inbox as IN, Thread as TH } from '../../../server/modules/inbox';
import type { Overview as OV } from '../../../server/modules/overview';
import type { PeoplePage as PP, Person as PE, SignInCodes as SI } from '../../../server/modules/people';
import type { Settings as ST } from '../../../server/modules/settings';
import type { Attendance as AT } from '../../../server/modules/attendance';
import type { Live as LV } from '../../../server/modules/attempts';
import type { Gradebook as GB } from '../../../server/modules/grades';
import type { Answers as AN, Results as RS, Sheets as SH, Waiting as WT } from '../../../server/modules/grading';
import type { TeacherToday as TT } from '../../../server/modules/my';
import type { Question as Q, QuestionList as QL } from '../../../server/modules/questions';
import type { SharedWithMe as SM, Shares as SS } from '../../../server/modules/shares';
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
export type Shares = Json<SS>;
export type SharedWithMe = Json<SM>;
export type TeacherWork = Json<TW>;
export interface Picked { id: number; name: string; picture: string | null; number: string; role: string }
export type Attendance = Json<AT>;
export type ActivityPage = Json<AP>;
export type Inbox = Json<IN>;
export type Thread = Json<TH>;
export type Overview = Json<OV>;
export type PeoplePage = Json<PP>;
export type Person = Json<PE>;
export type SignInCodes = Json<SI>;
export type Settings = Json<ST>;
export interface Me {
  name: string; title: string; picture: string | null; number: string; email: string | null; role: User['role']; department: string | null; year: number | null; section: string | null; extraMinutes: number;
  devices: { id: number; device: string; createdAt: string; lastSeenAt: string; here: boolean }[];
}
export type { Api } from '../../../server/openapi';
export type Found = Json<FO>;
export type Chat = Json<CHT>;
export type ChatList = Json<CHL>;
export type KeyState = Json<KS>;
export type SourceList = Json<SL>;
export type { ChatPart } from '../../../shared/chat';
