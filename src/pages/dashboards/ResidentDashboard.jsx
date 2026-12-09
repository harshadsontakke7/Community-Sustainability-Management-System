import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Droplets, Leaf, Trash2, Zap } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Card from '../../components/ui/Card';
import StatCard from '../../components/ui/StatCard';
import Button from '../../components/ui/Button';
import ModuleGrid from '../../components/dashboard/ModuleGrid';
import ResourceProgressGauge from '../../components/resources/ResourceProgressGauge';
import { useAuth } from '../../context/AuthContext';
import { processResourceBills, resolveRefMonth } from '../../lib/resourceProcessor';
import { getCohortMonthlyAverage, getUserLimit, listBillsForEntity, listEntities } from '../../lib/resourceService';

export default function ResidentDashboard() {
  const { user, profile } = useAuth();
  const first = profile?.full_name?.split(' ')[0];
  const [reports, setReports] = useState({ water: null, electricity: null });

  useEffect(() => {
    let active = true;
    async function load() {
      const { entities } = await listEntities(user?.id);
      if (!active || !entities.length) return;
      const entity = entities[0];
      const [bills, waterLimit, elecLimit] = await Promise.all([
        listBillsForEntity(entity.id),
        getUserLimit(entity.id, 'water'),
        getUserLimit(entity.id, 'electricity'),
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
      setReports({ water: waterReport, electricity: elecReport });
    }
    load();
    return () => {
      active = false;
    };
  }, [user?.id]);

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
        <StatCard label="Waste pickups" value="—" icon={Trash2} note="Available with Waste module" />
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
        <StatCard label="Initiatives joined" value="—" icon={Leaf} note="Available with Initiatives" />
      </div>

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
