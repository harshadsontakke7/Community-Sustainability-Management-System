import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Activity,
  AlertTriangle,
  Droplets,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Card from '../../components/ui/Card';
import StatCard from '../../components/ui/StatCard';
import Badge from '../../components/ui/Badge';
import Spinner from '../../components/ui/Spinner';
import LatveriaControlChart from '../../components/control/LatveriaControlChart';
import { useAuth } from '../../context/AuthContext';
import { evaluateControlSignals } from '../../lib/controlProcessor';
import {
  getUserLimit,
  listBillsForEntity,
  listEntities,
  updateBill,
} from '../../lib/resourceService';

const SIGNAL_TONE = {
  STABLE: 'green',
  OPTIMAL: 'green',
  WATCH: 'amber',
  NOMINAL: 'blue',
  STRAINED: 'amber',
  UNSTABLE: 'red',
  CRITICAL: 'red',
  NO_TARGET: 'neutral',
  NO_DATA: 'neutral',
  UNKNOWN: 'neutral',
};

export default function LatveriaControl() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [entities, setEntities] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [bills, setBills] = useState([]);
  const [limits, setLimits] = useState({ electricity: null, water: null });

  const [editingBillId, setEditingBillId] = useState(null);
  const [editingValue, setEditingValue] = useState('');

  const selectedEntity = useMemo(
    () => entities.find((e) => e.id === selectedId) || null,
    [entities, selectedId]
  );

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const { entities: list } = await listEntities(user?.id);
        if (!active) return;
        setEntities(list);
        if (list.length > 0 && !list.some((e) => e.id === selectedId)) {
          setSelectedId(list[0].id);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    async function loadEntityData() {
      if (!selectedEntity) return;
      const [allBills, elecLimit, waterLimit] = await Promise.all([
        listBillsForEntity(selectedEntity.id),
        getUserLimit(selectedEntity.id, 'electricity'),
        getUserLimit(selectedEntity.id, 'water'),
      ]);
      if (!active) return;
      setBills(allBills);
      setLimits({ electricity: elecLimit, water: waterLimit });
    }
    loadEntityData();
    return () => {
      active = false;
    };
  }, [selectedEntity?.id]);

  const signals = useMemo(() => {
    if (!selectedEntity) return null;
    return evaluateControlSignals({
      entity: selectedEntity,
      bills,
      elecLimit: limits.electricity,
      waterLimit: limits.water,
    });
  }, [selectedEntity, bills, limits]);

  const latestBills = useMemo(() => {
    return [...bills]
      .sort((a, b) => (b.billing_month || '').localeCompare(a.billing_month || ''))
      .slice(0, 8);
  }, [bills]);

  async function handleSaveCorrection(billId) {
    const val = Number(editingValue);
    if (!Number.isFinite(val) || val < 0) {
      toast.error('Please enter a valid non-negative reading.');
      return;
    }
    try {
      const updated = await updateBill(billId, { billed_value: val });
      setBills((prev) => prev.map((b) => (b.id === billId ? updated || { ...b, billed_value: val } : b)));
      setEditingBillId(null);
      toast.success('Record corrected — Latveria indicators updated.');
    } catch (err) {
      toast.error(err.message || 'Could not update consumption record');
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Latveria Resource Control System"
        subtitle="Real-time indicating signals for water & energy stability, overall sustainability level, and target exceedance warnings."
      />

      {entities.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <label className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            Monitored Property
          </label>
          <select
            className="input w-auto min-w-[260px]"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {entities.map((ent) => (
              <option key={ent.id} value={ent.id}>
                {ent.display_name} ({ent.state_code})
              </option>
            ))}
          </select>
          {signals && (
            <Badge tone="neutral">Signal Rev: {signals.recordsDigest}</Badge>
          )}
        </div>
      )}

      {signals && (
        <>
          {/* App-rendered Indicators driven by processor indicating signals */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Energy Stability Signal"
              value={signals.energyStability.signal}
              icon={Zap}
              note={
                signals.energyStability.stabilityScore !== null
                  ? `Score ${signals.energyStability.stabilityScore}/100 (${signals.energyStability.targetRatioPct ?? '—'}% of target)`
                  : 'No energy data'
              }
            />
            <StatCard
              label="Water Stability Signal"
              value={signals.waterStability.signal}
              icon={Droplets}
              note={
                signals.waterStability.stabilityScore !== null
                  ? `Score ${signals.waterStability.stabilityScore}/100 (${signals.waterStability.targetRatioPct ?? '—'}% of target)`
                  : 'No water data'
              }
            />
            <StatCard
              label="Sustainability Level"
              value={signals.sustainabilityLevel}
              icon={Activity}
              note={`Code: ${signals.sustainabilitySignalCode} (Score ${signals.sustainabilityScore ?? '—'})`}
            />
            <StatCard
              label="Target Warnings"
              value={signals.warnings.length}
              icon={signals.warnings.length > 0 ? ShieldAlert : ShieldCheck}
              note={signals.warnings.length > 0 ? 'Exceedance or near-target active' : 'All targets clear'}
            />
          </div>

          {signals.warnings.length > 0 && (
            <div className="mt-4 space-y-2">
              {signals.warnings.map((w) => (
                <div
                  key={w.code}
                  className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
                    w.severity === 'critical'
                      ? 'border-red-200 bg-red-50 text-red-800'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <span className="font-mono text-xs font-bold">{w.code}</span>
                    <p className="mt-0.5">{w.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <Card
            className="mt-6"
            title="Latveria Stability & Target Matrix"
            description="Generated from processor indicating signals; updates immediately on record corrections."
            action={
              <Badge tone={SIGNAL_TONE[signals.sustainabilityLevel] || 'neutral'}>
                {signals.sustainabilitySignalCode}
              </Badge>
            }
          >
            <LatveriaControlChart signals={signals} />
          </Card>

          <Card
            className="mt-6"
            title="Correct Consumption Records"
            description="Edit any recorded value below to verify that stability indicators and warnings recompute immediately."
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs uppercase tracking-wider text-ink-muted">
                    <th className="pb-3 pr-4">Month</th>
                    <th className="pb-3 pr-4">Resource</th>
                    <th className="pb-3 pr-4">Recorded Value</th>
                    <th className="pb-3 text-right">Correction</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {latestBills.map((b) => (
                    <tr key={b.id} className="hover:bg-canvas">
                      <td className="py-2.5 pr-4 font-medium text-ink">{b.billing_month}</td>
                      <td className="py-2.5 pr-4">
                        <Badge tone={b.resource_type === 'electricity' ? 'amber' : 'blue'}>
                          {b.resource_type}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-4 text-ink-soft">
                        {editingBillId === b.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              step="any"
                              min="0"
                              className="input h-8 w-28 py-1 text-xs"
                              value={editingValue}
                              onChange={(e) => setEditingValue(e.target.value)}
                            />
                            <span className="text-xs text-ink-muted">{b.bill_unit}</span>
                            <button
                              type="button"
                              onClick={() => handleSaveCorrection(b.id)}
                              className="rounded-lg bg-forest-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-forest-700"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingBillId(null)}
                              className="rounded-lg border border-line px-2 py-1 text-xs text-ink-soft hover:bg-canvas"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          `${b.billed_value} ${b.bill_unit}`
                        )}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBillId(b.id);
                            setEditingValue(String(b.billed_value));
                          }}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-ink-soft hover:bg-forest-50 hover:text-forest-700"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Correct
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </>
  );
}
