import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertTriangle, ArrowRight, Droplets, Leaf, Trash2, Zap } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Card from '../../components/ui/Card';
import StatCard from '../../components/ui/StatCard';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import ModuleGrid from '../../components/dashboard/ModuleGrid';
import ResourceProgressGauge from '../../components/resources/ResourceProgressGauge';
import { useAuth } from '../../context/AuthContext';
import { buildChallengeIdCard } from '../../lib/challengeProcessor';
import { SAMPLE_LEADERBOARD, getChallengeSignups } from '../../lib/challengeService';
import { evaluateControlSignals } from '../../lib/controlProcessor';
import { processResourceBills, resolveRefMonth } from '../../lib/resourceProcessor';
import { listWasteRequests, summarize as summarizeWaste } from '../../lib/wasteService';
import { getCohortMonthlyAverage, getUserLimit, listBillsForEntity, listEntities } from '../../lib/resourceService';

const SIGNAL_TONES = {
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

export default function ResidentDashboard() {
  const { user, profile } = useAuth();
  const first = profile?.full_name?.split(' ')[0];
  const [reports, setReports] = useState({ water: null, electricity: null });
  const [challengeSummary, setChallengeSummary] = useState(null);
  const [controlSignals, setControlSignals] = useState(null);
  const [waste, setWaste] = useState(null);

  useEffect(() => {
    let active = true;
    listWasteRequests()
      .then((rows) => active && setWaste(summarizeWaste(rows)))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      const { entities } = await listEntities(user?.id);
      if (!active || !entities.length) return;
      const entity = entities[0];
      const [bills, waterLimit, elecLimit, signups] = await Promise.all([
        listBillsForEntity(entity.id),
        getUserLimit(entity.id, 'water'),
        getUserLimit(entity.id, 'electricity'),
        getChallengeSignups(user?.id, entity.id),
      ]);
      if (!active) return;

      const refMonth = resolveRefMonth(bills);
      const waterReport = processResourceBills({
        entity,
        resourceType: 'water',
        bills: bills.filter((b) => b.resource_type === 'water'),
        limitSetting: waterLimit,
        cohortAvg: getCohortMonthlyAverage('water', entity.entity_type, entity.state_code, refMonth || '2026-12'),
        refMonth,
      });
      const elecReport = processResourceBills({
        entity,
        resourceType: 'electricity',
        bills: bills.filter((b) => b.resource_type === 'electricity'),
        limitSetting: elecLimit,
        cohortAvg: getCohortMonthlyAverage('electricity', entity.entity_type, entity.state_code, refMonth || '2026-12'),
        refMonth,
      });
      const idCard = buildChallengeIdCard({
        userInfo: { user_id: user?.id, entity_id: entity.id, display_name: profile?.full_name || entity.display_name },
        appSignups: signups,
        communityLeaderboard: SAMPLE_LEADERBOARD,
      });
      const signals = evaluateControlSignals({ entity, bills, elecLimit, waterLimit, refMonth });
      setReports({ water: waterReport, electricity: elecReport });
      setChallengeSummary(idCard.summary);
      setControlSignals(signals);
    }
    load();
    return () => {
      active = false;
    };
  }, [user?.id, profile?.full_name]);

  const waterVal =
    reports.water?.latestStdValue !== null && reports.water?.latestStdValue !== undefined
      ? `${reports.water.latestStdValue.toFixed(1)} kL`
      : '—';
  const elecVal =
    reports.electricity?.latestStdValue !== null && reports.electricity?.latestStdValue !== undefined
      ? `${reports.electricity.latestStdValue.toFixed(0)} kWh`
      : '—';

  return (
    <>
      <PageHeader
        title={`Hello${first ? `, ${first}` : ''}`}
        subtitle={
          profile?.community
            ? `Your sustainability overview for ${profile.community}.`
            : 'Your household sustainability overview.'
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Waste pickups"
          value={waste ? waste.pending + waste.assigned : '—'}
          icon={Trash2}
          note={waste ? `${waste.totalKg.toFixed(1)} kg collected so far` : 'View Waste pickups'}
        />
        <StatCard
          label="Water usage"
          value={waterVal}
          icon={Droplets}
          note={
            reports.water?.limitUsagePct != null
              ? `${reports.water.limitUsagePct}% of monthly limit`
              : 'View Water Monitoring'
          }
        />
        <StatCard
          label="Electricity"
          value={elecVal}
          icon={Zap}
          note={
            reports.electricity?.limitUsagePct != null
              ? `${reports.electricity.limitUsagePct}% of monthly limit`
              : 'View Electricity Monitoring'
          }
        />
        <StatCard
          label="Initiatives joined"
          value={
            challengeSummary
              ? `${challengeSummary.signed_up_events_count} / ${challengeSummary.available_events_count}`
              : '—'
          }
          icon={Leaf}
          note={
            challengeSummary
              ? `${challengeSummary.total_points} pts • ${challengeSummary.tier} (#${challengeSummary.community_rank})`
              : 'View Sustainability Challenges'
          }
        />
      </div>

      {controlSignals && (
        <Card
          className="mt-6"
          title="Latveria Resource Control Indicators"
          description="Indicators driven by live processor signals."
          action={
            <Button as={Link} to="/app/control" variant="outline" size="sm" icon={Activity}>
              Control View
            </Button>
          }
        >
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone={SIGNAL_TONES[controlSignals.energyStability.signal] || 'neutral'}>
              Energy: {controlSignals.energyStability.signal} ({controlSignals.energyStability.stabilityScore ?? '—'})
            </Badge>
            <Badge tone={SIGNAL_TONES[controlSignals.waterStability.signal] || 'neutral'}>
              Water: {controlSignals.waterStability.signal} ({controlSignals.waterStability.stabilityScore ?? '—'})
            </Badge>
            <Badge tone={SIGNAL_TONES[controlSignals.sustainabilityLevel] || 'neutral'}>
              Sustainability: {controlSignals.sustainabilityLevel} ({controlSignals.sustainabilityScore ?? '—'})
            </Badge>
          </div>
          {controlSignals.warnings.length > 0 && (
            <div className="mt-3 space-y-1.5">
              {controlSignals.warnings.map((w) => (
                <div
                  key={w.code}
                  className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>{w.detail}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {(reports.water || reports.electricity) && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {reports.water && (
            <Card
              title="Water Consumption"
              description={reports.water.entity.display_name}
              action={
                <Button as={Link} to="/app/water" variant="outline" size="sm" icon={ArrowRight}>
                  Open
                </Button>
              }
            >
              <ResourceProgressGauge report={reports.water} />
            </Card>
          )}
          {reports.electricity && (
            <Card
              title="Electricity Consumption"
              description={reports.electricity.entity.display_name}
              action={
                <Button as={Link} to="/app/electricity" variant="outline" size="sm" icon={ArrowRight}>
                  Open
                </Button>
              }
            >
              <ResourceProgressGauge report={reports.electricity} />
            </Card>
          )}
        </div>
      )}

      <Card className="mt-6" title="Platform modules" description="Active sustainability tools and upcoming modules.">
        <ModuleGrid />
      </Card>
    </>
  );
}
