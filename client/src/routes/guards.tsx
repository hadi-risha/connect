import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '@/hooks/redux';
import { FullPageSpinner } from '@/components/ui/Spinner';
import { Role } from '@/types/api';

/** Pages for signed-in people only. Optionally limited to some roles. */
export function RequireAuth({ roles }: { roles?: Role[] }) {
  const { user, booting } = useAppSelector((s) => s.auth);
  const location = useLocation();
  if (booting) return <FullPageSpinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/unauthorized" replace />;
  return <Outlet />;
}

/** Login, signup and friends: a signed-in person is sent on to their home. */
export function GuestOnly() {
  const { user, booting } = useAppSelector((s) => s.auth);
  if (booting) return <FullPageSpinner />;
  if (user) return <Navigate to={`/${user.role}/home`} replace />;
  return <Outlet />;
}
