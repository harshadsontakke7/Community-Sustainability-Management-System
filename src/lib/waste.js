import * as client from './supabaseClient';

// Works whether supabaseClient exports `supabase` (named) or default.
export const supabase = client.supabase ?? client.default;

export const BUCKET = 'waste-images';

export const CATEGORIES = {
  organic:      { label: 'Organic / Food',  badge: 'bg-forest-100 text-forest-700' },
  recyclable:   { label: 'Recyclable',      badge: 'bg-sky-100 text-sky-700' },
  general:      { label: 'General',         badge: 'bg-stone-100 text-stone-700' },
  hazardous:    { label: 'Hazardous',       badge: 'bg-red-100 text-red-700' },
  e_waste:      { label: 'E-waste',         badge: 'bg-violet-100 text-violet-700' },
  construction: { label: 'Construction',    badge: 'bg-amber-100 text-amber-700' },
};

export const STATUSES = {
  pending:     { label: 'Pending',     badge: 'bg-amber-100 text-amber-700' },
  in_progress: { label: 'In progress', badge: 'bg-sky-100 text-sky-700' },
  completed:   { label: 'Completed',   badge: 'bg-forest-100 text-forest-700' },
};

export const imageUrl = (path) =>
  path ? supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl : null;

export const mapsUrl = (lat, lng) => `https://www.google.com/maps?q=${lat},${lng}`;

export const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
