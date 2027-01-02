export { appManifest } from './app';
/** What every other part stands on: settings of the school, its structure, the log, and stored files and pictures. */
export { activityRoutes, record, recordFailedSignIn, tidyLog } from './activity';
export type { ActivityPage } from './activity';
export { ownPicture, pictureKey, pictureRoutes, sweepPictures } from './pictures';
export { schoolRoutes } from './school';
export type { School } from './school';
export { forgetSettings, getSettings, letterSteps, settingsRoutes } from './settings';
export type { Settings } from './settings';
export { freeSpace, keepFile, removeStored, typeOf, upload } from './storage';
export { backupRoutes, backupTrouble } from './backups';
export type { Backups } from './backups';
