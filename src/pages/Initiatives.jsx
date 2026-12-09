import { Link } from 'react-router-dom';
import { Leaf } from 'lucide-react';
import Logo from '../components/ui/Logo';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import { useAuth } from '../context/AuthContext';
import { getAvailableEvents } from '../lib/challengeProcessor';
import { homeForRole } from '../lib/constants';

const CATEGORY_TONES = {
  plastic: 'amber',
  electricity: 'blue',
  water: 'green',
};

export default function Initiatives() {
  const { isAuthenticated, role } = useAuth();
  const events = getAvailableEvents();

  return (
    <div className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-30 border-b border-line/70 bg-canvas/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Logo to="/" />
          <nav className="hidden items-center gap-8 text-sm font-medium text-ink-soft md:flex" aria-label="Sections">
            <Link to="/#platform" className="hover:text-forest-600">Platform</Link>
            <Link to="/#how" className="hover:text-forest-600">How it works</Link>
            <Link to="/#roles" className="hover:text-forest-600">Who it’s for</Link>
            <Link to="/initiatives" className="font-semibold text-forest-600">Initiatives</Link>
          </nav>
          <div className="flex items-center gap-2">
            {isAuthenticated && role ? (
              <Button as={Link} to={homeForRole(role)} size="sm">
                Open dashboard
              </Button>
            ) : (
              <>
                <Button as={Link} to="/login" variant="ghost" size="sm">
                  Login
                </Button>
                <Button as={Link} to="/register" size="sm">
                  Get Started
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-12 sm:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-mint px-3 py-1 text-xs font-semibold text-forest-700">
              <Leaf className="h-3.5 w-3.5" /> Community Initiatives
            </span>
            <h1 className="mt-3 font-display text-3xl font-bold text-ink">
              Active Sustainability Initiatives
            </h1>
            <p className="mt-1 text-sm text-ink-soft">
              Available drives loaded from the community events catalog.
            </p>
          </div>
          <Button
            as={Link}
            to={isAuthenticated ? '/app/initiatives' : '/login'}
            size="sm"
          >
            {isAuthenticated ? 'Track My Progress' : 'Sign in to Join'}
          </Button>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {events.map((ev) => {
            const rules = ev.activity_rules || {};
            const goal = Math.max(Number(ev.community_goal_points || 0), 1);
            const current = Number(ev.community_current_points || 0);
            const pct = Math.round(Math.min((current / goal) * 100, 100) * 10) / 10;

            return (
              <Card
                key={ev.event_key}
                title={ev.title}
                description={`Ends ${ev.end_date || '—'}`}
                action={
                  <Badge tone={CATEGORY_TONES[ev.category] || 'neutral'}>
                    {ev.category}
                  </Badge>
                }
              >
                <p className="text-sm text-ink-soft">{ev.summary}</p>

                <div className="mt-4 rounded-xl border border-line bg-canvas p-3">
                  <div className="flex items-center justify-between text-xs text-ink-soft">
                    <span>Community Progress</span>
                    <span className="font-semibold text-ink">
                      {current} / {goal} pts ({pct}%)
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-200">
                    <div
                      className="h-full rounded-full bg-forest-600"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <ul className="mt-4 space-y-1.5 text-xs text-ink-soft">
                  {Object.entries(rules).map(([actKey, rule]) => (
                    <li key={actKey} className="flex items-center justify-between border-b border-line/60 pb-1 last:border-0">
                      <span>{rule.label}</span>
                      <span className="font-semibold text-forest-700">+{rule.points} pts</span>
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      </main>
    </div>
  );
}
