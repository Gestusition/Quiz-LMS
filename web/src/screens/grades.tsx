'use client';

import { useQuery } from '@tanstack/react-query';
import { Link } from '@/lib/router';
import { CourseTile } from '@/components/app/course-card';
import { Page } from '@/components/app/page';
import { AccountButton } from '@/components/app/shell';
import { Empty, Failed, Loading } from '@/components/app/state';
import { points } from '@/components/app/work-row';

interface Row {
  id: number;
  code: string;
  title: string;
  icon: string;
  color: string;
  term: string;
  current: boolean;
  credits: number;
  percent: number | null;
  letter: string | null;
  graded: number;
}

/** Courses count by their credits. */
const average = (rows: Row[]) => {
  const counted = rows.filter(row => row.percent !== null && row.credits > 0);
  const credits = counted.reduce((sum, row) => sum + row.credits, 0);
  return credits ? counted.reduce((sum, row) => sum + row.percent! * row.credits, 0) / credits : null;
};

export function Grades() {
  const { data, error, refetch } = useQuery<Row[]>({ queryKey: ['/my/grades'] });
  const terms = [...new Set(data?.map(row => row.term))].reverse();
  return (
    <Page title="Grades" actions={<AccountButton />}>
      {error ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <Loading />
      ) : !data.length ? (
        <Empty title="No grades yet" />
      ) : (
        <div className="mx-auto max-w-[740px] px-5 pb-10 md:px-6 md:pt-6">
          {terms.map(term => (
            <section key={term} className="mb-6">
              <h2 className="flex border-t border-input pt-3 pb-1 font-medium">
                {term}
                {average(data.filter(row => row.term === term)) !== null && (
                  <span className="ml-auto font-normal text-muted-foreground">
                    Average {points(average(data.filter(row => row.term === term))!)}
                  </span>
                )}
              </h2>
              {data
                .filter(row => row.term === term)
                .map(row => (
                  <Link
                    key={row.id}
                    to={`/courses/${row.id}?tab=grades`}
                    className="-mx-3 flex h-[68px] items-center gap-3.5 rounded-md px-3 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring md:h-14"
                  >
                    <CourseTile course={row} className="size-10 rounded-[10px]" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{row.title}</span>
                      <span className="text-[13px] text-muted-foreground md:text-xs">
                        {row.graded === 1 ? '1 result' : `${row.graded} results`}, {row.credits}{' '}
                        {row.credits === 1 ? 'credit' : 'credits'}
                      </span>
                    </span>
                    {row.percent === null ? (
                      <span className="ml-auto text-muted-foreground">Nothing yet</span>
                    ) : (
                      <>
                        <span className="ml-auto text-[20px] font-semibold tracking-tight">{points(row.percent)}</span>
                        <span className="w-8 text-soft">{row.letter}</span>
                      </>
                    )}
                  </Link>
                ))}
            </section>
          ))}
        </div>
      )}
    </Page>
  );
}
