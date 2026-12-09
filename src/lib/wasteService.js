/**
 * Waste pickup service (Supabase). Row Level Security + a DB trigger enforce
 * who can do what; this file only wraps the queries.
 */
import { supabase } from './supabaseClient';

export const WASTE_TYPES = {
  organic: { label: 'Organic / wet', tone: 'green', tip: 'Food scraps, garden waste. Keep it free of plastic.' },
  recyclable: { label: 'Recyclable', tone: 'blue', tip: 'Clean, dry paper, plastic, metal and glass.' },
  general: { label: 'General / dry', tone: 'neutral', tip: 'Non-recyclable household waste.' },
  hazardous: { label: 'Hazardous', tone: 'red', tip: 'Batteries, paint, chemicals. Keep sealed and labelled, separate from other bags.' },
  e_waste: { label: 'E-waste', tone: 'amber', tip: 'Old phones, chargers, small electronics.' },
};

export const WASTE_STATUS = {
  pending: { label: 'Pending', tone: 'amber' },
  assigned: { label: 'Assigned', tone: 'blue' },
  collected: { label: 'Collected', tone: 'green' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

const RECYCLED_TYPES = ['organic', 'recyclable', 'e_waste'];

const fail = (error) => {
  throw new Error(error.message || 'Something went wrong');
};

export async function listWasteRequests() {
  const { data, error } = await supabase
    .from('waste_requests')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) fail(error);
  return data ?? [];
}

export async function createWasteRequest(values) {
  const { error } = await supabase.from('waste_requests').insert(values);
  if (error) fail(error);
}

/** Update only if the row is still in `fromStatus`, so two people can't clash. */
export async function transitionWasteRequest(id, fromStatus, patch) {
  const { data, error } = await supabase
    .from('waste_requests')
    .update(patch)
    .eq('id', id)
    .eq('status', fromStatus)
    .select();
  if (error) fail(error);
  if (!data?.length) throw new Error('This request was just updated by someone else. Refreshed.');
  return data[0];
}

export async function assignWasteRequest(id, collectorId) {
  const { error } = await supabase
    .from('waste_requests')
    .update({ collector_id: collectorId || null, status: collectorId ? 'assigned' : 'pending' })
    .eq('id', id);
  if (error) fail(error);
}

/** Admin only: names for the resident / collector columns. */
export async function listPeople() {
  const { data, error } = await supabase.from('profiles').select('id, full_name, email, role');
  if (error) fail(error);
  return data ?? [];
}

export const sumKg = (rows) => rows.reduce((s, r) => s + Number(r.actual_weight_kg || 0), 0);

export function summarize(rows) {
  const collected = rows.filter((r) => r.status === 'collected');
  const totalKg = sumKg(collected);
  const recycledKg = sumKg(collected.filter((r) => RECYCLED_TYPES.includes(r.waste_type)));
  const submitted = rows.filter((r) => r.status !== 'cancelled');
  return {
    total: rows.length,
    pending: rows.filter((r) => r.status === 'pending').length,
    assigned: rows.filter((r) => r.status === 'assigned').length,
    collected: collected.length,
    totalKg,
    recycledKg,
    diversionPct: totalKg > 0 ? Math.round((recycledKg / totalKg) * 100) : null,
    segregationPct: submitted.length
      ? Math.round((submitted.filter((r) => r.is_segregated).length / submitted.length) * 100)
      : null,
    contaminated: collected.filter((r) => r.contaminated).length,
  };
}

export function kgByType(rows) {
  return Object.entries(WASTE_TYPES).map(([key, meta]) => ({
    key,
    name: meta.label,
    kg: Number(sumKg(rows.filter((r) => r.status === 'collected' && r.waste_type === key)).toFixed(1)),
  }));
}

export const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
