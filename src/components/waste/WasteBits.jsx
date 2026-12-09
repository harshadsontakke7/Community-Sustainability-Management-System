import { CATEGORIES, STATUSES, imageUrl, mapsUrl } from '../../lib/waste';

export function CategoryBadge({ category }) {
  const c = CATEGORIES[category] || { label: category, badge: 'bg-stone-100 text-stone-700' };
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${c.badge}`}>{c.label}</span>;
}

export function StatusBadge({ status }) {
  const s = STATUSES[status] || { label: status, badge: 'bg-stone-100 text-stone-700' };
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${s.badge}`}>{s.label}</span>;
}

export function Card({ title, children, className = '' }) {
  return (
    <section className={`rounded-xl2 border border-line bg-white p-5 shadow-card ${className}`}>
      {title && <h2 className="mb-4 font-display text-base font-bold text-ink">{title}</h2>}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint }) {
  return (
    <div className="rounded-xl2 border border-line bg-white p-5 shadow-card">
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-extrabold text-forest-600">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

export function Empty({ children }) {
  return <p className="rounded-lg bg-canvas py-8 text-center text-sm text-ink-muted">{children}</p>;
}

export function PageTitle({ title, subtitle }) {
  return (
    <div className="mb-6">
      <h1 className="font-display text-2xl font-extrabold text-ink">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-ink-soft">{subtitle}</p>}
    </div>
  );
}

/** Location line + photo thumbnail shared by all three pages */
export function Thumb({ path }) {
  const url = imageUrl(path);
  if (!url) return <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-canvas text-xs text-ink-muted">No photo</div>;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="shrink-0">
      <img src={url} alt="Reported waste" loading="lazy" className="h-16 w-16 rounded-lg object-cover" />
    </a>
  );
}

export function LocationLine({ report }) {
  const hasGps = report.latitude != null && report.longitude != null;
  return (
    <p className="text-sm text-ink">
      {report.location_text || (hasGps ? 'GPS location' : 'See photo')}
      {hasGps && (
        <a className="ml-2 text-xs text-forest-600 underline" href={mapsUrl(report.latitude, report.longitude)} target="_blank" rel="noreferrer">
          View on map
        </a>
      )}
    </p>
  );
}

export function StatusSelect({ value, onChange }) {
  return (
    <select className={inputCls} value={value} onChange={(e) => onChange(e.target.value)}>
      {Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
    </select>
  );
}

export const btnPrimary =
  'rounded-lg bg-forest-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-forest-700 disabled:opacity-50';
export const btnGhost =
  'rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-medium text-ink-soft transition hover:bg-canvas disabled:opacity-50';
export const inputCls =
  'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-forest-500 focus:ring-2 focus:ring-forest-100';
