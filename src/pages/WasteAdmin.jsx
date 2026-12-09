import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { supabase, BUCKET, CATEGORIES, STATUSES, fmtDate } from '../../lib/waste';
import {
  Card, CategoryBadge, Empty, LocationLine, PageTitle, Stat, StatusBadge, StatusSelect, Thumb, btnGhost,
} from '../../components/waste/WasteBits';

export default function WasteAdmin() {
  const [reports, setReports] = useState([]);
  const [people, setPeople] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [rep, prof] = await Promise.all([
      supabase.from('waste_reports').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('id, email'),
    ]);
    if (rep.error) toast.error(rep.error.message); else setReports(rep.data);
    if (!prof.error) setPeople(prof.data);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const emailOf = useMemo(() => Object.fromEntries(people.map((p) => [p.id, p.email])), [people]);
  const count = (s) => reports.filter((r) => r.status === s).length;
  const rate = reports.length ? Math.round((count('completed') / reports.length) * 100) : 0;

  const chart = Object.entries(CATEGORIES).map(([k, v]) => ({
    name: v.label.split(' ')[0],
    Reports: reports.filter((r) => r.category === k).length,
  }));

  async function updateStatus(id, next) {
    const { error } = await supabase.from('waste_reports').update({ status: next }).eq('id', id);
    if (error) return toast.error(error.message);
    load();
  }

  async function remove(r) {
    const { error } = await supabase.from('waste_reports').delete().eq('id', r.id);
    if (error) return toast.error(error.message);
    if (r.image_path) await supabase.storage.from(BUCKET).remove([r.image_path]);
    toast.success('Report deleted');
    load();
  }

  const shown = filter === 'all' ? reports : reports.filter((r) => r.status === filter);

  return (
    <div className="animate-fade-up">
      <PageTitle title="Waste management" subtitle="Oversee citizen reports and collection progress." />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total reports" value={reports.length} />
        <Stat label="Pending" value={count('pending')} />
        <Stat label="In progress" value={count('in_progress')} />
        <Stat label="Completed" value={count('completed')} hint={`${rate}% resolution rate`} />
      </div>

      <Card title="Reports by category" className="mb-6">
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E3EAE4" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="Reports" fill="#176B3A" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card title="All reports">
        <div className="mb-4 flex flex-wrap gap-2">
          {['all', ...Object.keys(STATUSES)].map((s) => (
            <button key={s} onClick={() => setFilter(s)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${filter === s ? 'bg-forest-600 text-white' : 'border border-line bg-white text-ink-soft'}`}>
              {s === 'all' ? 'All' : STATUSES[s].label}
            </button>
          ))}
        </div>
        {loading ? <p className="text-sm text-ink-muted">Loading…</p> : shown.length === 0 ? <Empty>No reports.</Empty> : (
          <ul className="divide-y divide-line">
            {shown.map((r) => (
              <li key={r.id} className="flex flex-wrap gap-3 py-3 sm:flex-nowrap">
                <Thumb path={r.image_path} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><CategoryBadge category={r.category} /><StatusBadge status={r.status} /></div>
                  <LocationLine report={r} />
                  <p className="text-xs text-ink-muted">
                    By {emailOf[r.reporter_id] ?? 'unknown'} · {fmtDate(r.created_at)}
                    {r.handled_by && ` · Handled by ${emailOf[r.handled_by] ?? 'collector'}`}
                  </p>
                </div>
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <div className="w-36"><StatusSelect value={r.status} onChange={(v) => updateStatus(r.id, v)} /></div>
                  <button className={btnGhost} onClick={() => remove(r)}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
