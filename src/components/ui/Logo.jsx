import { Link } from 'react-router-dom';

export function LogoMark({ className = 'h-9 w-9' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#176B3A" />
      <path d="M8 9l8 15 8-15" fill="none" stroke="#DDF3E2" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 14c0-3 2-5 5-5 0 3-2 5-5 5z" fill="#DDF3E2" />
    </svg>
  );
}

export default function Logo({ to = '/', light = false, showTagline = false }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5" aria-label="VERDEXA home">
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className={`font-display text-lg font-extrabold tracking-[0.12em] ${light ? 'text-white' : 'text-forest-600'}`}>
          VERDEXA
        </span>
        {showTagline && (
          <span className={`mt-1 text-[10px] font-medium ${light ? 'text-forest-200' : 'text-ink-muted'}`}>
            Smarter Communities. Greener Futures.
          </span>
        )}
      </span>
    </Link>
  );
}
