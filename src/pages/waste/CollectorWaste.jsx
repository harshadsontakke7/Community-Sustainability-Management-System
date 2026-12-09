import { useState } from 'react';
import { CheckCircle2, ClipboardList, Scale, Truck } from 'lucide-react';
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
import { useAuth } from '../../context/AuthContext';
import { fmtDate, sumKg, transitionWasteRequest } from '../../lib/wasteService';

const TABS = [
  ['available', 'Available'],
  ['active', 'My active'],
  ['done', 'Completed'],
];

export default function CollectorWaste() {
  const { user } = useAuth();
  const { rows, loading, reload } = useWasteRequests();
  const [tab, setTab] = useState('available');
  const [weights, setWeights] = useState({});
  const [dirty, setDirty] = useState({});
  const [busy, setBusy] = useState(null);

  const available = rows.filter((r) => r.status === 'pending');
  const mine = rows.filter((r) => r.collector_id === user?.id);
  const active = mine.filter((r) => r.status === 'assigned');
  const done = mine.filter((r) => r.status === 'collected');
  const list = { available, active, done }[tab];

  const run = async (id, work, okMsg) => {
    setBusy(id);
    try {
      await work();
      toast.success(okMsg);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
      reload();
    }
  };

  const accept = (r) =>
    run(r.id, () => transitionWasteRequest(r.id, 'pending', { status: 'assigned', collector_id: user.id }), 'Pickup accepted');

  const release = (r) =>
    run(r.id, () => transitionWasteRequest(r.id, 'assigned', { status: 'pending', collector_id: null }), 'Pickup released');

  const complete = (r) => {
    const w = Number(weights[r.id]);
    if (!Number.isFinite(w) || w <= 0) return toast.error('Enter the collected weight in kg');
    return run(
      r.id,
      () => transitionWasteRequest(r.id, 'assigned', { status: 'collected', actual_weight_kg: w, contaminated: Boolean(dirty[r.id]) }),
      'Marked as collected'
    );
  };

  return (
    <>
      <PageHeader title="Pickups" subtitle="Accept requests, collect, and log the weight." />
      <SetupNotice />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Available pickups" value={available.length} icon={ClipboardList} note="Waiting for a collector" />
        <StatCard label="My active" value={active.length} icon={Truck} />
        <StatCard label="Completed" value={done.length} icon={CheckCircle2} />
        <StatCard label="Total collected" value={`${sumKg(done).toFixed(1)} kg`} icon={Scale} />
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              tab === key ? 'bg-forest-600 text-white' : 'border border-line bg-white text-ink-soft hover:bg-forest-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <Card className="mt-4" bodyClassName="p-0">
        {loading ? (
          <div className="flex h-40 items-center justify-center"><Spinner /></div>
        ) : list.length === 0 ? (
          <EmptyState icon={Truck} title="Nothing here right now" description="New requests from residents will appear in Available." />
        ) : (
          <ul className="divide-y divide-line">
            {list.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <TypeBadge type={r.waste_type} />
                    <StatusBadge status={r.status} />
                    {!r.is_segregated && <span className="text-xs font-medium text-amber-700">Mixed waste</span>}
                  </div>
                  <p className="mt-1.5 text-sm text-ink">{r.address}</p>
                  <p className="text-xs text-ink-muted">
                    ~{r.est_weight_kg ?? '?'} kg · Preferred {fmtDate(r.preferred_date)}
                    {r.contact_name && ` · ${r.contact_name}`}
                    {r.contact_phone && ` · ${r.contact_phone}`}
                    {r.status === 'collected' && ` · ${r.actual_weight_kg} kg collected`}
                  </p>
                  {r.notes && <p className="mt-1 text-xs text-ink-soft">Note: {r.notes}</p>}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {r.status === 'pending' && (
                    <Button size="sm" loading={busy === r.id} onClick={() => accept(r)}>Accept</Button>
                  )}
                  {r.status === 'assigned' && r.collector_id === user?.id && (
                    <>
                      <input
                        type="number" min="0" step="0.1" placeholder="kg" aria-label="Collected weight in kg"
                        className={`${selectCls} !w-24`}
                        value={weights[r.id] ?? ''}
                        onChange={(e) => setWeights((w) => ({ ...w, [r.id]: e.target.value }))}
                      />
                      <label className="flex items-center gap-1.5 text-xs text-ink-soft">
                        <input
                          type="checkbox" className="h-4 w-4 rounded border-line text-forest-600 focus:ring-forest-600"
                          checked={Boolean(dirty[r.id])}
                          onChange={(e) => setDirty((d) => ({ ...d, [r.id]: e.target.checked }))}
                        />
                        Contaminated
                      </label>
                      <Button size="sm" loading={busy === r.id} onClick={() => complete(r)}>Collected</Button>
                      <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => release(r)}>Release</Button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
