import { Droplets, Leaf, Trash2, Zap } from 'lucide-react';
import Badge from '../ui/Badge';

const MODULES = [
  { icon: Trash2, title: 'Waste management', text: 'Pickup scheduling, segregation tracking and recycling stats.' },
  { icon: Droplets, title: 'Water monitoring', text: 'Consumption trends and conservation targets.' },
  { icon: Zap, title: 'Electricity tracking', text: 'Usage insights and efficiency goals.' },
  { icon: Leaf, title: 'Sustainability initiatives', text: 'Community drives, challenges and participation.' },
];

export default function ModuleGrid({ items = MODULES }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {items.map(({ icon: Icon, title, text }) => (
        <div key={title} className="flex gap-4 rounded-xl border border-line bg-canvas p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-forest-600 shadow-card">
            <Icon className="h-5 w-5" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold">{title}</h3>
              <Badge tone="neutral">Coming soon</Badge>
            </div>
            <p className="mt-1 text-sm text-ink-soft">{text}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export { MODULES };
