import { Droplets, Leaf, Trash2, Zap } from 'lucide-react';
import Badge from '../ui/Badge';

const MODULES = [
  { icon: Trash2, title: 'Waste management', text: 'Pickup scheduling, segregation tracking and recycling stats.', soon: true },
  { icon: Droplets, title: 'Water monitoring', text: 'Consumption trends, state unit calibration and conservation targets.', soon: false },
  { icon: Zap, title: 'Electricity tracking', text: 'Monthly & bi-monthly usage insights, cohort comparison and limits.', soon: false },
  { icon: Leaf, title: 'Sustainability initiatives', text: 'Community drives, challenges and participation.', soon: true },
];

export default function ModuleGrid({ items = MODULES }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {items.map(({ icon: Icon, title, text, soon }) => (
        <div key={title} className="flex gap-4 rounded-xl border border-line bg-canvas p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-forest-600 shadow-card">
            <Icon className="h-5 w-5" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold">{title}</h3>
              <Badge tone={soon ? 'neutral' : 'green'}>{soon ? 'Coming soon' : 'Active'}</Badge>
            </div>
            <p className="mt-1 text-sm text-ink-soft">{text}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export { MODULES };
