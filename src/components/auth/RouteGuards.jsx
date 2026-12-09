import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { FullPageLoader } from '../ui/Spinner';
import { homeForRole } from '../../lib/constants';

/** Requires a signed-in user. Optionally restricts to a set of roles. */
export function ProtectedRoute({ roles }) {
  const { isAuthenticated, loading, profile, role } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;

  // Signed in but the profile couldn't be loaded (e.g. schema not applied yet).
  if (!profile) return <Navigate to="/profile-error" replace />;

  if (!profile.is_active) return <Navigate to="/suspended" replace />;

  if (roles && !roles.includes(role)) return <Navigate to="/unauthorized" replace />;

  return <Outlet />;
}

/** Login/register pages: bounce signed-in users to their dashboard. */
export function PublicOnlyRoute() {
  const { isAuthenticated, loading, role } = useAuth();
  if (loading) return <FullPageLoader />;
  if (isAuthenticated && role) return <Navigate to={homeForRole(role)} replace />;
  return <Outlet />;
}

/** /app → role-specific dashboard. */
export function RoleRedirect() {
  const { role } = useAuth();
  return <Navigate to={homeForRole(role)} replace />;
}
