import { Link, useNavigate } from 'react-router-dom';
import { Compass, DatabaseZap, ShieldAlert, UserX } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../components/ui/Button';
import Logo from '../components/ui/Logo';
import { useAuth } from '../context/AuthContext';
import { homeForRole } from '../lib/constants';

function StatusShell({ icon: Icon, title, children, actions }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 text-center">
      <Logo />
      <span className="mt-10 flex h-14 w-14 items-center justify-center rounded-2xl bg-mint text-forest-600">
        <Icon className="h-7 w-7" />
      </span>
      <h1 className="mt-5 text-2xl font-bold">{title}</h1>
      <p className="mt-2 max-w-md text-sm text-ink-soft">{children}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">{actions}</div>
    </div>
  );
}

function useSignOut() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  return async () => {
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(err.message || 'Could not sign out');
    }
  };
}

export function NotFound() {
  return (
    <StatusShell
      icon={Compass}
      title="Page not found"
      actions={
        <Button as={Link} to="/">
          Back to home
        </Button>
      }
    >
      The page you’re looking for doesn’t exist or has moved.
    </StatusShell>
  );
}

export function Unauthorized() {
  const { role } = useAuth();
  return (
    <StatusShell
      icon={ShieldAlert}
      title="You don’t have access to this page"
      actions={
        <Button as={Link} to={homeForRole(role)}>
          Go to my dashboard
        </Button>
      }
    >
      This area is restricted to a different role. If you think this is a mistake, contact your community admin.
    </StatusShell>
  );
}

export function Suspended() {
  const signOut = useSignOut();
  return (
    <StatusShell
      icon={UserX}
      title="Account deactivated"
      actions={
        <Button variant="outline" onClick={signOut}>
          Sign out
        </Button>
      }
    >
      Your account has been deactivated by an administrator. Please contact your community admin to restore access.
    </StatusShell>
  );
}

export function ProfileError() {
  const signOut = useSignOut();
  return (
    <StatusShell
      icon={DatabaseZap}
      title="We couldn’t load your profile"
      actions={
        <>
          <Button onClick={() => window.location.reload()}>Try again</Button>
          <Button variant="outline" onClick={signOut}>
            Sign out
          </Button>
        </>
      }
    >
      Your account exists but its profile record wasn’t found. If you’re setting up VERDEXA, make sure{' '}
      <code className="font-mono">supabase/schema.sql</code> has been run in your Supabase project.
    </StatusShell>
  );
}
