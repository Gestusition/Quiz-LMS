import './index.css';
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { Shell } from './components/app/shell';
import { Empty, Failed } from './components/app/state';
import { askSeb } from './lib/seb';
import { Broken } from './components/app/broken';
import { Page } from './components/app/page';
import { Toaster } from './components/ui/sonner';
import { TooltipProvider } from './components/ui/tooltip';
import { ApiError, client } from './lib/api';
import { restart, useSession } from './lib/session';
import { Account } from './pages/account';
import { ActivityLog } from './pages/activity';
import { CalendarPageView } from './pages/calendar';
import { CoursePage, Courses } from './pages/courses';
import { Developers } from './pages/developers';
import { Exam } from './pages/exam';
import { Grades } from './pages/grades';
import { MyWork } from './pages/my-work';
import { Result } from './pages/result';
import { GradePage } from './pages/grade';
import { ImportPage } from './pages/import';
import { InboxPage } from './pages/inbox';
import { LivePage, ResultsPage } from './pages/live';
import { OverviewPage } from './pages/overview';
import { People, PersonPage } from './pages/people';
import { NewQuestion, QuestionBank, QuestionPage } from './pages/questions';
import { SchoolPage } from './pages/school';
import { SharedList, SharedPage } from '@/pages/shared';
import { SettingsPage } from './pages/settings';
import { ChoosePassword, Setup, SignIn } from './pages/sign-in';
import { Today, ToGrade } from './pages/today';
import { WeekPage } from './pages/week';
import { WorkPage } from './pages/work';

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

function App() {
  const { data, error, refetch } = useSession();
  useSignedOut();
  if (error)
    return (
      <div className="grid h-dvh place-items-center">
        <Failed error={error} retry={refetch} />
      </div>
    );
  if (!data) return null;
  if (!data.user) return data.needsSetup ? <Setup /> : <SignIn />;
  if (data.user.needsPassword) return <ChoosePassword />;
  return (
    <Routes>
      <Route path="/exam/:id" element={<Exam />} />
      <Route element={<Shell />}>
        <Route
          path="/"
          element={
            data.user.role === 'student' ? <MyWork /> : data.user.role === 'teacher' ? <Today /> : <OverviewPage />
          }
        />
        <Route path="/inbox" element={<InboxPage />} />
        <Route path="/inbox/:id" element={<InboxPage />} />
        <Route path="/account" element={<Account />} />
        <Route path="/calendar" element={<CalendarPageView />} />
        <Route path="/grades" element={<Grades />} />
        <Route path="/courses" element={<Courses />} />
        <Route path="/courses/:id" element={<CoursePage />} />
        <Route path="/weeks/:id" element={<WeekPage />} />
        <Route path="/work/:id" element={<WorkPage />} />
        <Route path="/attempts/:id" element={<Result />} />
        {data.user.role !== 'student' && (
          <>
            <Route path="/to-grade" element={<ToGrade />} />
            <Route path="/grade/:id" element={<GradePage />} />
            <Route path="/work/:id/live" element={<LivePage />} />
            <Route path="/work/:id/results" element={<ResultsPage />} />
            <Route path="/courses/:id/questions" element={<QuestionBank />} />
            <Route path="/courses/:id/questions/new" element={<NewQuestion />} />
            <Route path="/questions/:id" element={<QuestionPage />} />
            <Route path="/shared" element={<SharedList />} />
            <Route path="/shared/:id" element={<SharedPage />} />
            <Route path="/developers" element={<Developers />} />
            <Route path="/import" element={<ImportPage />} />
          </>
        )}
        {data.user.role === 'admin' && (
          <>
            <Route path="/people" element={<People />} />
            <Route path="/people/:id" element={<PersonPage />} />
            <Route path="/school" element={<SchoolPage />} />
            <Route path="/activity" element={<ActivityLog />} />
            <Route path="/settings" element={<SettingsPage />} />
          </>
        )}
        <Route path="/sign-in" element={<Navigate to="/" replace />} />
        <Route
          path="*"
          element={
            <Page title="Not found" back="/">
              <Empty title="This page does not exist">Use the menu to go on.</Empty>
            </Page>
          }
        />
      </Route>
    </Routes>
  );
}

void askSeb().then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <TooltipProvider delayDuration={300}>
          <Broken>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </Broken>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </StrictMode>
  )
);
