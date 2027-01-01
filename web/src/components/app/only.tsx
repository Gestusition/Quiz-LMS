'use client';

import { useUser } from '@/lib/session';
import type { User } from '@/lib/types';
import { Page } from './page';
import { Empty } from './state';

export const NotFound = () => (
  <Page title="Not found" back="/">
    <Empty title="This page does not exist">Use the menu to go on.</Empty>
  </Page>
);

/** Pages for some roles. The server refuses the data anyway, so this only saves people from an empty page. */
export function Only({ roles, children }: { roles: User['role'][]; children: React.ReactNode }) {
  return roles.includes(useUser().role) ? children : <NotFound />;
}
