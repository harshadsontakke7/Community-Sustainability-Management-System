import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Home, ShieldCheck, Truck, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import PageHeader from '../../components/layout/PageHeader';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import StatCard from '../../components/ui/StatCard';
import ModuleGrid from '../../components/dashboard/ModuleGrid';
import Spinner from '../../components/ui/Spinner';
import { supabase } from '../../lib/supabaseClient';

const COLORS = { Residents: '#176B3A', Collectors: '#55AE72', Admins: '#BCE4C7' };

export default function AdminDashboard() {
  const [counts, setCounts] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    supabase
      .from('profiles')
      .select('role')
      .then(({ data, error: err }) => {
        if (!active) return;
        if (err) return setError(err.message);
        const tally = { resident: 0, collector: 0, admin: 0 };
        data.forEach((p) => {
          tally[p.role] = (tally[p.role] ?? 0) + 1;
        });
        setCounts(tally);
      });
    return () => {
      active = false;
    };
  }, []);

  const chartData = counts
    ? [
        { name: 'Residents', value: counts.resident },
        { name: 'Collectors', value: counts.collector },
        { name: 'Admins', value: counts.admin },
      ]
    : [];
  const total = counts ? counts.resident + counts.collector + counts.admin : '—';

  return (
    <>
      <PageHeader
        title="Community overview"
        subtitle="Manage people and monitor your community’s sustainability programme."
        action={
          <Button as={Link} to="/app/admin/users" variant="outline" icon={Users}>
            Manage users
          </Button>
        }
      />

      {error && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total members" value={total} icon={Users} />
        <StatCard label="Residents" value={counts?.resident ?? '—'} icon={Home} />
        <StatCard label="Collectors" value={counts?.collector ?? '—'} icon={Truck} />
        <StatCard label="Admins" value={counts?.admin ?? '—'} icon={ShieldCheck} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card title="Members by role" description="Live from your community directory." className="lg:col-span-3">
          {!counts ? (
            <div className="flex h-56 items-center justify-center"><Spinner /></div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#E3EAE4" />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: '#7A857B', fontSize: 12 }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#7A857B', fontSize: 12 }} />
                  <Tooltip cursor={{ fill: '#F1F8F3' }} contentStyle={{ borderRadius: 12, border: '1px solid #E3EAE4', fontSize: 12 }} />
                  <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={56}>
                    {chartData.map((d) => (
                      <Cell key={d.name} fill={COLORS[d.name]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card title="Resource monitoring" description="Live modules & upcoming features." className="lg:col-span-2">
          <ul className="space-y-3 text-sm text-ink-soft">
            <li className="flex items-center justify-between">
              <span>• Water consumption monitoring</span>
              <Link to="/app/admin/water" className="font-medium text-forest-600 hover:underline">
                Open →
              </Link>
            </li>
            <li className="flex items-center justify-between">
              <span>• Electricity usage tracking</span>
              <Link to="/app/admin/electricity" className="font-medium text-forest-600 hover:underline">
                Open →
              </Link>
            </li>
            <li className="flex items-center justify-between">
              <span>• Waste collection &amp; recycling</span>
              <Link to="/app/admin/waste" className="font-medium text-forest-600 hover:underline">
                Open →
              </Link>
            </li>
            <li className="flex items-center justify-between">
              <span>• Sustainability challenges &amp; ID cards</span>
              <Link to="/app/admin/initiatives" className="font-medium text-forest-600 hover:underline">
                Open →
              </Link>
            </li>
            <li className="flex items-center justify-between">
              <span>• Latveria resource control signals</span>
              <Link to="/app/admin/control" className="font-medium text-forest-600 hover:underline">
                Open →
              </Link>
            </li>
          </ul>
        </Card>
      </div>

      <Card className="mt-6" title="Platform modules">
        <ModuleGrid />
      </Card>
    </>
  );
}
