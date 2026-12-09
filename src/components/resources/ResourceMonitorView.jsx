import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  Building2,
  Droplets,
  Gauge,
  Home,
  Info,
  Pencil,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import PageHeader from '../layout/PageHeader';
import Card from '../ui/Card';
import StatCard from '../ui/StatCard';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import Spinner from '../ui/Spinner';
import { useAuth } from '../../context/AuthContext';
import {
  SOURCE_TAGS,
  STATE_NAMES,
  UNIT_TO_CANONICAL,
  convertToCanonical,
  getStateBillConfig,
  limitToBillUnit,
} from '../../lib/resourceUnits';
import { processResourceBills, resolveRefMonth } from '../../lib/resourceProcessor';
import {
  addBill,
  createEntity,
  deleteBill,
  getCohortMonthlyAverage,
  getUserLimit,
  listBillsForEntity,
  listEntities,
  setUserLimit,
  updateBill,
} from '../../lib/resourceService';
import ResourceProgressGauge from './ResourceProgressGauge';
import ResourceHistoryChart from './ResourceHistoryChart';

export default function ResourceMonitorView({ resourceType }) {
  const { user } = useAuth();
  const isElec = resourceType === 'electricity';
  const Icon = isElec ? Zap : Droplets;
  const title = isElec ? 'Electricity Monitoring' : 'Water Monitoring';
  const subtitle = isElec
    ? 'Track monthly and bi-monthly power bills across grids, DG backup, and solar.'
    : 'Monitor household and building water consumption against state-calibrated limits.';

  const [loading, setLoading] = useState(true);
  const [entities, setEntities] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [bills, setBills] = useState([]);
  const [limitSetting, setLimitSetting] = useState(null);

  const [limitInput, setLimitInput] = useState('');
  const [savingLimit, setSavingLimit] = useState(false);

  const [showAddEntity, setShowAddEntity] = useState(false);
  const [newEntity, setNewEntity] = useState({
    display_name: '',
    entity_type: 'household',
    state_code: 'KA',
    is_gated_society: false,
  });

  const [billForm, setBillForm] = useState({
    billing_month: '2026-12',
    billed_value: '',
    bill_unit: '',
    source_tag: isElec ? 'grid' : 'municipal',
    is_individual_meter: true,
  });
  const [savingBill, setSavingBill] = useState(false);
  const [editingBillId, setEditingBillId] = useState(null);
  const [editingValue, setEditingValue] = useState('');

  const selectedEntity = useMemo(
    () => entities.find((e) => e.id === selectedId) || null,
    [entities, selectedId]
  );

  async function loadEntities() {
    setLoading(true);
    try {
      const { entities: list } = await listEntities(user?.id);
      setEntities(list);
      if (list.length > 0 && !list.some((e) => e.id === selectedId)) {
        setSelectedId(list[0].id);
      }
    } finally {
      setLoading(false);
    }
  }

  async function loadEntityDetails(entity) {
    if (!entity) return;
    const [allBills, limit] = await Promise.all([
      listBillsForEntity(entity.id),
      getUserLimit(entity.id, resourceType),
    ]);
    setBills(allBills);
    setLimitSetting(limit);

    const cfg = getStateBillConfig(entity.state_code, resourceType);
    const nativeLimit = limit ? limitToBillUnit(limit.monthly_limit_std, resourceType, cfg.billUnit) : '';
    setLimitInput(nativeLimit !== null && nativeLimit !== '' ? String(nativeLimit) : '');
    setBillForm((prev) => ({
      ...prev,
      bill_unit: cfg.billUnit,
      source_tag: isElec ? 'grid' : 'municipal',
      is_individual_meter: entity.entity_type === 'household',
    }));
  }

  useEffect(() => {
    loadEntities();
  }, [user?.id]);

  useEffect(() => {
    if (selectedEntity) {
      loadEntityDetails(selectedEntity);
    }
  }, [selectedEntity?.id, resourceType]);

  const resourceBills = useMemo(
    () => bills.filter((b) => b.resource_type === resourceType),
    [bills, resourceType]
  );

  const sharedRefMonth = useMemo(() => resolveRefMonth(bills), [bills]);

  const report = useMemo(() => {
    if (!selectedEntity) return null;
    const cohortAvg = getCohortMonthlyAverage(
      resourceType,
      selectedEntity.entity_type,
      selectedEntity.state_code,
      sharedRefMonth || '2026-12'
    );
    return processResourceBills({
      entity: selectedEntity,
      resourceType,
      bills: resourceBills,
      limitSetting,
      cohortAvg,
      refMonth: sharedRefMonth,
    });
  }, [selectedEntity, resourceType, resourceBills, limitSetting, sharedRefMonth]);

  async function handleSaveLimit(e) {
    e.preventDefault();
    if (!selectedEntity) return;
    const rawVal = Number(limitInput);
    if (!Number.isFinite(rawVal) || rawVal <= 0 || rawVal > 1_000_000_000) {
      toast.error('Please enter a realistic positive limit.');
      return;
    }
    const { stdValue } = convertToCanonical(selectedEntity.state_code, resourceType, rawVal);
    if (!stdValue || !Number.isFinite(stdValue) || stdValue <= 0) {
      toast.error('Invalid limit value.');
      return;
    }

    setSavingLimit(true);
    try {
      const warningRatio = selectedEntity.entity_type === 'building' ? 0.85 : 0.8;
      const saved = await setUserLimit(user?.id, selectedEntity.id, resourceType, stdValue, warningRatio);
      setLimitSetting(saved);
      toast.success(`Monthly ${resourceType} limit updated.`);
    } catch (err) {
      toast.error(err.message || 'Failed to update limit');
    } finally {
      setSavingLimit(false);
    }
  }

  async function handleAddBill(e) {
    e.preventDefault();
    if (!selectedEntity) return;
    const val = Number(billForm.billed_value);
    if (!Number.isFinite(val) || val < 0 || val > 1_000_000_000) {
      toast.error('Enter a valid non-negative reading.');
      return;
    }
    if (!/^\d{4}-\d{2}$/.test(billForm.billing_month)) {
      toast.error('Billing month must be in YYYY-MM format.');
      return;
    }

    setSavingBill(true);
    try {
      const cfg = getStateBillConfig(selectedEntity.state_code, resourceType);
      const billingDays = cfg.billingCycle === 'bimonthly' ? 60 : 30;
      const created = await addBill(user?.id, {
        entity_id: selectedEntity.id,
        resource_type: resourceType,
        billing_month: billForm.billing_month,
        billed_value: val,
        bill_unit: billForm.bill_unit || cfg.billUnit,
        billing_days: billingDays,
        source_tag: billForm.source_tag,
        is_individual_meter: billForm.is_individual_meter,
      });
      setBills((prev) => [created, ...prev]);
      setBillForm((prev) => ({ ...prev, billed_value: '' }));
      toast.success('Bill recorded.');
    } catch (err) {
      toast.error(err.message || 'Failed to add bill');
    } finally {
      setSavingBill(false);
    }
  }

  async function handleDeleteBill(billId) {
    try {
      await deleteBill(billId);
      setBills((prev) => prev.filter((b) => b.id !== billId));
      toast.success('Bill removed.');
    } catch (err) {
      toast.error(err.message || 'Failed to remove bill');
    }
  }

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
      toast.success('Bill corrected — indicators updated.');
    } catch (err) {
      toast.error(err.message || 'Failed to update bill');
    }
  }

  async function handleCreateEntity(e) {
    e.preventDefault();
    if (!newEntity.display_name.trim()) {
      toast.error('Please enter a name for the household or building.');
      return;
    }
    try {
      const { entity } = await createEntity(user?.id, newEntity);
      setEntities((prev) => [...prev, entity]);
      setSelectedId(entity.id);
      setShowAddEntity(false);
      setNewEntity({ display_name: '', entity_type: 'household', state_code: 'KA', is_gated_society: false });
      toast.success('Property added.');
    } catch (err) {
      toast.error(err.message || 'Could not create property');
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const availableUnits = Object.keys(UNIT_TO_CANONICAL[resourceType] || {});
  const sortedBills = [...resourceBills].sort((a, b) => (a.billing_month < b.billing_month ? 1 : -1));

  return (
    <>
      <PageHeader
        title={title}
        subtitle={subtitle}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="input h-10 w-64 py-1.5 text-sm"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              aria-label="Select household or building"
            >
              {entities.map((ent) => (
                <option key={ent.id} value={ent.id}>
                  {ent.display_name}
                </option>
              ))}
            </select>
            <Button variant="outline" size="sm" icon={Plus} onClick={() => setShowAddEntity((v) => !v)}>
              Add property
            </Button>
          </div>
        }
      />

      {showAddEntity && (
        <Card
          className="mb-6"
          title="Add household or building"
          description="State selection automatically calibrates bill units and monthly/bi-monthly cycles."
        >
          <form onSubmit={handleCreateEntity} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="label">Property name</label>
              <input
                className="input"
                placeholder="e.g., Flat 304, Greenwoods"
                value={newEntity.display_name}
                onChange={(e) => setNewEntity((p) => ({ ...p, display_name: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="label">Type</label>
              <select
                className="input"
                value={newEntity.entity_type}
                onChange={(e) => setNewEntity((p) => ({ ...p, entity_type: e.target.value }))}
              >
                <option value="household">Household / Flat</option>
                <option value="building">Building Common Meter</option>
              </select>
            </div>
            <div>
              <label className="label">State</label>
              <select
                className="input"
                value={newEntity.state_code}
                onChange={(e) => setNewEntity((p) => ({ ...p, state_code: e.target.value }))}
              >
                {Object.entries(STATE_NAMES).map(([code, name]) => (
                  <option key={code} value={code}>
                    {name} ({code})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col justify-end gap-2">
              <label className="inline-flex items-center gap-2 text-sm text-ink-soft">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-line text-forest-600 focus:ring-forest-600"
                  checked={newEntity.is_gated_society}
                  onChange={(e) => setNewEntity((p) => ({ ...p, is_gated_society: e.target.checked }))}
                />
                Gated society
              </label>
              <div className="flex gap-2">
                <Button type="submit" size="sm">
                  Save
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowAddEntity(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          </form>
        </Card>
      )}

      {report && (
        <>
          {/* Alerts: Gated Society Prompt, Trend Note, Warnings */}
          <div className="mb-6 space-y-3">
            {report.societyPrompt && (
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p>{report.societyPrompt}</p>
              </div>
            )}

            {report.warnings.length > 0 && (
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <ul className="list-disc space-y-1 pl-4">
                  {report.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* KPI Stat Cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={`Latest (${report.latestMonth || '—'})`}
              value={
                report.latestStdValue !== null
                  ? `${report.latestStdValue.toFixed(1)} ${report.stdUnit}`
                  : '—'
              }
              icon={Icon}
              note={
                report.latestRawValue !== null
                  ? `Billed: ${report.latestRawValue} ${report.stateBillUnit}`
                  : 'No bill recorded yet'
              }
            />
            <StatCard
              label="Monthly Limit"
              value={
                report.monthlyLimitStd
                  ? `${report.monthlyLimitStd.toFixed(1)} ${report.stdUnit}`
                  : 'Not set'
              }
              icon={Gauge}
              note={
                report.limitUsagePct !== null
                  ? `${report.limitUsagePct}% of monthly limit used`
                  : 'Configure a limit below'
              }
            />
            <StatCard
              label="vs. State Cohort"
              value={
                report.vsCohortPct !== null
                  ? `${report.vsCohortPct > 0 ? '+' : ''}${report.vsCohortPct}%`
                  : '—'
              }
              icon={Users}
              note={
                report.cohortStatus === 'ok'
                  ? `Avg ${report.cohortAvgStd} ${report.stdUnit} across ${report.cohortUserCount} peers`
                  : 'Insufficient peer data'
              }
            />
            <StatCard
              label="Billing Profile"
              value={`${STATE_NAMES[selectedEntity.state_code] || selectedEntity.state_code}`}
              icon={selectedEntity.entity_type === 'building' ? Building2 : Home}
              note={`${report.stateBillingCycle === 'bimonthly' ? 'Bi-monthly (50/50 split)' : 'Monthly'} · Unit: ${report.stateBillUnit}`}
            />
          </div>

          {/* Main Chart + Progress Gauge */}
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card
              className="lg:col-span-2"
              title="12-Month Consumption History"
              description={`Standardized in ${report.stdUnit} ending ${sharedRefMonth || '2026-12'}`}
              action={
                report.trendNote && (
                  <Badge tone={report.trendNote.startsWith('Up') ? 'amber' : 'green'} className="gap-1">
                    {report.trendNote.startsWith('Up') ? (
                      <TrendingUp className="h-3.5 w-3.5" />
                    ) : (
                      <TrendingDown className="h-3.5 w-3.5" />
                    )}
                    {report.trendNote}
                  </Badge>
                )
              }
            >
              <div className="space-y-5">
                <ResourceProgressGauge report={report} />
                <ResourceHistoryChart report={report} />
              </div>
            </Card>

            {/* Right Column: Set Limit + Log Bill */}
            <div className="space-y-6">
              <Card
                title="Monthly Limit"
                description={`Enter limit in ${report.stateBillUnit} (converted to ${report.stdUnit})`}
              >
                <form onSubmit={handleSaveLimit} className="space-y-3">
                  <div>
                    <label className="label">Target monthly limit ({report.stateBillUnit})</label>
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      className="input"
                      placeholder={`e.g. ${isElec ? '280' : '18'}`}
                      value={limitInput}
                      onChange={(e) => setLimitInput(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit" loading={savingLimit} className="w-full">
                    Update Limit
                  </Button>
                </form>
              </Card>

              <Card
                title={`Log ${isElec ? 'Electricity' : 'Water'} Bill`}
                description="Add a monthly or bi-monthly reading."
              >
                <form onSubmit={handleAddBill} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label">Month</label>
                      <input
                        type="month"
                        className="input"
                        value={billForm.billing_month}
                        onChange={(e) => setBillForm((p) => ({ ...p, billing_month: e.target.value }))}
                        required
                      />
                    </div>
                    <div>
                      <label className="label">Unit</label>
                      <select
                        className="input"
                        value={billForm.bill_unit}
                        onChange={(e) => setBillForm((p) => ({ ...p, bill_unit: e.target.value }))}
                      >
                        {availableUnits.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label">Reading</label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        className="input"
                        placeholder="0.0"
                        value={billForm.billed_value}
                        onChange={(e) => setBillForm((p) => ({ ...p, billed_value: e.target.value }))}
                        required
                      />
                    </div>
                    <div>
                      <label className="label">Source</label>
                      <select
                        className="input"
                        value={billForm.source_tag}
                        onChange={(e) => setBillForm((p) => ({ ...p, source_tag: e.target.value }))}
                      >
                        {(SOURCE_TAGS[resourceType] || []).map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {selectedEntity.is_gated_society && selectedEntity.entity_type === 'household' && (
                    <label className="inline-flex items-center gap-2 text-xs text-ink-soft">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-line text-forest-600 focus:ring-forest-600"
                        checked={billForm.is_individual_meter}
                        onChange={(e) =>
                          setBillForm((p) => ({ ...p, is_individual_meter: e.target.checked }))
                        }
                      />
                      Individual flat sub-meter reading
                    </label>
                  )}

                  <Button type="submit" variant="secondary" loading={savingBill} className="w-full" icon={Plus}>
                    Record Bill
                  </Button>
                </form>
              </Card>
            </div>
          </div>

          {/* Recorded Bills Table */}
          <Card
            className="mt-6"
            title="Recorded Bills"
            description={`${sortedBills.length} ${resourceType} bill entries for ${selectedEntity.display_name}`}
          >
            {sortedBills.length === 0 ? (
              <p className="text-sm text-ink-muted">No bills recorded yet. Use the form above to add one.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs uppercase tracking-wider text-ink-muted">
                      <th className="pb-3 pr-4">Month</th>
                      <th className="pb-3 pr-4">Billed Value</th>
                      <th className="pb-3 pr-4">Source</th>
                      <th className="pb-3 pr-4">Cycle</th>
                      <th className="pb-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {sortedBills.slice(0, 12).map((b) => (
                      <tr key={b.id} className="hover:bg-canvas">
                        <td className="py-3 pr-4 font-medium text-ink">{b.billing_month}</td>
                        <td className="py-3 pr-4 text-ink-soft">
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
                        <td className="py-3 pr-4">
                          <Badge tone="neutral">{b.source_tag || 'primary'}</Badge>
                        </td>
                        <td className="py-3 pr-4 text-ink-muted">
                          {b.billing_days === 60 ? 'Bi-monthly (60d)' : 'Monthly (30d)'}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBillId(b.id);
                              setEditingValue(String(b.billed_value));
                            }}
                            className="mr-1 inline-flex items-center gap-1 rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-forest-50 hover:text-forest-700"
                            title="Correct reading"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteBill(b.id)}
                            className="inline-flex items-center gap-1 rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-red-50 hover:text-red-600"
                            title="Delete bill"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </>
  );
}
