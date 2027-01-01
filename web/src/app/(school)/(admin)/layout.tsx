import { Only } from '@/components/app/only';

export default function Layout({ children }: { children: React.ReactNode }) {
  return <Only roles={['admin']}>{children}</Only>;
}
