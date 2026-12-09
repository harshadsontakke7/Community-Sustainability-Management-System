import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, UserCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { ROLE_META } from '../../lib/constants';

const initials = (name = '', email = '') => {
  const source = name.trim() || email;
  return source
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
};

export default function Topbar({ onMenu }) {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const handleSignOut = async () => {
    try {
      await signOut();
      toast.success('Signed out');
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(err.message || 'Could not sign out');
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-line bg-canvas/85 px-4 backdrop-blur sm:px-8">
      <button onClick={onMenu} className="rounded-lg p-2 text-ink-soft hover:bg-forest-50 lg:hidden" aria-label="Open menu">
        <Menu className="h-5 w-5" />
      </button>
      <div className="hidden lg:block" />

      <div className="relative" ref={ref}>
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-3 rounded-xl py-1.5 pl-2 pr-2.5 transition-colors hover:bg-white"
          aria-haspopup="menu"
          aria-expanded={open}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-forest-600 text-xs font-semibold text-white">
            {initials(profile?.full_name, profile?.email)}
          </span>
          <span className="hidden text-left sm:block">
            <span className="block text-sm font-medium leading-tight text-ink">{profile?.full_name || 'Your account'}</span>
            <span className="block text-xs text-ink-muted">{ROLE_META[profile?.role]?.label}</span>
          </span>
          <ChevronDown className="h-4 w-4 text-ink-muted" />
        </button>

        {open && (
          <div role="menu" className="absolute right-0 mt-2 w-56 rounded-xl border border-line bg-white p-1.5 shadow-lift animate-fade-up">
            <div className="border-b border-line px-3 py-2">
              <p className="truncate text-sm font-medium">{profile?.full_name || 'Your account'}</p>
              <p className="truncate text-xs text-ink-muted">{profile?.email}</p>
            </div>
            <Link
              to="/app/profile"
              onClick={() => setOpen(false)}
              className="mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-soft hover:bg-forest-50"
              role="menuitem"
            >
              <UserCircle className="h-4 w-4" /> Profile
            </Link>
            <button
              onClick={handleSignOut}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
              role="menuitem"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
