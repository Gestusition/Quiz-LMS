import type { RequestHandler } from 'express';
import { getSettings } from './settings';

const SHORT = 12;
/**
 * Tells a phone or a computer how to keep Quiz LMS as an app of its own: under the name of the school, in a window
 * without the browser around it. Asked for without a cookie, so it says nothing that the sign-in page does not.
 */
export const appManifest: RequestHandler = async (_req, res) => {
  const { schoolName } = await getSettings();
  const icon = (file: string, size: number, purpose = 'any') => ({
    src: `/${file}-${size}.png`,
    type: 'image/png',
    sizes: `${size}x${size}`,
    purpose
  });
  res.set('Cache-Control', 'no-cache').type('application/manifest+json');
  res.send(
    JSON.stringify({
      id: '/',
      name: schoolName,
      // What stands below the icon has little room.
      short_name: schoolName.length <= SHORT ? schoolName : 'Quiz LMS',
      description: 'Courses, exams and grades',
      lang: 'en',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#f4f5f6',
      theme_color: '#f4f5f6',
      icons: [icon('icon', 192), icon('icon', 512), icon('icon-maskable', 512, 'maskable')],
      // What a long press on the icon offers.
      shortcuts: [
        { name: 'Calendar', url: '/calendar' },
        { name: 'Inbox', url: '/inbox' }
      ]
    })
  );
};
