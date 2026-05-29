import { Redirect } from 'expo-router';
import { useRole } from '@/hooks/useRole';

/** Entry landing — redirects to the correct role tab. */
export default function Home() {
  const role = useRole();
  return <Redirect href={role === 'consultant' ? '/(app)/(consultant)/inbox' : '/(app)/(parent)/messages'} />;
}
