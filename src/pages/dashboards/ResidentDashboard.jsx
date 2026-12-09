import { Droplets, Leaf, Trash2, Zap } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Card from '../../components/ui/Card';
import StatCard from '../../components/ui/StatCard';
import ModuleGrid from '../../components/dashboard/ModuleGrid';
import { useAuth } from '../../context/AuthContext';

export default function ResidentDashboard() {
  const { profile } = useAuth();
  const first = profile?.full_name?.split(' ')[0];

  return (
    <>
      <PageHeader
        title={`Hello${first ? `, ${first}` : ''}`}
        subtitle={profile?.community ? `Your sustainability overview for ${profile.community}.` : 'Your household sustainability overview.'}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Waste pickups" value="—" icon={Trash2} note="Available with Waste module" />
        <StatCard label="Water usage" value="—" icon={Droplets} note="Available with Water module" />
        <StatCard label="Electricity" value="—" icon={Zap} note="Available with Electricity module" />
        <StatCard label="Initiatives joined" value="—" icon={Leaf} note="Available with Initiatives" />
      </div>

      <Card className="mt-6" title="What’s coming to your dashboard" description="These modules will appear here as they launch.">
        <ModuleGrid />
      </Card>
    </>
  );
}
