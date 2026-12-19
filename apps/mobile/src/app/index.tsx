import { Redirect } from 'expo-router';

import { useAuth } from '@/auth/AuthContext';

export default function Index() {
  const { session } = useAuth();
  if (!session) return <Redirect href="/login" />;
  if (session.mustChangePassword) return <Redirect href="/change-password" />;
  return <Redirect href="/(tabs)" />;
}
