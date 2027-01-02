/** What one page needs from several parts at once. Nothing else may use these. */
export { importRoutes } from './import';
export { myRoutes } from './my';
export type { CalendarPage, MyWork, StudentHome, TeacherToday, Teaching } from './my';
export { overviewRoutes } from './overview';
export type { Overview } from './overview';
export { searchRoutes } from './search';
export type { Found } from './search';
export { personalRoutes } from './personal';
export type { ImportDetail, ImportList } from './import';
