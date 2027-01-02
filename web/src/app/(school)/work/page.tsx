import { Only } from '@/components/app/only';
import { MyWork } from '@/screens/my-work';

export default function Page() {
  return (
    <Only roles={['student']}>
      <MyWork />
    </Only>
  );
}
