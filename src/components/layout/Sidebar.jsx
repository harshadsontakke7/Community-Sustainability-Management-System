import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import Logo from '../ui/Logo';
import { ACCOUNT_NAV, NAV_BY_ROLE } from './navConfig';

const linkBase =
  'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-200';

function Item({ item, onNavigate }) {
  const Icon = item.icon;
  if (item.soon) {
    return (
      <li>
        <span className={`${linkBase} cursor-not-allowed text-ink-muted/80`} title="Coming soon">
          <Icon className="h-[18px] w-[18px]" />
          <span className="flex-1">{item.label}</span>
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-ink-muted">
            Soon
          </span>
        </span>
      </li>
    );
  }
  return (
    <li>
      <NavLink
        to={item.to}
        end={item.end}
        onClick={onNavigate}
        className={({ isActive }) =>
          `${linkBase} ${isActive ? 'bg-mint text-forest-700' : 'text-ink-soft hover:bg-forest-50 hover:text-ink'}`
        }
      >
        <Icon className="h-[18px] w-[18px]" />
        {item.label}
      </NavLink>
    </li>
  );
}

export default function Sidebar({ role, open, onClose }) {
  const items = NAV_BY_ROLE[role] ?? [];

  return (
    <>
      {/* Mobile overlay */}
      <div
        className={`fixed inset-0 z-30 bg-ink/30 backdrop-blur-[1px] transition-opacity lg:hidden ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-white transition-transform duration-300 lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Logo to="/app" />
          <button onClick={onClose} className="rounded-lg p-1.5 text-ink-muted hover:bg-forest-50 lg:hidden" aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Main">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Workspace</p>
          <ul className="space-y-1">
            {items.map((item) => (
              <Item key={item.label} item={item} onNavigate={onClose} />
            ))}
          </ul>

          <p className="px-3 pb-2 pt-6 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Account</p>
          <ul className="space-y-1">
            {ACCOUNT_NAV.map((item) => (
              <Item key={item.label} item={item} onNavigate={onClose} />
            ))}
          </ul>
        </nav>

        <div className="m-3 rounded-xl bg-forest-50 p-4">
          <p className="text-xs font-semibold text-forest-700">Smarter Communities.</p>
          <p className="text-xs font-semibold text-forest-700">Greener Futures.</p>
        </div>
      </aside>
    </>
  );
}
