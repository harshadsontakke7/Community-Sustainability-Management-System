import { useEffect, useState } from 'react';
import { CalendarCheck, ClipboardList, Route, Truck } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Card from '../../components/ui/Card';
import StatCard from '../../components/ui/StatCard';
import ModuleGrid from '../../components/dashboard/ModuleGrid';
import { useAuth } from '../../context/AuthContext';
import { listWasteRequests, summarize as summarizeWaste } from '../../lib/wasteService';

const COLLECTOR_MODULES = [
  { icon: Route, title: 'Collection routes', text: 'Daily routes and stop sequences for your zone.' },
  { icon: Truck, title: 'Pickup requests', text: 'Accept requests, collect and log weights.' },
  { icon: ClipboardList, title: 'Field reports', text: 'Log missed pickups, contamination and issues.' },
  { icon: CalendarCheck, title: 'Schedule', text: 'Your shifts and upcoming collection days.' },
];

export default function CollectorDashboard() {
  const { profile, user } = useAuth();
  const first = profile?.full_name?.split(' ')[0];
  const [mine, setMine] = useState(null);
  const [pending, setPending] = useState(null);

  useEffect(() => {
    let active = true;
    listWasteRequests()
      .then((rows) => {
        if (!active) return;
        setPending(rows.filter((r) => r.status === 'pending').length);
        setMine(summarizeWaste(rows.filter((r) => r.collector_id === user?.id)));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id]);

  return (
    <>
      <PageHeader title={`Hello${first ? `, ${first}` : ''}`} subtitle="Your collection overview." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="My active pickups" value={mine?.assigned ?? '—'} icon={Route} note="Accepted, not yet collected" />
        <StatCard label="Pickups available" value={pending ?? '—'} icon={Truck} note="Open Pickups to accept" />
        <StatCard label="Completed" value={mine?.collected ?? '—'} icon={CalendarCheck} note={mine ? `${mine.totalKg.toFixed(1)} kg collected` : undefined} />
        <StatCard label="Contaminated pickups" value={mine?.contaminated ?? '—'} icon={ClipboardList} note="Flagged by you" />
      </div>

      <Card className="mt-6" title="What’s coming to your dashboard" description="Collector tools will appear here as they launch.">
        <ModuleGrid items={COLLECTOR_MODULES} />
      </Card>
    </>
  );
}
