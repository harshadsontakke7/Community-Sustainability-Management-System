import { Droplets, Leaf, Recycle, Zap } from 'lucide-react';
import Logo from '../ui/Logo';
import SetupNotice from '../ui/SetupNotice';

const points = [
  { icon: Recycle, text: 'Coordinate waste collection and recycling' },
  { icon: Droplets, text: 'Monitor community water consumption' },
  { icon: Zap, text: 'Track electricity use and efficiency' },
  { icon: Leaf, text: 'Join and lead sustainability initiatives' },
];

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-forest-600 p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-forest-500/40" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-forest-700/60" />
        <div className="relative">
          <Logo light />
        </div>
        <div className="relative max-w-md">
          <h2 className="font-display text-3xl font-bold leading-tight">Smarter Communities. Greener Futures.</h2>
          <p className="mt-4 text-forest-100">
            One platform for the people, resources and initiatives that make a community sustainable.
          </p>
          <ul className="mt-8 space-y-4">
            {points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-forest-50">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-forest-200">© {new Date().getFullYear()} VERDEXA</p>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md animate-fade-up">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-2xl font-bold">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-ink-soft">{subtitle}</p>}
          <div className="mt-6 space-y-5">
            <SetupNotice />
            {children}
          </div>
          {footer && <div className="mt-6 text-center text-sm text-ink-soft">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
