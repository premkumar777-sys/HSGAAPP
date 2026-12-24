import { Navigate, Outlet, useLocation } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { LoadingState } from '@/components/ui';
import { NotFoundPage } from '@/pages/StatusPages';
import type { PermissionCode } from '@/services/types';

/** Redirects to /login when signed out. */
export function RequireAuth() {
  const { session, initialising } = useAuth();
  const location = useLocation();
  if (initialising) return <LoadingState label="Checking your session…" />;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  // A temporary password set by an administrator must be replaced first.
  if (session.user.mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }
  return <Outlet />;
}

/**
 * Blocks a page the user's permissions don't include (e.g. typing /finance
 * directly). With several permissions, any one of them is enough. UI only: the
 * database rejects the data regardless.
 */
export function RequirePermission({ permission }: { permission: PermissionCode | PermissionCode[] }) {
  const { can } = useAuth();
  return [permission].flat().some(can) ? <Outlet /> : <NotFoundPage />;
}
