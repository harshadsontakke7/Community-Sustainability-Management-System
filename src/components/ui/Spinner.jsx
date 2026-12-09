import { LogoMark } from './Logo';

export function FullPageLoader({ label = 'Loading VERDEXA…' }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas">
      <div className="animate-pulse">
        <LogoMark className="h-12 w-12" />
      </div>
      <p className="text-sm text-ink-soft">{label}</p>
    </div>
  );
}

export default function Spinner({ className = 'h-5 w-5' }) {
  return (
    <span
      className={`inline-block animate-spin rounded-full border-2 border-forest-200 border-t-forest-600 ${className}`}
      role="status"
      aria-label="Loading"
    />
  );
}
