import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { supabase, CATEGORIES, STATUSES, fmtDate } from '../../lib/waste';
import {
  Card, CategoryBadge, Empty, LocationLine, PageTitle, Stat, StatusBadge, StatusSelect, Thumb, inputCls,
} from '../../components/waste/WasteBits';

export default function WasteCollector() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('pending');
  const [category, setCategory] = useState('all');

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('waste_reports').select('*').order('created_at', { ascending: false });
    if (error) toast.error(error.message);
    else setReports(data);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function updateStatus(id, next) {
    const { error } = await supabase.from('waste_reports').update({ status: next }).eq('id', id);
    if (error) return toast.error(error.message);
    toast.success(`Marked ${STATUSES[next].label.toLowerCase()}`);
    load();
  }

  const count = (s) => reports.filter((r) => r.status === s).length;
  const shown = reports.filter((r) => (status === 'all' || r.status === status) && (category === 'all' || r.category === category));

  return (
    <div className="animate-fade-up">
      <PageTitle title="Collections" subtitle="View reported waste, update its status and track progress." />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Pending" value={count('pending')} />
        <Stat label="In progress" value={count('in_progress')} />
        <Stat label="Completed" value={count('completed')} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {['pending', 'in_progress', 'completed', 'all'].map((s) => (
          <button key={s} onClick={() => setStatus(s)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${status === s ? 'bg-forest-600 text-white' : 'border border-line bg-white text-ink-soft'}`}>
            {s === 'all' ? 'All' : STATUSES[s].label}
          </button>
        ))}
        <select className={`${inputCls} ml-auto w-44`} value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">All categories</option>
          {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>

      <Card>
        {loading ? <p className="text-sm text-ink-muted">Loading…</p> : shown.length === 0 ? <Empty>No reports in this view.</Empty> : (
          <ul className="divide-y divide-line">
            {shown.map((r) => (
              <li key={r.id} className="flex flex-wrap gap-3 py-3 sm:flex-nowrap">
                <Thumb path={r.image_path} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><CategoryBadge category={r.category} /><StatusBadge status={r.status} /></div>
                  <LocationLine report={r} />
                  {r.description && <p className="text-xs text-ink-soft">{r.description}</p>}
                  <p className="text-xs text-ink-muted">
                    Reported {fmtDate(r.created_at)}{r.status === 'completed' && ` · Completed ${fmtDate(r.completed_at)}`}
                  </p>
                </div>
                <div className="w-full sm:w-40">
                  <StatusSelect value={r.status} onChange={(v) => updateStatus(r.id, v)} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
