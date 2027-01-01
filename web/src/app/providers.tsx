'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Broken } from '@/components/app/broken';
import { Progress } from '@/components/app/progress';
import { Frame } from '@/components/app/skeletons';
import { Failed } from '@/components/app/state';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ApiError, client } from '@/lib/api';
import { askSeb } from '@/lib/seb';
import { restart, useSession } from '@/lib/session';
import { ChoosePassword, Setup, SignIn } from '@/screens/sign-in';

/** When the session ends somewhere else, every page goes back to the sign-in. */
function useSignedOut() {
  useEffect(
    () =>
      client.getQueryCache().subscribe(({ type, query }) => {
        const { error } = query.state;
        if (
          type === 'updated' &&
          error instanceof ApiError &&
          ['signed_out', 'needs_password', 'maintenance', 'blocked', 'inactive'].includes(error.code) &&
          query.queryKey[0] !== '/session'
        ) {
          if (error.code !== 'blocked' || !String(query.queryKey[0]).startsWith('/courses/')) void restart();
        }
      }),
    []
  );
}

/** Somebody who has to sign in first, or writes an exam, gets another page than the frame promises. */
function Waiting({ known }: { known: boolean }) {
  const inExam = usePathname().startsWith('/exam/');
  return known && !inExam ? <Frame /> : null;
}

/** Lets nobody see a page before it is known who they are. */
function Gate({ known, children }: { known: boolean; children: React.ReactNode }) {
  const { data, error, refetch } = useSession();
  useSignedOut();
  if (error)
    return (
      <div className="grid h-dvh place-items-center">
        <Failed error={error} retry={refetch} />
      </div>
    );
  if (!data) return <Waiting known={known} />;
  if (!data.user) return data.needsSetup ? <Setup /> : <SignIn />;
  if (data.user.needsPassword) return <ChoosePassword />;
  return children;
}

export function Providers({
  known,
  children
}: {
  /** The browser has a session. */ known: boolean;
  children: React.ReactNode;
}) {
  // Only an empty frame is drawn on the server, because the server does not know the theme, the size of the screen or the person.
  const [ready, setReady] = useState(false);
  useEffect(() => void askSeb().then(() => setReady(true)), []);
  if (!ready) return <Waiting known={known} />;
  return (
    <QueryClientProvider client={client}>
      <TooltipProvider delayDuration={300}>
        <Progress />
        <Broken>
          <Gate known={known}>{children}</Gate>
        </Broken>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
