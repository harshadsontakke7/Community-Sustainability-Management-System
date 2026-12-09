import { CalendarCheck, ClipboardList, Route, Truck } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Card from '../../components/ui/Card';
import StatCard from '../../components/ui/StatCard';
import ModuleGrid from '../../components/dashboard/ModuleGrid';
import { useAuth } from '../../context/AuthContext';

const COLLECTOR_MODULES = [
  { icon: Route, title: 'Collection routes', text: 'Daily routes and stop sequences for your zone.' },
  { icon: Truck, title: 'Pickup requests', text: 'Incoming resident requests and their status.' },
  { icon: ClipboardList, title: 'Field reports', text: 'Log missed pickups, contamination and issues.' },
  { icon: CalendarCheck, title: 'Schedule', text: 'Your shifts and upcoming collection days.' },
];

export default function CollectorDashboard() {
  const { profile } = useAuth();
  const first = profile?.full_name?.split(' ')[0];

  return (
    <>
      <PageHeader title={`Hello${first ? `, ${first}` : ''}`} subtitle="Your collection overview." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Today’s routes" value="—" icon={Route} note="Available with Waste module" />
        <StatCard label="Pending pickups" value="—" icon={Truck} note="Available with Waste module" />
        <StatCard label="Completed today" value="—" icon={CalendarCheck} note="Available with Waste module" />
        <StatCard label="Reports filed" value="—" icon={ClipboardList} note="Available with Waste module" />
      </div>

      <Card className="mt-6" title="What’s coming to your dashboard" description="Collector tools will appear here as they launch.">
        <ModuleGrid items={COLLECTOR_MODULES} />
      </Card>
    </>
  );
}
