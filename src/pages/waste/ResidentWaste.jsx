import { useState } from 'react';
import { CheckCircle2, Clock, Percent, Recycle, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/layout/PageHeader';
import Card from '../../components/ui/Card';
import StatCard from '../../components/ui/StatCard';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import EmptyState from '../../components/ui/EmptyState';
import Spinner from '../../components/ui/Spinner';
import SetupNotice from '../../components/ui/SetupNotice';
import { StatusBadge, TypeBadge, selectCls } from '../../components/waste/WasteBits';
import useWasteRequests from '../../components/waste/useWasteRequests';
import { useAuth } from '../../context/AuthContext';
import { WASTE_TYPES, createWasteRequest, fmtDate, summarize, transitionWasteRequest } from '../../lib/wasteService';

export default function ResidentWaste() {
  const { profile } = useAuth();
  const { rows, loading, reload } = useWasteRequests();
  const stats = summarize(rows);

  const [form, setForm] = useState({
    waste_type: 'general',
    est_weight_kg: '',
    address: profile?.address || '',
    preferred_date: '',
    notes: '',
    is_segregated: true,
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const today = new Date().toISOString().slice(0, 10);

  const validate = () => {
    const next = {};
    if (form.address.trim().length < 5) next.address = 'Enter the pickup address';
    if (form.est_weight_kg !== '' && Number(form.est_weight_kg) < 0) next.est_weight_kg = 'Weight cannot be negative';
    if (form.preferred_date && form.preferred_date < today) next.preferred_date = 'Pick today or a later date';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      await createWasteRequest({
        waste_type: form.waste_type,
        est_weight_kg: form.est_weight_kg === '' ? null : Number(form.est_weight_kg),
        address: form.address.trim(),
        contact_name: profile?.full_name || null,
        contact_phone: profile?.phone || null,
        preferred_date: form.preferred_date || null,
        notes: form.notes.trim() || null,
        is_segregated: form.is_segregated,
      });
      toast.success('Pickup requested');
      setForm((f) => ({ ...f, est_weight_kg: '', preferred_date: '', notes: '' }));
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const cancel = async (id) => {
    try {
      await transitionWasteRequest(id, 'pending', { status: 'cancelled' });
      toast.success('Request cancelled');
    } catch (err) {
      toast.error(err.message);
    }
    reload();
  };

  return (
    <>
      <PageHeader title="Waste pickups" subtitle="Request a collection and track it until it’s picked up." />
      <SetupNotice />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open requests" value={stats.pending + stats.assigned} icon={Clock} note={`${stats.pending} waiting for a collector`} />
        <StatCard label="Picked up" value={stats.collected} icon={CheckCircle2} note="Completed collections" />
        <StatCard label="Waste collected" value={`${stats.totalKg.toFixed(1)} kg`} icon={Trash2} />
        <StatCard
          label="Recycled share"
          value={stats.diversionPct === null ? '—' : `${stats.diversionPct}%`}
          icon={Recycle}
          note="Organic, recyclable and e-waste"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card title="Request a pickup" description="A collector in your community will accept it." className="lg:col-span-2">
          <form onSubmit={submit} className="space-y-4" noValidate>
            <div>
              <label className="label" htmlFor="waste_type">Waste type</label>
              <select id="waste_type" className={selectCls} value={form.waste_type} onChange={set('waste_type')}>
                {Object.entries(WASTE_TYPES).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-ink-muted">{WASTE_TYPES[form.waste_type].tip}</p>
            </div>
            <Input label="Pickup address" value={form.address} onChange={set('address')} error={errors.address} placeholder="Flat, building, street" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Estimated weight (kg)" type="number" min="0" step="0.1" value={form.est_weight_kg} onChange={set('est_weight_kg')} error={errors.est_weight_kg} />
              <Input label="Preferred date" type="date" min={today} value={form.preferred_date} onChange={set('preferred_date')} error={errors.preferred_date} />
            </div>
            <div>
              <label className="label" htmlFor="notes">Notes (optional)</label>
              <textarea id="notes" rows={2} className={selectCls} value={form.notes} onChange={set('notes')} placeholder="Gate code, number of bags…" />
            </div>
            <label className="flex items-start gap-2 text-sm text-ink-soft">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-line text-forest-600 focus:ring-forest-600"
                checked={form.is_segregated}
                onChange={(e) => setForm((f) => ({ ...f, is_segregated: e.target.checked }))}
              />
              I have separated this waste from other types
            </label>
            <Button type="submit" className="w-full" loading={saving} disabled={saving}>
              Request pickup
            </Button>
          </form>
        </Card>

        <Card title="My requests" className="lg:col-span-3" bodyClassName="p-0">
          {loading ? (
            <div className="flex h-40 items-center justify-center"><Spinner /></div>
          ) : rows.length === 0 ? (
            <EmptyState icon={Trash2} title="No pickups yet" description="Your requests will show up here." />
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <TypeBadge type={r.waste_type} />
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="mt-1.5 truncate text-sm text-ink">{r.address}</p>
                    <p className="text-xs text-ink-muted">
                      Requested {fmtDate(r.created_at)}
                      {r.preferred_date && ` · Preferred ${fmtDate(r.preferred_date)}`}
                      {r.status === 'collected' && ` · ${r.actual_weight_kg} kg collected ${fmtDate(r.collected_at)}`}
                    </p>
                    {r.status === 'collected' && r.contaminated && (
                      <p className="mt-1 text-xs text-amber-700">Collector noted mixed or contaminated waste. Please separate it next time.</p>
                    )}
                  </div>
                  {r.status === 'pending' && (
                    <Button variant="outline" size="sm" onClick={() => cancel(r.id)}>Cancel</Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {stats.segregationPct !== null && (
        <p className="mt-4 flex items-center gap-2 text-xs text-ink-muted">
          <Percent className="h-3.5 w-3.5" /> You separated waste on {stats.segregationPct}% of your requests.
        </p>
      )}
    </>
  );
}
