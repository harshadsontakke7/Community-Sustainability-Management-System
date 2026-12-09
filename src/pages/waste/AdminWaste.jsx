import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Percent, Recycle, Trash2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';
import PageHeader from '../../components/layout/PageHeader';
import Card from '../../components/ui/Card';
import StatCard from '../../components/ui/StatCard';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Spinner from '../../components/ui/Spinner';
import SetupNotice from '../../components/ui/SetupNotice';
import { StatusBadge, TypeBadge, selectCls } from '../../components/waste/WasteBits';
import useWasteRequests from '../../components/waste/useWasteRequests';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import {
  WASTE_STATUS, assignWasteRequest, fmtDate, kgByType, listPeople, summarize, transitionWasteRequest,
} from '../../lib/wasteService';

export default function AdminWaste() {
  const { rows, loading, reload } = useWasteRequests();
  const [people, setPeople] = useState([]);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    listPeople().then(setPeople).catch((err) => toast.error(err.message));
  }, []);

  const nameOf = useMemo(
    () => Object.fromEntries(people.map((p) => [p.id, p.full_name || p.email])),
    [people]
  );
  const collectors = people.filter((p) => p.role === 'collector');
  const stats = summarize(rows);
  const chart = kgByType(rows);
  const shown = filter === 'all' ? rows : rows.filter((r) => r.status === filter);

  const assign = async (id, collectorId) => {
    try {
      await assignWasteRequest(id, collectorId);
      toast.success(collectorId ? 'Collector assigned' : 'Unassigned');
    } catch (err) {
      toast.error(err.message);
    }
    reload();
  };

  const cancel = async (r) => {
    try {
      await transitionWasteRequest(r.id, r.status, { status: 'cancelled' });
      toast.success('Request cancelled');
    } catch (err) {
      toast.error(err.message);
    }
    reload();
  };

  return (
    <>
      <PageHeader title="Waste management" subtitle="Monitor pickups, assign collectors and track recycling." />
      <SetupNotice />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open requests" value={stats.pending + stats.assigned} icon={Clock} note={`${stats.pending} unassigned`} />
        <StatCard label="Collected" value={`${stats.totalKg.toFixed(1)} kg`} icon={CheckCircle2} note={`${stats.collected} pickups`} />
        <StatCard label="Recycled share" value={stats.diversionPct === null ? '—' : `${stats.diversionPct}%`} icon={Recycle} note="Organic, recyclable, e-waste" />
        <StatCard label="Segregation rate" value={stats.segregationPct === null ? '—' : `${stats.segregationPct}%`} icon={Percent} note={`${stats.contaminated} contaminated pickups`} />
      </div>

      <Card className="mt-6" title="Collected weight by waste type" description="Kilograms, completed pickups only.">
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#E3EAE4" />
              <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: '#7A857B', fontSize: 12 }} />
              <YAxis tickLine={false} axisLine={false} tick={{ fill: '#7A857B', fontSize: 12 }} />
              <Tooltip cursor={{ fill: '#F1F8F3' }} contentStyle={{ borderRadius: 12, border: '1px solid #E3EAE4', fontSize: 12 }} />
              <Bar dataKey="kg" fill="#176B3A" radius={[8, 8, 0, 0]} maxBarSize={56} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="mt-6" title="All requests" bodyClassName="p-0">
        <div className="flex flex-wrap gap-2 border-b border-line px-6 py-3">
          {['all', ...Object.keys(WASTE_STATUS)].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                filter === s ? 'bg-forest-600 text-white' : 'border border-line bg-white text-ink-soft hover:bg-forest-50'
              }`}
            >
              {s === 'all' ? 'All' : WASTE_STATUS[s].label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex h-40 items-center justify-center"><Spinner /></div>
        ) : shown.length === 0 ? (
          <EmptyState icon={Trash2} title="No requests" description="Nothing matches this filter yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-6 py-3">Resident</th>
                  <th className="py-3">Type</th>
                  <th className="py-3">Address</th>
                  <th className="py-3">Requested</th>
                  <th className="py-3">Status</th>
                  <th className="py-3">Collector</th>
                  <th className="px-6 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((r) => (
                  <tr key={r.id}>
                    <td className="px-6 py-3">{nameOf[r.resident_id] ?? r.contact_name ?? '—'}</td>
                    <td><TypeBadge type={r.waste_type} /></td>
                    <td className="max-w-[200px] truncate pr-3">{r.address}</td>
                    <td>{fmtDate(r.created_at)}</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td className="pr-3">
                      {r.status === 'collected' || r.status === 'cancelled' ? (
                        nameOf[r.collector_id] ?? '—'
                      ) : (
                        <select
                          className={`${selectCls} !py-1.5`}
                          aria-label="Assign collector"
                          value={r.collector_id ?? ''}
                          onChange={(e) => assign(r.id, e.target.value)}
                        >
                          <option value="">Unassigned</option>
                          {collectors.map((c) => (
                            <option key={c.id} value={c.id}>{c.full_name || c.email}</option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="px-6">
                      {(r.status === 'pending' || r.status === 'assigned') && (
                        <Button variant="outline" size="sm" onClick={() => cancel(r)}>Cancel</Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
