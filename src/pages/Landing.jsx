import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Building2,
  Droplets,
  Home,
  Leaf,
  Recycle,
  ShieldCheck,
  Truck,
  UserPlus,
  Zap,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Logo from '../components/ui/Logo';
import { useAuth } from '../context/AuthContext';
import { homeForRole } from '../lib/constants';

const pillars = [
  {
    icon: Recycle,
    title: 'Waste & recycling',
    text: 'Coordinate collection, reduce landfill and make segregation easy for every household.',
  },
  {
    icon: Droplets,
    title: 'Water monitoring',
    text: 'See where water goes and set conservation goals the whole community can work toward.',
  },
  {
    icon: Zap,
    title: 'Electricity insights',
    text: 'Understand shared and household energy use, and find practical ways to cut it.',
  },
  {
    icon: Leaf,
    title: 'Community initiatives',
    text: 'Launch drives, join challenges and turn good intentions into visible progress.',
  },
];

const steps = [
  { icon: UserPlus, title: 'Join your community', text: 'Create an account as a resident or waste collector.' },
  { icon: BarChart3, title: 'See your impact', text: 'Role-based dashboards show what matters to you.' },
  { icon: Leaf, title: 'Act together', text: 'Take part in initiatives and track shared progress.' },
];

const roles = [
  { icon: Home, title: 'Residents', text: 'Track household usage, request pickups and join initiatives.' },
  { icon: Truck, title: 'Waste collectors', text: 'Manage routes, pickups and field reports in one place.' },
  { icon: ShieldCheck, title: 'Community admins', text: 'Oversee people, resources and sustainability goals.' },
];

function DashboardPreview() {
  const bars = [38, 56, 44, 68, 52, 76, 62];
  return (
    <div className="relative">
      <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-mint/70 blur-2xl" />
      <div className="card overflow-hidden shadow-lift">
        <div className="flex items-center gap-1.5 border-b border-line bg-canvas px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-red-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-forest-300" />
          <span className="ml-3 text-xs text-ink-muted">Community overview · illustrative preview</span>
        </div>
        <div className="space-y-4 p-5">
          <div className="grid grid-cols-3 gap-3">
            {[
              { icon: Recycle, label: 'Waste' },
              { icon: Droplets, label: 'Water' },
              { icon: Zap, label: 'Energy' },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="rounded-xl border border-line p-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-mint text-forest-600">
                  <Icon className="h-4 w-4" />
                </span>
                <p className="mt-2 text-xs text-ink-soft">{label}</p>
                <div className="mt-1.5 h-2 w-3/4 rounded-full bg-forest-100" />
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-line p-4">
            <p className="text-xs font-medium text-ink-soft">Weekly consumption</p>
            <div className="mt-4 flex h-28 items-end gap-2.5">
              {bars.map((h, i) => (
                <div key={i} className="flex-1 rounded-t-md bg-forest-600/90" style={{ height: `${h}%`, opacity: 0.45 + i * 0.08 }} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const { isAuthenticated, role } = useAuth();

  return (
    <div className="min-h-screen bg-canvas">
      {/* Nav */}
      <header className="sticky top-0 z-30 border-b border-line/70 bg-canvas/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-medium text-ink-soft md:flex" aria-label="Sections">
            <a href="#platform" className="hover:text-forest-600">Platform</a>
            <a href="#how" className="hover:text-forest-600">How it works</a>
            <a href="#roles" className="hover:text-forest-600">Who it’s for</a>
            <Link to="/initiatives" className="hover:text-forest-600">Initiatives</Link>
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

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-16 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
        <div className="animate-fade-up">
          <span className="inline-flex items-center gap-2 rounded-full bg-mint px-3.5 py-1.5 text-xs font-semibold text-forest-700">
            <Leaf className="h-3.5 w-3.5" /> Smart Community Sustainability Platform
          </span>
          <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.1] text-ink sm:text-5xl">
            Smarter Communities.
            <span className="block text-forest-600">Greener Futures.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">
            VERDEXA brings waste collection, water and electricity monitoring, and community initiatives into one
            clear workspace, so residents, collectors and administrators can make sustainable living a shared habit.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button as={Link} to="/register" size="lg">
              Get Started <ArrowRight className="h-4 w-4" />
            </Button>
            <Button as={Link} to="/login" variant="outline" size="lg">
              Login
            </Button>
          </div>
        </div>
        <div className="animate-fade-up [animation-delay:120ms]">
          <DashboardPreview />
        </div>
      </section>

      {/* Pillars */}
      <section id="platform" className="border-y border-line bg-white py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold">One platform for every sustainability goal</h2>
            <p className="mt-3 text-ink-soft">Four focus areas, designed to work together as your community grows.</p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {pillars.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-line bg-canvas p-6 transition-shadow duration-200 hover:shadow-lift">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-mint text-forest-600">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-base font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <h2 className="text-3xl font-bold">How it works</h2>
        <div className="mt-12 grid gap-8 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }, i) => (
            <div key={title} className="flex gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest-600 font-display text-sm font-bold text-white">
                {i + 1}
              </span>
              <div>
                <h3 className="flex items-center gap-2 text-base font-semibold">
                  <Icon className="h-4 w-4 text-forest-600" /> {title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Roles */}
      <section id="roles" className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <div className="rounded-3xl bg-forest-600 px-6 py-14 text-white sm:px-12">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold">Built for everyone in the community</h2>
            <p className="mt-3 text-forest-100">Each role gets a dashboard shaped around what they need to do.</p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {roles.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl bg-white/10 p-6">
                <Icon className="h-6 w-6 text-forest-100" />
                <h3 className="mt-4 text-base font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm text-forest-100">{text}</p>
              </div>
            ))}
          </div>
          <div className="mt-10">
            <Button as={Link} to="/register" variant="secondary" size="lg">
              Create your account <Building2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-8 text-sm text-ink-muted sm:flex-row sm:px-8">
          <Logo showTagline />
          <p>© {new Date().getFullYear()} VERDEXA. Sustainability &amp; Resource Management.</p>
        </div>
      </footer>
    </div>
  );
}
